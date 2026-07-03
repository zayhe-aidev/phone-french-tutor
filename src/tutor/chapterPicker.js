const chapterKeywords = [
  {
    chapterId: "emergencies",
    terms: ["emergency", "ambulance", "police", "hurt", "lost", "aide", "malade", "hopital"]
  },
  {
    chapterId: "travel",
    terms: ["travel", "ticket", "train", "hotel", "station", "airport", "gare", "billet", "reservation"]
  },
  {
    chapterId: "school",
    terms: ["school", "class", "teacher", "homework", "study", "ecole", "cours", "devoirs", "matiere"]
  },
  {
    chapterId: "present-tense",
    terms: ["present", "conjugate", "parler", "avoir", "etre", "verb", "verbs"]
  },
  {
    chapterId: "past-tense",
    terms: ["past", "yesterday", "did", "went", "passe", "mange", "alle"]
  },
  {
    chapterId: "future-tense",
    terms: ["future", "tomorrow", "going to", "will", "vais", "aller"]
  },
  {
    chapterId: "sentence-syntax",
    terms: ["sentence", "syntax", "word order", "negative", "question", "negation"]
  },
  {
    chapterId: "top-2000-words",
    terms: ["word", "vocabulary", "flashcard", "common", "means", "translate"]
  },
  {
    chapterId: "about-myself",
    terms: ["name", "from", "live", "myself", "j'habite", "appelle", "viens"]
  }
];

export function pickChapter(input, curriculum, state = {}) {
  const normalized = input.toLowerCase();
  const emergencyMatch = chapterKeywords
    .find((entry) => entry.chapterId === "emergencies")
    ?.terms.some((term) => normalized.includes(term));

  if (emergencyMatch && curriculum.byId.has("emergencies")) {
    return curriculum.byId.get("emergencies");
  }

  const requested = state.currentChapterId;
  if (requested && curriculum.byId.has(requested)) {
    return curriculum.byId.get(requested);
  }

  const scored = chapterKeywords
    .map((entry) => ({
      chapterId: entry.chapterId,
      score: entry.terms.reduce((score, term) => score + (normalized.includes(term) ? 1 : 0), 0)
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  const selectedId = scored[0]?.chapterId ?? "about-myself";
  return curriculum.byId.get(selectedId) ?? curriculum.chapters[0];
}

