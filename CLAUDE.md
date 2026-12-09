# Gradient

Idle game about recursive self-improvement. TypeScript run without a build step (Node strips
types; tools/serve.ts strips them for the browser), pnpm. `pnpm build` emits dist/ for hosting.
Read docs/handover.md for the design principles and the prototype's decision log before
changing gameplay: each tuned value and rule there has a playtest reason.
The game runs in phases with no reset (`State.phase`): `lab` (Acts 0–1), `winter` (random
hidden units bought with Insight, research), `spring` (backprop; Act 2's first chapter: you design networks,
prove them on held-out test points, and earn Insight from proofs and citations; a research list of
training techniques, and graduate students who sweep the learning rate and rule out bands of it). The first
prestige is planned for the ending, about 10 hours in (docs/act-2-design.md).

## Commands

- `pnpm check`: type check, unit tests, golden pacing test and browser checks (on the sources and on
  the built page). Run before every commit.
- `pnpm test:dist`: the browser checks against the built page. Run after touching the build or imports.
- `pnpm test`: fast, Node only. `pnpm test:e2e`: headless Chromium.
- `pnpm pace [--set "<js with core as C>"] [--snap] [--write-baseline]`: pacing report.
- `pnpm tune [--from <stage>] '<[[id, minute], …]>'`: prices one-time upgrades so the bot buys each at a target minute from a Jump to stage (the spring by default; `and` for the lab, `winter`). The economy compounds; see "The idle engine" in docs/act-2-design.md.
- `pnpm metrics [--set ...]`: how each part plays as an idle game, by the bot: waits between purchases, income growth, what each purchase does. Compare a change against the spring's figures.
- `pnpm shots`: screenshots to shots/. Look at them after any visual change.
- `pnpm dev`: serve on http://127.0.0.1:5173/.

## Rules of the codebase

- `src/core.ts` holds every game rule and must stay pure (no window, document, timers or
  Date.now). The bot, the unit tests and the page all run it; that's what makes pacing testable.
- Economy changes: try them with `pnpm pace --set ...` first, then put the values into
  src/core.ts, then `pnpm pace --write-baseline` and paste `pnpm pace --snap` output into
  src/playtest.ts. Say in the commit how the milestone times moved.
- The save key `gradient-proto-v13` and the state field `v: 13` (src/main.ts, src/core.ts
  `State` and `fresh()`) go up together whenever the state shape changes.
- TypeScript: erasable syntax only (no enum, namespace or parameter properties; `tsc` enforces
  it), import local files with their `.ts` extension, and `import type` for types.
- Every work-in-progress build keeps the playtest tools: speed, Jump to, add resources.
- Keep the look: the palette and type are defined in index.html's design comment and tokens.
- Dependencies: pnpm only. pnpm-workspace.yaml enforces a 24-hour minimum release age,
  `trustPolicy: no-downgrade` and no install scripts. Pin exact versions. CI actions are pinned
  to commit SHAs.
- Structural design decisions (the Act 2 design's open questions) are Lucas's: offer
  alternatives side by side with a recommendation rather than building one unasked.
