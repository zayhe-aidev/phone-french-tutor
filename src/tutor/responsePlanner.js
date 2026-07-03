import {
  assessEnglishFallbackUrgency,
  classifyLanguage,
  routeResponseLanguage
} from "./languageRouter.js";
import { pickChapter } from "./chapterPicker.js";
import { buildTutorPrompt } from "./promptBuilder.js";
import { generateTutorReply, isLlmConfigured } from "./llmClient.js";

export async function planTutorTurn({ input, curriculum, state = {}, history = [] }) {
  const language = classifyLanguage(input);
  const fallback = assessEnglishFallbackUrgency(input, {
    language: language.language,
    previousFailures: state.previousFailures ?? 0,
    silenceCount: state.silenceCount ?? 0
  });
  const chapter = pickChapter(input, curriculum, state);
  const responseMode = routeResponseLanguage({
    spokenLanguage: language.language,
    fallbackUrgency: fallback.urgency,
    learnerLevel: state.learnerLevel ?? "beginner"
  });

  const signals = {
    input,
    spokenLanguage: language.language,
    responseMode,
    englishFallbackUrgency: fallback.urgency,
    englishFallbackReason: fallback.reason
  };

  const { response, source } = await produceReply({
    signals,
    chapter,
    state: { ...state, history }
  });

  return {
    response,
    responseSource: source,
    responseMode,
    spokenLanguage: language.language,
    spokenLanguageConfidence: language.confidence,
    englishFallbackUrgency: fallback.urgency,
    englishFallbackReason: fallback.reason,
    chapter: {
      id: chapter.id,
      title: chapter.title,
      kind: chapter.kind
    },
    nextState: {
      ...state,
      currentChapterId: chapter.id,
      spokenLanguage: language.language,
      spokenLanguageConfidence: language.confidence,
      englishFallbackUrgency: fallback.urgency
    }
  };
}

async function produceReply({ signals, chapter, state }) {
  if (isLlmConfigured()) {
    try {
      const { system, messages } = buildTutorPrompt({ chapter, signals, state });
      const response = await generateTutorReply({ system, messages });
      return { response, source: "llm" };
    } catch (error) {
      console.error(`[tutor] LLM reply failed, using template fallback: ${error.message}`);
    }
  }

  return {
    response: buildTemplateResponse({
      input: signals.input,
      chapter,
      responseMode: signals.responseMode,
      fallbackUrgency: signals.englishFallbackUrgency
    }),
    source: "template"
  };
}

function buildTemplateResponse({ input, chapter, responseMode, fallbackUrgency }) {
  const phrase = chapter.corePhrases[0] ?? "Je peux essayer.";
  const prompt = chapter.practicePrompts[0] ?? "Repete apres moi.";

  if (fallbackUrgency === "high") {
    return [
      "No problem. I will make this clear in English first.",
      `For this lesson, a useful French phrase is: "${phrase}"`,
      `Try just this part: "${firstChunk(phrase)}"`
    ].join(" ");
  }

  if (responseMode === "bilingual") {
    return [
      `Great, let's use that for ${chapter.title}.`,
      `In French, try: "${phrase}"`,
      `Your turn: ${prompt}`
    ].join(" ");
  }

  if (looksLikeQuestion(input)) {
    return [
      `Bonne question. Pour ${chapter.title.toLowerCase()}, tu peux dire: "${phrase}"`,
      `A toi: ${prompt}`
    ].join(" ");
  }

  return [
    "Tres bien, on continue en francais.",
    `Phrase utile: "${phrase}"`,
    `A toi: ${prompt}`
  ].join(" ");
}

function firstChunk(phrase) {
  return phrase.split(/[,.]/)[0].trim();
}

function looksLikeQuestion(input) {
  return input.includes("?") || /^(how|what|where|why|can|do|does|comment|ou|pourquoi)\b/i.test(input.trim());
}
