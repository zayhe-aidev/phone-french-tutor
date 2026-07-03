# Tutor Backend

A small, testable tutor brain plus the Retell custom-LLM adapter that calls it. Retell sends each user turn to this server; the server decides what Margot says and streams it back. The curriculum lives here in `kb/` and is never duplicated into Retell.

## What It Does

- Loads Markdown curriculum chapters from `kb/`.
- Detects whether the learner text looks English, French, mixed, or unknown.
- Separately decides English fallback urgency.
- Picks the best chapter for the turn.
- Produces a short tutor-style response.

## Two Response Engines

`planTutorTurn()` computes the language signals + chapter, then produces the spoken reply one of two ways:

- **LLM (OpenAI)** — used when `OPENAI_API_KEY` is set. `promptBuilder.js` turns the persona, the chosen chapter's KB content, and the turn's language signals into a system prompt; `llmClient.js` calls OpenAI and returns a natural, question-heavy reply. `responseSource` is `"llm"`.
- **Template fallback** — used when no key is set, or if the LLM call errors/times out. Deterministic, offline, and keeps a live call from going silent. `responseSource` is `"template"`.

Flipping between them needs no code change — just set or unset `OPENAI_API_KEY` (see `.env.example`). Default model is `gpt-4o-mini`; override with `OPENAI_MODEL`.

## Run A Demo

```sh
npm run demo -- "How do I say I want a train ticket?"
```

## Run The Local HTTP Server

```sh
npm run server
```

Endpoints:

- `GET /health`
- `GET /chapters`
- `POST /turn`

Example `POST /turn` body:

```json
{
  "input": "Sorry, I don't understand",
  "state": {
    "learnerLevel": "beginner",
    "currentChapterId": "about-myself"
  }
}
```

## Retell Adapter

`src/retell/retellWebSocket.js` is the Retell custom-LLM WebSocket adapter. It calls `planTutorTurn()` for each `response_required` event, passes the running transcript as conversation history, and translates the result into Retell's response shape. Point your Retell agent's custom-LLM URL at:

```text
wss://your-domain/llm-websocket/{call_id}
```

Tutor logic stays separate from the adapter, so it's fully testable without making phone calls.

## Phase 2 — Audio-Level Language ID

The current language detection is text-level (on the transcript). The planned upgrade is a pre-transcript audio detector fed by a parallel Twilio Media Stream (e.g. a VoxLingua107 / SpeechBrain model on Hugging Face).

Seam for it: `classifyLanguage()` in `languageRouter.js` is the single source of the spoken-language signal. Phase 2 adds an `audioLanguage` + confidence input to `planTutorTurn()` and lets it override or corroborate the text-level guess before `routeResponseLanguage()` runs. Nothing else needs to change.

