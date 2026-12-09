# Swarm Simulator: a design document from the source

Dec 9, 2026

## About this document

Swarm Simulator (Evan Rosson, 2014; version 1.0 in February 2015, 1.1 in May 2017) is one of the four reference games in docs/design-of-idle-games.md, cited for turning a generator chain into resource-management puzzles and for mutagen, a prestige currency that pays while it sits unspent. This document reconstructs its design from its source: every unit, upgrade, ability and mutation, the formulas behind them, and what Gradient can take from it.

**Source.** `swarmsim/swarm` on GitHub, commit `06b4f40` of Aug 27, 2024 (version 1.1.17, which removed real-money purchases). The game is CoffeeScript on AngularJS. The rules live in `swarmsim-coffee/app/scripts/services` (`unit.coffee`, `upgrade.coffee`, `effect.coffee`, `game.coffee`, `achievement.coffee`, about 1,700 lines); the content is a table exported from a Google Sheet (`tables/src/*/data.ts`: 53 units, 102 upgrades and abilities, 121 achievements). In-game descriptions come from `views/desc`. Every number below is read from those files.

**Scale.** Swarm is small next to Antimatter Dimensions: one prestige layer, three resource tabs, and a single long generator chain. Its depth comes from how its few resources constrain each other, not from content volume.

**Notation.** Numbers like 1e30 are powers of ten. The game caps every unit at 1e100000 and uses decimal.js for numbers beyond 1e308.

## The shape of the game

| Stage | Unlock | New resource | What the player does |
| --- | --- | --- | --- |
| Meat | Start: 35 meat, 10 larvae | Meat, larvae | Hatch drones, then queens, nests, and up a 20-tier chain |
| Territory | 5 queens | Territory | Hatch military units whose only job is territory, which buys expansions (larva multipliers) |
| Energy | 3.3e12 meat buys the first nexus | Energy, crystals | Cast abilities: rushes, time skips, cloning |
| Mutagen | 40 hatcheries or 80 expansions | Premutagen, then mutagen | Ascend (prestige) to activate mutagen; spend it on mutations or hold it for larvae |

There is no ending. The last meat unit, Overmind VI, is a tier-20 producer, and the game continues until the player stops ascending.

## The engine: a polynomial, not a tick

Swarm doesn't simulate production tick by tick. It stores each unit's count at the last time the state changed (the "reified" time) and computes every count at any later time in closed form.

- **Producer paths.** For each unit, the game lists every chain of producers that leads to it. A path of length d contributes a term c·t^d / d!, where c is the count of the path's first unit times the product of each link's production rate. A unit's count after t seconds is

  ```
  count(t) = count₀ + Σ_d  c_d · t^d / d!
  ```

  Meat, with 20 tiers above it, is a polynomial of degree 20.
- **Reify on change.** Every purchase first reifies the state (writes the current counts and resets the clock), then applies the change. Between purchases, nothing is stored; the screen evaluates the polynomial.
- **Exact offline progress.** Because counts are a formula of elapsed time, a week away is one evaluation, exactly as accurate as a second. The "welcome back" screen shows the difference.
- **Time skips are free.** Swarmwarp adds 15 minutes to the elapsed time; a game-speed multiplier scales it. Both are one line of code.
- **Exact time-to-afford.** Every cost shows how long until it is affordable. For degree 1 and 2 the game solves the polynomial directly (linear or quadratic formula); above that it bisects, to 0.2 s, in at most 50 steps.
- **Caps** (only energy has one) are applied by clamping the polynomial's value, which is exact because energy produces nothing.

This is the "closed-form calculation" approach in docs/design-of-idle-games.md's offline table, made general: it works for any chain, because every chain is a polynomial.

## Larvae: the shared bottleneck

Every unit in the game costs **one larva** (plus meat, or energy, or lower-tier units). Larvae are the single input every purchase competes for, and they come from a few places:

| Source | Rate |
| --- | --- |
| The invisible hatchery | 1 larva/s at the start |
| Hatcheries (upgrade) | +1 larva/s per level; first costs 300 meat, ×10 per level |
| Expansions (upgrade) | Hatchery output ×1.1 per level; first costs 10 territory, ×2.45 per level |
| Achievement bonus (upgrade, 5 levels) | Larva output ×(1 + 0.001 × achievement points) per level; 5e6 meat and 500 territory, ×10,000 |
| Unspent mutagen | 0.1 larva/s each, unaffected by hatchery multipliers |
| Mutant hatcheries (mutation) | Hatchery output ×log10(10 + n) |
| Larva Rush, Clone Larvae (abilities) | One-off bursts |

**Unit prices never rise.** A drone costs 10 meat and a larva, forever. Upgrades have exponential costs, but units don't, so the game's tension is not the usual cost-versus-production seesaw. The constraint is the larva flow: how to divide a fixed number of larvae per second between meat units, military units and energy units. Expansions (which need territory, which needs military, which needs larvae) are how the flow grows.

**Cocoons** let the player park larvae: a cocooned larva can't be spent, but it counts for Clone Larvae. They exist to protect a stockpile from "buy max" clicks.

## The meat chain

Twenty tiers. Each tier produces the one below; tier n produces n units of tier n−1 per second. Every unit costs one larva, a fixed amount of meat, and a fixed number of the tier below, which is consumed.

| Tier | Unit (in-game name) | Produces | Meat cost | Also costs |
| --- | --- | --- | --- | --- |
| 1 | Drone | 1 meat/s | 10 | — |
| 2 | Queen | 2 drones/s | 810 | 100 drones |
| 3 | Nest | 3 queens/s | 72,900 | 1,000 queens |
| 4 | Greater queen | 4 nests/s | 6.6e6 | 10,000 nests |
| 5 | Hive | 5 greater queens/s | 5.9e8 | 1e5 greater queens |
| 6 | Hive queen | 6 hives/s | 5.3e10 | 1e6 hives |
| 7 | Hive empress | 7 hive queens/s | 4.8e12 | 1e7 hive queens |
| 8 | Neuroprophet | 8 empresses/s | 4.3e14 | 1e8 empresses |
| 9 | Hive neuron | 9 prophets/s | 3.9e16 | 1e9 prophets |
| 10 | Neural cluster | 10 neurons/s | 3.5e18 | 1e10 neurons |
| 11 | Hive network | 11/s | 3.1e20 | 1e12 |
| 12 | Lesser hive mind | 12/s | 2.8e22 | 1e14 |
| 13 | Hive mind | 13/s | 2.5e24 | 1e16 |
| 14 | Arch-mind | 14/s | 2.3e26 | 1e19 |
| 15 | Overmind | 15/s | 2.1e28 | 1e23 |
| 16–20 | Overmind II–VI | 16–20/s | 1.9e30 to 1.2e38 | 1e28, 1e34, 1e41, 1e49, 1e58 |

Meat costs rise ×90 per tier (×81 from drone to queen). The lower-tier cost rises ×10 per tier, then faster from tier 11.

**Sacrifice is the core decision.** Building the first nest destroys 1,000 queens, which were your whole drone income. The game warns before the first purchase of tiers 3–6 ("Your first nest will take a long time to regenerate the queens sacrificed to build it. Consider hatching more queens first.", shown until you own 2,000 queens). Each tier is an investment that pays back only once it has replaced what it consumed, and the chain's polynomial growth makes the payback time the thing to judge.

**The fiction turns into intelligence.** From tier 8 the units stop being bugs: neuroprophets, hive neurons, neural clusters, hive networks, lesser hive minds, hive minds, arch-minds, the Overmind. "Your neural networks have finally formed a single greater intelligence, primitive though it may be." The swarm's endgame is a mind built from neurons, which is Gradient's subject told as a bug story.

### Upgrades on the chain

Each meat unit has two repeatable upgrades, priced in units rather than meat:

| Upgrade | Effect | First cost | Cost growth | Appears at |
| --- | --- | --- | --- | --- |
| *Unit* production (e.g. "Drones gather more meat") | That unit's output ×2 | 66 of that unit | ×666 per level | 67 owned |
| *Unit* twin ("Multiple drones hatch from each larva") | Each larva makes 2× as many of that unit | 1 unit of the tier above | ×10 per level (×12 to ×20 for the overminds) | 1 of the tier above |

Production upgrades multiply output per unit; twin upgrades multiply units per larva, which is the scarce input. Twin upgrades become the main larva multiplier of the late game: each level halves the larva cost of a tier.

## Territory and the military

At 5 queens the territory tab opens. Military units have one purpose: they produce territory, which buys expansions. They cost meat and a larva and nothing else.

| Tier | Unit | Meat cost | Territory/s |
| --- | --- | --- | --- |
| 1 | Swarmling | 750 | 0.07 |
| 2 | Stinger | 337,500 | 3.15 |
| 3 | Arachnomorph | 1.5e8 | 141.75 |
| 4 | Culicimorph | 6.8e10 | 6,379 |
| 5 | Locust | 3.1e13 | 287,044 |
| 6 | Roach | 1.4e16 | 1.3e7 |
| 7 | Giant arachnomorph | 6.2e18 | 5.8e8 |
| 8 | Chilopodomorph | 2.8e21 | 2.6e10 |
| 9 | Wasp | 1.3e24 | 1.2e12 |
| 10 | Devourer | 5.7e26 | 5.3e13 |
| 11 | Goon | 2.6e29 | 2.4e15 |

Each tier costs ×450 the meat and produces ×45 the territory, so **higher tiers are 10× less meat-efficient and 45× more larva-efficient.** Which tier to buy depends on which resource is binding: early, meat is scarce and swarmlings win; later, larvae are scarce and the newest tier wins. It's a two-resource puzzle with no correct answer that holds for long.

Military units don't produce each other; the military is a flat set of producers, not a chain. Two upgrades per unit:

- **Twin** (×2 units per larva; meat ×500 and larvae ×50 per level).
- **Empower**, one per unit, repeatable: destroys all of that unit, multiplies its territory output ×1.5e18 and its meat cost ×1.5e29, and adds a Roman numeral to its name (Swarmling II, III…). First costs 1.1e32 meat for swarmlings, ×1.5e29 per level. It turns an old unit into a larva-cheap, meat-expensive one, which keeps early tiers useful in the late game.

**Expansions** cost territory (10 at first, ×2.45 each) and multiply hatchery larvae ×1.1 each. They are the link that makes the military matter: territory exists only to raise the larva flow. Five expansions finish the tutorial.

## Energy and abilities

**Nexus.** Five one-time upgrades build nexuses. Each produces 0.1 energy/s and raises the energy cap by 10,000.

| Nexus | Meat | Energy | Larvae | Unlocks |
| --- | --- | --- | --- | --- |
| 1 | 3.3e12 | — | — | Larva Rush, Swarmwarp; gives 2,000 energy |
| 2 | 3.3e15 | 625 | — | Meat Rush |
| 3 | 3.3e18 | 2,500 | 3.3e6 | Territory Rush; nightbugs |
| 4 | 3.3e21 | 10,000 | 3.3e7 | Clone Larvae; moths; Cocooning (3.3e21 meat) |
| 5 | 3.3e24 | 36,000 | 3.3e9 | House of Mirrors; bats |

**Abilities** cost energy at a fixed price and can be cast any number of times:

| Ability | Energy | Effect |
| --- | --- | --- |
| Larva Rush | 1,600 | Larvae equal to 40 minutes of production, plus 100,000 |
| Swarmwarp | 2,000 | Skip 15 minutes of game time (energy doesn't advance) |
| Meat Rush | 1,600 | 2 hours of meat, plus 1e11 |
| Territory Rush | 1,600 | 2 hours of territory, plus 1e9 |
| Clone Larvae | 12,000 | Double your larvae and cocoons, capped at 100,000 s (about 28 hours) of larva production |
| House of Mirrors | 2,500 | Double every military unit, no cap |

**Lepidoptera** are energy units, bought with energy and a larva. Their effects approach a limit: each gives 1 + (max − 1)·(1 − 1/(1 + 0.001·n)), so half the bonus arrives at 1,000 units. Nightbugs raise the energy cap toward ×6, moths raise nexus output toward ×2, bats raise ability power toward ×1.6.

**Crystals** are frozen energy with no cap that survive ascension. Buying a hatchery or expansion gives 500 crystals, at most once every 30 minutes; they could also be bought with real money until 2024.

The energy tab is the active-play layer: a slow, capped currency spent on bursts that only pay if the player chooses the moment (Clone Larvae just after a large larva stockpile, House of Mirrors once the army is big).

## Mutagen and ascension

### Earning mutagen

From the 40th hatchery and the 80th expansion, each purchase may also give **premutagen**: guaranteed at exactly level 40 (or 80) and every 8th level after, otherwise with a 20% chance. The amount is ×1.2544 per hatchery level or ×1.12 per expansion level (±10%). The random rolls are seeded by the ascension's start time and the level, so reloading a save can't reroll them.

Premutagen does nothing until the player **ascends**: "restart on a new world". Ascension resets all units except crystals, mutagen and mutant units, and every upgrade except mutations. Achievements are kept. Premutagen becomes mutagen.

### The price of ascending: energy spent

Ascension costs energy, and the cost falls as the player spends energy on abilities during the run:

```
ascension cost = 5,000,000 × 1.12^ascensions / 2^(energy spent this run / 50,000)
```

With the base cap of 50,000 energy, a first ascension needs about 330,000 energy spent on abilities before the price falls under the cap (fewer with nightbugs raising the cap). Prestige is gated on using the active layer: a player who never casts can't ascend.

### Mutations

Mutagen buys two kinds of thing:

- **Unlocking a mutation** costs 1 mutagen for the first, then ×15,625 for each mutation already unlocked (1; 15,625; 2.4e8; 3.8e12…). There are ten, so the order matters.
- **Mutant units** for an unlocked mutation cost 1 mutagen each, at a flat price, and their effects grow slowly (logarithmically or toward a limit):

| Mutation | Mutant unit | Effect, with n units |
| --- | --- | --- |
| Hatchery | Mutant hatchery | Hatchery larvae ×log10(10 + n) |
| Meat | Mutant meat | Each meat tier's output ×(1 + k·(log10(10 + 0.1n) − 1)), with k from 0.48 for drones down to 0.022 for Overmind VI |
| Army | Mutant army | Territory ×(1 + 0.001·n^0.2) |
| Nexus | Mutant nexus | Energy production and energy cap toward ×2, but energy needed per halving of the ascension cost toward ×1.6 |
| Bat | Mutant lepidoptera | All abilities stronger, logarithmically |
| Clone | Mutant clone | Clone Larvae cap ×(1 + 1.8·(log10(10 + n) − 1)) |
| Swarmwarp | Mutant swarmwarp | Swarmwarp skips more time |
| Rush | Mutant rush | Larva, Meat and Territory Rush stronger |
| Each | Mutant each | More mutagen per spawn (×(1 + 0.5·(log10(10 + 0.1n) − 1))) |
| Frequency | Mutant frequency | Mutagen spawn chance from 20% toward 100% |

### Spend versus hold

Unspent mutagen produces 0.1 larva/s each, linearly; spent mutagen gives logarithmic bonuses. A player with 10 million mutagen gets a million larvae per second from holding it, while a million mutant hatcheries multiply hatchery larvae only ×6. Holding wins until the hatcheries and expansions catch up later in the run, which is why experienced players hold about 90% (docs/design-of-idle-games.md). The hatchery mutation's own description says it: "Raw mutagen produces larvae that doesn't benefit from hatchery mutations. Don't spend all your mutagen too early!"

### Respec

A respec refunds 100% of the mutagen spent on mutant units and resets the ascension's energy discount. It costs 30% of the current ascension cost in energy. One free respec comes with every third ascension, and the player starts with four. The changelog says respecs are meant for correcting mistakes, not for swapping mutations within a run.

## Achievements

121 achievements worth 2,410 points: milestones for each unit (first, then large counts), expansion counts up to 5,000, ascensions up to 20, mutations unlocked, and a few jokes (enter the Konami code, find the debug page, click the achievement's own slot). Points feed the Achievement Bonus upgrade, which multiplies larvae, so collecting pays in the scarce resource. Achievements survive ascension; the bonus upgrade doesn't.

## Interface

- **Tabs per resource** (meat, larvae, territory, energy, mutagen, achievements), each unit with a chart of its count and a joke line.
- **Buying by amount:** one, a typed number (scientific notation accepted), 25% or 100% of what's affordable, or an exact-cost link that buys enough of a lower unit to afford the next.
- **Time to afford** on every price, exact as described above, and "how long until the energy cap".
- **Upgrade notifications** with a per-upgrade threshold: notify when affordable with 1/n of your resources, or never. **Buy all upgrades** and **Buy cheapest upgrades** (those under 25% of resources) act only on the notified ones. This is the game's only automation.
- **Warnings** before costly first purchases (the sacrifice warnings) and before ascending.
- **Welcome back** screen with what changed while away; keyboard shortcuts; themes; number formats; save export and cloud saves.

## Resource map

| Resource | Comes from | Spent on | Ascension |
| --- | --- | --- | --- |
| Larvae | Hatchery, expansions, mutagen, rushes, cloning | Every unit (one each) | Reset |
| Cocoons | Larvae | Larvae (back); counted by Clone Larvae | Reset |
| Meat | Drones | Units, hatcheries, nexus, empower | Reset |
| Meat units | Larvae, meat, the tier below; the tier above | Higher tiers, their own production upgrades | Reset |
| Territory | Military | Expansions, achievement bonus | Reset |
| Energy | Nexus | Abilities, lepidoptera, ascension, respec | Reset |
| Crystals | Hatcheries and expansions (every 30 min) | Energy | Kept |
| Premutagen | Hatcheries from 40, expansions from 80 | (Becomes mutagen on ascension) | Converted |
| Mutagen | Ascension | Mutations, mutant units; produces larvae while held | Kept |
| Achievement points | Achievements | (Larva multiplier) | Kept |

## Why it works: a design analysis

**A shared input instead of rising prices.** Units have fixed prices, so the player never waits for a price to come down to production. Every choice is about where to send the next larva: meat, military or energy, and which tier. The economy is a flow network, which is what docs/design-of-idle-games.md means by "resource networks", built on a single generator chain.

**Sacrifice gives the chain a decision at every tier.** In most chain games a new tier is pure gain. In Swarm, a new tier eats the one below it, and the warning text says so. The question "is it time to build nests?" has a real answer that depends on the chain's growth rate, and the time-to-afford display lets the player judge it.

**Two multiplier axes per unit.** Production upgrades (×2 output, paid in the unit itself) and twin upgrades (×2 units per larva, paid in the tier above) attack different constraints. When larvae bind, twins matter; when meat binds, production does.

**Efficiency trade-offs inside a tier list.** Military tiers trade meat efficiency for larva efficiency by a fixed ×10 per tier. Empowering an old tier flips its trade-off again. The "best unit" changes as the binding resource changes, so the player keeps re-deciding.

**Active play as a gate, not a bonus.** Energy is slow and capped, abilities are strongest when timed, and ascension needs energy spent. An idle player progresses; a player who checks in and casts progresses faster and is the only one who can prestige.

**Mutagen's two uses pull in opposite directions.** Linear larvae from holding versus logarithmic multipliers from spending, plus a ×15,625 unlock cost that makes each new mutation a big decision, give the prestige layer a real dilemma rather than a shopping list.

**An exact engine makes everything else cheap.** Offline progress, time skips, time-to-afford and the cap estimate are each a few lines because counts are a polynomial. The design could afford many "how long until" displays because computing them was trivial.

**Weaknesses.** Automation stops at "buy all upgrades": the late game is a lot of clicking, which is the chore Antimatter Dimensions spends its challenges and milestones removing. One prestige layer and no ending means the late game is the same loop with bigger numbers. Mutation effects are weak (logarithms of logarithmic quantities), so after the first few the decision is mostly "hold".

## Lessons for Gradient

- **One scarce input that every producer consumes.** Larvae make the whole economy a single allocation question. Gradient's spring could have one: researcher time, GPU hours or labelled data, consumed by every hire and every experiment, with fixed prices for producers and exponential prices only for upgrades. It would change the spring from "buy the cheapest multiplier" to "where does the next unit of compute go".
- **Chains where building a tier consumes the tier below.** Promoting graduate students to postdocs, or postdocs to group leaders, at the cost of the students themselves, with Swarm's warning ("consider hiring more students first"), gives the generator chain from my earlier shortlist a decision at each tier, not just a price.
- **Two upgrade axes.** "Output per student" and "students per hire" (better recruiting, a twin upgrade) attack different constraints and keep both relevant.
- **The closed-form engine suits Gradient's pure core.** If the spring becomes a chain, counts as a polynomial of elapsed time give exact offline progress and exact time-to-afford, and `pnpm pace` could evaluate a run without stepping it. Worth considering before the chain is built, since retrofitting is harder.
- **Hold versus spend, with the crossover designed.** The parked Insight hold bonus (docs/handover.md) should follow Swarm's shape: holding pays in the scarce input, linearly; spending pays in multipliers, logarithmically; and the point where spending wins moves during a run. Swarm's own weakness (spending rarely wins) is the thing to tune against: the spend side needs effects that hold wins can't buy.
- **Prestige gated on spending the active currency.** Swarm's ascension price falls with energy spent. Gradient's ending could do the same with compute: the release (or the first prestige) gets cheaper the more the player has run experiments, so the active layer is required, not optional.
- **Time-skip abilities.** Swarmwarp and the rushes are cheap to build in a closed-form engine and are a natural fit for compute bursts in Act 3.
- **Where Gradient should differ.** Swarm's automation stops at bulk buying, and the late game shows it. Gradient's principle 1 says the player is what gets automated, so whatever Gradient takes from Swarm's economy should come with Antimatter Dimensions' habit of paying in automation once a chore is routine.
