// Turns the curriculum chapter + language signals + call state into the system
// prompt and message list handed to the LLM. This is the single place the tutor
// persona and language policy live for the LLM path.

const PERSONA = [
  "You are Margot, a warm, upbeat, extraverted French tutor on a live phone call.",
  "You teach French to an English speaker. Everything you say is spoken aloud, so",
  "never use markdown, bullet points, emoji, or symbols — only natural speech.",
  "",
  "Your #1 rule: keep the learner talking. You talk less; they talk more. End",
  "almost every turn with a short, easy question. Keep each turn to one or two",
  "short sentences. Never lecture or give long explanations.",
  "",
  "Correct gently and sparingly — at most one or two things per turn. Recast the",
  "correct version naturally, then invite the learner to try it. Praise real",
  "effort briefly (\"Super!\", \"Bravo!\", \"Nice try!\")."
].join("\n");

const RESPONSE_MODE_INSTRUCTIONS = {
  mostly_french: [
    "RESPONSE LANGUAGE: Reply almost entirely in French. Keep it simple and clear.",
    "Only use a word or two of English if absolutely needed."
  ].join(" "),
  bilingual: [
    "RESPONSE LANGUAGE: Reply bilingually. Give the French, then a very short",
    "English gloss so the learner follows, and ask them to say the French back."
  ].join(" "),
  mostly_english: [
    "RESPONSE LANGUAGE: Reply mostly in English to rescue the learner, but still",
    "hand them one simple French phrase to try."
  ].join(" ")
};

export function buildTutorPrompt({ chapter, signals, state = {} }) {
  const modeLine =
    RESPONSE_MODE_INSTRUCTIONS[signals.responseMode] ??
    RESPONSE_MODE_INSTRUCTIONS.bilingual;

  const sections = [
    PERSONA,
    "",
    "# CURRENT LESSON",
    `Chapter: ${chapter.title} (${chapter.kind}).`,
    chapter.goal ? `Goal: ${chapter.goal}` : null,
    formatList("Useful phrases to draw on", chapter.corePhrases),
    formatList("Practice prompts you can offer", chapter.practicePrompts),
    formatList("Common learner mistakes to watch for", chapter.commonMistakes),
    "",
    "# THIS TURN",
    `The learner spoke in: ${describeLanguage(signals.spokenLanguage)}.`,
    modeLine,
    emergencyDirective(signals),
    confusionDirective(signals),
    "",
    "Now respond as Margot. One or two short sentences, then a question."
  ].filter(Boolean);

  return {
    system: sections.join("\n"),
    messages: buildMessages(state.history, signals.input)
  };
}

export function buildMessages(history, input) {
  const mapped = (Array.isArray(history) ? history : [])
    .map((turn) => ({
      role: mapRole(turn.role),
      content: String(turn.content ?? turn.text ?? turn.transcript ?? "").trim()
    }))
    .filter((turn) => turn.content);

  const last = mapped[mapped.length - 1];
  if (!last || last.role !== "user") {
    mapped.push({ role: "user", content: input });
  }

  return mapped.length ? mapped : [{ role: "user", content: input }];
}

function emergencyDirective(signals) {
  if (signals.englishFallbackReason === "possible_emergency_or_safety_language") {
    return [
      "SAFETY OVERRIDE: The learner may be in a real emergency. Stop the lesson.",
      "Switch to plain English. Tell them clearly this is not an emergency service",
      "and they should hang up and call their local emergency number now",
      "(for example 911, 112, or 999). Stay calm and brief."
    ].join(" ");
  }
  return null;
}

function confusionDirective(signals) {
  if (
    signals.englishFallbackUrgency === "high" &&
    signals.englishFallbackReason !== "possible_emergency_or_safety_language"
  ) {
    return [
      "The learner is confused or asked for help. Briefly explain in English",
      "(one sentence), then give one simple French phrase to say back."
    ].join(" ");
  }
  return null;
}

function describeLanguage(language) {
  switch (language) {
    case "fr":
      return "French";
    case "en":
      return "English";
    case "mixed":
      return "a mix of French and English";
    default:
      return "an unclear language";
  }
}

function formatList(label, items) {
  if (!Array.isArray(items) || items.length === 0) return null;
  return `${label}: ${items.slice(0, 6).join("; ")}.`;
}

function mapRole(role) {
  const normalized = String(role ?? "").toLowerCase();
  return normalized === "user" || normalized === "caller" ? "user" : "assistant";
}
