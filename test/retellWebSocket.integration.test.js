import http from "node:http";
import assert from "node:assert/strict";
import test from "node:test";
import { WebSocket } from "ws";
import { loadCurriculum } from "../src/curriculum/loadCurriculum.js";
import { attachRetellWebSocket } from "../src/retell/retellWebSocket.js";

test("Retell websocket responds to response_required events", async () => {
  const curriculum = await loadCurriculum();
  const server = http.createServer();
  attachRetellWebSocket(server, { curriculum });

  await listen(server);
  const { port } = server.address();
  const client = new WebSocket(`ws://localhost:${port}/llm-websocket/test_call`);

  try {
    const messages = [];
    client.on("message", (data) => {
      messages.push(JSON.parse(data.toString()));
    });

    await onceOpen(client);
    await waitFor(() => messages.some((message) => message.response_type === "response"));

    client.send(JSON.stringify({
      interaction_type: "response_required",
      response_id: 12,
      transcript: [
        { role: "agent", content: "Bonjour." },
        { role: "user", content: "How do I say I want a train ticket?" }
      ]
    }));

    await waitFor(() => messages.some((message) => message.response_id === 12));
    const response = messages.find((message) => message.response_id === 12);

    assert.equal(response.response_type, "response");
    assert.equal(response.content_complete, true);
    assert.equal(response.end_call, false);
    assert.match(response.content, /French|francais|billet/i);
  } finally {
    client.close();
    await close(server);
  }
});

function listen(server) {
  return new Promise((resolve) => server.listen(0, resolve));
}

function close(server) {
  return new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

function onceOpen(client) {
  return new Promise((resolve, reject) => {
    client.once("open", resolve);
    client.once("error", reject);
  });
}

function waitFor(predicate, timeoutMs = 1000) {
  const startedAt = Date.now();

  return new Promise((resolve, reject) => {
    const check = () => {
      if (predicate()) {
        resolve();
        return;
      }

      if (Date.now() - startedAt > timeoutMs) {
        reject(new Error("Timed out waiting for condition."));
        return;
      }

      setTimeout(check, 10);
    };

    check();
  });
}

