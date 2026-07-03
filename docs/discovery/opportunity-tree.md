# Opportunity Solution Tree (v1)

The only place the 4 signal streams touch. Sources tagged: [F]ounder, [C]ompetitor, [M]arket, [T]ech-enablement.

## Outcome (proposed — founder confirms/overrides)

**A beginner calls, gets understood (or gracefully re-prompted), completes one small lesson that visibly advances, and hangs up knowing what they learned — reliably enough to want to call tomorrow.**

## Opportunities → candidate solutions

### O1. The tutor can't handle real learner speech
Mangled beginner French gets *engaged with* instead of clarified; hesitant speakers get cut off.
- S1 Garbage guard: unknown/low-confidence input → ask to repeat, never improvise [T, C]
- S2 Learner-paced turn-taking: lower interruption sensitivity + responsiveness via agent PATCH [C, T]

### O2. The lesson has no spine
Loops the same question, no progression, dormant KB content never reaches the LLM.
- S3 Lesson engine: step tracker over KB Micro Lessons — target phrase per step, advance on success, move on after 3 attempts [F, C, T]
- S4 Full chapter markdown into the prompt [T]
- S5 End-of-lesson recap from the correction log [C, M]

### O3. Safety overreach
"I need help" / French emergency practice phrases trigger the call-911 override mid-lesson.
- S6 Narrow emergency triggers to real first-person English emergencies [T]

### O4. No reason to call back
Every call starts from zero; no habit loop.
- S7 Returning-caller memory keyed on caller number [C, T]
- S8 Tutor-initiated scheduled calls ("my tutor calls me at 8am") [M]
- S9 SMS recap after each call [M, C]

### O5. The learner can't steer
Chapter locked after first turn; difficulty never adapts.
- S10 Chapter switching on request [F, T]
- S11 Level adaptation: adjust French/English mix + difficulty from performance [C, M, F]

## Convergences (high confidence)
- **Lesson structure/progression** — all four streams point here (F: "lesson is shit", C: every rival's top complaint, M: "90% can't speak" criticism, T: KB already written for it). S3+S4 is the centre of gravity.
- **Don't fight the learner's speech** — F (call quality), C (universal cut-off complaints), T (unused confidence signal). S1+S2.
- **Memory + recap** — C (Langua's loved features) + M (consistency lever). S5, S7, S9.

## Conflicts
- F wants audio-level language ID early; T shows the text-level signal is computed and not even consumed yet. → Defer audio LID until text signals are exploited (F already accepted phase-2 deferral).

## Blind spots (non-founder streams only)
- 911 landmine (T only) — cheap, reputational, do with any batch.
- Tutor-initiated calls (M only) — biggest retention idea, founder hasn't reacted to it yet.
