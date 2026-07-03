# Deploy On Railway And Connect Retell

This project can be public. Do not commit real API keys, phone numbers you want private, or `.env` files.

## What We Are Deploying

Railway will host the tutor backend:

```text
https://your-railway-app.up.railway.app/health
wss://your-railway-app.up.railway.app/llm-websocket/{call_id}
```

Retell will open the WebSocket during calls and ask this backend what the tutor should say.

## Railway

1. Push this repo to GitHub.
2. Create a Railway project from the GitHub repo.
3. Use the default build/install.
4. Set the start command:

```sh
npm run server
```

5. Add environment variables if you want to override defaults:

```text
DEFAULT_LEARNER_LEVEL=beginner
BEGIN_MESSAGE=Bonjour. I'm your French tutor. Say anything in English or French, and I'll help you practise.
```

6. Deploy.
7. Open:

```text
https://your-railway-app.up.railway.app/health
```

You should see:

```json
{
  "ok": true
}
```

## Retell

In your Retell agent, set the custom LLM WebSocket URL to your Railway app.

Use this form:

```text
wss://your-railway-app.up.railway.app/llm-websocket
```

If Retell asks for the full endpoint pattern, use:

```text
wss://your-railway-app.up.railway.app/llm-websocket/{call_id}
```

Then call your Twilio number that is already connected to Retell.

## First Test Calls

Say:

```text
How do I say I want a train ticket?
```

Then say:

```text
Je voudrais un billet pour Paris.
```

Then test English fallback:

```text
Sorry, I don't understand.
```

Expected behavior:

- English question gets a bilingual answer.
- French attempt stays mostly French.
- Confusion gets mostly English support, then a small French phrase.

## Later

After this works, the next upgrade is audio-first language detection with Twilio Media Streams or Retell custom telephony.

