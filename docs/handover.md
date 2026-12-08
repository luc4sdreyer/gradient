# Gradient: handover for Claude Code

Dec 6, 2026 · @Lucas Dreyer

## What this is

This doc carries everything about the Gradient project that is not already in the three downloaded files: the original concept, why the prototype is the way it is, its tuned numbers, the test tools, known problems and the next steps. Read the three files for their own content; this one explains how they fit together and what to do next.

| File | What it is | Status |
| --- | --- | --- |
| The Design of Idle Games | Research on idle-game design: the core maths, prestige, unfolding, automation, offline progress, the genre in 2025–26, a design checklist | Reference; stable |
| Gradient prototype (index.html) | Playable single-file prototype of Acts 0 and 1, vanilla JavaScript, no build step | Working draft; its prestige structure is now out of date (see Known issues) |
| Gradient: Act 2 design | Design for the whole 10-hour arc and a detailed Act 2 (backprop to ImageNet), with alternatives and open questions | The current design direction |

**Gradient** is a working title. The game is an idle/incremental game about recursive self-improvement (RSI): it starts with a single threshold unit in 1943 and ends at a singularity, and the player is gradually replaced by the thing they are improving.

## Vision and design principles

These principles came out of Lucas's playtest feedback on the prototype. Treat them as settled unless he reopens them.

**Reference games.** Lucas's favourites are Realm Grinder, Antimatter Dimensions, Universal Paperclips and Swarm Simulator. Paperclips is the model for the overall shape; Antimatter Dimensions for layered automation.

**Principles:**

1. **The player is what gets automated.** Each new automation is the AI taking over a job the player was doing. It should arrive just after that job has become tedious: Hebb taking over after Drift is the example Lucas said "feels really good".
2. **Start at the smallest scale.** A single McCulloch–Pitts unit in 1943, with the player as its learning rule.
3. **Problems (datasets) are the main progression.** A new one must feel earned, never handed over in seconds.
4. **Problems should need understanding, not just clicks.** Hidden labels, probing and streaks exist so the player has to work out where the boundary is.
5. **Progress comes from Fire and purchases.** Nothing advances on its own; the player fires samples and buys the next problem.
6. **Scenes, not traps.** When something cannot be fixed (XOR on a single layer), present it as a scene the player watches: the interface locks and signal drains, as a metaphor for public confidence collapsing. Afterwards nothing stays locked. A player should never be left trying to fix the impossible.
7. **A long first run.** The first prestige comes after 6 to 12 hours of active play, like Paperclips, at a point that feels like a satisfying place to stop. The Act 2 design recommends putting it at the singularity ending, about 10 hours in.
8. **Direct controls.** Pointer movement must map roughly onto the line's position and rotation, with no snapping and no losing the line when the pointer leaves the plot.
9. **Every work-in-progress build has playtest tools:** jump to any stage, speed controls, and buttons to add resources.
10. **Grounded in real history.** Dramatised events are allowed but must be known as such (the Navy demonstration of XOR is invented; the 1958 press coverage and Minsky and Papert's 1969 book are real).
11. **Every upgrade has an effect on play.** This is an idle game, not an interactive documentary: the point is to make a number grow faster. Each upgrade must change something the player can feel, even a little: more income, a faster or new way to earn, an automation, a new problem, a new decision. History is the flavour on a mechanic, never the whole upgrade. An upgrade that only unlocks the next one and adds a log line does not count.
12. **The idle engine.** Something to buy every few seconds, numbers that grow into the trillions and beyond, and every upgrade raising income (×2 for repeatables, ×5 or more for one-time upgrades). Lucas called the spring's rebuild along these lines "a fundamental shift in how much fun the game is". The rules, and how to price a compounding economy with `pnpm tune`, are in docs/act-2-design.md, "The idle engine".

## The original concept pitch

The act-by-act arc in the Act 2 design supersedes the first pitch's act table. These parts of the pitch are not written down anywhere else and still stand as the plan for the late game.

**The ending is a zero-player game.** By Act 5 the player approves the AI's changes to itself, then it stops asking. The genre's drift from playing to planning becomes the story, and an idle game with no player left is the punchline.

**The late-game mechanic is the RSI equation.** Model capability as:

```latex
\frac{dI}{dt} = k \cdot I^{p}
```

- p below 1: polynomial growth; exponential costs win; normal idle balance.
- p equal to 1: exponential growth, neck and neck with costs.
- p above 1: capability becomes infinite at a finite time.

```latex
t^{*} = \frac{I_0^{\,1-p}}{(p-1)\,k}
```

Late-game upgrades raise p itself, the AI improving how it improves. When p crosses 1 the game changes character; above 1 the ending is certain and a countdown to t\* can be shown. This needs break\_eternity.js for the final numbers.

**ML ideas mapped onto idle mechanics:**

- Prestige as distillation: a smaller student model keeps part of the teacher's ability, so a formula such as the square root of peak capability reads as the distillation ratio. (Option B for the first prestige in the Act 2 design uses this.)
- Checkpoints as permanent upgrades that carry between runs.
- Spend or hold: compute for training versus serving (now part of the Act 2 design).
- A build choice per run, like Realm Grinder's factions: supervised, reinforcement learning, self-play or evolutionary.
- An optional oversight or alignment constraint. Paperclips' trust and the game AI Lab already do this, so it needs its own angle.

**Prior art found in one quick web search** (none of them make the player the thing being replaced):

- *Perceptron – An Idle Game* (mobile, 2020): a neural-network-themed idle game with nodes, training, data and prestige.
- An upcoming Steam programming puzzle game (planned for Q1 2027) that follows the same history, from the 1958 perceptron to attention, by having the player write the training code.
- *AI Lab*: capability against safety, with alignment decay.
- *AI Lab: Cyber Simulator*: a generic scale-up from a small model to AGI and a singularity.

## Prototype decision log

The prototype went through five rounds of playtest feedback in one day. Each change below has a reason; do not undo one without knowing why it was made.

| Round | Lucas's feedback | What changed | Why |
| --- | --- | --- | --- |
| 1 | First build | Drag the line by hand; Hebb, then the perceptron; noisy and XOR datasets; a wall after 90 s on XOR; AI Winter as a prestige reset; Insight held for a bonus or spent on perks; Hidden layer as the ending | Smallest playable version of Acts 0–1 |
| 2 | Act 0 is fun but ends too soon and is trivial; XOR should not earn signal (negative with a warning might be fun) | A six-problem ladder (AND, OR, NAND, Cloud, Narrow gap, Drift); a margin bonus for centring the line; a permanent multiplier per solved problem; Hebb requires Drift; a mistake costs 1.5× a correct answer, so 60% accuracy breaks even; a red warning below break-even | With plus or minus 1 per sample, XOR still came out slightly positive, because the thrashing perceptron sits near 53% |
| 3 | Much too fast; solving by holding is too easy; Fire and upgrades should move the player through datasets | Problems are solved by a streak of correct samples; each next problem is bought; a slower economy; a streak meter | Holding accuracy for a few seconds required no play. Also fixed: re-selecting the current dataset reset the streak |
| 4 | How does XOR lead to the winter? XOR should be free and a scene, signal draining as confidence collapses; after it, go back and build Insight; XOR must not lock again | XOR became "The Navy demonstration": free, a 40 s scene with the interface locked, signal falling to zero on a fixed schedule, story lines at 10, 20 and 30 s. Afterwards the winter is unlocked and every dataset is free to use | The old hidden 60 s timer paused when the player switched away, so a sensible player trying to stop the losses never reached the winter |
| 5 | Problems before Hebb are still too easy; need playtest skips; the line controls are brittle; why does Insight grow while idling on XOR? | Hidden labels until a problem is solved; clicking a grey point probes its label for 4× the dataset's value; photocells fire blind; the streak counts only the player's own Fire; Drift's labels fade after 15 s; a Jump to menu; new line controls; Insight counts net signal change | Photocells were revealing labels and building streaks for free. Insight counted gross positive batches, so lucky XOR batches added to it while signal sat at zero |
| 6 | Move the first prestige to 6–12 hours, like Paperclips | The Act 2 design and its 10-hour arc | Not yet applied to the prototype (see Known issues) |
| 7 | The opening still runs too fast: a few Fires and a few photocells and you fly through the datasets. Railroad the order with prices: about 300 clicks before the first photocell, which then does almost nothing, and about 5 minutes per dataset for a new player | Photocell 300 (×1.1 each, was 12 and ×1.2), amplifier 1,000, problems 900 / 1,300 / 3,500 / 10,000 / 22,000, Hebb 40,000, perceptron 50,000, Noisy blobs 80,000. The bot takes 3.5 to 4.5 minutes per problem (was under 1), and a bot firing 10 times a second about 3. `pnpm pace --novice` (2 Fires a second, slow and imprecise) takes 5 to 6.5 minutes per problem and reaches its first photocell after about 300 Fires | Cheap photocells were compounding from the first minute, so automation outran the player's understanding of the line |
| 8 | On the Act 1 build: is there any point going back to an earlier dataset? Drift paying less than Narrow gap with its margin bonus feels unintentional, so new datasets should pay at least ×4. The final review can be bought before review 9 is passed, skipping it | Drift pays ×4.5, the lowest value at which it out-earns Narrow gap under every learning rule, and a test keeps each dataset paying more than the one before. The final review needs every Navy review passed. Act 0 has no dataset chooser (buying a problem switches to it); Act 1 offers only where you earn (Drift and the overlapping datasets), with a review's clean dataset reached from the review | Going back paid only through an accident of numbers; a chooser with no real choice is clutter. Round 4's "nothing stays locked" stays true where it matters: after the demonstration, Act 1's datasets are all still open |
| 9 | On the Act 2 design: the spring pays in Insight only (option A), with signal and contracts left for the Industry chapter; drop the winter choice and keep the order fixed | Act 2's first chapter, the spring (problems 1–5): a network you design (units per layer, a second layer after research, a learning-rate dial, new starting weights, a Train switch), test points drawn hollow, proofs by test accuracy held over 5 checks 2 s apart, an elegance multiplier (×2 at par, falling as the network grows; a leaner proof later pays the difference), citations as idle Insight, more data and faster workstations. About 36 minutes for the bot after XOR is learned | Tests whether designing networks is as satisfying as placing the line, before any economy is built (the Act 2 design's next prototype) |
| 10 | The Linnainmaa research upgrade does nothing. Every upgrade should have some impact on the game: this is an idle game, not an interactive documentary, and the central point is increasing production | Principle 11: every upgrade has an effect on play | Applied in round 11 (Linnainmaa a hint and ×2 Insight, Werbos automatic blame and a graduate student), then in round 12 (Linnainmaa rewires the weakest random unit, Werbos nudges every unit and adds the graduate student) |
| 11 | The winter: watching backprop run is a great reward; placing two or three lines by hand is frustrating, less fun than before; the feeling of starting over matters, but not this way; Insight generation is fine. Asked for four proposals, chose A; B (a research economy) is worth using in Act 2 or later | The winter is played as "You are backprop" (docs/winter-design.md): hidden units are perceptrons that train themselves, and the player paints which unit is to blame for each point. Linnainmaa shows the blame as a hint and doubles Insight; Werbos assigns it automatically and adds a graduate student; backprop takes over. XOR's blobs are tighter (spread 0.14) so its blue corners separate cleanly. Werbos costs 700, backprop 3,500 | Credit assignment is the problem the winter actually failed on, so the player does that job, and backprop automates exactly what they did. Starting over means being the learning rule again, as in Act 0 |
| 12 | Played A: the XOR-by-hand mechanic "just isn't fun". Asked for suggestions drawn from the design guide; chose E (random hidden units). F, G and H are recorded in docs/winter-design.md | The winter is played with random hidden units: bought per problem at rising prices (×1.3 each; the first costs 12, 25 and 40 Insight on XOR, the island and the L), the output fitted by least squares (where Widrow–Hoff settles), a time-shared mainframe firing 1 sample a second (offline too), streaks of 30, 40 and 50. Seeded unit sequences whose accuracy never dips as units are bought. Linnainmaa rewires the weakest unit every 15 s and keeps only improvements; Werbos nudges every line along a gradient and adds the graduate student. XOR's spread is back to 0.17; backprop costs 2,500. The bot's winter takes 11 minutes, the novice's about 12.5 | Both hand-played winters were puzzles with one answer, the most manual stretch between two active ones, and automated a job that never got rote. E is a loop (units → accuracy → Insight), the idle stretch, its automation is a rule already earned, and every purchase changes the plot at once |
| 13 | On E, merged: "much better than before". Losing a 29/30 streak to one mistake is irritating: make a mistake cost one from the streak. Buying random units should raise Insight output directly, even if costs must scale to keep the act's length | In the winter a mistake takes one off the streak (never below zero); the lab keeps breaking it, as Act 0's Cloud is built on that. The mainframe runs every unit wired, on every problem, at 0.5 samples a second each, so each unit raises Insight per second at once. Problems and research cost 3.6 times as much (island 325, L 1,100, Linnainmaa 650, Werbos 2,500, backprop 9,000); unit prices unchanged. The bot's winter: 10:51 (novice 11:50) | An idle game's purchases should raise output; with a forgiving streak, solving stops being the gate, so prices pace the winter instead |
| 14 | Designing works; Spiral is fine for now. Act 2 can carry many more upgrades: designing takes little concentration, and Paperclips has about 20 things on screen at the same point. Build the research list and the graduate students; postpone humour and style until the base game works | A research list of real techniques (momentum, early stopping, Optimal Brain Damage, online updates) and two journals that multiply citations; graduate students (up to 3) who sweep the learning rate on your design and rule out bands of it on the dial; a short sweep can mislead, and more students run longer, more reliable sweeps (Lucas's suggestion, replacing a first version where students ran parallel networks). Weight decay, symmetric data and Nguyen–Widrow starting weights were measured and left out. On Lucas's follow-up, every research upgrade and student also multiplies citations (×1.25, journals ×1.5), with later prices raised to match. 20 spring purchases instead of 7; 39 minutes for the bot after XOR is learned | Each technique was measured on these problems before it went in (the unit tests keep the two big ones honest), so every upgrade changes what the player sees on the plot and the loss curve |
| 15 | Measured, the bot spent 34 of 39 spring minutes waiting with nothing to do. Idle games are clicking and watching numbers go up: a few seconds should rarely pass without something to buy, and prices into the trillions are fine. Every upgrade raises citations: repeatables about ×2, one-time upgrades ×5 or more | The spring became an idle economy: unlimited graduate students and postdocs that add citations at ×1.15 a level; workstations and data ×2 a level; research ×5, journals ×10; a proof multiplies citations by 2.5 × elegance and pays 30 s of the rise. One-time prices auto-tuned against the bot's timeline (Rings 1.6K to Checkerboard 2.3e19). About 510 purchases in 35 minutes, 90% within 9 s of the last | Buying is the idle game's main verb; the compounding gates (problems and research) keep the chapter's shape while the producers fill every gap |
| 16 | The faster growth "feels really good", a fundamental shift: record it as the approach. The first Collect more data looks too cheap. Graduate students feel weak by about 200: add an alumni network, unlocked at 200, that makes them 20 times as productive | The idle engine written up as design rules (docs/act-2-design.md) and principle 12; `pnpm tune` kept in the repo. Data priced like the next workstation when it matters (8.7B, then 8.5Q; was about a second of income). The alumni network at 200 students: first ×20 each (only ×2.35 total, as postdocs dominate by then), then on Lucas's follow-up ×100, so students drive about 85% of production from 15:30 to the end of the spring (×8 total when bought); later gates re-tuned. About 550 purchases in 35 minutes, 90% within 8 s | A compounding economy needs its prices tuned in timeline order, and producers need milestone boosts once their price outgrows their output |
| 17 | On round 13, merged: the winter feels much better, about 11 minutes, and the wait felt worth it for the ramping numbers. Make it about 20 minutes by adding to the loop, not rebalancing it: more problems, more upgrades (semiconductors), graduates or undergraduates as autoclickers; progression through a rising production rate; big numbers are a free reward | After Werbos: undergraduates (a repeatable generator whose samples count toward your streak), four semiconductor upgrades each doubling the mainframe (Intel 1103, Intel 4004, Altair 8800, VAX-11/780), and two problems, Stripes (×8) and Two islands (×25). Backprop needs Two islands and costs 1.5 million; the spring's Insight starts at 0. The bot's winter: 21:03, novice 21:59; its Insight per second climbs from 9 to about 27,600 | Everything before Werbos is unchanged. New problems are valued so that opening one never lowers output (docs/winter-design.md, round 14) |
| 20 | Postdocs cost graduate students, not Insight; a student must be enrolled 60 s to graduate; once postdocs outnumber students, a postdoc costs two (one drops out) | Students carry their enrolment times (`enrolled`) and a count of everyone ever enrolled (`hired`), which sets their price and unlocks the alumni network at 200. The alumni network now multiplies postdocs too (open question in docs/act-2-design.md). Spring prices after Two moons re-tuned to the old minutes: Checkerboard proved at 128:18 (was 128:38). Spring median wait 1.8 s (was 2.6), income growth 16.2 orders of magnitude (was 14.4). Save v13 | Students become the feedstock for postdocs, so hiring them stays worthwhile for the whole spring |
| 19 | On round 18: give Acts 0 and 1 the winter's treatment, more aggressively: hook players and overwhelm them with upgrades, the first long wait between 30 and 60 minutes, then pull back a little and have them chase it | Photocells 25, ×1.08 a level; amplifiers and patch panels ×2 a level; solved problems ×2; eleven one-time ×5 multipliers from 1944 to 1962 (Colossus to MADALINE); Hype ×1.1 a point; reviews pay 60 to 120 s of income; probes cost 4 samples' worth. Prices tuned to the old milestones. Median wait 3.5 s in Act 0 (was 21 s) and 3.4 s in chapter 1, easing to 8.2 s in chapter 3; first wait over 45 s at about 61 minutes (docs/act-1-design.md, round 19) | The demonstration drains signal and the winter starts its own currency, so the lab can compound to 1e25 without moving anything after it |
| 18 | Measure how each part plays against Act 2, the most fun act, and give the winter (not Acts 0–1, where the player is still new and can perfect the line) the spring's idle economy | `pnpm metrics`: waits between purchases, income growth and prices, per part. The winter: undergraduates from XOR solved, a night shift (mainframe ×2 a level), chips ×5, research ×5, Hopfield and Boltzmann papers ×10, solved problems ×3, terminals at 100 undergraduates (they fire at the mainframe's speed); prices tuned to the old timeline. 482 purchases instead of 143 in 21 minutes, median wait 1.8 s (was 6.4), income grows 16.7 orders of magnitude (was 4.1) | The winter's numbers stay in the winter, so it can grow as far as the spring without moving anything after it (docs/winter-design.md, round 18) |

## Prototype technical state

The prototype is one 452-line HTML file of vanilla JavaScript with no dependencies, apart from the Archivo font from Google Fonts. All game rules live in one pure block that runs in Node unchanged, which is what makes the headless tests possible.

**Structure of index.html:**

- `<head>` style holds a six-line design comment and the colour tokens (light and dark via `light-dark()`).
- Each body section (header, plot stage, side panel, playtest footer, end card) carries its own small `<style>`.
- The script starts with `/*CORE-START*/ … /*CORE-END*/`: `const CORE` is an IIFE with no DOM access. It holds seeded data generation, the problem table `DS`, upgrades `UP`, perks `PERK`, constants `K`, the state factory `fresh()` and the rules (`fire`, `tick`, `buy`, `probe`, `checkSolve`, `winter`, `offline`). Tests extract it by splitting the file on those markers and evaluating it.
- Below it, the UI block: canvas drawing, pointer input, panel rendering, the `requestAnimationFrame` loop and saving.

**Save and host details:**

- Saved to `localStorage` under `gradient-proto-v5` (state field `v: 5`) every 5 s and when the tab is hidden. Bump both when the state shape changes; old saves are then ignored.
- Calls to `window.claude?.hot` are hooks for the claude.ai artifact host and can be removed outside it.
- Offline progress applies on load and after any gap over 3 s, capped at 8 hours: photocells earn at current accuracy, nothing learns, and nothing is earned during the scene.

**Tuned values (the prototype's; round 19 replaced the lab's economy, see docs/act-1-design.md and src/core.ts):**

| Problem | Pays | Streak to solve | Price | Labels |
| --- | --- | --- | --- | --- |
| AND | ×1 | 10 | start | Shown |
| OR | ×1.3 | 20 | 900 | Hidden |
| NAND | ×1.7 | 30 | 1,300 | Hidden |
| Cloud | ×2.2 | 50 | 3,500 | Hidden |
| Narrow gap | ×2.8 | 80 | 10,000 | Hidden |
| Drift | ×4.5 | 25 | 22,000 | Hidden, fading after 15 s |
| Noisy blobs | ×12 | none | 80,000 | Shown |
| XOR (the Navy demonstration) | ×40 | none | free | Shown |

| Upgrade | Base price | Price growth | Effect |
| --- | --- | --- | --- |
| Photocell | 300 | ×1.1 each | One blind sample per second |
| Amplifier | 1,000 | ×4 each | ×1.25 signal per sample, gains and losses |
| Hebbian rule | 40,000 | once; needs Drift solved | Decaying Hebbian update, rate 0.012 |
| Perceptron rule | 50,000 | once; needs Hebb | Update on mistakes, rate 0.06; starts Act 1 |
| Patch panel | 30,000 | ×4 each | Photocells ×1.6 faster |

Constants in `K`: mistake cost 1.5 (break-even 60%), margin bonus up to ×1.4, ×1.1 per solved problem, probe price 4× the dataset's value, Drift labels fade after 15 s, scene length 40 s, Insight = floor(√(net earnings this run ÷ 70,000)), each unspent Insight +10% signal. Perks: Hebb remembered 1, Spare photocells (start with 25) 2, Rosenblatt remembered 3, Hidden layer 15.

**Controls:** drag the big yellow handle or the line to move it; drag the small ring to rotate around the handle; Flip sides; Reset line; Space or the Fire button fires one sample; clicking a grey point probes it. The footer has playtest speed (1×, 5×, 20×), Jump to (every problem, Hebb, the perceptron, noisy blobs, the demonstration, after it), Signal ×10, +5 Insight and Wipe save.

## Tuning results and test tools

All pacing was tuned with a bot that plays through the pure game core, and every build was checked in headless Chromium before publishing. The three scripts are attached to the chat alongside this doc; they are not in the downloaded artifacts.

**Current pacing, from the learner bot (greedy buying), with its two profiles:** attentive (3 Fires a second, the golden baseline) and novice (2 a second, 30 s reading each problem, a sloppier line and fewer probes; `pnpm pace --novice`).

| Milestone | Attentive | Novice |
| --- | --- | --- |
| First photocell | 1:18 | 2:29 |
| OR bought | 3:58 | 6:33 |
| Narrow gap solved | 17:38 | 25:26 |
| Drift solved | 21:41 | 30:31 |
| Hebbian rule | 25:48 | 35:01 |
| Perceptron (Act 1) | 29:34 | 38:51 |
| Noisy blobs | 35:13 | 44:35 |
| Act 1 complete | 39:53 | 49:15 |
| Backprop learns XOR | 47:57 | 60:02 |

These are round 7's numbers; `pnpm pace` prints the current ones. Both profiles fit a max-margin line to whatever labels they have seen, so even the novice learns more cleanly than a person: it models a slower player, not a confused one.

**The tools:**

| File | What it does | How to run |
| --- | --- | --- |
| sim4.js | Learner bot. Sees only revealed labels, fits a max-margin line made 30% imperfect, probes the unknown point nearest its line when it can afford to, buys greedily. Prints milestone times, probe counts, upgrade levels and Insight | `node sim4.js index.html "<JS overrides>" --one --snap` |
| shot2.py | Screenshots injected game states (fresh, Narrow gap, mid-demonstration, after it) at 1280 and 390 px, in light and dark | `python3 shot2.py /abs/path/index.html` |
| interact.py | Drives the real page: jumps to Cloud, fires, drags and rotates the line (including outside the plot), probes 40 points, steps through every jump; reports page errors | `python3 interact.py /abs/path/index.html` |

Notes on the tools:

- **Overrides** are evaluated with the core in scope, for example `"C.UP.find(u=>u.id==='hebb').base=8e4;C.K.LOSS=2"`. That is how every price sweep was run before values were written into the page.
- **`--snap`** prints upgrade levels at each one-time purchase. The Jump to presets (`SNAP` in index.html) were copied from it, so re-run it after any economy change.
- **Python tools need Playwright with Chromium.** The Google Font fails offline, which is harmless.

**Lesson from tuning:** between one-time unlocks, income only crawls, because every repeatable upgrade's price grows faster than its effect. Wide price gaps between unlocks turned into 9-minute waits; closing them fixed it. The Act 2 design repeats this rule.

## Known issues

The biggest issue is structural: the prototype still treats the AI Winter as a prestige reset, which the 10-hour arc in the Act 2 design replaces. The rest are smaller.

**Conflicts with the new arc:**

- **The winter is a reset in the prototype.** In the new arc it is a phase change into Act 2: no reset, Insight becomes a research currency, and the perks (Hebb remembered and so on) move to the prestige after the ending.
- **The Hidden layer end card closes the prototype.** In the new arc the hidden layer is the winter's payoff: XOR solved on screen at the start of Act 2.
- **Acts 0 and 1 last about 1 hour 15 for the bot** (1 hour 25 for its novice profile). The arc budgets about 1 hour 45 for them. Act 1 now has its content (docs/act-1-design.md: Navy reviews, Hype, the Widrow–Hoff rule) and lasts about 43 minutes for both profiles; Act 0 is the part still short of its budget.

**Smaller issues:**

- Pacing comes from a bot that learns better than a person, even in its novice profile. No human timings have been measured yet.
- OR and NAND have hidden labels, but their briefs state the truth table, so hiding adds little there. This is deliberate for now: the gates are the tutorial.
- Datasets use fixed seeds, so every run has the same point layouts. Worth varying once there are repeat runs.
- Probing uses a 14 px hit radius, which is fiddly in dense clusters on a phone.
- The hint text under the plot is long, and the panel is crowded at 390 px.
- In-game history text needs checking before release: the Navy demonstration is invented, and the line about newspapers expecting the machine to walk, talk and see paraphrases 1958 coverage. The Act 2 design's Sources section lists which facts were checked.

## Next steps

Set up the repository and tests first, then bring the prototype in line with the new arc, then build the next chapter. Check structural decisions with Lucas before building them; the Act 2 design's open questions are his to answer.

1. **Set up the repository.** Put index.html in. Consider moving the CORE block into its own ES module that both the page and Node import, rather than splitting the file on comment markers. Keep it build-free unless a build step clearly earns its place.
2. **Port the test tools.** Turn sim4.js into a repeatable pacing report and the two Playwright scripts into checks that run on every change. Use pnpm (see Working preferences).
3. **Rework the winter.** Make it a phase change instead of a prestige reset: no reset, Insight as Act 2's research currency, the perks parked for the post-ending prestige. Follow the Act 2 design's opening section.
4. **Expand Acts 0 and 1 towards 1 hour 45.** Act 1 is built (docs/act-1-design.md); Act 0 remains. This needs a short design pass first. Candidates from the Act 2 design: three-input gates and a majority function in Act 0, and the Widrow–Hoff (LMS) rule and early contracts in Act 1. Give the Hebb-to-perceptron stretch a decision.
5. **Prototype Act 2's winter and Spring chapter** (problems 1 to 5): network canvas, real backprop, test set, learning-rate dial, elegance bonus. Built (decision log round 9); Lucas's first playtest: designing networks works well, as satisfying as placing the line. Spiral is fine for now but he isn't sure about it; revisit it when the spring is tuned. The research list and graduate students are built (rounds 14–16).
6. **Measure real players.** Ask Lucas for playtest timings and calibrate the bot's think times against them before tuning further.

Keep the habits that worked: every change is tuned with the bot before values go into the page, every build is checked in a headless browser, and every work-in-progress build keeps the playtest tools.

## Working preferences

Lucas is a senior software engineer (about 15 years, distributed systems) with a strong interest in ML engineering, so technical depth is welcome and nothing needs simplifying.

- **Guidance:** concrete and actionable, with the reasoning stated.
- **Design questions:** he asks for alternatives; give the options side by side with a recommendation and why.
- **Feedback loop:** he plays each build and replies with short, pointed bullets. Turn each round around quickly as a playable build, and say what changed and what to watch for.
- **Tooling:** pnpm for Node projects, with supply-chain protections such as `minimumReleaseAge` of 24 hours.
- **Look and feel:** the prototype's palette and type (warm enamel-grey housing, red and cobalt for the two classes, yellow Fire button, Archivo) are defined in index.html's design comment and tokens. Keep them unless he asks for a change.
