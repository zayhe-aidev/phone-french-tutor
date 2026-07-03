const frenchSignals = new Set([
  "a", "au", "aux", "avec", "bonjour", "bonsoir", "ca", "ce", "cest", "comment",
  "dans", "de", "des", "du", "elle", "elles", "en", "est", "et", "etre",
  "francais", "habite", "il", "ils", "j", "je", "la", "le", "les", "ma",
  "mais", "me", "merci", "moi", "mon", "ne", "non", "nous", "ou", "oui",
  "parle", "pas", "peux", "pour", "pourquoi", "que", "qui", "suis", "sur",
  "te", "toi", "tu", "un", "une", "vais", "veux", "vous"
]);

const englishSignals = new Set([
  "a", "am", "and", "are", "be", "because", "can", "do", "does", "dont",
  "english", "explain", "for", "from", "help", "how", "i", "im", "in", "is",
  "it", "like", "mean", "please", "repeat", "say", "sorry", "speak", "that",
  "the", "this", "to", "translate", "understand", "what", "where", "with",
  "would", "you"
]);

const frenchPhrases = [
  "je m appelle",
  "je suis",
  "j ai",
  "je voudrais",
  "s il vous plait",
  "je ne comprends pas",
  "comment ca va",
  "ou est",
  "combien ca coute"
];

const englishPhrases = [
  "i don't understand",
  "i dont understand",
  "what does",
  "how do i say",
  "say it in english",
  "translate that",
  "can you repeat",
  "i need help"
];

const confusionPatterns = [
  /\bi do(?:n't|nt| not) understand\b/i,
  /\bi(?:'m| am) confused\b/i,
  /\bwhat does that mean\b/i,
  /\bsay it in english\b/i,
  /\btranslate\b/i,
  /\bcan you repeat\b/i,
  /\bslow(?:er)?\b/i,
  /\bje ne comprends pas\b/i,
  /\bpas compris\b/i,
  /\bplus lentement\b/i
];

const emergencyPatterns = [
  /\bemergency\b/i,
  /\bambulance\b/i,
  /\bpolice\b/i,
  /\bhelp me\b/i,
  /\bi need help\b/i,
  /\bi(?:'m| am) hurt\b/i,
  /\bappelez (?:la police|une ambulance)\b/i,
  /\bj(?:'|e )ai besoin d[' ]aide\b/i,
  /\baidez-moi\b/i
];

export function classifyLanguage(input) {
  const normalized = normalize(input);
  const tokens = normalized.split(/\s+/).filter(Boolean);

  if (tokens.length === 0) {
    return { language: "unknown", confidence: "low", scores: { fr: 0, en: 0 } };
  }

  const phraseScores = scorePhrases(normalized);
  let fr = phraseScores.fr;
  let en = phraseScores.en;

  for (const token of tokens) {
    if (frenchSignals.has(token)) fr += 1;
    if (englishSignals.has(token)) en += 1;
  }

  if (/[àâçéèêëîïôùûüÿœ]/i.test(input)) {
    fr += 2;
  }

  const total = fr + en;
  if (total === 0) {
    return { language: "unknown", confidence: "low", scores: { fr, en } };
  }

  const difference = Math.abs(fr - en);
  const language = chooseLanguage(fr, en, difference);
  const confidence = chooseConfidence({ fr, en, difference, tokenCount: tokens.length });

  return { language, confidence, scores: { fr, en } };
}

export function assessEnglishFallbackUrgency(input, options = {}) {
  const normalized = normalize(input);
  const language = options.language ?? classifyLanguage(input).language;
  const previousFailures = options.previousFailures ?? 0;
  const silenceCount = options.silenceCount ?? 0;

  if (emergencyPatterns.some((pattern) => pattern.test(input))) {
    return {
      urgency: "high",
      reason: "possible_emergency_or_safety_language"
    };
  }

  if (confusionPatterns.some((pattern) => pattern.test(input))) {
    return {
      urgency: "high",
      reason: "learner_signaled_confusion_or_requested_english"
    };
  }

  if (previousFailures >= 2 || silenceCount >= 2) {
    return {
      urgency: "medium",
      reason: "learner_may_be_stuck"
    };
  }

  if (language === "en" && hasMetaLearningQuestion(normalized)) {
    return {
      urgency: "medium",
      reason: "english_meta_question"
    };
  }

  if (language === "en") {
    return {
      urgency: "low",
      reason: "learner_spoke_english"
    };
  }

  return {
    urgency: "none",
    reason: "french_or_clear_enough"
  };
}

export function routeResponseLanguage({ spokenLanguage, fallbackUrgency, learnerLevel = "beginner" }) {
  if (fallbackUrgency === "high") return "mostly_english";
  if (fallbackUrgency === "medium") return "bilingual";
  if (spokenLanguage === "en" && learnerLevel === "beginner") return "bilingual";
  if (spokenLanguage === "unknown") return "bilingual";
  return "mostly_french";
}

function scorePhrases(normalized) {
  return {
    fr: frenchPhrases.reduce((score, phrase) => score + (normalized.includes(phrase) ? 3 : 0), 0),
    en: englishPhrases.reduce((score, phrase) => score + (normalized.includes(phrase) ? 3 : 0), 0)
  };
}

function chooseLanguage(fr, en, difference) {
  if (fr > 0 && en > 0 && difference <= 1) return "mixed";
  if (fr > en) return "fr";
  if (en > fr) return "en";
  return "unknown";
}

function chooseConfidence({ fr, en, difference, tokenCount }) {
  const winningScore = Math.max(fr, en);

  if (winningScore >= 5 && difference >= 3) return "high";
  if (winningScore >= 3 && difference >= 2) return "medium";
  if (tokenCount <= 2) return "low";
  if (difference >= 2) return "medium";
  return "low";
}

function hasMetaLearningQuestion(normalized) {
  return [
    "how do i say",
    "what does",
    "how do you say",
    "can you explain",
    "translate"
  ].some((phrase) => normalized.includes(phrase));
}

function normalize(input) {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9'\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

