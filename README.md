# Cryptid Study Quest

A spaced-repetition study app where your learning habits summon or banish faceless cryptids.

**Try it:** <live URL> (no sign-up, no setup)

## 30-second tour

- **Answer wrong on purpose** — the Stalker grows; answer right and it retreats.
- **Generate cards with AI** — open any deck, type a topic in the AI panel, and cards appear.
- **Add a sample deck** — hit "Add sample deck" on the home screen to load a pre-built set.
- **Turn Sound on** (bottom-right) for the full atmospheric experience.

## How the AI works

Type a topic → request goes to a Cloudflare Worker → Workers AI open model generates questions → returned as 4-choice multiple-choice cards → if the Worker is unavailable, the app falls back to built-in sample decks.

## Built with Kiro

| Resource | What it did |
|---|---|
| [`.kiro/specs/`](.kiro/specs/) | Specs-driven development — features written as specs before code |
| [`.kiro/steering/`](.kiro/steering/) | Steering rules, including the hard no-faces constraint |
| [`.kiro/hooks/`](.kiro/hooks/) | Automated guards that run on save and prompt submission |
| [`docs/KIRO_WRITEUP.md`](docs/KIRO_WRITEUP.md) | Full write-up (placeholder — human fills in) |

## Developer setup

```bash
npm install
npm run dev        # start the app
# Optional: set VITE_AI_WORKER_URL to point at a local Ollama proxy
npm test           # property-based + unit tests
npm run typecheck
npm run check:faces  # enforces the no-faces rule — no eyes, faces, or facial features anywhere
```

## Screenshots

<!-- screenshots: add docs/screenshots/home.png, study.png, results.png -->
<!-- ![Home screen](docs/screenshots/home.png) -->
<!-- ![Study session](docs/screenshots/study.png) -->
<!-- ![Results](docs/screenshots/results.png) -->

## License

MIT
