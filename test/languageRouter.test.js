import assert from "node:assert/strict";
import test from "node:test";
import {
  assessEnglishFallbackUrgency,
  classifyLanguage,
  routeResponseLanguage
} from "../src/tutor/languageRouter.js";

test("classifies a French learner attempt", () => {
  const result = classifyLanguage("Je voudrais un billet pour Paris");

  assert.equal(result.language, "fr");
  assert.ok(["medium", "high"].includes(result.confidence));
});

test("classifies an English learning question", () => {
  const result = classifyLanguage("How do I say I am from London?");

  assert.equal(result.language, "en");
});

test("detects explicit confusion as high English fallback urgency", () => {
  const result = assessEnglishFallbackUrgency("Sorry, I don't understand");

  assert.equal(result.urgency, "high");
});

test("routes high urgency turns mostly to English", () => {
  const mode = routeResponseLanguage({
    spokenLanguage: "fr",
    fallbackUrgency: "high",
    learnerLevel: "beginner"
  });

  assert.equal(mode, "mostly_english");
});

