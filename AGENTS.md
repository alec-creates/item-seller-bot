# item-seller-bot

Notes for anyone (or any tool) editing this project. The bot's prompt lives in
`bot/instructions.md`.

## Commands

```bash
npm run check:all   # type-check the bot and the phone UI
npm run web:build   # build the phone UI
npm run phone       # start the bot backend and the phone UI
```

Use Node 22+.

## Layout

- `bot/instructions.md` is the always-on prompt. Keep it short.
- `bot/tools/<name>.ts` is one tool per file. The filename is the tool name.
- `bot/lib/` is shared code (fees, comps, shipping, store, marketplace adapters).
- `evals/` holds the evals (`evals/evals.config.ts` is required).
- `web/` is the phone UI (React + Hono, installable as a PWA).

## Rules

- Keep formatting, classification and reply writing in the prompt and skills.
  Host code owns auth, idempotency and side-effect gates.
- Credentials go in a local `.env` file, never in chat or in git.
