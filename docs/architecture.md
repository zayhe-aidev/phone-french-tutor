# Architecture

## Working Shape

The likely production setup is:

```text
Learner phone call
  -> Twilio phone number
  -> Retell voice agent / call session
  -> custom LLM server for tutoring policy and KB lookup
  -> Markdown curriculum knowledge base
  -> Retell voice response
```

For true audio-first language detection, add an audio sidecar:

```text
Learner phone call
  -> Twilio Media Stream WebSocket
  -> speech language-ID model
  -> language + confidence signal
  -> tutor policy context
```

## Key Decision

There are two language-detection layers with different tradeoffs:

| Layer | What it sees | Pros | Cons |
| --- | --- | --- | --- |
| Audio language ID | Raw audio chunks | Closest to "before transcript processing"; can run before/alongside ASR | Requires access to audio stream and extra infrastructure |
| Text language ID | Partial transcript | Easier to implement with Retell custom LLM events | Happens after ASR, so it depends on transcription quality |

Best practical design:

1. Use audio language ID if Twilio Media Streams can be run alongside the Retell call path.
2. Still run text-level language detection on partial transcripts as a fallback and sanity check.
3. Store both as call-state signals: `spoken_language`, `spoken_language_confidence`, and `english_fallback_urgency`.

## Runtime State

Maintain per-call state:

- `current_topic_chapter`
- `current_practice_chapter`
- `learner_level`
- `spoken_language`
- `spoken_language_confidence`
- `english_fallback_urgency`
- `recent_errors`
- `target_phrase`
- `last_correction`

## Tutor Turn Policy

Every assistant turn should choose:

1. Which chapter content is relevant?
2. What language did the user speak?
3. How much English support is needed?
4. What is the smallest useful teaching point?
5. What question gets the learner speaking again?

Recommended response shape:

```text
acknowledge -> model phrase -> micro correction -> learner prompt
```

## Knowledge Base Layout

```text
kb/
  README.md
  topics/
    about-myself.md
    travel.md
    emergencies.md
    school.md
  practice/
    present-tense.md
    past-tense.md
    future-tense.md
    sentence-syntax.md
    top-2000-words.md
```

## Implementation Notes

- Retell handles phone voice agent orchestration.
- Twilio handles phone numbers and optional raw audio streams.
- The custom LLM server is where tutoring logic, curriculum retrieval, and language policy should live.
- Keep Markdown chapters small enough for retrieval and easy editing.
- For a first prototype, transcript-level language detection is acceptable; for the design you described, audio-level language detection should be evaluated early.

