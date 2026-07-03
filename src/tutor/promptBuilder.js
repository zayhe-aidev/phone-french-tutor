// Builds the system prompt + messages for one tutoring turn, given the lesson,
// the phase of the lesson we're in, and what language the learner just spoke.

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

export function buildCoursePrompt({ course, lesson, step, signals, history }) {
  const lines = [
    PERSONA,
    "",
    "# THE LESSON (one full phone call, five phases)",
    course.howToTeach,
    "",
    `Today's lesson: "${lesson.title}" — goal: ${lesson.goal}.`,
    "",
    "# RESPONSE LANGUAGE",
    RESPONSE_MODE[signals.responseMode] ?? RESPONSE_MODE.bilingual,
    emergencyDirective(signals),
    confusionDirective(signals),
    "",
    "# WHERE YOU ARE RIGHT NOW",
    ...phaseBlock(lesson, step),
    "",
    "Respond as Margot now. One or two short sentences, then a question."
  ].filter((line) => line !== null && line !== undefined);

  return {
    system: lines.join("\n"),
    messages: buildMessages(history, signals.input)
  };
}

function phaseBlock(lesson, step) {
  const vocabList = lesson.vocab.map((v) => `${v.fr} = ${v.en}`).join("; ");
  const frameList = lesson.frames.map((f) => `"${f.fr}" (${f.en})`).join("; ");

  if (step.phase === "vocab") {
    const v = step.item;
    const intro = step.situation === "phase_start"
      ? "You are STARTING the vocab phase — tell them you'll warm up with today's words."
      : null;
    return [
      intro,
      "Phase 1 of 5: VOCAB.",
      v ? `Current word: "${v.fr}" = "${v.en}".` : null,
      step.situation === "retry"
        ? "They haven't said it yet or slipped to English — model it again, simply, and coax one attempt."
        : "Teach it: say the French, the meaning, have them say it back. Then a quick recall check of an earlier word if natural.",
      `Words already covered are earlier in this list: ${vocabList}.`
    ].filter(Boolean);
  }

  if (step.phase === "frames") {
    const f = step.item;
    if (!f) {
      return ["Phase 2 of 5: SENTENCE FRAMES. Announce you'll now build sentences with those words."];
    }
    return [
      "Phase 2 of 5: SENTENCE FRAMES.",
      `Current frame: "${f.fr}" — means "${f.en}".`,
      f.elicit ? `Pull it out of them with: ${f.elicit}` : null,
      f.swaps?.length ? `Have them swap in: ${f.swaps.join(", ")}.` : null,
      f.fix ? `Watch for: ${f.fix}.` : null,
      step.situation === "retry"
        ? "They haven't produced it yet — don't move on; model it again and get one attempt."
        : "Model it, get them to say it, then one more version with a different swap.",
      `Today's vocab for swapping: ${vocabList}.`
    ].filter(Boolean);
  }

  if (step.phase === "drills") {
    return [
      step.situation === "phase_start" ? "Announce the drill round — quick-fire, keep the energy up." : null,
      "Phase 3 of 5: DRILLS. One quick item per turn, then wait for their answer.",
      `Run these drill types, mixed: ${lesson.drills.join(" | ")}`,
      `Material: vocab — ${vocabList}. Frames — ${frameList}.`
    ].filter(Boolean);
  }

  if (step.phase === "chat") {
    return [
      step.situation === "phase_start" ? "Announce you'll now just talk for a few minutes using what they learned." : null,
      "Phase 4 of 5: FREE CHAT (stay in character, short turns).",
      `Scenario: ${lesson.chat}`,
      `Stick to material they know: vocab — ${vocabList}. Frames — ${frameList}.`
    ].filter(Boolean);
  }

  if (step.phase === "recap") {
    return [
      "Phase 5 of 5: RECAP, in English, warm and brief.",
      `Cover: ${lesson.recap}`,
      "Then congratulate them and say they can hang up, or keep chatting in easy French if they want."
    ];
  }

  return [
    "The lesson is DONE. Light, easy French small talk using today's material only.",
    `Material: vocab — ${vocabList}. Frames — ${frameList}.`
  ];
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

// Deterministic fallback when no LLM key is set or the call fails.
export function buildCourseTemplate({ lesson, step, signals }) {
  if (signals.englishFallbackReason === "possible_emergency_or_safety_language") {
    return "This isn't an emergency service. Please hang up and call your local emergency number right now.";
  }

  if (step.phase === "vocab" && step.item) {
    if (signals.englishFallbackUrgency === "high") {
      return `No problem. "${step.item.fr}" means "${step.item.en}". Try saying: "${step.item.fr}"`;
    }
    return step.situation === "retry"
      ? `Encore: "${step.item.fr}" — "${step.item.en}". Say it with me: "${step.item.fr}"`
      : `Nouveau mot: "${step.item.fr}" — "${step.item.en}". À toi !`;
  }

  if (step.phase === "frames" && step.item) {
    const cue = step.item.elicit && step.item.elicit.includes("?") ? step.item.elicit : "À toi !";
    return step.situation === "retry"
      ? `Encore une fois: "${step.item.fr}" — "${step.item.en}". ${cue}`
      : `Maintenant: "${step.item.fr}" — "${step.item.en}". ${cue}`;
  }

  if (step.phase === "drills") {
    const v = lesson.vocab[Math.floor(Math.random() * lesson.vocab.length)];
    return `Petit exercice — how do you say "${v.en}" in French?`;
  }

  if (step.phase === "chat") {
    return "On discute un peu ! Raconte-moi — qu'est-ce que tu aimes ?";
  }

  if (step.phase === "recap") {
    return `Great work today! ${lesson.recap}`;
  }

  return "C'était super ! Tu peux raccrocher, ou on continue à parler un peu.";
}

function mapRole(role) {
  const normalized = String(role ?? "").toLowerCase();
  return normalized === "user" || normalized === "caller" ? "user" : "assistant";
}
