// Creates (or updates) the Retell custom-LLM agent for this backend.
//
// Usage:
//   RETELL_API_KEY=... RETELL_LLM_WEBSOCKET_URL=wss://your-app.up.railway.app/llm-websocket \
//     node scripts/create-retell-agent.mjs
//
// Or put both vars in .env (gitignored) and run: npm run create-agent
//
// Retell appends /{call_id} to the websocket URL on each call; the server's
// route already expects that.

import { readFile } from "node:fs/promises";

await loadDotEnv();

const apiKey = process.env.RETELL_API_KEY;
const websocketUrl = process.env.RETELL_LLM_WEBSOCKET_URL;
const voiceId = process.env.RETELL_VOICE_ID ?? "11labs-Adrian";
const agentName = process.env.RETELL_AGENT_NAME ?? "French Tutor (Custom LLM)";

if (!apiKey) fail("RETELL_API_KEY is not set (put it in .env).");
if (!websocketUrl) fail("RETELL_LLM_WEBSOCKET_URL is not set, e.g. wss://your-app.up.railway.app/llm-websocket");
if (!/^wss:\/\//.test(websocketUrl)) fail("RETELL_LLM_WEBSOCKET_URL must start with wss://");

const response = await fetch("https://api.retellai.com/create-agent", {
  method: "POST",
  headers: {
    authorization: `Bearer ${apiKey}`,
    "content-type": "application/json"
  },
  body: JSON.stringify({
    agent_name: agentName,
    voice_id: voiceId,
    language: "multi",
    response_engine: {
      type: "custom-llm",
      llm_websocket_url: websocketUrl
    }
  })
});

const body = await response.json().catch(() => ({}));

if (!response.ok) {
  // "multi" language may not be accepted on all plans/voices; retry without it.
  if (response.status === 400 || response.status === 422) {
    console.warn(`First attempt failed (${response.status}): ${JSON.stringify(body)}`);
    console.warn("Retrying without the language field...");

    const retry = await fetch("https://api.retellai.com/create-agent", {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json"
      },
      body: JSON.stringify({
        agent_name: agentName,
        voice_id: voiceId,
        response_engine: {
          type: "custom-llm",
          llm_websocket_url: websocketUrl
        }
      })
    });

    const retryBody = await retry.json().catch(() => ({}));
    if (!retry.ok) fail(`Retell create-agent failed (${retry.status}): ${JSON.stringify(retryBody)}`);
    report(retryBody);
    process.exit(0);
  }

  fail(`Retell create-agent failed (${response.status}): ${JSON.stringify(body)}`);
}

report(body);

function report(agent) {
  console.log("Agent created successfully.");
  console.log(`  agent_id:  ${agent.agent_id}`);
  console.log(`  name:      ${agent.agent_name}`);
  console.log(`  voice:     ${agent.voice_id}`);
  console.log(`  websocket: ${agent.response_engine?.llm_websocket_url ?? websocketUrl}`);
  console.log("");
  console.log("Next steps:");
  console.log("  1. In Retell dashboard -> Phone Numbers, point your Twilio number at this agent.");
  console.log("  2. Call the number. You should hear the Bonjour greeting from your server.");
}

function fail(message) {
  console.error(`Error: ${message}`);
  process.exit(1);
}

async function loadDotEnv() {
  try {
    const raw = await readFile(new URL("../.env", import.meta.url), "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (match && !(match[1] in process.env)) {
        process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
      }
    }
  } catch {
    // No .env file; rely on real environment variables.
  }
}
