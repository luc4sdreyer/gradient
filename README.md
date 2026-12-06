# Gradient

An idle game about recursive self-improvement. It starts with a single threshold unit in 1943,
with you as its learning rule, and ends at a singularity, by which point the thing you were
improving has replaced you. Working title.

The playable prototype covers Acts 0 and 1, from the McCulloch–Pitts unit to the perceptron, Navy
reviews, Hype and the Widrow–Hoff rule, and the Navy demonstration; then the AI Winter: no
machines and no money. Nobody can train a hidden layer, so you buy units wired at random and the
output learns to weigh them, for Insight; the research that improves them ends with
backpropagation learning XOR on screen; then Act 2's first chapter, the spring of 1986–1990: you
design networks (units, a second layer, the learning rate, more data), backprop trains them, and
each one is proved on held-out test points for Insight. Research adds momentum, early stopping,
pruning and online updates, and graduate students sweep the learning rate and rule out the rates
that look wrong.

## Play

```sh
pnpm install
pnpm dev          # http://127.0.0.1:5173/
```

The page is TypeScript with no build step in development: `pnpm dev` strips the types as it
serves each file, keeping every line and column in place, so DevTools stack traces point at the
source. It needs http because browsers don't load modules from `file://`. `pnpm build` writes
plain JavaScript to `dist/` for static hosting.

Progress saves in the browser. The footer has the playtest tools: speed (1×, 5×, 20×), Jump to
any stage, Signal ×10, Hype +5, Insight ×10 and Wipe save. In DevTools, `gradient.core` is the rule set and
`gradient.state` is the live state.

## Develop

| Command | What it does |
| --- | --- |
| `pnpm typecheck` | `tsc` over the page (browser types) and over tools, tests and checks (Node types) |
| `pnpm test` | Unit tests for the rules, plus the golden pacing test (Node's test runner, no browser) |
| `pnpm test:e2e` | Browser checks in headless Chromium: controls, probing, every Jump to stage, the demonstration scene, saving, offline progress |
| `pnpm check` | Type check, unit tests and browser checks |
| `pnpm build` | The page as JavaScript in `dist/` |
| `pnpm test:dist` | Build, then run the browser checks against `dist/` |
| `pnpm pace` | Pacing report: the learner bot plays the rules and prints milestone times against the baseline |
| `pnpm shots` | Screenshots of the main game states, from Act 0 to the spring, at 1280 px (light) and 390 px (dark), written to `shots/` |

Run `pnpm exec playwright install chromium` once before the browser checks.

### Tuning with the pacing bot

The bot plays the real rules from `src/core.ts` at 3 clicks a second, sees only revealed labels,
probes near its line and buys greedily. In the winter it buys random units for the problem in
hand until it is solved; in the spring it builds a network it knows works, and it stops when the
last spring problem is proved. It learns faster than a person, so its times are a lower bound. Everything is seeded, so a run is fully deterministic, and
`test/pace-baseline.json` pins its milestone times.

```sh
pnpm pace --set "C.UP.find(u=>u.id==='hebb').base=8e4"   # try a change without editing the page
pnpm pace --set "C.K.LOSS=2" --set "C.K.PROBE=3"          # several at once
```

When a change is final, put the values in `src/core.ts`, then:

```sh
pnpm pace --write-baseline   # accept the new pacing
pnpm pace --snap             # paste the printed SNAP line into src/playtest.ts
```

`pnpm test` fails until both are done.

## Layout

```
index.html           the page: markup and styles (design notes and colour tokens in <head>)
src/core.ts          every game rule and the State type, pure: no DOM, imported by the page and by Node
src/main.ts          drawing, pointer input, panel rendering, the frame loop, saving
src/playtest.ts      Jump to presets (pure, checked against the bot)
src/globals.d.ts     the window globals: the playtest handle and the claude.ai artifact hooks
tools/serve.ts       zero-dependency static server that strips types, for pnpm dev and the checks
tools/build.ts       pnpm build
tools/bot.ts         the learner bot
tools/pace.ts        the pacing report CLI
test/                node:test unit tests and the pacing baseline
e2e/                 Playwright browser checks and screenshots
docs/                design research, the Act 2 design and the project handover
```

## Docs

- [Handover](docs/handover.md): the concept, design principles, the prototype's decision log, tuned values, known issues and next steps
- [Act 2 design](docs/act-2-design.md): the 10-hour arc and a detailed Act 2
- [The Design of Idle Games](docs/design-of-idle-games.md): background research on the genre
