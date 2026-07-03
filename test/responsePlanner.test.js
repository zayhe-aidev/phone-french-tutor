import assert from "node:assert/strict";
import test from "node:test";
import { loadCourse } from "../src/curriculum/loadCourse.js";
import { planTutorTurn } from "../src/tutor/responsePlanner.js";

test("first turn introduces lesson 1, frame 1", async () => {
  const course = await loadCourse();
  const turn = await planTutorTurn({ input: "bonjour", course, state: {} });

  assert.equal(turn.situation, "new_frame");
  assert.equal(turn.lesson.id, 1);
  assert.match(turn.frame, /Je m'appelle/);
  assert.equal(turn.nextState.frameIndex, 0);
  assert.equal(turn.nextState.attempts, 1);
});

test("a French attempt advances to the next frame", async () => {
  const course = await loadCourse();
  const turn = await planTutorTurn({
    input: "Je m'appelle Marie",
    course,
    state: { lessonIndex: 0, frameIndex: 0, attempts: 1 }
  });

  assert.equal(turn.situation, "advanced");
  assert.equal(turn.nextState.frameIndex, 1);
});

test("confusion keeps the same frame and routes to English", async () => {
  const course = await loadCourse();
  const turn = await planTutorTurn({
    input: "I don't understand",
    course,
    state: { lessonIndex: 0, frameIndex: 0, attempts: 1 }
  });

  assert.equal(turn.responseMode, "mostly_english");
  assert.equal(turn.situation, "retry");
  assert.equal(turn.nextState.frameIndex, 0);
  assert.equal(turn.nextState.attempts, 2);
});

test("gets unstuck after 3 tries even without a clear attempt", async () => {
  const course = await loadCourse();
  const turn = await planTutorTurn({
    input: "hmm",
    course,
    state: { lessonIndex: 0, frameIndex: 0, attempts: 3 }
  });

  assert.equal(turn.situation, "advanced");
  assert.equal(turn.nextState.frameIndex, 1);
});
