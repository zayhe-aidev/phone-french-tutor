# Language Routing

## Purpose

The tutor needs to decide two different things:

1. What language is the learner speaking right now?
2. How urgently should the bot respond in English?

These are related, but not the same.

## Signal 1: Spoken Language

Possible values:

- `fr`
- `en`
- `mixed`
- `unknown`

Recommended confidence bands:

- `high`: safe to route normally
- `medium`: use simple language and gather more evidence
- `low`: ask a short clarifying question

Audio model candidates to evaluate:

- Hugging Face `facebook/mms-lid-126`
- Hugging Face `speechbrain/lang-id-voxlingua107-ecapa`
- OpenAI Whisper-style detection as a baseline, if using an ASR path that exposes language probabilities

Text fallback candidates:

- fastText language identification
- compact transformer language classifier
- simple heuristic fallback for short utterances like "yes", "non", "bonjour", "help"

## Signal 2: English Fallback Urgency

Possible values:

- `none`: stay in French
- `low`: mostly French, tiny English gloss
- `medium`: bilingual response
- `high`: respond mainly in English, then reintroduce French gently

High urgency triggers:

- Learner says they do not understand: "I don't understand", "what does that mean?", "je ne comprends pas".
- Learner asks for English: "say it in English", "translate that".
- Emergency content appears outside a lesson roleplay: "I need help", "I'm hurt", "call police".
- Learner repeats failed attempts several times.
- User silence or confusion follows a French-only prompt.

## Routing Matrix

| Spoken language | Fallback urgency | Bot response |
| --- | --- | --- |
| French | none/low | Respond mostly in French; correct lightly |
| French | medium | Praise French attempt; explain one thing in English |
| French | high | Use English to stabilize, then give one French phrase |
| English | none/low | Give the French version and ask learner to repeat/use it |
| English | medium | Explain in English, then prompt in French |
| English | high | Respond in English first; avoid forcing production |
| mixed | any | Mirror the learner's strongest language, then guide toward French |
| unknown | any | Ask a short clarifying question |

## Example Policies

English learner asking for a phrase:

```text
User: How do I say I am from London?
Bot: In French: "Je viens de Londres." Try it with me: Je viens de Londres. Where are you from?
```

French attempt with a small error:

```text
User: Je suis aller a Paris.
Bot: Good sentence. Small fix: "Je suis alle a Paris" if you are male, or "allee" if you are female. Try: "Je suis alle a Paris en train."
```

Confused learner:

```text
User: Sorry, I don't understand.
Bot: No problem. In English: I asked where you live. In French, you can answer: "J'habite a..." Your turn: "J'habite a..."
```

