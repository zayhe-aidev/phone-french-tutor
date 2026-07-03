import assert from "node:assert/strict";
import test from "node:test";
import {
  latestUserUtterance,
  parseCallId
} from "../src/retell/retellWebSocket.js";

test("parses Retell call id from websocket URL", () => {
  assert.equal(parseCallId("/llm-websocket/call_123"), "call_123");
  assert.equal(parseCallId("/llm-websocket//call_123"), "call_123");
});

test("reads the latest user utterance from Retell transcript", () => {
  const transcript = [
    { role: "agent", content: "Bonjour." },
    { role: "user", content: "How do I say I want a ticket?" },
    { role: "agent", content: "Try je voudrais." },
    { role: "user", content: "Je voudrais un billet." }
  ];

  assert.equal(latestUserUtterance(transcript), "Je voudrais un billet.");
});

