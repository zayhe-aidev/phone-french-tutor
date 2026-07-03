# Signal Source: Codebase (Tech Enablement)

What the repo + live config make cheap, what's half-built, what's dangerous. All verified against actual code/API, 2026-07-03.

## Facts found

- KB chapters contain real lesson structure — Micro Lessons with teach/practice steps, level variants, tutor notes ([kb/topics/about-myself.md](../../kb/topics/about-myself.md)) — **but the parser drops all of it**; only 4 flat lists reach the LLM ([loadCurriculum.js:39-54](../../src/curriculum/loadCurriculum.js#L39-L54), [promptBuilder.js:44-50](../../src/tutor/promptBuilder.js#L44-L50)).
- Language classifier computes a **confidence score nothing consumes** ([languageRouter.js:66-97](../../src/tutor/languageRouter.js#L66-L97)) — garbage ASR gets engaged with instead of re-prompted.
- Chapter choice is **sticky forever** once set ([chapterPicker.js:50-53](../../src/tutor/chapterPicker.js#L50-L53)) — caller can never switch topics.
- Emergency regex matches "i need help", "help me", "police", and the French curriculum phrases learners are *supposed to practise* ([languageRouter.js:54-64](../../src/tutor/languageRouter.js#L54-L64)) → triggers the stop-lesson/call-911 override during normal lessons.
- No lesson-progress state exists; per-call state has no step/attempt tracking ([responsePlanner.js](../../src/tutor/responsePlanner.js)).
- No cross-call memory, but Retell's `call_details` event already carries the caller's number into state ([retellWebSocket.js:87-92](../../src/retell/retellWebSocket.js#L87-L92)).
- Live agent config (verified via API): language `multi`, STT `accurate`, custom voice set — but `responsiveness` / `interruption_sensitivity` at defaults, tuned for business calls, not hesitant learners. One PATCH call to change.
- Outbound calling + number reassignment via Retell API proven working this week.
- Template fallback engine keeps calls alive when the LLM fails — resilience already done.
- Audio language-ID seam documented for later ([backend.md](../backend.md)).

## Ideas (cheapest first)

1. **Feed the whole chapter markdown to the LLM** — chapters are ~1–2KB; one prompt change unlocks all the dormant lesson content.
2. **Garbage guard** — consume the already-computed confidence: unknown/low → "pardon, répète?" instead of engaging.
3. **Narrow emergency triggers** — regex-only change; removes the 911-during-lesson landmine.
4. **Turn-taking tune** — single API PATCH (responsiveness, interruption sensitivity, reminder delay).
5. **Chapter switching** — small change to picker precedence.
6. **Lesson step tracker** — state machine over the Micro Lessons the KB already contains: current step, attempts, advance on success, recap when done. The KB was *written* for this; nothing consumes it yet.
7. **Returning-caller memory** — key stored state by the caller number already arriving in `call_details`.
8. **Tutor-initiated calls** — outbound API already proven; scheduling is the only new piece.
