# Phone French Tutor

Early planning repo for a Retell + Twilio phone tutor that helps English speakers learn French by voice.

Start here:

- [Product brief](docs/product-brief.md)
- [Architecture](docs/architecture.md)
- [Language routing](docs/language-routing.md)
- [Tutor backend](docs/backend.md)
- [Railway + Retell deployment](docs/deploy-railway-retell.md)
- [Retell + Twilio reference](docs/reference/retell-twilio.md)
- [Curriculum and KB index](kb/README.md)

Core intent:

- Let the learner speak either English or French.
- Prioritize French in tutor replies, with graceful English support when the learner needs it.
- Use short, friendly, question-heavy turns so the learner speaks more than the bot.
- Organize tutor knowledge into topic chapters and practice/glossary chapters.


Try the tutor brain locally:

```sh
npm run demo -- "How do I say I want a train ticket?"
```

Run the backend:

```sh
npm run server
```

Tutor replies run on a deterministic template engine out of the box. To switch on
natural LLM replies, set `OPENAI_API_KEY` (see `.env.example`) — no code change
needed. If the LLM call fails mid-call, it falls back to templates automatically.

Retell WebSocket endpoint:

```text
wss://your-domain/llm-websocket/{call_id}
```