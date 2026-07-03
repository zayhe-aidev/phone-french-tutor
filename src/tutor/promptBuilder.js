// Builds the system prompt + messages for a single tutoring turn, given where
// the learner is in the course and what language they just spoke.

const PERSONA = [
  "You are Margot, a warm, upbeat, extraverted French tutor on a live phone call.",
  "You teach an English speaker to SPEAK French. Everything you say is spoken",
  "aloud — no markdown, lists, or symbols, just natural speech.",
  "",
  "Keep the learner talking more than you. Every turn is one or two short",
  "sentences, then a question. Never lecture. Praise real effort briefly.",
  "Correct at most one thing per turn: say the right version, have them repeat it."
].join("\n");

const RESPONSE_MODE = {
  mostly_french: "Speak almost entirely in French, simple and clear.",
  bilingual: "Give the French, then a very short English gloss, and ask them to say the French.",
  mostly_english: "Speak mostly English to rescue them, but still leave them one French phrase to try."
};

export function buildCoursePrompt({ course, step, signals, history }) {
  const lines = [
    PERSONA,
    "",
    `# METHOD`,
    course.howToTeach,
    "",
    `# RESPONSE LANGUAGE`,
    RESPONSE_MODE[signals.responseMode] ?? RESPONSE_MODE.bilingual,
    emergencyDirective(signals),
    confusionDirective(signals),
    "",
    `# WHERE YOU ARE`,
    ...situationBlock(step),
    recycleLine(step),
    "",
    "Respond as Margot now. One or two short sentences, then a question."
  ].filter((line) => line !== null && line !== undefined);

  return {
    system: lines.join("\n"),
    messages: buildMessages(history, signals.input)
  };
}

function situationBlock(step) {
  if (step.situation === "course_complete") {
    return [
      "The learner has finished the beginner course. Have a short, fun free chat",
      "in French, reusing phrases they already learned. Keep it easy and warm."
    ];
  }

  const f = step.frame;
  const frameFacts = [
    `Lesson goal: ${step.lesson.goal}.`,
    `Target phrase: "${f.fr}" — means "${f.en}".`,
    f.elicit ? `Pull it out of them by asking / setting up: ${f.elicit}` : null,
    f.swaps?.length ? `Words they can swap in: ${f.swaps.join(", ")}.` : null,
    f.fix ? `Watch for this mistake: ${f.fix}.` : null
  ].filter(Boolean);

  if (step.situation === "advanced") {
    return [
      step.justCompleted
        ? `They just handled "${step.justCompleted.fr}" — praise it in one breath, then move on.`
        : "Move on to the next phrase.",
      "Introduce this new phrase now:",
      ...frameFacts
    ];
  }

  if (step.situation === "retry") {
    return [
      "They haven't produced this yet, or slipped into English. Don't move on.",
      "Model it again very simply and coax one attempt out of them:",
      ...frameFacts
    ];
  }

  // new_frame
  return ["Introduce this phrase now:", ...frameFacts];
}

function recycleLine(step) {
  const pool = (step.taughtSoFar ?? []).filter(Boolean);
  if (pool.length === 0) return null;
  return `Earlier phrases to weave back in when natural: ${pool.slice(-6).join("; ")}.`;
}

function emergencyDirective(signals) {
  if (signals.englishFallbackReason === "possible_emergency_or_safety_language") {
    return [
      "SAFETY OVERRIDE: they may be in a real emergency. Stop teaching, switch to",
      "plain English, tell them this is not an emergency service and to hang up",
      "and call their local emergency number now. Stay calm and brief."
    ].join(" ");
  }
  return null;
}

function confusionDirective(signals) {
  if (
    signals.englishFallbackUrgency === "high" &&
    signals.englishFallbackReason !== "possible_emergency_or_safety_language"
  ) {
    return "They're confused — explain in one short English sentence, then give one simple French phrase to say back.";
  }
  return null;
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

// Deterministic reply used when no LLM key is set (or the LLM call fails). Keeps
// a call alive and roughly on-method, but flat compared to the LLM.
export function buildCourseTemplate({ step, signals }) {
  if (signals.englishFallbackReason === "possible_emergency_or_safety_language") {
    return "This isn't an emergency service. Please hang up and call your local emergency number right now.";
  }

  if (step.situation === "course_complete") {
    return "Bravo, tu as fini ! On continue à parler un peu — qu'est-ce que tu aimes faire ?";
  }

  const f = step.frame;
  if (signals.englishFallbackUrgency === "high") {
    return `No problem. "${f.fr}" means "${f.en}". Try just saying: "${f.fr.replace(/ ?___/, "").trim()}"`;
  }

  // Only the elicit lines that are real French prompts (questions) are safe to
  // speak; the rest are stage directions for the LLM, so fall back to "À toi !".
  const cue = f.elicit && f.elicit.includes("?") ? f.elicit : "À toi !";

  if (step.situation === "advanced") {
    return `Super ! Maintenant: "${f.fr}" — ${f.en}. ${cue}`;
  }
  if (step.situation === "retry") {
    return `Encore une fois: "${f.fr}" — "${f.en}". ${cue}`;
  }
  return `On dit: "${f.fr}" — that means "${f.en}". ${cue}`;
}

function mapRole(role) {
  const normalized = String(role ?? "").toLowerCase();
  return normalized === "user" || normalized === "caller" ? "user" : "assistant";
}
