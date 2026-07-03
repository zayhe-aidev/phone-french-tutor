import assert from "node:assert/strict";
import test from "node:test";
import { loadCourse } from "../src/curriculum/loadCourse.js";
import { pickLesson, planTutorTurn } from "../src/tutor/responsePlanner.js";

test("first turn starts vocab phase of lesson 1", async () => {
  const course = await loadCourse();
  const turn = await planTutorTurn({ input: "oui", course, state: {} });

  assert.equal(turn.lesson.id, 1);
  assert.equal(turn.phase, "vocab");
  assert.equal(turn.item.fr, "bonjour");
  assert.equal(turn.nextState.attempts, 1);
});

test("caller can pick a lesson on the first turn", async () => {
  const course = await loadCourse();
  assert.equal(pickLesson("lesson two please", course), 1);
  assert.equal(pickLesson("the café one", course), 1);
  assert.equal(pickLesson("oui", course), 0);
});

test("a French attempt advances to the next vocab word", async () => {
  const course = await loadCourse();
  const turn = await planTutorTurn({
    input: "bonjour",
    course,
    state: { lessonIndex: 0, phase: "vocab", itemIndex: 0, attempts: 1 }
  });

  assert.equal(turn.nextState.itemIndex, 1);
});

test("confusion keeps the same item and routes to English", async () => {
  const course = await loadCourse();
  const turn = await planTutorTurn({
    input: "I don't understand",
    course,
    state: { lessonIndex: 0, phase: "vocab", itemIndex: 2, attempts: 1 }
  });

  assert.equal(turn.responseMode, "mostly_english");
  assert.equal(turn.nextState.itemIndex, 2);
  assert.equal(turn.nextState.attempts, 2);
});

test("finishing vocab moves into frames", async () => {
  const course = await loadCourse();
  const lastVocab = course.lessons[0].vocab.length - 1;
  const turn = await planTutorTurn({
    input: "étudiant",
    course,
    state: { lessonIndex: 0, phase: "vocab", itemIndex: lastVocab, attempts: 1 }
  });

  assert.equal(turn.nextState.phase, "frames");
});

test("drills run a turn budget then hand over to chat", async () => {
  const course = await loadCourse();
  const turn = await planTutorTurn({
    input: "je voudrais un café",
    course,
    state: { lessonIndex: 0, phase: "drills", turnsInPhase: 99 }
  });

  assert.equal(turn.phase, "chat");
});

test("recap is one turn then done", async () => {
  const course = await loadCourse();
  const turn = await planTutorTurn({
    input: "merci",
    course,
    state: { lessonIndex: 0, phase: "recap" }
  });

  assert.equal(turn.phase, "recap");
  assert.equal(turn.nextState.phase, "done");
});
