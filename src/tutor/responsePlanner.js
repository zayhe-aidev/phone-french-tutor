import {
  assessEnglishFallbackUrgency,
  classifyLanguage,
  routeResponseLanguage
} from "./languageRouter.js";
import { buildCoursePrompt, buildCourseTemplate } from "./promptBuilder.js";
import { generateTutorReply, isLlmConfigured } from "./llmClient.js";

// One call = one lesson, five phases in order:
//   vocab -> frames -> drills -> chat -> recap -> done
// vocab/frames step item-by-item (advance on a French attempt, or after 3
// tries). drills/chat are turn-budgeted. recap is one turn. No cross-call
// memory: the caller can pick a lesson on their first turn, else lesson 1.
const DRILL_TURNS = 10;
const CHAT_TURNS = 8;

export async function planTutorTurn({ input, course, state = {}, history = [] }) {
  const language = classifyLanguage(input);
  const fallback = assessEnglishFallbackUrgency(input, {
    language: language.language,
    previousFailures: state.previousFailures ?? 0,
    silenceCount: state.silenceCount ?? 0
  });
  const responseMode = routeResponseLanguage({
    spokenLanguage: language.language,
    fallbackUrgency: fallback.urgency,
    learnerLevel: state.learnerLevel ?? "beginner"
  });

  const lessonIndex = state.lessonIndex ?? pickLesson(input, course);
  const lesson = course.lessons[lessonIndex] ?? course.lessons[0];

  const step = advancePhase({
    lesson,
    phase: state.phase ?? "vocab",
    itemIndex: state.itemIndex ?? 0,
    attempts: state.attempts ?? 0,
    turnsInPhase: state.turnsInPhase ?? 0,
    input,
    spokeFrench: language.language === "fr" || language.language === "mixed",
    confused: fallback.urgency === "high"
  });

  const signals = {
    input,
    spokenLanguage: language.language,
    responseMode,
    englishFallbackUrgency: fallback.urgency,
    englishFallbackReason: fallback.reason
  };

  const { response, source } = await produceReply({ course, lesson, step, signals, history });

  return {
    response,
    responseSource: source,
    responseMode,
    spokenLanguage: language.language,
    englishFallbackUrgency: fallback.urgency,
    lesson: { id: lesson.id, title: lesson.title },
    phase: step.phase,
    item: step.item ?? null,
    nextState: {
      ...state,
      lessonIndex,
      phase: step.nextPhase,
      itemIndex: step.nextItemIndex,
      attempts: step.nextAttempts,
      turnsInPhase: step.nextTurnsInPhase
    }
  };
}

// On the very first turn the caller may name a lesson ("lesson two", "the cafe
// one"); otherwise start at lesson 1.
export function pickLesson(input, course) {
  const normalized = input.toLowerCase();

  const numberWords = ["one", "two", "three", "four", "five", "six", "un", "deux", "trois", "quatre", "cinq", "six"];
  const digit = normalized.match(/lesson\s+(\d)/)?.[1];
  if (digit && course.lessons[Number(digit) - 1]) return Number(digit) - 1;

  const word = numberWords.findIndex((w) => new RegExp(`lesson\\s+${w}\\b`).test(normalized));
  if (word !== -1 && course.lessons[word % 6]) return word % 6;

  const byTitle = course.lessons.findIndex((lesson) =>
    lesson.title.toLowerCase().split(/\s+/).some((token) => token.length > 3 && normalized.includes(token))
  );
  return byTitle !== -1 ? byTitle : 0;
}

function containsPhrase(input, phrase) {
  const clean = (text) => text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/___/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const target = clean(phrase);
  if (!target) return false;
  // For frames with blanks, matching the first couple of words is enough.
  const stem = target.split(" ").slice(0, 3).join(" ");
  return clean(input).includes(stem);
}

function advancePhase({ lesson, phase, itemIndex, attempts, turnsInPhase, input, spokeFrench, confused }) {
  if (phase === "vocab" || phase === "frames") {
    const items = phase === "vocab" ? lesson.vocab : lesson.frames;
    const presented = attempts > 0;
    // Saying the target itself always counts, even when it's a single word the
    // language classifier can't score (e.g. "salut").
    const echoedTarget = presented && items[itemIndex] && containsPhrase(input, items[itemIndex].fr);
    const success = presented && !confused && (spokeFrench || echoedTarget);
    const shouldAdvance = presented && (success || attempts >= 3);

    let situation = presented ? (shouldAdvance ? "advanced" : "retry") : "new_item";
    let nextItemIndex = shouldAdvance ? itemIndex + 1 : itemIndex;

    if (nextItemIndex >= items.length) {
      const nextPhase = phase === "vocab" ? "frames" : "drills";
      return {
        phase: nextPhase,
        situation: "phase_start",
        item: null,
        nextPhase,
        nextItemIndex: 0,
        nextAttempts: 0,
        nextTurnsInPhase: 1
      };
    }

    return {
      phase,
      situation,
      item: items[nextItemIndex],
      nextPhase: phase,
      nextItemIndex,
      nextAttempts: situation === "retry" ? attempts + 1 : 1,
      nextTurnsInPhase: 0
    };
  }

  if (phase === "drills" || phase === "chat") {
    const budget = phase === "drills" ? DRILL_TURNS : CHAT_TURNS;
    if (turnsInPhase >= budget) {
      const nextPhase = phase === "drills" ? "chat" : "recap";
      return {
        phase: nextPhase,
        situation: "phase_start",
        item: null,
        nextPhase,
        nextItemIndex: 0,
        nextAttempts: 0,
        nextTurnsInPhase: 1
      };
    }

    return {
      phase,
      situation: "ongoing",
      item: null,
      nextPhase: phase,
      nextItemIndex: 0,
      nextAttempts: 0,
      nextTurnsInPhase: turnsInPhase + 1
    };
  }

  if (phase === "recap") {
    return {
      phase: "recap",
      situation: "ongoing",
      item: null,
      nextPhase: "done",
      nextItemIndex: 0,
      nextAttempts: 0,
      nextTurnsInPhase: 0
    };
  }

  // done — light free chat until they hang up
  return {
    phase: "done",
    situation: "ongoing",
    item: null,
    nextPhase: "done",
    nextItemIndex: 0,
    nextAttempts: 0,
    nextTurnsInPhase: 0
  };
}

async function produceReply({ course, lesson, step, signals, history }) {
  if (isLlmConfigured()) {
    try {
      const { system, messages } = buildCoursePrompt({ course, lesson, step, signals, history });
      const response = await generateTutorReply({ system, messages });
      return { response, source: "llm" };
    } catch (error) {
      console.error(`[tutor] LLM reply failed, using template fallback: ${error.message}`);
    }
  }

  return { response: buildCourseTemplate({ lesson, step, signals }), source: "template" };
}
