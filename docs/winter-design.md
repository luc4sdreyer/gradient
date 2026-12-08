# Gradient: the winter

The winter runs from the end of Act 1 to backpropagation: 1969 to 1986. The money is gone, the machines are gone, and the act ends with backprop learning XOR on the screen where it failed. This document records two rounds of proposals for how to play it. In the first, A ("You are backprop") was chosen, built and played, and wasn't fun. The second round diagnoses why and proposes E to H; E (random hidden units) is the current design.

## What the prototype's playtest said

Lucas's feedback on the first winter, which had you place the lines of a hidden layer by hand (decision log, round 10):

- **Watching backprop run is a great reward** for finishing the section. Keep it.
- **Placing two or three lines by hand is frustrating,** and less fun than Act 0's single line. The feeling of starting over matters, but this isn't the way to get it.
- **Insight generation is fine:** your own correct samples earn it.
- **Every upgrade must have an effect on play** (principle 11). Linnainmaa and Werbos only unlocked the next research upgrade.

The bot spent about 8 minutes in that winter. The Act 2 design budgets about 15.

## Four proposals

### A. You are backprop (chosen, built, set aside)

The winter's real unsolved problem was credit assignment: when a network gets a point wrong, which hidden unit is to blame? The player does that job.

- **What you do:** the hidden units are perceptrons that train themselves, as in Act 1. What they lack is targets. You paint points to say which unit is responsible for them, and that unit learns to fit. You never drag a line. Insight comes from correct samples, as before.
- **How it feels like starting over:** you're the learning rule again, as in Act 0's opening, but for a harder rule. This plays principle 1 ("the player is what gets automated") a second time.
- **What the research does:**
  - Linnainmaa shows who's to blame, as a hint.
  - Werbos assigns blame automatically and brings back idle income.
  - Rumelhart, Hinton and Williams take over completely, and backprop automates exactly the job you were doing.
- **Genre systems:** earned automation and halted progression.
- **Risk:** "assign the hidden targets" has to be readable without a tutorial, and it's the most work of the four.

### B. A research economy

The winter becomes a small generator game, with Insight as the only currency. You don't hand-wire anything.

- **What you do:** start with one researcher at a chalkboard making 1 Insight per second, then hire grad students and rent mainframe hours. Each paper you buy is a multiplier or a new generator: Linnainmaa, Werbos, Hopfield (1982), Boltzmann machines (1985), then backprop.
- **How it feels like starting over:** the numbers. Income drops back to single digits and runs the early exponential curve again.
- **Genre systems:** generators, a research tree and multipliers. It's the "enforced idleness" after heavy active play that the design guide recommends.
- **Gain:** the cheapest to build, and it meets principle 11 by construction.
- **Cost:** generic, and it replaces the Insight generation the playtest liked. Problems stop needing understanding for the whole winter.

**Kept for later.** Lucas sees a research economy as a strong system for Act 2 or later, where research is the main way forward rather than an interlude. The obvious place is Act 4, when the player becomes research director and the AI starts writing its own papers.

### C. The underground lab

This expands the Act 2 design's W3 option: you keep a small group of researchers alive on scraps of money.

- **What you do:** a trickle of money from teaching posts and contracts with the rival symbolic-AI labs pays the researchers you choose to fund. Each one makes Insight; unfunded researchers drift out of the field (spend versus hold).
- **Act 2 consequences:** whoever stays decides which Act 2 branch opens first: convolution (the 1980 neocognitron), memory (Hopfield networks) or backprop sooner.
- **How it feels like starting over:** a garage lab after a funded one.
- **Gain:** real decisions and a story told through mechanics.
- **Cost:** a management layer, which is Act 3's job. Real researchers "leaving the field" would misrepresent real people, so they'd be fictional or named by role.

### D. Winter challenges

Antimatter Dimensions' way of starting over without a reset: replay old content under handicaps.

- **What you do:** replay Act 0 and Act 1 problems under the winter's constraints: no photocells (no funding), one sample per minute (a shared mainframe), coarse weights, noisy labels.
- **Rewards:** each challenge pays Insight plus a permanent effect carried into Act 2, such as auto-fire or a better starting learning rate.
- **How it feels like starting over:** literally back to AND with nothing, using the single line the playtest liked.
- **Genre systems:** challenges that teach a mechanic and reward mastery.
- **Cost:** replaying old content risks feeling like a grind, and the winter shows no progress towards the hidden layer.

### Side by side

| | A. You are backprop | B. Research economy | C. Underground lab | D. Challenges |
| --- | --- | --- | --- | --- |
| How it feels like starting over | You're the learning rule again | Income back to 1/s | A garage lab | Back to AND |
| Hand-placed lines | None | None | None | Single line only |
| Insight generation | Kept | Replaced by generators | Replaced by researchers | Kept, from challenges |
| Fit with the theme | Best: it is the history | Weak | Good | Medium |
| Build cost | Highest | Lowest | High | Medium |
| Main risk | Readability | Feels generic | A management layer too early | Feels like a grind |

**Why A:** it's the only proposal where the backprop run pays off something you did, so the reward the playtest liked becomes stronger. It's also the only one where the research upgrades' effects come out of the history: a hint, then partial automation, then all of it.

## A as built (set aside in round 12)

Kept as a record of what was tried; the prototype no longer plays it.

### The rule you play

A network with one hidden layer gives an answer by combining what its hidden units say. Each winter problem fixes how:

| Problem | Units | Output | Points that need blame |
| --- | --- | --- | --- |
| XOR | 2 | Red where every unit says red (AND) | The blue points |
| Island | 3 | AND | The blue points |
| L | 2 | Red where any unit says red (OR) | The red points |

With AND, every red point must be red to every unit: there's no choice. A blue point only needs one unit to say blue, and which unit is the choice. With OR, it's the other way round. So each problem's choice points are one colour, and the player's whole job is sharing them out: XOR's two blue corners go one to each unit, the island's blue sea goes to three units, one side each, and the L's red arms go one to each unit.

Each unit is a perceptron, trained continuously on its own targets:
- the points with no choice, at their label;
- the choice points blamed on it, at the other label;
- other points: none.

The network's lines move by themselves as you paint.

### What the player sees and does

- **Blame chips:** "Blame: Unit 1 · Unit 2 (· Unit 3) · Nobody" pick the brush. Painting drags across points; Nobody erases.
- **The plot:** each unit's line carries its number. Choice points nobody is blamed for are faint. Points blamed on the brush's unit get a yellow ring. Wrong points are circled, as everywhere else.
- **Clear blame** replaces Reset line, and the Flip sides button and the output chips go: the units choose their own sides, and the output is fixed by the problem.
- **Impossible jobs show themselves.** Blame both of XOR's blue corners on one unit and that unit thrashes, as the single line did in the Navy demonstration: it has been asked to do XOR.
- **Fire and Insight are unchanged:** your own correct samples earn Insight, mistakes cost 1.5 times as much, and a streak proves the problem solved.

### The research chain

Each step automates part of what the player was doing, ending with backprop doing all of it.

| Research | Cost | Requires | Effect |
| --- | --- | --- | --- |
| Reverse-mode differentiation (Linnainmaa, 1970) | 180 Insight | XOR solved | A hint: each wrong point nobody is blamed for shows the number of the unit nearest to changing its mind. Each sample is worth ×2 Insight. |
| Errors, propagated backwards (Werbos, 1974) | 700 Insight | Island solved | Wrong samples nobody is blamed for take the hint: they blame themselves on that unit. A graduate student fires 2 samples a second, earning Insight and assigning blame. Idle income is back, and the L mostly solves itself. |
| Backpropagation (Rumelhart, Hinton and Williams, 1986) | 3,500 Insight | L solved | Smooth units, blame for every point sent to every unit at once. The network trains itself from random weights, and XOR is learned on screen. |

"Nearest to changing its mind" is the unit whose line is closest to the point; a gradient would put most of the blame there too. In a prototype, automatic blame solved the island to 94% within a minute of firing, so it belongs to Werbos, after the island: the player blames XOR and the island by hand, and the job is automated just as the L would make it tedious.

### What changes in the prototype

- XOR's blobs were a little tighter (spread 0.14, was 0.17), so its two blue corners could each be separated from the red points with a margin like the island's and the L's. E put them back to 0.17.
- The state gains a blame list per hand-wired network, so the save moves up a version (`gradient-proto-v9` after merging the spring).
- The bot reads each problem, then paints the blame its known wiring implies, as it used to set the known lines.

## Second round: why A wasn't fun

Lucas's verdict on A, played (decision log, round 12): the XOR-by-hand mechanic "just isn't fun". Placing lines (the first winter) and assigning blame (A) failed in the same ways, so a better puzzle isn't the fix:

1. **A puzzle, not a loop.** Each problem has one answer, found once; after that you click Fire or wait. Nothing grows from the decision. The genre's engine is production racing against cost, and the winter had neither until Werbos.
2. **The wrong place on the interactivity spectrum.** The design guide says to alternate heavy active play with enforced idleness. The winter sits between the Navy demonstration and the spring, the two most hands-on stretches of the game, yet both designs made it the most manual part.
3. **Automation of a job that never got rote.** "When a task becomes rote, the cure should be something the player earns." Three puzzles never become rote, so Werbos taking over felt like nothing.
4. **Indirect control.** Act 0's line is fun because you drag it and it moves. Painting blame and waiting a second or two for units to drift lost that.

### E. Random hidden units: Rosenblatt's answer (chosen)

The Mark I perceptron had a layer of association units wired at random and never trained (Rosenblatt, *Principles of Neurodynamics*, 1962). Nobody could train a hidden layer, so you buy random ones.

- **What you do:** each purchase adds a fixed random line to the current problem. The output unit learns how much to trust each, by the Widrow–Hoff rule you earned in Act 1. Accuracy climbs as the lines pile up.
- **The loop:** units cost Insight at rising prices; better accuracy earns more Insight per sample (60% is break-even, as always), and a mainframe fires samples blind from the start, so the winter is the idle valley between two active stretches. Fire still earns, and your own streak still proves a problem solved.
- **How it feels like starting over:** a messy plot, one cheap unit at a time.
- **Measured** while proposing it (median of 12 random draws, least-squares output): XOR reached 94% with 8 random units and 98% with 12; the island 93% with 12 and 96% with 16; the L 94% with 12 and 98% with 20.
- **The payoff:** backprop does XOR with 2 units where you needed a dozen random ones. A number shrinking is an idle game's reward.
- **The research chain** follows the history: Linnainmaa redraws units that contribute nothing, Werbos nudges every unit along the gradient (partial training), and backprop trains them all.
- **Genre systems:** generators against exponential costs, multipliers (proofs), enforced idleness, earned automation.

### F. Features by hand

Through the 70s and 80s people engineered features by hand. You buy named features (x², y², x·y, |x|, the distance from a point) and the perceptron's line bends into a curve.

- **Gain:** XOR collapses with one purchase of x·y, a real "aha". The 1986 paper was titled "Learning representations by back-propagating errors", so "backprop learns the features you bought" is a strong payoff.
- **Cost:** choosing what to give the network is close to the spring's "choose the units", and each problem again has one right answer.

### G. Batch jobs on a shared mainframe

No real-time computing: you fill in a job card (which problem, how many random hidden layers to try), submit it, and the results come back minutes later. Jobs queue and run while you're away.

- **How it feels like starting over:** time slows down, from live photocells to overnight punch cards.
- **Genre systems:** timed actions, queues and offline progress, which the game already has.
- **Cost:** drifts towards B's research economy, kept for later, and turns into padding unless what goes on the card is a real decision.

### H. A short winter

A 2–3 minute interlude: a newsreel and the three research purchases, paid with Insight held over from Act 1. Hevipelle's regret about Antimatter Dimensions' Time Dilation (the design guide) says weak content is worse than none.

- **Gain:** the cheapest, and it gives the spring room. Backprop's payoff points back to the hour of moving lines by hand in Acts 0–1.
- **Cost:** the feeling of starting over mostly goes.

### Side by side

| | E. Random units | F. Features | G. Batch jobs | H. Short winter |
| --- | --- | --- | --- | --- |
| A loop that grows a number | Yes: units bought → accuracy → Insight | Partly | Yes, through queued jobs | No |
| Place on the spectrum | The idle valley | Mixed | The idle valley | Barely there |
| Backprop payoff | A dozen random units → 2 trained | Learns your features | Answers come instantly | Points back to Act 0 |
| Overlaps with | Nothing much | The spring | B, kept for later | Nothing |
| Build cost | Medium | Medium | Medium–high | Lowest |

**Why E:** it answers all four problems. It is a loop rather than a puzzle, it is quiet between two active stretches, its automation is the Widrow–Hoff rule you earned in Act 1, and the plot changes the moment you buy.

## E in detail

### The rules

- **The network.** Each winter problem has its own hidden layer of threshold units. Unit k is a line through a random point of the data's box at a random angle, drawn from the problem's own seeded sequence, so a run is repeatable. Every problem starts with 2.
- **The output.** It takes the units' ±1 answers and a bias, with the weights Widrow–Hoff settles on: least squares, solved directly, with a little ridge to keep them finite. A new unit starts with no say and the output eases onto its new weights in about a second, so a purchase visibly lands.
- **Buying units.** "Random unit" is in the shop, bought for the problem in hand, up to 40. Prices grow ×1.3 per unit from 12 Insight on XOR, 25 on the island and 40 on the L. Each problem keeps its own units.
- **Units are the generator** (round 13). The mainframe runs every unit you have wired, on every problem, at half a sample a second each, so each purchase raises Insight per second at once, and units bought on a solved problem keep paying. Accuracy decides how much each sample earns.
- **Income.** As in Act 0: a correct sample earns the problem's value (×1, ×1.5, ×2, times 1.1 per problem solved), a mistake costs 1.5 times as much, so 60% breaks even. The mainframe fires blind, offline too; your own Fire adds to it. Every network starts above break-even (XOR 72%, the island 84%, the L 79%), so the winter never starts at a dead stop.
- **Solving.** Your own streak: 30 on XOR, 40 on the island, 50 on the L. In the winter a mistake takes one off the streak instead of breaking it (round 13), so any network above 50% gets there in time; a better one gets there faster (about 68 samples from XOR's starting 72%, 33 at 95%). The lab keeps the old rule, which Act 0's Cloud is built on. Solving is no longer what paces the winter: the prices of the next problem and the research are.
- **No dips.** Least squares minimises squared error, not mistakes, so an extra unit can lower accuracy. The seeds were chosen so that each problem's sequence never loses more than half a point as units are bought:

| Units | 2 | 4 | 6 | 8 | 10 | 12 | 14 | 16 | 20 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| XOR | 72% | 82% | 88% | 91% | 98% | 98% | 98% | 99% | 100% |
| Island | 84% | 87% | 87% | 88% | 89% | 92% | 94% | 95% | 96% |
| L | 79% | 84% | 89% | 91% | 91% | 95% | 96% | 96% | 99% |

### What the player sees

- Faint lines for the units, the shaded region for the network's answer, and wrong points circled. A unit just bought or rewired flashes in ink and fades over 1.5 s.
- The network diagram that the spring uses, here showing the hidden layer growing and the output weights, the only thing that learns.
- "XOR · 8 random units" above the plot, and "per second from the mainframe" under Insight, rising with each unit bought, in red when the network is below break-even.
- The backprop card and log compare: XOR ended the winter with so many random units, backprop needs 2.

### The research chain

| Research | Cost | Requires | Effect |
| --- | --- | --- | --- |
| Reverse-mode differentiation (Linnainmaa, 1970) | 650 Insight | XOR solved | Every 15 s the unit with the smallest output weight is rewired at random. The new line is kept only if the network gets fewer points wrong (or as many, with a smaller squared error), so accuracy only ever rises. From 4 units it takes XOR from 82% to 91% in a minute and 99% in 3. |
| Errors, propagated backwards (Werbos, 1974) | 2,500 Insight | Island solved | Every line moves down the gradient of the squared error, through a smooth stand-in for its threshold, and the output refits. A graduate student fires 2 samples a second. |
| Backpropagation (Rumelhart, Hinton and Williams, 1986) | 9,000 Insight | L solved | Smooth units, all trained at once: the spring begins, and 2 units learn XOR on screen. |

### Pacing

With units as the generator and the softer streak (round 13), the problems cost 325 (island) and 1,100 (L) Insight. The attentive bot spends 10:51 in the winter: XOR solved at 0:19, the island at 2:09, the L at 4:56, backprop learning XOR at 10:51, with 11, 13 and 19 units at the end. The novice spends 11:50. The Act 2 design budgets about 15 minutes. Before round 13 it was 11:01 and 12:23; the blame winter took 6:37 and 8:05.

### What to watch in playtest

- Whether buying units feels like a loop or a shopping list: the line flash and the diagram are the feedback.
- Whether Linnainmaa's rewiring reads as the research working: one flash every 15 s and accuracy creeping up.
- The stretch between Werbos and backprop (4:13 for the bot) offers only more units: since round 13 they raise output, so it should read as an idle climb rather than a dead stretch.

## The second half (round 14)

Lucas, on the 11-minute winter: the loop is good, so don't rebalance it; add to it until the winter lasts about 20 minutes, with the sense of progression coming from a rising production rate, and big numbers as a free reward. Everything before Werbos is unchanged.

### What it adds

- **Undergraduates** (after Werbos): a repeatable generator, 600 Insight and ×1.15 each. Each fires a sample a second for you, as you would, so their correct samples count toward your streak: they are the autoclickers. They earn offline too.
- **Semiconductor upgrades**, each doubling the mainframe, in order:

| Upgrade | Cost | Also requires |
| --- | --- | --- |
| Semiconductor memory (Intel 1103, 1970) | 1,600 | Werbos |
| The microprocessor (Intel 4004, 1971) | 4,800 | |
| The Altair 8800 (1975) | 40,000 | The L solved |
| The VAX-11/780 (1977) | 300,000 | Stripes solved |

- **Two problems after the L**, each with its own seeded units, chosen so accuracy never dips:

| Problem | Pays | Cost | First unit | Streak | Units: 2 → 8 → 16 → 24 → 30 |
| --- | --- | --- | --- | --- | --- |
| Stripes: diagonal bands, red and blue in turn | ×8 | 10,000 | 160 | 60 | 71% → 80% → 93% → 94% → 96% |
| Two islands: two red discs in a blue sea | ×25 | 180,000 | 2,000 | 70 | 73% → 81% → 91% → 95% → 96% |

  Their values are set so that opening one never lowers output: the new problem's starting network out-earns the last one at 95% (a unit test keeps it so). At ×5 and ×12 the bot's Insight per second fell on each purchase, by 17% and 10%.
- **Backprop** now needs Two islands solved and costs 1.5 million. The winter's Insight stays in the winter: the spring starts from 0, since its first prices are 10 (a graduate student) and 100 (a workstation), and a winter's leftovers would buy its first minutes outright.

### Pacing and production

The attentive bot's winter takes 21:03 (Werbos at 6:28 as before, backprop learning XOR at 93:32); the novice's 21:59. Its Insight per second at each purchase:

| Purchase | Island | Linnainmaa | L | Werbos | 1103 | 4004 | Stripes | Altair | Two islands | VAX |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Insight a second | 9 | 20 | 19 | 63 | 114 | 253 | 335 | 3,267 | 3,800 | 27,591 |

The longest gaps without a one-time purchase are 3:28 (VAX to backprop) and 3:19 (Altair to Two islands), filled by units and undergraduates.

### Notes

- With undergraduates, the late problems solve themselves within seconds of opening; what they offer is a higher value per sample and a new set of cheap units.
- The L still opens slightly below the island's output (the bot's Insight per second goes from 20 to 19). It is part of the loop Lucas asked to keep, so it is left alone.

## The idle winter (round 18)

Lucas asked for the bot's player metrics across the game (`pnpm metrics`), then for the winter to get the spring's idle economy (docs/act-2-design.md, "The idle engine"). Acts 0–1 stay as they are: there the player is still learning, and placing the line well is its own reward.

### What the metrics showed

Measured by the attentive bot, which buys the moment it can, so its waits are a lower bound:

| | Act 0 | Act 1 ch. 1 | Act 1 ch. 2 | Act 1 ch. 3 | Winter before | Winter now | Spring |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Length | 27:51 | 14:46 | 14:41 | 13:57 | 20:53 | 20:59 | 35:02 |
| Purchases a minute | 1.9 | 2.4 | 1.8 | 2.4 | 6.8 | 23 | 15.8 |
| Wait between purchases: median | 21 s | 22 s | 27 s | 19 s | 6.4 s | 1.8 s | 2.6 s |
| 90th percentile | 1:04 | 35 s | 39 s | 42 s | 14 s | 4.9 s | 7.9 s |
| Longest | 2:40 | 1:47 | 1:56 | 1:18 | 49 s | 32 s | 36 s |
| Time in waits over 30 s | 54% | 49% | 55% | 44% | 26% | 3% | 3% |
| Longest wait between gates | 4:46 | 7:31 | 7:56 | 3:30 | 3:28 | 2:10 | 5:16 |
| Income: orders of magnitude | 2.3 | 1.4 | 1.0 | 1.1 | 4.1 | 16.7 | 14.4 |
| Time to double income | 3:43 | 3:10 | 4:13 | 3:41 | 1:32 | 23 s | 42 s |
| Prices paid | 300 – 5e4 | 1.8e4 – 7.5e5 | 2.9e5 – 4.8e6 | 2.1e6 – 4e7 | 12 – 1.5e6 | 12 – 1.3e19 | 10 – 3.7e20 |

The old winter grew income 4 orders of magnitude where the spring grows 14 to 17, and spent a quarter of its time in waits of over 30 seconds. The lab is slower still, by design: Fire and the line are the game there.

### What changed

The loop is the same (units → accuracy → Insight, problems bought and solved by streak, the research chain to backprop); the economy around it follows the spring's three layers.

- **Producers.** Undergraduates go on sale once XOR is solved (was Werbos), from 15 Insight. Random units still cost ×1.3 each, but each problem's first unit is priced against the economy when it opens: 12, 40, 8,000, 250 million and 3 trillion.
- **A repeatable multiplier.** The night shift: the mainframe runs ×2 as fast a level, at ×10 the price (from 60).
- **Gates of ×5 or more.** Each semiconductor upgrade runs the mainframe ×5 (was ×2). Linnainmaa and Werbos multiply Insight per sample ×5 on top of what they do; each solved winter problem ×3 (was ×1.1).
- **Two papers:** Hopfield networks (1982, ×10, after the Altair) and Boltzmann machines (1985, ×10, after Two islands): the field's slow return before backprop.
- **A milestone for the producer.** The mainframe's multipliers outgrow the undergraduates within five minutes (they fire 58% of the samples at 74:00, 5% at 78:00). Terminals for the undergraduates, on sale at 100 of them, make them fire at the mainframe's speed, chips and night shift included, so from then on they fire about three quarters of the samples (77% at 83:00, 76% at 92:00).
- **Prices tuned in timeline order** with `pnpm tune --from winter`, to the old winter's minutes (island 1:54, Linnainmaa 3:15, L 4:33, Werbos 6:30, 1103 7:00, terminals 8:00, 4004 9:00, Stripes 10:54, Altair 12:42, Hopfield 14:30, Two islands 16:00, VAX 17:24, Boltzmann 19:00, backprop 20:54): from 2,100 for the island to 1.3e19 for backprop.

The spring's Insight still starts from 0, so nothing after the winter moved (6 s later throughout). The novice's winter takes 21:24 (was 21:59).

### What to watch in playtest

- Whether the units loop survives: later problems open with cheap units that climb steeply, but the bot still maxes the last three problems at 40.
- Whether the night shift's ×2 reads as "the number got bigger" or as clutter beside the chips.
