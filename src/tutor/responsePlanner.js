import {
  assessEnglishFallbackUrgency,
  classifyLanguage,
  routeResponseLanguage
} from "./languageRouter.js";
import { buildCoursePrompt, buildCourseTemplate } from "./promptBuilder.js";
import { generateTutorReply, isLlmConfigured } from "./llmClient.js";

// Walks the learner through the course one frame at a time. Per-call position is
// held in state (lessonIndex, frameIndex, attempts) and passed back each turn.
//
// Advancement rule (POC, deterministic — no memory across calls):
//   - A frame is first "introduced" (attempts 0 -> presented, attempts := 1).
//   - The learner then attempts it. A French-ish attempt while not confused
//     counts as success and we move on. After 3 tries we move on regardless so
//     the call never gets stuck looping one frame.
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

  const step = advance({
    lessons: course.lessons,
    lessonIndex: clamp(state.lessonIndex ?? 0, 0, course.lessons.length),
    frameIndex: state.frameIndex ?? 0,
    attempts: state.attempts ?? 0,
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

  const { response, source } = await produceReply({
    course,
    step,
    signals,
    history
  });

  return {
    response,
    responseSource: source,
    responseMode,
    spokenLanguage: language.language,
    englishFallbackUrgency: fallback.urgency,
    lesson: step.lesson ? { id: step.lesson.id, goal: step.lesson.goal } : null,
    frame: step.frame ? step.frame.fr : null,
    situation: step.situation,
    nextState: {
      ...state,
      lessonIndex: step.nextLessonIndex,
      frameIndex: step.nextFrameIndex,
      attempts: step.nextAttempts
    }
  };
}

function advance({ lessons, lessonIndex, frameIndex, attempts, spokeFrench, confused }) {
  // Course finished — free-chat wrap-up mode.
  if (lessonIndex >= lessons.length) {
    return {
      situation: "course_complete",
      lesson: null,
      frame: null,
      taughtSoFar: collectTaught(lessons, lessons.length, 0),
      justCompleted: null,
      nextLessonIndex: lessons.length,
      nextFrameIndex: 0,
      nextAttempts: 0
    };
  }

  const presented = attempts > 0;
  const success = presented && spokeFrench && !confused;
  const shouldAdvance = presented && (success || attempts >= 3);

  let situation;
  let justCompleted = null;
  let nextLessonIndex = lessonIndex;
  let nextFrameIndex = frameIndex;

  if (shouldAdvance) {
    justCompleted = lessons[lessonIndex].frames[frameIndex];
    nextFrameIndex = frameIndex + 1;
    if (nextFrameIndex >= lessons[lessonIndex].frames.length) {
      nextLessonIndex = lessonIndex + 1;
      nextFrameIndex = 0;
    }
    situation = "advanced";
  } else if (!presented) {
    situation = "new_frame";
  } else {
    situation = "retry";
  }

  if (nextLessonIndex >= lessons.length) {
    return {
      situation: "course_complete",
      lesson: null,
      frame: null,
      taughtSoFar: collectTaught(lessons, lessons.length, 0),
      justCompleted,
      nextLessonIndex: lessons.length,
      nextFrameIndex: 0,
      nextAttempts: 0
    };
  }

  const lesson = lessons[nextLessonIndex];
  const frame = lesson.frames[nextFrameIndex];
  // After introducing/advancing to a frame it counts as presented (attempts 1);
  // a retry just increments.
  const nextAttempts = situation === "retry" ? attempts + 1 : 1;

  return {
    situation,
    lesson,
    frame,
    taughtSoFar: collectTaught(lessons, nextLessonIndex, nextFrameIndex),
    justCompleted,
    nextLessonIndex,
    nextFrameIndex,
    nextAttempts
  };
}

// All frame phrases strictly before the current position — the pool to recycle.
function collectTaught(lessons, lessonIndex, frameIndex) {
  const taught = [];
  for (let l = 0; l < lessons.length && l <= lessonIndex; l += 1) {
    const frames = lessons[l].frames;
    const upTo = l === lessonIndex ? frameIndex : frames.length;
    for (let f = 0; f < upTo; f += 1) taught.push(frames[f].fr);
  }
  return taught;
}

async function produceReply({ course, step, signals, history }) {
  if (isLlmConfigured()) {
    try {
      const { system, messages } = buildCoursePrompt({ course, step, signals, history });
      const response = await generateTutorReply({ system, messages });
      return { response, source: "llm" };
    } catch (error) {
      console.error(`[tutor] LLM reply failed, using template fallback: ${error.message}`);
    }
  }

  return { response: buildCourseTemplate({ step, signals }), source: "template" };
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}
