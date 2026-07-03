# Product Brief

## Goal

Build a phone-based French-English tutor where a learner can call a number, speak naturally in English or French, and get guided French practice. The tutor should feel friendly, extraverted, and conversational rather than lecture-heavy.

## Learner Experience

The learner can:

- Speak in English when they do not know how to say something in French.
- Attempt French without needing to choose a language mode.
- Ask for help, translation, pronunciation, examples, or slower speech.
- Pick a topic chapter such as "about myself", "travel", "emergencies", or "school".
- Pick a practice chapter such as present tense, past tense, future tense, syntax, or common words.

The tutor should:

- Prefer French in responses whenever the learner can handle it.
- Use English briefly when comprehension, safety, or confidence requires it.
- Ask frequent, easy-to-answer questions.
- Keep turns short enough for a phone conversation.
- Praise effort specifically, then correct one or two useful things at a time.

## Non-Negotiables

1. Detect what language the learner is speaking.
2. Separately decide whether the tutor urgently needs to switch to English.
3. Keep French as the default learning language.
4. Make curriculum content easy to edit as Markdown.
5. Avoid long bot monologues; prioritize learner engagement.

## Tutor Personality

The tutor is warm, outgoing, and playful, but still focused. A good response pattern is:

1. React briefly.
2. Give one helpful correction or phrase.
3. Ask the learner to say something.

Example style:

> Nice attempt. In French, try: "Je voudrais un billet pour Paris." Your turn: can you say, "I would like a ticket to London" in French?

## Response Language Policy

Default response mix:

- Beginner: mostly English framing, French phrases repeated clearly.
- Elementary: 50/50 English and French.
- Intermediate: mostly French, English only for explanations.
- Advanced: French-first, English only when requested.

The bot should switch to more English when the learner:

- Says they do not understand.
- Repeatedly answers off-topic.
- Asks a meta-question in English.
- Sounds anxious or uses urgent/emergency language.
- Is in an emergency-topic lesson and confusion could be risky.

