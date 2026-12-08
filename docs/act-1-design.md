# Gradient: Act 1 design

Dec 6, 2026 · @Lucas Dreyer

## Why Act 1 needs content

Act 1 runs from buying the perceptron rule to the Navy demonstration. Today it lasts about 10 minutes for either bot profile, and the player only buys things: the perceptron sets the line, then a patch panel, Noisy blobs and the demonstration follow. The arc in the Act 2 design gives Act 1 an hour (0:45 to 1:45 overall) and names the player's role as the trainer. That role does not exist yet.

The ending is already strong. What is missing is a reason to play before it, and a rise that the demonstration can bring down.

Decided: build Act 1 from two ideas, **the Widrow–Hoff rule** (a second learning rule with a learning-rate dial) and **Navy reviews and Hype** (targets that pay, and a meter that climbs toward the promise Rosenblatt cannot keep). Rejected: the Mark I hardware (its random association layer partly solves XOR, which muddles the lesson, and it brings images in before Act 2), and more datasets alone (no new idea).

## The arc of the act

Three chapters of about 20 minutes each, times from the start of the act for a new player:

| Chapter | Time | What is new | Feel | Ends with |
| --- | --- | --- | --- | --- |
| 1. The perceptron (1958) | 0:00–0:20 | The perceptron trains itself; the first Navy review; Hype appears | Relief: the line moves on its own, and someone is paying | The first review passed, and the first press beat |
| 2. The rival rule (1960) | 0:20–0:40 | Widrow–Hoff and the learning-rate dial; heavily overlapping data where the perceptron barely breaks even | Hands-on again: tuning a dial against a live error curve | A review on overlapping data passed with the dial |
| 3. The promise (1960s) | 0:40–1:00 | Press upgrades that buy Hype; reviews escalate; the last review is XOR | Flying: income multiplied, claims getting absurd | The Navy demonstration and the collapse |

The emotional shape is a rise with a cause: every press upgrade makes the money better and the promise bigger, so the demonstration lands on a peak the player built.

## Chapter 2 core: the Widrow–Hoff rule

The Widrow–Hoff rule, also called the LMS rule (least mean squares) and the training rule of ADALINE (1960), learns from how wrong the unit was, not only whether it was wrong. Each sample moves the weights by the learning rate times the error times the input: w ← w + η (t − w·x) x. On data no line can separate, the perceptron keeps jumping from one mistake to the next; Widrow–Hoff settles where the squared error is lowest.

**Why it earns its place:** it is gradient descent on one unit. When backprop arrives at the end of the winter, it is this rule pushed through hidden layers, and Act 2's learning-rate dial arrives already taught.

**What the player does:**

- **Buy the rule.** "Widrow–Hoff rule (1960)" adds a switch between the two rules, and both stay useful. On separable data the perceptron reaches 100% and stops moving, while Widrow–Hoff settles where the squared error is lowest, which can leave a point or two wrong, especially with outliers pulling the line. Reviews alternate between clean and overlapping data, so the switch is a real choice each time, not a one-off upgrade.
- **Turn the dial.** A log-scale learning rate with a live error curve over recent samples. Too high and the line swings and the error explodes; too low and it crawls toward the answer while samples are wasted.
- **Choose the data.** New overlapping datasets, where the rule and the dial decide whether a dataset pays at all.

**Measured on the current core** (20,000 samples, accuracy averaged after the first 2,000; net is earnings per sample with mistakes at 1.5×):

| Data | Perceptron | Widrow–Hoff, η = 0.01 | Net per sample, perceptron → Widrow–Hoff |
| --- | --- | --- | --- |
| Noisy blobs (spread 0.3) | 92.4% | 95.5% | 0.81 → 0.89, about 10% more |
| Overlap, spread 0.45 | 77.5% | 84.0% | 0.44 → 0.60, about 1.4× |
| Overlap, spread 0.6 | 65.2% | 70.7% | 0.13 → 0.27, about 2× |

Noisy blobs is too clean to show the difference. Chapter 2 needs the heavier overlaps, where the perceptron hovers near break-even (60%) and Widrow–Hoff doubles the income. On Noisy blobs the rule's useful range runs from about η = 0.001 (settles, slowly) to 0.05; at 0.5 accuracy dips to 64% at worst, and at 1 it falls to 26%. The dial's sweet spot should move between datasets so it stays a small skill test.

**Datasets for chapter 2** (names are placeholders with a Navy flavour, values to tune):

| Dataset | Overlap | Point of it |
| --- | --- | --- |
| Noisy blobs | Light | Exists; now the first review's data |
| Hydrophone contacts | Medium (spread about 0.45) | Widrow–Hoff pays about 1.4× the perceptron |
| Radar clutter | Heavy (spread about 0.6), plus a few outliers far from their class | The perceptron barely breaks even; outliers punish a high learning rate |

## Chapter 1 and 3 core: Navy reviews and Hype

**Reviews.** The Office of Naval Research funds the lab and checks its progress. One review is open at a time: a dataset, an accuracy to hold and a deadline in game time, for example "hold 90% on Noisy blobs for 60 seconds before the next review". Passing pays a lump of signal and raises Hype. Missing the deadline costs Hype, not signal, and the review returns with the same target, so failing is a setback rather than a lock.

**Hype.** A meter from 0 upward that multiplies signal per sample (start with ×(1 + Hype/10) and tune). It rises with passed reviews and press upgrades and never decays on its own, so it is a record of how much has been promised. Every Hype point also raises the next review's target: the bigger the claims, the harder the proof. This is the trap the act is about, and it may make the late reviews properly hard; a bit of challenge is wanted here.

**Press upgrades (chapter 3).** One-time purchases that cost signal and add Hype, each with a newsreel line in the log. They are the act's late-game upgrades: the player buys their way into the promise.

| Upgrade | Era | Hype | Log line (draft) |
| --- | --- | --- | --- |
| Lab open day | 1958 | +1 | Visitors watch the machine tell left from right. |
| Press conference | 1958 | +2 | The Navy unveils "the embryo of an electronic computer". |
| Technical journal article | 1958 | +2 | Psychological Review prints the theory. Few reporters read it. |
| Newspaper syndication | 1958 | +3 | Wire services run the story in every state. |
| The New York Times | 1958 | +5 | It will "walk, talk, see, write, reproduce itself and be conscious of its existence". |
| Popular science feature | early 1960s | +3 | Cutaway drawings of the electronic brain. |
| Book: Principles of Neurodynamics | 1962 | +4 | Rosenblatt sets out everything perceptrons will do. |
| Congressional briefing | 1960s | +5 | Budgets follow the headlines. Opens the final review. |

The order is loose history: the 1958 press event and its newspaper coverage came first and the book in 1962. The humour comes from the claims outrunning the machine, in line with the decision that history should be accurate but not stiff.

**The last review is XOR.** After the briefing, the final review asks for XOR, which no line can do. Buying it starts the Navy demonstration: free, the interface locked, signal draining to zero, and the Hype meter crashing with it from its peak.

**The fall scales with Hype.** The scene is as long as the rise was loud: a base of 20 seconds plus 5 per press upgrade bought (about 60 seconds with all eight), with one story line per upgrade, each quoting that upgrade's claim back to the player before the machine fails it. A player who bought the New York Times hears "conscious of its existence" read out while the line thrashes on XOR. Signal still ends at zero, so the scaling is in how long and how publicly it falls, not in what the winter starts with.

## Economy and pacing

| Resource | Kind | Comes from | Goes to |
| --- | --- | --- | --- |
| Signal | Money | Samples, as now; review payouts | Photocells, amplifiers, patch panels, the Widrow–Hoff rule, datasets, press upgrades |
| Hype | A meter | Passed reviews, press upgrades | Multiplies signal; raises review targets; crashes in the demonstration |

Rules carried over from Act 0 and the Act 2 design:

- **Something new every 5 to 10 minutes.** A review, a dataset, the rule, or a press upgrade. Reviews fill the gaps between purchases, which is what the stretch after the perceptron lacks today.
- **Close price gaps.** Between one-time unlocks income only crawls; press upgrades should be priced so each arrives a few minutes after the last.
- **Money falls to zero only in the scene.** Missed reviews cost Hype, never signal.

The target is about 60 minutes from the perceptron to the demonstration for the novice profile, about 45 for the attentive one. Act 0 now takes the novice about 30 minutes against the arc's 45, so the demonstration would land near 1:30 rather than 1:45. That is acceptable, or Act 0 can grow later (three-input gates and a majority function, as the Act 2 design suggests).

## Implementation notes

- **Core.** A new rule (`Rule` 3), the learning rate in state, the review (dataset, target, deadline, progress) and Hype in state; the save version goes up. Everything stays pure and testable, as now.
- **The dial needs an error signal.** Keep a moving average of squared error over recent samples for the curve; it also lets the bot tune the dial.
- **The bot needs to play the act.** It must pick a rule, set the dial (a simple search: halve or double the rate when the error curve worsens or crawls) and chase reviews. The novice profile should tune more slowly and overshoot.
- **Playtest tools.** Jump to gains the chapter starts (The rival rule, The promise), and the footer gets +Hype.
- **The scene.** `K.SCENE` becomes a function of the press upgrades bought, and the beats become a list built from them; the drain still runs linearly from the starting signal to zero over the scene.

## Risks

| Risk | Why it matters | Mitigation |
| --- | --- | --- |
| Reviews feel like chores | Targets with deadlines can nag | Generous deadlines, no signal penalty, and only one review at a time |
| The dial is a 10-second toy | Once set it stays set | The sweet spot moves per dataset, and outliers on Radar clutter punish high rates |
| Overlap with Act 2's contracts and credibility | Both acts would have targets that pay | Act 1 reviews are single, scripted and narrative; Act 2 contracts are slots you choose and keep. Hype and credibility are mirror images: one is promised, the other earned |
| Hype multiplies income too hard | Exponential on exponential flattens the pacing | Hype adds linearly to a multiplier and is bounded by the number of upgrades and reviews |

## Decisions

- **Hype raises review targets,** not only income. The late reviews may be hard; that is wanted.
- **Both rules stay useful.** Reviews alternate between clean data (the perceptron's) and overlapping data (Widrow–Hoff's), so the switch is a choice each time.
- **The demonstration scales with Hype:** longer, with one story line per press upgrade bought. Signal still ends at zero.
- **Act 1's medium-overlap dataset is Hydrophone contacts,** leaving sonar to Act 2's ladder.

## As built in the prototype

The design above is in the prototype as written. Where building it needed a choice, this is what was chosen, and why.

**The two rules.** Widrow–Hoff is rule 3: `w ← w + η (t − w·x) x`, with x = (x, y, 1). It comes with a switch between the two rules and a log-scale learning-rate dial from 0.0003 to 3, default 0.03. Above about 1 the rule diverges and its error curve hits the top of the chart. The weights are clamped at ±25, so a runaway rate can't overflow. The error curve is a moving average of the squared error, sampled every quarter second over the last 30 seconds.

**The hydrophone contacts move.** Measured on the real datasets, the dial's plateau was wide: any rate from 0.001 to 0.03 did about equally well on static data, which is the "10-second toy" risk. Real adaptive filters, Widrow's own field, exist to track signals that change, so the contacts sweep ±34° every 3 minutes. Now a slow rate falls behind them and a fast one chases the noise. Radar clutter stays still, and its stray echoes punish a fast rate instead. The sweet spot moves between datasets as the design asked. Averages over 4 minutes at Act 1's sample rate (about 100 a second):

| Data | Perceptron | Widrow–Hoff, η = 0.001 | 0.01 | 0.1 |
| --- | --- | --- | --- | --- |
| Noisy blobs | 92% | 94% | 96% | 95% |
| Hydrophone contacts (×18) | 78% | 83% (falls behind) | 87% | 86% (swings to 66%) |
| Radar clutter (×45) | 65% | 76% | 76% | 73% (swings to 50%) |
| Cloud, Narrow gap | 100% | 98–99% | 98–99% | 95–98% |

**Reviews.** Nine, alternating clean and overlapping data. Accuracy at or above the target fills the hold, accuracy below drains it, and time on other datasets pauses it. Each review pays signal times the Hype multiplier and +1 Hype.

| # | Data | Target | Hold | Opens when |
| --- | --- | --- | --- | --- |
| 1 | Narrow gap | 100% | 30 s | the perceptron is bought |
| 2 | Noisy blobs | 88% (the perceptron holds it) | 60 s | Noisy blobs is bought |
| 3 | Hydrophone contacts | 84%, up to 86% | 60 s | the dataset is bought |
| 4 | Cloud | 100% (switch back to the perceptron) | 45 s | review 3 is passed |
| 5 | Radar clutter | 74%, up to 75.5% | 60 s | the dataset is bought |
| 6 | Noisy blobs | 93%, up to 94.5% | 60 s | 1 press upgrade |
| 7 | Narrow gap | 100% | 60 s | 3 press upgrades |
| 8 | Hydrophone contacts | 85%, up to 86.5% | 75 s | 5 press upgrades |
| 9 | Radar clutter | 74.5%, up to 76% | 75 s | 7 press upgrades |

Each Hype point raises an overlap target by 0.2 points (up to the cap) and stretches every hold by 3%. Deadlines are 5 to 8 minutes. A miss costs 1 Hype and restarts the same review.

**Hype** multiplies signal by 1.1 for each point (1 + Hype/10 before round 19). Press upgrades go on sale one at a time after review 5, so their order is the table's. Once the briefing is bought and all nine reviews are passed, "The final review: XOR" goes on sale and starts the demonstration. The demonstration closes any open review and drains Hype along with signal.

**The dataset chooser** shows only where you earn: Drift and the overlapping datasets. A review's clean dataset is reached with the review's Go to button. Act 0 has no chooser at all (decision log, round 8).

**Prices.** Since round 19 (below) the lab is an idle economy and every price was re-tuned: Noisy blobs 17 quadrillion (1.7e16), Widrow–Hoff 6e18, Hydrophone contacts 2.7e20, Radar clutter 2.2e22, press upgrades 2e23 to 1.9e25.

**Pacing (bot), before round 19; the milestones barely moved since.** The perceptron arrives at 27:51 and the demonstration at 71:14, so Act 1 lasts 43 minutes: about 15 for chapter 1, 15 for chapter 2 and 14 for chapter 3, which speeds up as Hype multiplies income. The novice profile takes 43 minutes, not the target 60. The act is gated by prices, and neither bot misses a review, so a novice is barely slower. Real players will show whether the reviews and the dial slow them down. If not, the press prices are the dial to turn.

## The idle lab (round 19)

Lucas asked for the winter's treatment in Acts 0 and 1, more aggressively: get players hooked and overwhelm them with upgrades, with the first long wait somewhere between 30 and 60 minutes, then pull back a little so they chase it. `pnpm metrics`, by the attentive bot (a lower bound on waits):

| | Act 0 | Act 1 ch. 1 | Act 1 ch. 2 | Act 1 ch. 3 | Winter | Spring |
| --- | --- | --- | --- | --- | --- | --- |
| Purchases a minute, before → now | 1.9 → 13.4 | 2.4 → 11.6 | 1.8 → 9.3 | 2.4 → 6.4 | 23 | 15.8 |
| Median wait | 21 s → 3.5 s | 22 s → 3.4 s | 27 s → 4.9 s | 19 s → 8.2 s | 1.8 s | 2.6 s |
| Longest wait | 2:40 → 38 s | 1:47 → 42 s | 1:56 → 37 s | 1:18 → 1:01 | 32 s | 36 s |
| Time in waits over 30 s | 54% → 2% | 49% → 8% | 55% → 9% | 44% → 11% | 3% | 3% |
| Income growth, orders of magnitude | 2.3 → 11.1 | 1.4 → 4.8 | 1.0 → 4.2 | 1.1 → 2.5 | 16.8 | 14.4 |

The shape: Act 0 and chapter 1 are as dense as the spring; chapter 2 eases off; chapter 3 is the pull-back, where reviews on the clean, low-paying datasets hold income down and the press upgrades are the chase. The first wait over 45 seconds comes at about 61 minutes.

What changed:

- **Producers.** Photocells cost 25, ×1.08 a level (were 300, ×1.1): the first comes as AND is solved, and about 13 purchases a minute follow.
- **Repeatable multipliers, ×2 a level.** Amplifiers ×2 signal (were ×1.25), price ×15 a level; patch panels ×2 photocell speed (were ×1.6), from 5e13, ×15 a level. A solved problem multiplies signal ×2 (was ×1.1).
- **One-time multipliers, ×5 each** (`LAB_TECH`), the machines and papers of the period, each on sale as the story reaches it: Colossus (1944), ENIAC (1946) and the transistor (1947) speed up photocells; Shannon's information theory and Wiener's Cybernetics (1948) and Turing's 1950 paper multiply signal. In Act 1: the IBM 704 and the IBM 7090 (photocells), the Office of Naval Research contract, the memistor (1960) and MADALINE (1962) (signal). With the problems, Hebb and the perceptron, Act 0 has a gate about every 2 minutes. The Mark I Perceptron is deliberately absent: its hardware was rejected as Act 1 content (above).
- **Hype** multiplies signal ×1.1 a point, so each press upgrade is a visible jump (+5 Hype is ×1.6).
- **Reviews pay in seconds of income**: 60 to 120 seconds of what the photocells earn on the review's dataset at full accuracy, so a pass is a burst of buying at any scale. **A probe** costs 4 samples' worth of signal (the dataset's value times the lab's multipliers), so it stays a choice as signal grows.
- **Prices** were tuned to the old timeline with `pnpm tune --from and`: one-time prices from 2,000 (Colossus) to 1.9e25 (the Congressional briefing). Signal peaks near 1e25 before the demonstration drains it.

Milestones: Act 1 completes at 72:12 (was 72:14), and everything after it is unchanged to within seconds (Checkerboard proved at 128:38). The novice profile is faster than before, since compounding rewards it too: the perceptron at 33:16 (was 36:48), Act 1 complete at 77:36 (was 80:57).

To watch in playtest:

- **The opening.** Round 7 slowed the opening so photocells would not outrun the player's grasp of the line. Problems are still priced to about 4 minutes each, and photocells fire blind, so a wrong line still costs; but the first photocell now comes at 0:12. If new players skim past the line, raise the photocell's base price.
- **Losses at scale.** Buying a new hidden problem puts hundreds of photocells on a line that doesn't fit yet, so signal can drain fast until the line is placed.
- **Chapter 3's pull-back** may feel like a stall rather than a chase. The dials are the press prices and Hype's ×1.1.

**Invented content.** The press upgrades' log lines and the demonstration's per-claim beats are written for the game. The dataset names are placeholders. The history in the sources below is still unchecked.

## Sources

Not checked against a source here, from general knowledge: ADALINE and the LMS rule (Widrow and Hoff, Stanford, 1960); the July 1958 Office of Naval Research press event and the New York Times article and its quote; Rosenblatt's 1958 paper in Psychological Review; Principles of Neurodynamics (1962). Confirm these before they appear in game text.
