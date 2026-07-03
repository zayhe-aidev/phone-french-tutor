# Tutor Backend

This is the first implementation layer. It does not talk to Retell yet. It gives us a small, testable tutor brain that Retell can call later.

## What It Does

- Loads Markdown curriculum chapters from `kb/`.
- Detects whether the learner text looks English, French, mixed, or unknown.
- Separately decides English fallback urgency.
- Picks the best chapter for the turn.
- Produces a short tutor-style response.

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

## Retell Adapter Later

The future Retell custom LLM WebSocket adapter should call `planTutorTurn()` for each user turn, then translate the result into the response shape Retell expects.

Keep the tutor logic separate from the Retell adapter so we can test it without making phone calls.

