# One Banana Two Banana: design document

Dec 9, 2026

## The pitch

You have one banana plant. You end the game having turned the observable universe into about 10¹⁸⁵ bananas and counted every one of them.

The game has two halves, and the title names both: **growing** bananas, and **counting** them. Production makes bananas; counting turns them into bananas you own. Most idle games treat the number on screen as free. Here, counting is a resource with its own technology, from fingers to statistical sampling to counting probes at the edge of the universe, and much of the game's pressure comes from having more bananas than you can count.

The look starts where Universal Paperclips starts: a line of text and a button. Everything else appears as the player earns it.

```
Two bananas.

[ Pick a banana ]
```

## Design principles

These are the rules every mechanic below has to pass. Most come from the reference-game reviews in this folder (Universal Paperclips, Antimatter Dimensions, Swarm Simulator) and from Gradient's handover.

1. **Two bottlenecks, always.** Growing and counting each cap the other. At any moment one of them binds, and the player's job is to notice which. (Swarm Simulator's larvae taught this: a shared constraint makes every choice an allocation.)
2. **The interface is the story.** New panels, a change of units, or a number that stops fitting on the screen are the story beats. There is no cutscene and almost no narration: a log line here and there, as in Paperclips.
3. **Every upgrade changes play.** No purchase only unlocks the next purchase (design checklist item 12).
4. **Automation is earned, and it automates the player.** Each act's chores are retired by the next act, through challenges or milestones, never sold (Antimatter Dimensions' ladder).
5. **Scenes, not traps.** Disasters (the blight, hurricanes, the counting horizon) are scripted beats the player can't fail, with a choice inside them. No save is ever ruined.
6. **Waiting is never punished.** Bananas rot, but not while the player is away: absence refrigerates the inventory.
7. **Real banana facts, pushed to absurdity.** Bananas really are clones, really are berries, really are slightly radioactive, and the plant really fruits once and dies. Each fact becomes a mechanic, and the joke escalates with the numbers.
8. **An ending.** The game ends at the last countable banana, about 10 hours in. A New Game+ ("Two Banana") follows for those who want it.

## Shape of the game

| Act | Title | Target time | Scale | Count reaches | New in the interface |
| --- | --- | --- | --- | --- | --- |
| 1 | One Plant | 0–30 min | One plant, one stall | 10³ | Ripeness, price, suckers |
| 2 | The Plantation | 30 min–2 h | Hectares | 10⁸ | Land, workers, varieties, counting machines |
| 3 | The Company | 2–4 h | Continents | 10¹⁵ | Ships, markets, products, research, the Banana Standard |
| 4 | Banana Planet | 4–6.5 h | Earth | 10²⁶ | Genetics, banana size, matter conversion, radiation |
| 5 | Banana Cosmos | 6.5–9 h | Galaxies | 10⁵⁴ | Seed launches, climates, the counting horizon |
| 6 | The Count | 9–10 h | Planck scale | 10¹⁸⁵ | Splitting, the final count |
| — | Two Banana | After the ending | — | — | New Game+ |

Each act ends on a **scene**: a scripted event that changes the units the game is played in.

| Scene | When | What happens |
| --- | --- | --- |
| Lost count | Act 1, at 11 bananas | The counter reads "More than ten bananas." Counting becomes a mechanic |
| The Blight | End of Act 2 | A fungus kills the plantation's only variety; the player replants with new ones |
| The Banana Standard | End of Act 3 | Money disappears; every price is in bananas |
| Earth is bananas | End of Act 4 | The last non-banana matter on Earth is converted; the map is yellow |
| The horizon | End of Act 5 | Bananas past the counting horizon can't be counted; the player must shrink bananas instead of spreading them |
| The last banana | End of Act 6 | The final count; credits; "Two banana." |

## The counter

The counter is the whole game's one permanent element, so its behaviour is designed in detail.

**Words, then digits.** The count is written in words: "One banana." "Two bananas." At 11 it reads "More than ten bananas." and stays that way until the player buys **Toes** (count to 20), then **Tally marks** (digits). The number format then improves with counting technology:

| Counting technology | Display | Counting rate |
| --- | --- | --- |
| Fingers | Words to ten | 1/s |
| Toes | Words to twenty | 2/s |
| Tally marks | Digits | 5/s |
| Abacus | Digits with thousands separators | 50/s |
| Ledger clerks | Digits | 500/s per clerk |
| Mechanical calculator | Digits | 10⁴/s |
| Punch cards | Short scale ("4.2 million") | 10⁶/s |
| Computer | Scientific (4.2e15) | 10⁹/s, upgradable |
| Sampling | "About 4.2e26 ± 3%" | Proportional to the pile (see below) |
| Counting probes | Scientific, per region | Per probe, limited by light speed |
| The Count | Exact, in words again | — |

The final count is shown in words again, so the game's last screen echoes its first.

**Counted and uncounted.** Production goes into an **uncounted pile**. Counting moves bananas from the pile to the **counted** total at the counting rate. Only counted bananas can be sold, spent or used as score. When the uncounted pile grows faster than counting, the counter shows the gap ("…and a pile of uncounted bananas"), and the player knows counting is the bottleneck.

**Sampling (Act 4).** Exact counting can't keep up with planetary production, so the player switches to estimates. Sampling counts a fraction of the pile instantly, with an error. The error shrinks as 1/√(sample size), so better sampling costs quadratically more. Markets accept estimates within a tolerance; each act's buyers have a tighter tolerance than the last. Precision against speed is the Act 4 counting decision.

## Act 1: One Plant

### Opening

The player owns one mature banana plant carrying one bunch of 135 bananas (9 hands of 15). The only button is **Pick a banana**. Each click adds one green banana. Nothing else is on screen until the first banana ripens.

### Mechanics

| # | Mechanic | Rule | Why |
| --- | --- | --- | --- |
| 1 | Picking | One click, one banana, from the plant's bunch | The Paperclips opening: one button, one number |
| 2 | Ripeness | Picked bananas age: green → yellow at 30 s, spotted at 2 min, brown at 5 min, gone at 10 min. Inventory is a queue of age buckets | Gives the inventory a shelf life, so selling has timing |
| 3 | The first colour | The interface is black and white. The first yellow banana is the first colour on screen, and ripeness is the only thing ever shown in colour | A minimalist story beat; ripeness is readable at a glance |
| 4 | The stall | Unlocks with the first yellow banana. Sell at a price you set (cents) | Money and a price decision |
| 5 | Demand | Sales per second = demand × (25¢ / price)^1.5 for yellow bananas; green sell at 40% of that, spotted at 60%, brown never | A Paperclips-style price curve, with ripeness on top |
| 6 | The plant fruits once | When the bunch is empty, the plant must be cut down (button). A new plant takes 60 s to fruit | A real banana fact, and the first wait |
| 7 | Suckers | A growing plant puts up a sucker (pup) every 20 s. Each pup becomes a plant | The first generator chain: plants make pups, pups become plants |
| 8 | Desuckering | Per plant, choose: keep one pup (it fruits 50% bigger and 30% sooner) or keep all (more plants, smaller bunches) | Quality versus quantity, a choice that matters again at every scale |
| 9 | Pick a hand | Upgrade: a click picks 15 bananas. Then **Cut the bunch**: one click, the whole bunch | Click power, kept modest (principle: the clicker phase ends fast) |
| 10 | Counting | At 11 bananas the counter stops ("More than ten bananas."). Toes, Tally marks and the abacus cost money | Introduces the second bottleneck early, when it's cheap to fix |
| 11 | Banana bread | Brown bananas can be baked: 3 brown bananas → 1 loaf in a 60 s oven; loaves sell for 2 dollars | The first by-product, and the first reason a brown banana isn't a loss |
| 12 | Peels | Every sold or baked banana leaves a peel. Peels can be composted: 10 peels → 1 compost; compost makes plants grow 10% faster, up to a cap | The first resource network: waste becomes yield |
| 13 | Fruit flies | When more than 50 brown bananas pile up, fruit flies appear and eat 1% of brown bananas per second. A vinegar trap (cheap) stops them | A small, fair penalty for neglect, solvable once |
| 14 | The monkey | Every few minutes a monkey appears for 10 s and steals a hand. Clicking it shoos it away and drops a "monkey favour" | The golden-cookie pattern: attention rewarded, absence not punished (the monkey steals only while you watch) |
| 15 | Monkey favours | Three favours befriend a monkey, who then picks one banana per second | The first automation, earned by attention |
| 16 | Log lines | Short messages in a console below the counter, Paperclips-style ("The plant has fruited. It will not fruit again.") | The only narration |

**Act 1 ends** when the player owns 10 plants and the land is full: "There is no more room by the house."

## Act 2: The Plantation

| # | Mechanic | Rule | Why |
| --- | --- | --- | --- |
| 17 | Land | Buy hectares; price ×1.15 each. Each hectare holds up to 2,000 plants | The first exponential cost |
| 18 | Density | Yield per plant falls as density passes the optimum (1,800 per hectare): above it, each extra plant costs 0.05% of every plant's yield | An optimum to find, not a maximum to fill |
| 19 | Workers | Pickers (pick 10/s), cutters (cut finished plants and replant automatically), packers (ripeness sorting) | The Act 1 chores, automated by hiring |
| 20 | Monkey crew | Befriended monkeys can be trained (money) into a crew: cheaper than pickers, but they eat 1 banana in 10 they pick | A cheaper, leakier alternative |
| 21 | Varieties | Each plant is a variety with its own stats: yield, ripening speed, price, disease resistance, climate. Start: Gros Michel (high yield, high price, no resistance) | Builds per plantation (Realm Grinder's factions, in fruit) |
| 22 | Clones | Every pup is a clone of its mother. A plantation's **diversity** is the share of its largest variety, inverted | The monoculture risk the Blight cashes in |
| 23 | Tissue culture | A lab multiplies plantlets: each subculture cycle (2 min) multiplies them ×4, up to the lab's capacity | A second, faster generator chain for planting |
| 24 | Fertiliser and potassium | Plants need potassium. Each bunch uses 1 potassium; potash costs money; without it yield halves | A running input, and the start of the potassium thread (radiation in Act 4) |
| 25 | Irrigation | Water per hectare; drought events halve unirrigated yield for 5 min | A random event with a permanent fix |
| 26 | Soil depletion | Monoculture depletes soil 1% per harvest; fallow land or mixed varieties restore it | Another cost of the simplest strategy |
| 27 | Ripening rooms | Store green bananas in cold rooms (ripening ×0.1), then gas them with ethylene to ripen all at once in 20 s | Control over timing: ripen when demand is high |
| 28 | Demand cycles | Demand at the stall varies over a 4-minute cycle (×0.5 to ×1.5), shown as a small arrow | Gives ripening rooms a job |
| 29 | Marketing | Signs, a mascot, stickers: each level ×1.1 demand | Paperclips' marketing lever |
| 30 | Counting machines | Ledger clerks and the mechanical calculator; clerks can be assigned to counting or bookkeeping (see 31) | Counting catches up with the plantation |
| 31 | Bookkeeping | Clerks not counting reduce costs (1% per clerk, capped at 30%) | Swarm-style allocation of the same unit |
| 32 | Hurricanes | Scripted early, then random: a hurricane flattens a share of plants. Insurance (a premium per minute) pays out | A choice between paying steadily and absorbing a loss |
| 33 | Peel hazard | Peels left on the ground make workers slip: −1% picking speed per 1,000 loose peels, until composting is automated | A running joke with a real cost |
| 34 | Challenges | Unlock at the plantation: replay a short plantation run under a constraint for a reward that automates a job. See "Challenges" below | Antimatter Dimensions' Normal Challenges |

### The Blight (scene)

At about 1 h 45 min, a fungus appears in the plantation. It spreads from plant to plant of the same variety: each minute, each infected plant infects 3 healthy plants of its own variety and none of others. Gros Michel has no resistance. The player can't stop it (it's the historical Panama disease), only slow it, and it ends Act 2.

What the player keeps: land, workers, labs, money, counting technology. What they lose: their Gros Michel plants. What they gain: **Seeds** (below), Cavendish and three other varieties, and the lesson that diversity is a stat. A player who already diversified loses less, so earlier attention pays without being required.

### Seeds: hold versus spend

Cultivated bananas are seedless. Wild bananas aren't. Seeds come from wild bananas collected in Act 2's jungle edge (a slow passive trickle per hectare of uncleared land, so clearing land has a cost) and from the Blight.

- **Held** seeds raise disease resistance across all varieties: +1% per seed, linearly, up to 90%.
- **Spent** seeds breed new varieties (Act 3), each with rolled stats.

Holding protects the plantation; spending improves it. The crossover moves through the game, as with Swarm's mutagen, but the spend side gets things holding can't (new varieties with new traits), which is the lesson from Swarm's weak mutations.

## Act 3: The Company

| # | Mechanic | Rule | Why |
| --- | --- | --- | --- |
| 35 | Shipping | Reefer ships carry green bananas to foreign markets. A voyage takes real time (2–8 min); bananas ripen en route at ×0.2 | Timed actions with a ripeness risk |
| 36 | Markets | Cities, each with its own demand curve, tolerance for ripeness, and saturation that recovers over time | Spreading sales is the puzzle, Swarm-style |
| 37 | Routes | Ports and routes are bought; each route has a capacity and a voyage time. Faster ships cost more | A logistics layer kept to a list, not a map |
| 38 | Products | Bread, chips, smoothies, ketchup, flour, banana beer, fibre (textiles), leaves (plates). Each takes bananas of a given ripeness and a factory | Every ripeness stage has a buyer, so nothing is waste |
| 39 | Recipes | Combining two products in the test kitchen may discover a new one (ketchup + chips → …). Each discovery is permanent and gives ×1.05 to all product sales | Discovery as a collection |
| 40 | Futures | Sell bananas for delivery at a fixed price and time. Failing to deliver costs double | A bet on your own production |
| 41 | Investments | A simple fund, Paperclips-style: low, medium or high risk | Money has a use once spending slows |
| 42 | Research lab | Fruit flies, the Act 1 pest, become the lab's research organism. Flies breed fast: research points per second come from the fly colony | A pest turned into a resource; a real genetics joke |
| 43 | Research list | One-time upgrades bought with research: faster ships, better sampling, stronger ethylene, tissue culture capacity, product efficiency | The Act 3 sink, priced on Gradient's idle-engine rule (×5 or more each) |
| 44 | Breeding | Spend seeds to cross two varieties. The child rolls stats between and beyond its parents (seeded RNG, no save-scumming) | Builds you make rather than pick |
| 45 | Variety library | Keeping at least one plant of every variety ever bred gives +1% yield per variety | A persistent collection (Egg, Inc. artifacts) |
| 46 | Rival fruit | A rival company takes market share in your cities; you win share back with price, quality and marketing | A market opponent who doesn't need combat |
| 47 | Tourism | A giant banana sculpture at the plantation draws tourists: income that grows with the plantation's size | A small, visible reward for being big |
| 48 | Infinite monkeys | Monkeys given typewriters produce text. Each monkey has a tiny chance per second of producing a usable research paper; papers give research points. The chance grows with log(monkeys) | The infinite monkey theorem as a research source, and the monkeys' last promotion |
| 49 | Computers | Counting computers replace clerks; the count switches to scientific notation | The counter's format changes again |
| 50 | Banana index | Market prices drift with your own supply: flooding a market lowers the global index | The player's success starts to move the world |
| 51 | Company milestones | Milestones by bananas shipped retire Act 2's chores: automatic replanting, automatic ripening schedules, automatic routes | Eternity Milestones: the previous layer, automated |

### The Banana Standard (scene)

When the company's banana supply exceeds the world's money supply (at about 10¹⁵ bananas), banks start accepting bananas. Money disappears from the interface. Every price, from land to research, is now in bananas, and the player's bank balance is converted at the final rate. Spending bananas is now the only way to buy anything, which makes counting (only counted bananas can be spent) even more important. Act 3 ends: "The dollar is pegged to the banana."

## Act 4: Banana Planet

| # | Mechanic | Rule | Why |
| --- | --- | --- | --- |
| 52 | Terraforming | Convert land types to plantations: grassland, desert (greenhouses), ocean (floating farms), ice (heated domes), city (vertical farms). Each costs more and yields differently | A map of Earth as a progress bar |
| 53 | Genetic editing | Edit traits directly instead of breeding. Each edit costs research and seeds; edits stack | Breeding, automated |
| 54 | Breeding filters | Set rules ("keep any child with yield above X") and breeding runs itself | Effarig's glyph filter: choices automated |
| 55 | Banana size | A slider, unlocked by genetics. Larger bananas (up to Musa ingens, a real giant species) mean fewer, heavier bananas; smaller bananas mean more, lighter ones | Count and mass separate, which the rest of the game uses |
| 56 | Two scores | From here the game shows **count** (bananas) and **mass** (kg of banana). Markets pay by mass; achievements and the ending pay by count | Every size decision is a trade |
| 57 | Matter conversion | Banana fabricators turn other matter into bananas (rock, ocean, air). Each matter type has its own rate and its own cost in potassium | Paperclips' matter conversion, with the potassium constraint |
| 58 | Potassium scarcity | Potassium becomes the binding input: bananas need it, matter has little of it. Potassium extraction and recycling (peels hold potassium) become their own chain | A third bottleneck for one act |
| 59 | Radiation | Bananas contain potassium-40. Each banana adds about 0.1 µSv (one banana equivalent dose). The total dose is shown, with milestones: a Geiger counter clicks, regulators visit, the stockpile glows | A real fact, escalated |
| 60 | Decay heat | Potassium-40 decay heat becomes an energy source: power per second from the stockpile, which runs the fabricators | Radiation turns from joke to engine |
| 61 | Sampling | Exact counting gives way to estimates with error bars (see The counter) | The counting decision for this act |
| 62 | Planet milestones | Bananas laid end to end reach the Moon (2.1e9), the Sun (8.3e11); bananas weigh as much as Earth's oceans, then Earth (5e25) | "Bananas for scale" as a visible frontier |
| 63 | Weather control | Hurricanes become rare, then optional: a storm can be steered onto ocean farms to harvest them faster | A disaster turned into a tool |

### Earth is bananas (scene)

When fabricators run out of non-banana matter, the planet panel turns entirely yellow. Gravity is now the bananas' own; the log notes the planet's new name. Act 4 ends.

## Act 5: Banana Cosmos

| # | Mechanic | Rule | Why |
| --- | --- | --- | --- |
| 64 | Banana catapult | A mass driver launches bananas into orbit; each launch costs energy | The way off the planet |
| 65 | Peel sails | Peels become solar sails. Sail area (peels) sets the speed of seed pods | The peel thread pays off |
| 66 | Seed pods | Launch pods carrying a variety to a star system. Arrival takes game time proportional to distance | Spreading through space without combat |
| 67 | Climates | Each target planet has a climate (hot, cold, dry, high gravity…). A pod succeeds if its variety's traits suit the climate; failed pods are lost | Breeding and genetics pay off: the variety is the build |
| 68 | Orbital rings | Bananas in orbit form rings: a ring around a planet adds a production multiplier to it | A visible structure that grows |
| 69 | Dyson peel | A shell of peels around a star collects its light: energy for fabricators across the system | The cosmic energy source |
| 70 | Banana stars | Enough banana mass in one place ignites: a banana star (fusion bananas) gives energy and new matter types | Mass as a resource, again |
| 71 | Banana black hole | Above a threshold, a banana star collapses. A black hole eats nearby bananas (−count) but radiates energy | A choice: collapse for power, or hold mass back |
| 72 | Counting probes | Probes count bananas where they are. Their counts reach you at light speed, so distant bananas are counted late | Counting meets physics |
| 73 | Galaxy milestones | Bananas weigh as much as the Sun (1.7e31), the Milky Way (about 1e43), the observable universe's ordinary matter (1.2e54) | The last frontier for mass |
| 74 | Sector automation | Milestones by systems seeded: automatic pod targeting, automatic ring building, automatic fabricators | Act 4's chores, retired |

### The horizon (scene)

The universe expands. Bananas beyond the cosmological horizon recede faster than light, and no probe can report their count. The count, which has grown every second for eight hours, stops. The only way to raise the count further is to make bananas smaller where you can still see them. Act 5 ends: "We can no longer count further. We will count smaller."

## Act 6: The Count

| # | Mechanic | Rule | Why |
| --- | --- | --- | --- |
| 75 | Splitting | Split every banana in two. Count ×2, mass per banana ÷2. Each split costs energy, more for smaller bananas | The size slider (55) taken to its limit |
| 76 | Smaller physics | Each scale has a barrier: cells, molecules, atoms, nuclei, quarks. Passing one needs a research project | Steps as scenes inside the act |
| 77 | Planck bananas | The smallest possible banana is one Planck volume. The observable universe holds about 10¹⁸⁵ of them | The stupid amount, with a real ceiling |
| 78 | The final counter | Counting runs one last time, from the outermost bananas inward, displayed in words | The game's opening, returned |

### The last banana (scene)

The count runs in words, slowing near the end. The last line is the number of bananas in the universe, written out in full. Then the screen clears and shows:

```
One banana.
```

and, a moment later:

```
Two banana.
```

The credits follow. The second line is the New Game+ button.

## Two Banana (New Game+)

The only prestige layer, at the ending, as Gradient's design prefers (docs/act-2-design.md).

- You start with two plants instead of one.
- Every counting technology is a step ahead.
- The varieties you bred are kept in a seed bank.
- One new mechanic per run (a list of "mutations" of the rules: bananas ripen backwards; markets pay only for brown bananas; gravity is stronger). These are challenge runs for players who want them.
- A speedrun timer.

## Challenges (Act 2 onwards)

Short plantation runs under a constraint. Each reward automates the job the constraint made painful.

| Challenge | Constraint | Reward |
| --- | --- | --- |
| One Variety | Only Gros Michel, and the blight is always active | Automatic quarantine (infected plants are cut before they spread) |
| Hand-Picked | No workers or monkeys | Auto-pick from the stall |
| Ripe Only | Bananas ripen 10× faster | Automatic ripening rooms |
| No Counting | The counter shows words only | Automatic counting assignment |
| Desert | Half the water | Automatic irrigation |
| Fly Season | Fruit flies are permanent | Self-running research lab |
| Monkey Business | Monkeys steal every 30 s | Monkeys join automatically |
| Peel Floor | Peels can't be composted | Automatic composting |

## Automation ladder

| Chore | Done by hand in | Automated by |
| --- | --- | --- |
| Picking | Act 1 | Monkeys (attention), then pickers (Act 2) |
| Cutting and replanting | Act 1 | Cutters (Act 2), company milestones (Act 3) |
| Selling and pricing | Act 1 | A price autopilot (research, Act 3) |
| Ripening timing | Act 2 | Ripening schedules (company milestone) |
| Counting | Acts 1–3 | Machines, computers, then sampling and probes |
| Routes and shipping | Act 3 | Route automation (milestone) |
| Breeding | Act 3 | Editing and filters (Act 4) |
| Terraforming and fabricators | Act 4 | Sector automation (Act 5) |
| Seed-pod targeting | Act 5 | Sector milestones |

By Act 6 the player makes three kinds of decision: how small to split, where to spend energy, and when to start the final count.

## Resource map

| Resource | Comes from | Spent on | Act |
| --- | --- | --- | --- |
| Bananas (uncounted) | Plants, fabricators | (Become counted) | 1 |
| Bananas (counted) | Counting | Selling; from Act 3's end, everything | 1 |
| Money | Sales, products, investments | Land, workers, labs, research equipment | 1–3 |
| Peels | Every banana used | Compost, sails, potassium recycling | 1–5 |
| Compost | Peels | Growth speed | 1 |
| Potassium | Potash, matter, peels | Every bunch; fabricators | 2–5 |
| Seeds | Wild bananas, the Blight | Breeding; held for resistance | 2–4 |
| Research | Fruit flies, monkeys at typewriters | Research list, editing | 3–6 |
| Monkey favours | The monkey event | Monkeys | 1–3 |
| Energy | Decay heat, Dyson peels, banana stars, black holes | Fabricators, launches, splitting | 4–6 |
| Mass | Bananas × banana size | Markets (by mass), stars, black holes | 4–6 |

## Offline progress

Offline, the game computes production and counting in closed form (as Swarm Simulator does), and the inventory is refrigerated: ripening runs at ×0.1, so a night away turns no yellow bananas brown. Timed actions (ships, pods) complete. A "while you were away" panel shows what changed. Random events (monkeys, hurricanes, flies) don't happen offline.

## Pacing targets

Following the idle-engine rules in docs/act-2-design.md:

- Something to buy every few seconds in Acts 1–2, every 20–40 seconds later.
- Repeatable upgrades ×2; one-time upgrades ×5 or more.
- Each act's opening minute shows at least one new button.
- Scenes at the target times in the act table, checked by a bot playthrough.
- The count roughly follows log₁₀(count) ≈ 18 × hours in Act 3 onwards (10¹⁵ at 4 h, 10⁵⁴ at 9 h), then jumps through Act 6.

## Interface

- **One column of text** on a white page, a system font, plain buttons. No icons, no art.
- **Colour only for ripeness:** green, yellow, spotted, brown. The final yellow planet panel is the largest coloured area in the game.
- **Panels appear in place** as they unlock, in reading order, with a one-line log entry each.
- **The log** shows the last five lines, Paperclips-style.
- **Number display** follows counting technology (above).
- **Tooltips with time to afford** on every price (design checklist item 7).
- **Playtest tools**, as Gradient keeps them: speed, jump to act, add resources.

## Prototype plan

The same stack as Gradient: TypeScript with no build step, a pure `core.ts` holding every rule, a bot that plays the game for pacing reports, and Playwright checks. Build order:

1. Act 1 complete (mechanics 1–16), with the bot reaching "no more room" at about 30 minutes.
2. The counting system across all its stages, since every act depends on it.
3. Act 2 to the Blight.
4. A vertical slice of each later act (two or three mechanics each) to test the scale changes before filling them in.

## The mockup

`mockups/banana/` builds the whole game. `pnpm pace:banana` reports its pacing, and test/banana.test.ts holds it to a baseline. Where it differs from this document:

| Where | This document | The mockup | Why |
| --- | --- | --- | --- |
| Workers (19, 20) | Hired one at a time | Pickers, packers and the monkey crew come in tens | One at a time, the plantation outgrew anything a player would click |
| Cutting (19) | Cutters cut finished plants | From Act 2, one click of Cut clears 20 spent plants | Clearing the whole plantation with one click left nothing for cutters to do, and nobody hired them |
| Counting | (not specified) | Takes the freshest bananas first | Oldest first meant everything counted was already brown, and Act 2 spiralled |
| Ripening rooms (27) | Store green bananas | Rooms are bought: the first holds 5,000 bananas, and each more triples the capacity | A choice made while building, not yet tested against unlimited rooms |
| Estates abroad (Act 3) | — | Each adds a fixed area, twice the last one | Doubling the land you own made every hectare from Act 2 a multiplier on the rest of the game, so playing Act 2 slowly finished the game sooner |
| Challenges | From Act 2 | Any time in Acts 2–3, from one hectare, under Act 2's rules; the goal is 100,000 bananas | Locked to before the Blight, a slow player could miss all eight for good |
| Breeding filters (54) | The player sets the rule | Keeps a child only if it out-yields the best so far, and leaves the seeds for the next edit | The filter is automation, and it was starving the edits, which cost seeds too |
| Potassium scarcity (58) | Potassium becomes the binding input in Act 4 | It never binds: the crust holds about six times what bananas need, and extraction (×3, twice) and the low-potassium edit bank enough for the mantle and core. Potassium synthesis was removed, since nothing was left for it to do | Making it bind would be an Act 4 redesign, left until the late acts are playtested |
| Act 4 | — | The stockpile's decay heat is the fabricators' energy | Spending kilograms slows growth: hold versus spend, as with the Seeds |
| Splitting (75) | Energy, more for smaller bananas | Each split costs 0.6% more than the last. The universe's energy stops growing in Act 6, except through Vacuum energy, and space holds five minutes of it. The Splitting array and Vacuum energy cost research | Act 6 otherwise ran in twenty minutes |
| Interface | One column; the last five log lines; times to afford in tooltips | The game on the left, the log (six lines) and shop on the right; times to afford in the shop's text | Nothing moves under the pointer: lines keep their space once they appear and only grow, the shop closes gaps only once the pointer leaves it, and new lines wait while the pointer is on a button |

The bot's times (seed 1, four clicks a second): Act 2 at 0:30, Act 3 at 1:46, Act 4 at 3:52, Act 5 at 6:01, Act 6 at 8:58, the end at 9:49.

## Open questions

These are structural, so I've given alternatives with a recommendation rather than choosing.

1. **Should counting gate spending?** (a) Yes, as above: only counted bananas can be spent. (b) Counting is a score multiplier only, and production is always spendable. (c) Counting gates only the ending. *Recommendation: (a).* It's the title's half of the game. (b) makes counting optional, and (c) makes it a late surprise.
2. **Prestige before the ending?** (a) None; only Two Banana after the credits. (b) A soft prestige at the Blight (replant with seeds). (c) A replantable plantation that resets every act. *Recommendation: (a), with the Blight as a scripted partial reset.* That keeps the 10-hour single run and still gives Act 2 its reset beat.
3. **How real should the history be?** The Blight mirrors Panama disease, which really ended Gros Michel. The banana trade also has a real, violent political history (the "banana republics"). *Recommendation:* use the biology freely and keep the company satirical but apolitical, without the trade's real history.
4. **Size or count as the late-game axis?** (a) Both, as above: mass for markets, count for the ending. (b) Count only, with splitting as a pure multiplier. *Recommendation: (a)*, because the trade between them is what gives Acts 4–6 decisions.
5. **How much clicking?** (a) Clicking ends with monkeys in Act 1. (b) Clicking stays useful all game, like Cookie Clicker. *Recommendation: (a).* The game is about counting, not clicking.
