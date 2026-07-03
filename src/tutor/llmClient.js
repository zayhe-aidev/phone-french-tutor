// Thin OpenAI Chat Completions client for the tutor.
//
// The whole file is env-gated: if OPENAI_API_KEY is not set, isLlmConfigured()
// returns false and the response planner falls back to the deterministic
// template engine. Drop a key in and the tutor starts speaking via the LLM with
// no code change.

const DEFAULT_MODEL = "gpt-4o-mini";
const DEFAULT_BASE_URL = "https://api.openai.com/v1";

export function isLlmConfigured() {
  return Boolean(process.env.OPENAI_API_KEY);
}

export function llmModel() {
  return process.env.OPENAI_MODEL ?? DEFAULT_MODEL;
}

export async function generateTutorReply({ system, messages, signal }) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not set.");
  }

  const baseUrl = (process.env.OPENAI_BASE_URL ?? DEFAULT_BASE_URL).replace(/\/$/, "");
  const timeoutMs = Number(process.env.OPENAI_TIMEOUT_MS ?? 8000);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: llmModel(),
        temperature: Number(process.env.OPENAI_TEMPERATURE ?? 0.6),
        max_tokens: Number(process.env.OPENAI_MAX_TOKENS ?? 160),
        messages: [{ role: "system", content: system }, ...messages]
      }),
      signal: signal ?? controller.signal
    });

    if (!response.ok) {
      const detail = await safeText(response);
      throw new Error(`OpenAI request failed (${response.status}): ${detail}`);
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;

    if (typeof content !== "string" || !content.trim()) {
      throw new Error("OpenAI returned an empty completion.");
    }

    return content.trim();
  } finally {
    clearTimeout(timeout);
  }
}

async function safeText(response) {
  try {
    return (await response.text()).slice(0, 500);
  } catch {
    return "<no body>";
  }
}
