import assert from "node:assert/strict";
import test from "node:test";
import { loadCurriculum } from "../src/curriculum/loadCurriculum.js";
import { planTutorTurn } from "../src/tutor/responsePlanner.js";

test("plans a short bilingual turn for an English learning question", async () => {
  const curriculum = await loadCurriculum();
  const turn = await planTutorTurn({
    input: "How do I say I want a train ticket?",
    curriculum,
    state: { learnerLevel: "beginner" }
  });

  assert.equal(turn.spokenLanguage, "en");
  assert.equal(turn.responseMode, "bilingual");
  assert.equal(turn.chapter.id, "travel");
  assert.match(turn.response, /In French|French/);
});

test("uses emergency chapter and English fallback for possible emergency language", async () => {
  const curriculum = await loadCurriculum();
  const turn = await planTutorTurn({
    input: "I need help, call the police",
    curriculum,
    state: {
      learnerLevel: "beginner",
      currentChapterId: "travel"
    }
  });

  assert.equal(turn.englishFallbackUrgency, "high");
  assert.equal(turn.responseMode, "mostly_english");
  assert.equal(turn.chapter.id, "emergencies");
});

