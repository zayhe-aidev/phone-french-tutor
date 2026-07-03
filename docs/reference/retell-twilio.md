# Retell + Twilio Reference

Last reviewed: 2026-07-03.

This file keeps the implementation references in one place. Re-check docs before coding anything account-specific because Retell and Twilio settings can change.

## Retell

### Twilio Integration

Source: https://docs.retellai.com/deploy/twilio

Useful facts:

- Retell supports connecting Twilio numbers using Twilio Elastic SIP Trunking.
- The documented setup includes creating an Elastic SIP trunk in Twilio, assigning phone numbers, adding Retell origination/termination SIP URIs, configuring SIP ACL credentials, and importing numbers into Retell.
- This is the standard Retell-managed path when the phone number already lives in Twilio.

Why it matters:

- This is probably the cleanest way to route normal learner calls from a Twilio number into a Retell agent.
- It may not expose raw audio to your app before Retell transcription. Validate this before relying on it for audio-first language detection.

### Custom Telephony

Source: https://docs.retellai.com/deploy/custom-telephony

Useful facts:

- Retell supports custom telephony by having your backend register a call with Retell and then connect telephony audio to the returned WebSocket URL.
- Retell's `register-call` flow returns `call_id`, `access_token`, and `call_status`.

Why it matters:

- This may be the route if you need more control over call setup, audio streaming, or Twilio integration than the standard Retell/Twilio import gives you.

### Inbound Call Webhook

Source: https://docs.retellai.com/features/inbound-call-webhook

Useful facts:

- Retell can call your server on inbound calls before connecting to an agent.
- The webhook can select the agent dynamically and inject dynamic variables.

Why it matters:

- Use this for per-learner routing, level selection, chosen curriculum, or placing a returning learner into the right chapter.

### Custom LLM WebSocket

Sources:

- https://docs.retellai.com/integrate-llm/setup-websocket-server
- https://docs.retellai.com/api-references/llm-websocket

Useful facts:

- Retell custom LLM integration uses a WebSocket server you host.
- Retell sends interaction events and expects response events back.
- A custom LLM server can control response content, interruption behavior, tool calls, and call-level logic.

Why it matters:

- This is the best place for tutor policy: language routing, chapter lookup, corrections, and response brevity.
- It can support transcript-level language detection quickly, even if audio-first language detection requires extra work.

### Multilingual Agents

Source: https://docs.retellai.com/agent/multilingual

Useful facts:

- Retell supports multilingual agents.
- The docs warn that multilingual agents can have higher latency than single-language agents.
- Retell recommends explicit language instructions in prompts and switching the `response_language` using custom LLM or call update APIs when needed.

Why it matters:

- Multilingual setup alone is not enough for this product. You still need your own language-routing policy and English fallback logic.

### Knowledge Base

Source: https://docs.retellai.com/build/knowledge-base

Useful facts:

- Retell supports knowledge bases for grounding agent answers.
- KB material can come from documents and URLs.

Why it matters:

- The curriculum Markdown chapters in `kb/` can become source material for Retell KB or a custom retrieval layer.

### Dynamic Variables

Source: https://docs.retellai.com/build/dynamic-variables

Useful facts:

- Retell supports dynamic variables that can be used in prompts and runtime call context.

Why it matters:

- Good variables for this tutor: learner name, level, current chapter, target language mix, and last session summary.

### Agent Transfer

Source: https://docs.retellai.com/build/single-multi-prompt/transfer-agent

Useful facts:

- Retell can transfer between agents.

Why it matters:

- Possible later architecture: separate agents for "conversation tutor", "grammar drill", "flashcards", and "emergency roleplay".
- For v1, prefer one tutor agent plus chapter routing unless agent transfer proves useful.

## Twilio

### Voice Media Streams

Sources:

- https://www.twilio.com/docs/voice/media-streams
- https://www.twilio.com/docs/voice/twiml/stream

Useful facts:

- Twilio Media Streams can stream live call audio to your WebSocket server.
- Twilio supports unidirectional streams using `<Start><Stream>` and bidirectional streams using `<Connect><Stream>`.
- Streams send WebSocket messages that include audio payloads and call metadata.

Why it matters:

- This is the strongest candidate for the "language detection before transcript processing" requirement.
- A sidecar service could run speech language identification over early audio chunks and pass the result into tutor call state.

Open validation question:

- Can Twilio Media Streams run in the exact same call path as Retell's Twilio SIP trunk import without disrupting Retell? If not, compare custom telephony vs Retell Twilio import.

## Hugging Face / Speech Language ID Candidates

### `facebook/mms-lid-126`

Source: https://huggingface.co/facebook/mms-lid-126

Why to evaluate:

- Designed for spoken language identification across many languages.
- French and English should be covered.

### `speechbrain/lang-id-voxlingua107-ecapa`

Source: https://huggingface.co/speechbrain/lang-id-voxlingua107-ecapa

Why to evaluate:

- Popular SpeechBrain spoken language identification model.
- Could be a local or hosted inference candidate.

Evaluation checklist:

- Latency on 1-3 seconds of phone-quality audio.
- Accuracy for English vs French.
- Behavior on short words, silence, names, numbers, and mixed utterances.
- Deployment complexity on the chosen server.
- Whether inference can run cheaply enough per call.

## Architecture Recommendation

Prototype order:

1. Build Retell + Twilio call flow using the documented Retell Twilio integration.
2. Add custom LLM WebSocket for curriculum control and transcript-level language routing.
3. Add Markdown KB retrieval from `kb/`.
4. Evaluate Twilio Media Streams or custom telephony for audio-first language ID.
5. Add Hugging Face speech language-ID sidecar if raw audio access is confirmed.

## Risks

- Audio-first language detection may require a more custom telephony path.
- Multilingual ASR may mis-transcribe short learner utterances.
- Phone audio quality can reduce language-ID accuracy.
- Too much English can weaken immersion; too little English can make beginners quit.
- KB chapters need to be written as teaching material, not encyclopedia entries.

