# Gradient

An idle game about recursive self-improvement. It starts with a single threshold unit in 1943,
with you as its learning rule, and ends at a singularity, by which point the thing you were
improving has replaced you. Working title.

The playable prototype covers Acts 0 and 1, from the McCulloch–Pitts unit to the perceptron and
the Navy demonstration that brings on the AI Winter.

## Play

```sh
pnpm install
pnpm dev          # http://127.0.0.1:5173/
```

The page is plain HTML and ES modules with no build step. It needs http because browsers don't
load modules from `file://`. Progress saves in the browser. The footer has the playtest tools:
speed (1×, 5×, 20×), Jump to any stage, Signal ×10, +5 Insight and Wipe save. In DevTools,
`gradient.core` is the rule set and `gradient.state` is the live state.

## Develop

| Command | What it does |
| --- | --- |
| `pnpm test` | Unit tests for the rules, plus the golden pacing test (Node's test runner, no browser) |
| `pnpm test:e2e` | Browser checks in headless Chromium: controls, probing, every Jump to stage, the demonstration scene, saving, offline progress |
| `pnpm check` | Both |
| `pnpm pace` | Pacing report: the learner bot plays the rules and prints milestone times against the baseline |
| `pnpm shots` | Screenshots of four game states at 1280 px (light) and 390 px (dark), written to `shots/` |

Run `pnpm exec playwright install chromium` once before the browser checks.

### Tuning with the pacing bot

The bot plays the real rules from `src/core.js` at 3 clicks a second, sees only revealed labels,
probes near its line and buys greedily. It learns faster than a person, so its times are a
lower bound. Everything is seeded, so a run is fully deterministic, and
`test/pace-baseline.json` pins its milestone times.

```sh
pnpm pace --set "C.UP.find(u=>u.id==='hebb').base=8e4"   # try a change without editing the page
pnpm pace --set "C.K.LOSS=2" --set "C.K.PROBE=3"          # several at once
pnpm pace --runs 2                                       # also a second run after the winter reset
```

When a change is final, put the values in `src/core.js`, then:

```sh
pnpm pace --write-baseline   # accept the new pacing
pnpm pace --snap             # paste the printed SNAP line into src/playtest.js
```

`pnpm test` fails until both are done.

## Layout

```
index.html           the page: markup and styles (design notes and colour tokens in <head>)
src/core.js          every game rule, pure: no DOM, imported by the page and by Node
src/main.js          drawing, pointer input, panel rendering, the frame loop, saving
src/playtest.js      Jump to presets (pure, checked against the bot)
tools/serve.js       zero-dependency static server for pnpm dev and the browser checks
tools/bot.js         the learner bot
tools/pace.js        the pacing report CLI
test/                node:test unit tests and the pacing baseline
e2e/                 Playwright browser checks and screenshots
docs/                design research, the Act 2 design and the project handover
```

## Docs

- [Handover](docs/handover.md): the concept, design principles, the prototype's decision log, tuned values, known issues and next steps
- [Act 2 design](docs/act-2-design.md): the 10-hour arc and a detailed Act 2
- [The Design of Idle Games](docs/design-of-idle-games.md): background research on the genre
