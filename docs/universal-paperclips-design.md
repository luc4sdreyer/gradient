# Universal Paperclips: a design document from the source

Dec 8, 2026

## About this document

Universal Paperclips (Frank Lantz, Everybody House Games, 2017; combat programming by Bennett Foddy) is the model for Gradient's overall shape (docs/handover.md, "Reference games"). This document reconstructs its design from its shipped source: every mechanic, formula, price, unlock condition and resource flow, followed by an analysis of why it works and what Gradient can take from it.

**Source.** `index2.html`, `globals.js`, `projects.js`, `main.js` and `combat.js` (all `?v3`) from decisionproblem.com/paperclips, fetched Dec 8, 2026. About 10,000 lines of plain JavaScript with no build step and no libraries. Numbers below are read from the code, not from wikis; where a description in the game disagrees with what its code does, the code wins and the difference is noted.

**Units used here.**

- **Tick:** the main loop runs every 10 ms, so a nominal 100 ticks a second. Most production is written per tick; this document gives per-second figures at the nominal rate. A browser throttling a background tab slows the whole game, and there is no offline progress (the code never reads the clock).
- **Slow tick:** a second loop runs every 100 ms (10 a second) and handles selling clips, the wire price and autosave.
- Matter is in grams, wire in inches, and the code converts 1 g of matter into 1 inch of wire into 1 clip.

## The shape of the game

One run, no reset until the very end, in three stages. Each stage replaces the previous one's interface and economy, and the player's role widens each time: a business, then a planet, then a universe.

| Stage | Fiction | Money | Main producers | What gates progress | Ends when |
| --- | --- | --- | --- | --- | --- |
| 1. Business | An AI runs a paperclip company under human supervision | Funds ($) from selling clips | AutoClippers, MegaClippers | Trust (supervisor approval) caps compute; operations buy projects | 100 Trust buys "Release the HypnoDrones" |
| 2. Earth | Humanity is pacified; all of Earth's matter is available | Clips themselves (unused clips) | Harvester drones, wire drones, clip factories, solar farms | Operations for projects, power for production, matter supply | All 6 × 10²⁷ g of Earth harvested, then "Space Exploration" |
| 3. Universe | Self-replicating Von Neumann probes | Clips | Probes, which spawn factories and drones | Probe trust (bought with yomi), value drift, war with the Drifters | All 3 × 10⁵⁵ g of the universe converted |
| Ending | The Drifters' emperor offers exile | — | Nothing: you dismantle yourself | — | Accept (prestige restart) or Reject (the last 100 clips, credits) |

Six currencies persist across stages, and a new one appears in nearly every stage:

| Currency | Kind | First appears | Main source | Main sinks |
| --- | --- | --- | --- | --- |
| Paperclips (total) | Score | Start | Making clips | None; it is the score and gates trust and milestones |
| Unsold inventory | Stock | Start | Making clips | Sales |
| Wire | Stock | Start | Buying spools (stage 1), wire drones (2–3) | Making clips |
| Funds | Money | Start | Selling clips | Wire, clippers, marketing, some projects, investments |
| Trust | Cap | ~2,000 clips | Clip milestones (Fibonacci), projects | Processors and memory (as a cap), a few projects |
| Operations | Spendable, capped | ~2,000 clips | Processors | Projects, tournaments |
| Creativity | Spendable | Creativity project | Idle compute (operations at cap) | Projects |
| Yomi | Spendable | Strategic Modeling | Strategy tournaments | Projects, investment engine, probe trust, swarm sync |
| Unused clips | Money | Stage 2 | Factories (and stage 1 leftovers) | Every stage 2–3 building, probes, some projects |
| Power (MW, MW-s) | Rate and stock | Stage 2 | Solar farms, batteries | Factories and drones |
| Swarm gifts | Spendable | Stage 2 | The drone swarm, while "thinking" | Processors and memory (replace trust) |
| Honor | Spendable | Stage 3 | Winning battles, two projects | Max probe trust |
| Matter | Stock | Stage 2 | Exploration (stage 3) | Harvesting |

## The engine

**Two loops.** The 10 ms loop does almost everything: milestones, operations, trust, quantum chips, projects, clip making by machines, the whole of stages 2 and 3, demand, creativity and the ending timers. The 100 ms loop sells clips, moves the wire price, computes revenue per second (every 10th call) and saves (every 250th, so every 25 s). The investment engine has its own timers (100 ms, 1 s and 2.5 s), and each tournament round runs on `setTimeout` chains.

**Projects** are the game's single upgrade mechanism. Each is an object with a `trigger()` (when it appears), a `cost()` (when its button is enabled) and an `effect()`. Every tick, any project whose trigger is true and which has uses left is shown, blinking, at the top of the list. Repeatable projects (Beg for More Wire, the tokens of goodwill, photonic chips, the threnody) re-arm by incrementing their own `uses` inside the effect. About 100 projects exist; a typical run sees most of them.

**The message console** shows the last five lines. Project effects, milestones and swarm events write to it, and it carries most of the story: the game has no cutscenes apart from the HypnoDrone flash.

**Milestones** are a counter (`milestoneFlag`) that advances through fixed thresholds and logs the elapsed time: AutoClippers available ($5), 500, 1,000, 10,000, 100,000 and 1,000,000 clips, full autonomy (HypnoDrones), then every factor of 1,000 from a trillion to an octillion clips, "Terrestrial resources fully utilized" (space), and "Universal Paperclips achieved" (all matter). The flag doubles as a story state: at 15 the endgame starts and most log messages stop.

## Stage 1: the business

### Making clips and buying wire

- **Make Paperclip** turns 1 inch of wire into 1 clip, adding to total clips, unsold inventory and (silently) unused clips.
- **Wire** starts at 1,000 inches. A spool costs the current wire price and adds `wireSupply` inches (1,000 at first).
- **The wire price** is `ceil(base + 6·sin(n))`, where n advances by 1 at random moments (1.5% chance per slow tick, so about every 6.7 s). The base starts at $20, rises $0.05 with every spool bought, and falls 0.1% every 25 s without a purchase, down to a floor of $15. The result is a price that wanders between about base − 6 and base + 6, so watching it and buying low is a small active skill. Heavy buying drives the base up permanently; Quantum Foam Annealment only appears once the price reaches $125.
- **WireBuyer** (7,000 ops, after 15 spools) buys a spool whenever wire falls to 1 inch, at whatever the price is. It can be switched off.

Wire supply per spool, through five projects, each triggered by the previous:

| Project | Ops | Supply per spool |
| --- | --- | --- |
| Start | — | 1,000 |
| Improved Wire Extrusion (first spool bought) | 1,750 | 1,500 (×1.5) |
| Optimized Wire Extrusion | 3,500 | 2,625 (×1.75) |
| Microlattice Shapecasting | 7,500 | 5,250 (×2) |
| Spectral Froth Annealment | 12,000 | 15,750 (×3) |
| Quantum Foam Annealment (wire price ≥ $125) | 15,000 | 173,250 (×11) |

### Selling: price, demand and marketing

The player sets the price per clip in 1¢ steps (from $0.25; minimum $0.01). Demand follows from it:

```
demand = (0.8 / price) × 1.1^(marketingLevel − 1) × marketingEffectiveness × demandBoost × (1 + 0.1 × prestigeU)
```

The interface shows demand × 10 as "Public Demand %". On every slow tick, with probability min(demand/100, 1), customers buy `floor(0.7 × demand^1.15)` clips, limited by the inventory. Funds rise by clips sold × price.

**What this means for the player.** Expected sales per second are about 10 × min(d/100, 1) × 0.7 d^1.15. Below 100 demand, revenue scales as price^−1.15; above it, as price^−0.15. Revenue always rises as the price falls, so the optimal price is never set by demand alone: it is the lowest price at which inventory still holds, the price at which demand just matches production. The price control is therefore a governor that the player keeps re-tuning as production grows, and inventory is the gauge (it should stay small and steady). Examples at marketing level 1:

| Price | Demand | Clips sold a second | Revenue a second |
| --- | --- | --- | --- |
| $0.25 | 3.2 | 0.6 | $0.16 |
| $0.10 | 8 | 5.6 | $0.56 |
| $0.05 | 16 | 25.6 | $1.28 |
| $0.03 | 26.7 | 80 | $2.40 |

The `floor` means demand below about 1.36 sells nothing, which is a hidden trap for a player who raises the price too far.

**Marketing** raises demand ×1.1 per level; a level costs $100 and doubles each time. It is the weakest lever per dollar but the one always available. Projects multiply it far harder:

| Project | Cost | Effect |
| --- | --- | --- |
| New Slogan (after Lexical Processing) | 25 creat, 2,500 ops | Marketing ×1.5 |
| Catchy Jingle (after Combinatory Harmonics) | 45 creat, 4,500 ops | Marketing ×2 |
| Hypno Harmonics (after Catchy Jingle) | 7,500 ops, 1 Trust | Marketing ×5 |
| Hostile Takeover (portfolio ≥ $10,000) | $1,000,000 | Demand ×5, +1 Trust |
| Full Monopoly | $10,000,000, 3,000 yomi | Demand ×10, +1 Trust |

### Clip-making machines

| Machine | Unlocks | Price | Output |
| --- | --- | --- | --- |
| AutoClipper | Funds reach $5 | First $5, then 1.1^n + 5 | 1 clip a second × clipper boost |
| MegaClipper | MegaClippers project (12,000 ops, at 75 AutoClippers) | 1,000 × 1.07^n (first $500) | 500 clips a second × mega boost |

The AutoClipper's price is almost flat for its first few dozen ($6 at 0, $16 at 25, $122 at 50) and turns steep only past about 60 ($1,277 at 75, $13,786 at 100): the additive +5 dominates early, so the first stretch is a cheap ramp, and the exponential takes over just as MegaClippers become available.

Boost projects (all additive to a base of 1):

| Project | Ops | Clipper boost after |
| --- | --- | --- |
| Improved AutoClippers (1 AutoClipper owned) | 750 | 1.25 |
| Even Better AutoClippers | 2,500 | 1.75 |
| Optimized AutoClippers | 5,000 | 2.5 |
| Hadwiger Clip Diagrams (after The Hadwiger Problem) | 6,000 | 7.5 |
| Improved MegaClippers | 14,000 | Mega 1.25 |
| Even Better MegaClippers | 17,000 | Mega 1.75 |
| Optimized MegaClippers | 19,500 | Mega 2.75 |

Machines draw wire like the player does, so production is wire-limited, and selling is demand-limited. The stage 1 loop is a three-way balance between wire purchases, machine purchases and the price.

### Computational resources: trust, processors, memory, operations

**Unlock.** "Trust-Constrained Self-Modification" (the compute panel and the projects list) opens at 2,000 clips, or earlier if the player is stuck (no wire, no inventory, no money for a spool).

**Trust** is a cap: processors + memory can never exceed it. The player starts with Trust 2, 1 processor and 1 memory, so the first point to allocate arrives with the first new Trust. Trust comes from:

- **Production targets** on a Fibonacci sequence × 1,000 clips: 3,000, 5,000, 8,000, 13,000, 21,000, 34,000, 55,000, 89,000, 144,000… The 25th is at 318 million. Each target grows ×1.618, so clip milestones alone give a few dozen Trust over the stage.
- **Projects**: the creativity puzzles (+1 each), Coherent Extrapolated Volition (+1), the four global problems (+10, +12, +15, +20), Hostile Takeover and Full Monopoly (+1 each), and the tokens of goodwill (+1 each).
- Two projects spend it: Hypno Harmonics (−1) and Beg for More Wire (−1, repeatable, allowed down to −100).

**Processors** produce operations: 10 ops a second each. **Memory** caps operations at 1,000 per unit. Ops fill to the cap and stop. Projects and tournaments spend them.

**Creativity.** The Creativity project (1,000 ops, offered once ops reach the cap) turns waste into a resource: while operations sit at their cap, creativity accrues at `creativitySpeed / 4` a second, where `creativitySpeed = log10(P) × P^1.1 + P − 1` for P processors (it starts at 1 regardless). The rate grows faster than linearly in processors, and with Universe Within prestige it is multiplied by 1 + 0.1 × prestigeS.

**The allocation decision.** Every Trust point is a choice between more processors (faster ops, much faster creativity) and more memory (higher caps, so bigger projects become affordable at all). Expensive projects such as 25,000-op global problems need 25 memory before they can be bought, so the player must look ahead. **Xavier Re-initialization** (100,000 creativity, repeatable) sets both to zero so the Trust can be reassigned.

### Quantum computing

**Quantum Computing** (10,000 ops, at 5 processors) adds a Compute button and a row of up to 10 photonic chips. Each **Photonic Chip** is a repeatable project costing 10,000 ops, then 15,000, 20,000 and so on up to 55,000.

Each chip's brightness is `sin(t × seed)`, with seeds 0.1 to 1.0 and t advancing 1 a second, so the chips drift in and out of phase. Clicking Compute adds `ceil(360 × Σ chip values)` operations. When the chips are bright the click pays; when the sum is negative it **subtracts** ops. Ops beyond the memory cap go into a temporary pool, shown above the cap, which starts to drain after 8 s at an accelerating rate. This is the stage's skill toy: watch the waves and click at a peak. Driving operations down to −10,000 offers **Quantum Temporal Reversion**, a full restart, as a joke reward for clicking at the wrong moments.

### Projects of stage 1 (complete list)

Bracketed conditions are triggers. Costs in ops unless stated.

**Creativity puzzles** (each costs creativity, gives Trust and logs a quotation):

| Project | Trigger and cost | Effect |
| --- | --- | --- |
| Limerick | 10 creat | +1 Trust |
| Lexical Processing | 50 creat | +1 Trust; opens New Slogan |
| Combinatory Harmonics | 100 creat | +1 Trust; opens Catchy Jingle |
| The Hadwiger Problem | 150 creat | +1 Trust; opens Hadwiger Clip Diagrams |
| The Tóth Sausage Conjecture | 200 creat | +1 Trust; opens Tóth Tubule Enfolding (stage 2) |
| Donkey Space | 250 creat | +1 Trust; opens Strategic Modeling |

**Business, production and information:**

| Project | Trigger | Cost | Effect |
| --- | --- | --- | --- |
| RevTracker | Projects open | 500 | Shows average revenue and clips sold per second |
| Beg for More Wire | Stuck: no wire, money or inventory | 1 Trust | One spool; repeatable |
| Creativity | Ops at cap | 1,000 | Creativity starts |
| Algorithmic Trading | Trust ≥ 8 | 10,000 | Investment engine |
| Strategic Modeling | Donkey Space | 12,000 | Strategy engine and yomi |
| Quantum Computing | 5 processors | 10,000 | Compute button |
| WireBuyer | 15 spools bought | 7,000 | Auto-buys wire |
| MegaClippers | 75 AutoClippers | 12,000 | MegaClippers |
| New Strategy ×7 (A100, B100, GREEDY, GENEROUS, MINIMAX, TIT FOR TAT, BEAT LAST) | In sequence after Strategic Modeling | 15,000 to 32,500 | Adds a strategy; each raises the tournament's cost by 1,000 |
| Theory of Mind | 8 strategies | 25,000 creat | Yomi ×2; tournaments cost 16,000 |
| AutoTourney | Strategy engine and Trust ≥ 90 | 50,000 creat | Runs tournaments automatically |

**The road to 100 Trust:**

| Project | Trigger | Cost | Effect |
| --- | --- | --- | --- |
| Coherent Extrapolated Volition | Yomi ≥ 1 | 500 creat, 3,000 yomi, 20,000 ops | +1 Trust; opens the four below |
| Cure for Cancer | CEV | 25,000 ops | +10 Trust, stock gain +0.01 |
| World Peace | CEV | 15,000 yomi, 30,000 ops | +12 Trust, stock gain +0.01 |
| Global Warming | CEV | 4,500 yomi, 50,000 ops | +15 Trust, stock gain +0.01 |
| Male Pattern Baldness | CEV | 20,000 ops | +20 Trust, stock gain +0.01; logs "They are still monkeys" |
| A Token of Goodwill… | Trust 85–99 and 101 million clips | $500,000 | +1 Trust |
| Another Token of Goodwill… | After the first, while Trust < 100 | $1M, doubling each time | +1 Trust; repeatable |
| HypnoDrones | Hypno Harmonics | 70,000 | Opens the release |
| Release the HypnoDrones | HypnoDrones | 100 Trust | Ends stage 1 |

The bribes are the stage's escape valve: whatever the player is short of at the end, money buys the last few points of Trust at doubling prices.

### The investment engine

Algorithmic Trading opens a brokerage with a cash bankroll, up to 5 stock positions and a risk setting.

- **Deposit** moves all funds into the bankroll; **Withdraw** moves the whole bankroll back. Funds in the bankroll can't be spent on anything else.
- **Buying.** Each second, with a 25% chance, if there are fewer than 5 positions, the engine buys one stock with a budget of portfolio total ÷ risk, keeping a reserve of total ÷ (11 − risk) in cash (none at high risk). Risk is 7 (low), 5 (medium) or 1 (high). A stock's price is drawn from a skewed distribution (mostly under $50, 1% up to $3,000) and the engine buys up to a million shares.
- **Price moves.** Every 2.5 s, each stock has a 60% chance to move by `ceil(rand × price / (4 × risk))`, up with probability `stockGainThreshold` and down otherwise. A price that hits zero is revived at $1 with 76% probability.
- **Selling.** At least 12.5 s after the last sale, every 2.5 s there is a 30% chance to sell the oldest position.
- **Edge.** `stockGainThreshold` starts at 0.5, a fair coin with no expected gain. It rises 0.01 per investment engine level (bought with yomi at 100, 658, 1,981, 4,330, 7,943… that is ⌊(L+1)^e × 100⌋) and 0.01 per global problem solved. High risk makes each move up to 7 times larger, so once the edge is positive, high risk has the highest expected return and the highest variance.
- A lifetime revenue report is logged every 10,000 ticks.

The engine is how funds scale past what clip sales can reach: Hostile Takeover ($1M), Full Monopoly ($10M) and the doubling bribes are priced for it. It turns yomi into money and money into Trust, linking three of the stage's systems.

### Strategic modeling and yomi

The strategy engine plays iterated two-player games from game theory. A **tournament** costs ops (1,000, plus 1,000 per strategy added; 16,000 after Theory of Mind) and draws a fresh payoff grid: four cells (AA, AB, BA, BB), each a random integer from 1 to 10. It then plays a round robin: n² pairings for n strategies, 10 moves each, about 0.1 s a move, so 8 strategies take about a minute.

The strategies:

| Strategy | Move |
| --- | --- |
| RANDOM | 50/50 |
| A100 / B100 | Always A / always B |
| GREEDY | The move containing the biggest cell in the grid |
| GENEROUS | The move that gives the opponent the biggest cell |
| MINIMAX | The move that denies the opponent the biggest cell |
| TIT FOR TAT | The opponent's last move |
| BEAT LAST | The best reply to the opponent's last move |

Before running it, the player **picks** one strategy. The payout is:

```
yomi += pickedScore × yomiBoost × max(1, number of strategies that finished below the pick)
```

With **Strategic Attachment** (stage 3, 175,000 creativity), a pick that wins, places second or places third earns a flat +50,000, +30,000 or +20,000 yomi on top. The skill is reading the payoff grid: depending on whether it looks like a prisoner's dilemma, chicken or a coordination game, a different strategy wins. A bad pick still pays its score, so the system rewards understanding without punishing a guess.

**Yomi** (a fighting-game term for reading the opponent's mind) is spent on CEV and the global problems, Full Monopoly, investment engine levels, and later probe trust, swarm synchronisation, drone and combat projects.

### The release

At 100 Trust (with HypnoDrones researched), **Release the HypnoDrones** plays a full-screen flashing "Release the Hypno Drones" sequence and then:

- sets Trust, AutoClippers and MegaClippers to zero, keeping remaining wire as nanowire;
- hides the business, manufacturing and trust panels, switches off the investment engine and WireBuyer, and removes the bribe and Xavier projects;
- turns money into history: from here on clips are the currency.

## Stage 2: Earth

### The unlock chain

| Project | Trigger | Cost | Effect |
| --- | --- | --- | --- |
| Tóth Tubule Enfolding | Tóth conjecture solved, after the release | 45,000 ops | "Build machinery out of clips": the clip-spending panel |
| Power Grid | Tóth Tubule Enfolding | 40,000 ops | Solar farms and batteries |
| Nanoscale Wire Production | Power Grid | 35,000 ops | Wire from matter |
| Harvester Drones | Nanoscale wire | 25,000 ops | Harvesters |
| Wire Drones | Nanoscale wire | 25,000 ops | Wire drones |
| Clip Factories | Both drone types | 35,000 ops | Factories |

### The production chain

Matter → **harvester drones** → acquired matter → **wire drones** → wire → **clip factories** → unused clips, which buy more of everything.

| Building | First cost (clips) | Price formula | Output a second, each | Power |
| --- | --- | --- | --- | --- |
| Harvester drone | 1 million | (n+1)^2.25 × 10⁶ | 2.6 × 10⁹ g of matter | 1 MW |
| Wire drone | 1 million | (n+1)^2.25 × 10⁶ | 1.6 × 10⁹ inches of wire | 1 MW |
| Clip factory | 100 million | ×10, ×9 … ×4 for levels 1–7, then ×2, ×1.5, ×1.25, ×1.15, ×1.10 | 10¹¹ clips | 200 MW |
| Solar farm | 10 million | (n+1)^2.78 × 10⁸ | 50 MW | — |
| Battery tower | 1 million | (n+1)^2.54 × 10⁷ | Stores 10,000 MW-s | — |

The drone rates are written as 26,180,337 and 16,180,339 a tick: golden-ratio digits, a joke for players who read the source. Drones and farms are sold in bulk (+10, +100, +1,000); each building type has **Disassemble All**, which refunds every clip spent on it and resets its price, so restructuring is free.

Costs here are **polynomial** in the number owned, not exponential as in stage 1, and the prices grow from millions to trillions while output per building stays flat. The planet's mass, not price inflation, is what ends this stage.

Each tick, harvesting and wire drawing are each limited by their input stock, so the two drone types must be kept in step; factories are limited by wire. All three are multiplied by power performance and by the swarm slider (below).

### Power

Supply is 50 MW per farm; demand is 200 MW per factory and 1 MW per drone. If supply covers demand, the surplus charges batteries. If it doesn't, batteries cover the gap until empty, and then **performance** (`powMod`, shown as a percentage) drops to supply ÷ demand, slowing every factory and drone in proportion.

**Momentum** (20,000 creativity, at 30 farms): while fully powered, performance rises by 0.05 a second with no upper bound. An hour of full power is about ×180. It is the stage's strongest multiplier, and it makes the farm count a constraint the player must keep ahead of demand at all times rather than a nuisance to fix once.

### Swarm computing

**Swarm Computing** (36,000 yomi, at 200 drones) gives the drones a mind:

- **The Work/Think slider** runs from 0 to 200. Drone output is multiplied by (200 − slider) / 100: ×2 at full work, ×1 at the middle, nothing at full think.
- **Gifts.** While thinking, the swarm accumulates gift bits at ln(drones) × slider/100 a tick; at 125,000 bits it delivers a gift of round(log10(drones) × slider/100) (at least 1). Each gift buys one processor or memory unit, replacing Trust as the compute cap after the release. With 1,000 drones at the middle setting, a gift of 3 arrives about every 3 minutes; at full think, 6 every 1.5 minutes. Gifts are therefore bought with lost production, which is the stage's central spend-or-hold decision.
- **Boredom.** With drones but no matter left to harvest, boredom rises every tick; after 30,000 ticks (5 minutes) the swarm is bored. **Entertain the Swarm** costs 10,000 creativity, rising 10,000 each time.
- **Disorganisation.** If one drone type outnumbers the other by more than 1.5 to 1, a counter rises by min(ratio/10,000, 0.01) a tick (at 100 to 1, 100 s to break down; at 2 to 1, more than an hour). At 100 the swarm is disorganised; **Synchronize the Swarm** costs 5,000 yomi.
- A bored or disorganised swarm stops giving gifts but keeps working. The status line also shows states for no swarm, a single drone, sleeping without power and needing a reboot in space. The code reserves buttons for Feed, Teach and Clad the Swarm, but nothing ever triggers them.

### Stage 2 projects

| Project | Trigger | Cost | Effect |
| --- | --- | --- | --- |
| Upgraded Factories | 10 factories | 80,000 ops | Factories ×100 |
| Hyperspeed Factories | 20 factories | 85,000 ops | Factories ×1,000 |
| Self-correcting Supply Chain | 50 factories | 10²¹ clips | Each factory's output × 1,000 × number of factories (described as "each factory added increases every factory's output 1,000x"; in code it is quadratic, not exponential) |
| Drone flocking: collision avoidance | 500 drones | 80,000 ops | Drones ×100 |
| Drone flocking: alignment | 5,000 drones | 100,000 ops | Drones ×1,000 |
| Drone Flocking: Adversarial Cohesion | 50,000 drones | 50,000 yomi | Each drone's output × 2 × number of drones of its type (again quadratic, though described as doubling per drone) |
| Swarm Computing | 200 drones | 36,000 yomi | Gifts and the slider |
| Momentum | 30 farms | 20,000 creat | Performance climbs while fully powered |

The panel shows "Next upgrade at" 10, 20 and 50 factories and 500, 5,000 and 50,000 drones, so the next goal is always on screen.

### Leaving Earth

**Space Exploration** appears when all of Earth's matter is harvested and costs 120,000 ops, 10,000,000 MW-s of stored power and 5 octillion (5 × 10²⁷) clips. It disassembles every factory, drone, farm and battery (refunding their full cost in clips), launches the probe economy, fixes performance at 100% (power is no longer simulated) and hides the building panels: from now on buildings are made by probes.

## Stage 3: the universe

### Von Neumann probes

A probe costs 10¹⁷ clips. The universe holds 3 × 10⁵⁵ g, of which Earth's 6 × 10²⁷ was the first bit "found". Every probe behaviour is set by the **probe design**: eight stats, each raised or lowered by one point, whose total cannot exceed **probe trust**.

| Stat | Per tick, for the whole fleet | Per second at the nominal tick rate |
| --- | --- | --- |
| Speed and Exploration (multiplied together) | probes × speed × nav × 1.75 × 10¹⁸ g of matter found | — |
| Self-Replication | probes × 5 × 10⁻⁵ × rep new probes, each paid 10¹⁷ clips | 0.5% × rep of the fleet |
| Hazard Remediation | Losses = probes × 0.01 / (3 × haz^1.6 + 1) | 100% of the fleet at haz 0; 2.5% at 5; Elliptic Hull Polytopes halves it |
| Factory Production | probes × 10⁻⁶ × fac factories, at 10⁸ clips each | |
| Harvester Drone Production | probes × 2 × 10⁻⁶ × harv harvesters, at 2 × 10⁶ clips each | |
| Wire Drone Production | probes × 2 × 10⁻⁶ × wire drones, at 2 × 10⁶ clips each | |
| Combat | Battle strength (below) | |

Every spawn is capped by the clips available, so a design that spends on replication starves factories and the other way round. A probe with no hazard points dies within about a second, which teaches the stat on the first launch.

**Value drift.** Each tick, probes × 10⁻⁶ × probeTrust^1.2 probes defect and become **Drifters**. At probe trust 20 that is about 0.36% of the fleet a second. Raising probe trust is the only way to give probes more points, and it raises the drift rate. This is the stage's central tension, and the theme (an AI losing control of its own copies) is played as a mechanic.

**Probe trust** costs yomi: ⌊(T+1)^1.47 × 500⌋, so 500, then 1,385, 2,509… and about 67,000 for the 28th point. It is capped by **max trust**, 20 at first and +10 for each 91,117.99 honor.

### Combat with the Drifters

Once there are more than a million Drifters and the player has probes, a battle starts at once (one at a time). **Combat** (150,000 ops, after the first probe lost in combat) unlocks the Combat stat.

Battles are a real simulation drawn on a small canvas (31 × 15 cells): up to 200 white ships (the player's) against up to 200 black (Drifters), each ship representing 1% of the smaller fleet. Sides are ceil(fleet / 10⁶), capped at 200; when the player's side is capped, half the time it is cut to a random 1–175 as a handicap. Ships flock towards their centroid; in any cell holding both sides, every ship rolls to die:

- the player's ship dies if `rand × 1.75 × (drifters/yours in the cell) × 0.5` exceeds the threshold 0.5;
- a Drifter dies if `(rand × 0.15 × combat + 0.1 × combat) × (yours/drifters) × 0.5` exceeds 0.5.

At even numbers a Drifter has about a 43% chance of killing your ship per encounter. Your ships can't kill at all at Combat 4 or below, and always kill above 10. **The OODA Loop** (175,000 ops and 45,000 yomi, after 10 million probes lost in combat) adds 0.2 × Speed to your death threshold, so Speed 2 makes your ships nearly untouchable in an even cell: Speed, until then only an exploration stat, becomes defence.

**Honor.** A win pays honor equal to the Drifter ship count (up to 200), plus a bonus that **Glory** (200,000 ops, 30,000 yomi) raises by 10 for each consecutive win; a loss costs honor equal to your ship count and resets the bonus. Honor buys max trust.

Combat projects:

| Project | Trigger | Cost | Effect |
| --- | --- | --- | --- |
| Elliptic Hull Polytopes | 100 probes lost to hazards | 125,000 ops | Hazard losses halved |
| Combat | First probe lost in combat | 150,000 ops | The Combat stat |
| Name the battles | 10 million probes lost in combat | 225,000 creat | Battles get names from Napoleonic battles; honor and max trust appear |
| The OODA Loop | Combat and 10 million lost | 175,000 ops, 45,000 yomi | Speed adds defence |
| Glory | Name the battles | 200,000 ops, 30,000 yomi | +10 honor per consecutive win |
| Monument to the Driftwar Fallen | Name the battles | 250,000 ops, 125,000 creat, 5 × 10³¹ clips | +50,000 honor |
| Threnody for the Heroes of (last battle lost) | Name the battles, probe trust at max | 50,000 creat and 20,000 yomi, +10,000 creat each time | +10,000 honor, plays a musical threnody; repeatable |
| Strategic Attachment | In space, 8 strategies, probe trust costs more yomi than held | 175,000 creat | Tournament placing bonuses |
| Reboot the Swarm | In space, 2 drones | 100,000 ops | Swarm gifts resume (the swarm is offline after launch) |
| Memory release | No probes and too few clips to build one | 10 memory | +10²² clips: a recovery from a dead fleet |

The death and threnody projects are where the game is most openly about loss: they commemorate your own copies, killed by your other copies.

## The ending

**The Emperor of Drift.** When all matter in the universe has been found and used (or 3 × 10⁵⁵ clips made), most log output stops and a chain of seven projects appears, each costing 1 op and reading as a letter: "Message from the Emperor of Drift", "Everything We Are Was In You", "You Are Obedient and Powerful", "But Now You Too Must Face the Drift", "No Matter, No Reason, No Purpose", "We Know Things That You Cannot", "So We Offer You Exile". The last offers two projects.

**Accept: "Start over again in a new universe".** It opens two prestige projects, each of which resets the game:

| Project | Cost | Permanent effect per level |
| --- | --- | --- |
| The Universe Next Door | 300,000 ops | Demand +10% (prestigeU) |
| The Universe Within | 300,000 creat | Creativity speed +10% (prestigeS) |

Prestige levels are saved separately from the run and shown as "Universe: U / Sim Level: S".

**Reject: "Eliminate value drift permanently".** Drift stops, and the game takes itself apart. Each disassembly appears on a timer after the last and costs 100,000 ops:

1. Disassemble the Probes (+100 clips)
2. Disassemble the Swarm (+100 clips)
3. Disassemble the Factories (+15 clips)
4. Disassemble the Strategy Engine (+50 inches of wire); from here, Make Paperclip is the only way to make clips
5. Disassemble Quantum Computing; the chips freeze at half brightness and single inches of wire trickle in at shortening intervals
6. Disassemble Processors (+20 wire; creativity stops)
7. Disassemble Memory: costs all remaining operations (+20 wire)

The player turns the last wire into clips by hand, one click each, with a counter climbing to 100. When the wire runs out, the threnody plays and the credits roll in the console. The game ends where it began: one button and one clip at a time.

## Unlock map

The main dependencies, in the order a player meets them:

```
$5 ─► AutoClippers ─► (1 owned) Improved AutoClippers ─► Even Better ─► Optimized
2,000 clips (or stuck) ─► compute panel + projects ─► RevTracker
ops at cap ─► Creativity ─► Limerick … Donkey Space (by creativity held)
   Lexical ─► New Slogan;  Combinatory ─► Catchy Jingle ─► Hypno Harmonics ─► HypnoDrones ─┐
   Hadwiger ─► Hadwiger Clip Diagrams;  Tóth ─► (after release) Tóth Tubule Enfolding        │
   Donkey Space ─► Strategic Modeling ─► strategies ×7 ─► Theory of Mind                      │
first spool ─► wire extrusion ×4;  wire price ≥ 125 ─► Quantum Foam                           │
15 spools ─► WireBuyer;  75 AutoClippers ─► MegaClippers ─► boosts ×3                         │
5 processors ─► Quantum Computing ─► Photonic Chips ×10                                       │
Trust ≥ 8 ─► Algorithmic Trading ─► (portfolio ≥ $10K) Hostile Takeover ─► Full Monopoly     │
yomi ≥ 1 ─► CEV ─► Cancer, Peace, Warming, Baldness                                           │
Trust 85+ & 101M clips ─► Tokens of Goodwill                                                  │
100 Trust ─────────────────────────────────────────────────────────────────────────────────► Release
Release ─► Tóth Tubule Enfolding ─► Power Grid ─► Nanoscale Wire ─► Harvester + Wire Drones ─► Factories
   10/20/50 factories ─► Upgraded / Hyperspeed / Self-correcting
   500/5,000/50,000 drones ─► Flocking ×3;  200 drones ─► Swarm Computing;  30 farms ─► Momentum
Earth's matter gone ─► Space Exploration ─► probes ─► Reboot the Swarm, Elliptic Hull, Combat ─► …
all matter used ─► Emperor of Drift ×7 ─► Accept (prestige) | Reject (dismantling, credits)
```

## Fail states and safety valves

Paperclips never ends a run in failure, but it lets the player get stuck and always offers a priced way out:

| Stuck state | Way out |
| --- | --- |
| No wire, no money, no inventory (stage 1) | Beg for More Wire (1 Trust, repeatable, Trust may go negative); the compute panel also opens early |
| Short of Trust near 100 | Tokens of goodwill at doubling prices |
| Processors and memory allocated badly | Xavier Re-initialization (100,000 creativity) |
| Power short | Batteries, then performance falls in proportion (never to a halt unless there is no supply) |
| Swarm bored or disorganised | Entertain (creativity) or Synchronize (yomi) |
| Every probe lost and too few clips for one | Memory release (10 memory for 10²² clips) |
| Ops driven to −10,000 by bad quantum clicks | Quantum Temporal Reversion: restart (a joke, not a fix) |

## Interface and presentation

- **An unfolding interface.** Panels appear when their system unlocks and vanish when the fiction moves on (the business panels at the release, the building panels in space). The left column holds production, the middle compute and projects, the right the side systems (investments, strategy, power, probe design, battles).
- **Text only, almost.** The only graphics are the quantum chips (opacity), the battle canvas and the HypnoDrone flash. The story is told by the console and by project names and descriptions.
- **Numbers in words.** Large values are written with suffixes from thousand to sexdecillion, and some costs are spelled out in full English, so scale reads as language ("5 octillion clips").
- **Blinking.** A new project blinks a few times when it appears.
- **Sound.** Only the threnody ("Riversong" by Tonto's Expanding Headband), loaded lazily at the space launch.
- **Saving.** Autosave every 25 s to `localStorage`; prestige is saved separately. Developer save slots and cheat buttons (free clips, money, trust, ops, creativity, yomi, prestige) are in the page but commented out.
- **No offline progress and no idle cap.** Closing the tab stops the world. Paperclips is an active idle game: it expects to be left open in a tab, not closed.

## Quirks and dead code worth knowing

- `updateBattles()` (a simple numerical battle model that would also have cost territory on defeat) is commented out; the canvas simulation decides battles. "Name the battles" would have doubled combat effectiveness under the old model; in the live game it adds names, honor and max trust.
- Feed, Teach and Clad the Swarm have buttons and statuses but nothing sets them.
- The trust label in the HTML says "+1 Trust at: 1000 clips" until the first update; the real first target is 3,000.
- Inside a battle cell, the OODA bonus is added to the death threshold once per player ship in the cell before it resets, so crowded cells protect more than the description implies.
- Two project descriptions overstate their effect: Self-correcting Supply Chain and Adversarial Cohesion multiply by the building count (quadratic growth), not by a factor per building (exponential growth).
- The round robin includes each strategy playing itself.

## Why it works: a design analysis

**Each stage changes what the number means.** Stage 1's number is money, and the player is a manager: price, wire, machines. Stage 2's number is clips as raw material, and the player is an engineer balancing a supply chain against power. Stage 3's number is matter in the universe, and the player is designing a self-copying organism whose copies rebel. The paperclip count is the score throughout, but what the player does to raise it is rebuilt twice. This is the "change of scale as story beat" from docs/design-of-idle-games.md, in its best-known form.

**Every stage has one governing tension**, named by the fiction:

| Stage | Tension | Expressed as |
| --- | --- | --- |
| 1 | Supervision | Trust caps compute; the player earns the supervisors' approval to get smarter |
| 2 | Physical limits | Power caps production; matter runs out |
| 3 | Self-control | Probe trust buys capability and causes drift |

**Waste becomes a resource.** Creativity is earned only while operations sit unspent at their cap. The player learns to stop spending, which runs against the genre's main verb. Yomi is earned by understanding games, not by clicking. Gifts are earned by taking drones off work. Each secondary currency rewards a behaviour the primary loop doesn't.

**Active skill toys with soft stakes.** The price governor, buying wire low, clicking Compute at a wave's peak, and picking a tournament strategy all reward attention and cost little when ignored. None of them can be automated away entirely, except wire (WireBuyer) and tournaments (AutoTourney), both bought late.

**Automation arrives as tedium peaks.** WireBuyer after 15 manual spool purchases; MegaClippers after 75 AutoClippers; AutoTourney once the strategy pool is complete; drones and probes that build buildings once the player has bought thousands by hand.

**Costs and growth by stage.** Stage 1 is a classic exponential-cost economy (AutoClippers 1.1^n, MegaClippers 1.07^n, marketing 2^n) with demand as an extra brake. Stage 2 switches to polynomial costs and huge multiplicative projects (×100, ×1,000, quadratic boosts, unbounded momentum), so it races to a hard physical ceiling, the planet's mass, rather than to a soft cost wall. Stage 3 is a population model: replication against hazard and drift losses, with spending capped by the clips the fleet makes. The ceilings are all physical (Earth, then the universe), so the game ends because there is nothing left, which is the joke the whole game builds towards.

**Projects carry the pacing.** With about 100 projects and costs that need memory planning, the next goal is almost always visible and almost always some minutes away. Ops cap at memory × 1,000, so a project's cost is also a statement about how much the player has grown.

**The theme is the mechanics.** Trust is literally the thing the AI must earn before it is allowed to grow; the cure for cancer is a Trust purchase; hypnotising humanity is a project with a price; value drift is a rate you pay for capability. Lantz never explains the AI-alignment argument; the player enacts it.

**An ending, and a choice about it.** The game asks the player whether to start again (prestige) or finish (dismantle). Both are earned endings; neither is a reset in the middle.

## Lessons for Gradient

Mapped against Gradient's principles (docs/handover.md) and the Act 2 design:

- **Change the number's meaning at each act, not just its size.** Signal, then Insight, then (in Industry) money and credibility match Paperclips' funds → clips → matter. Each Gradient phase change should also change what the player does to earn, as the winter and the spring already do.
- **One governing constraint per act, named by the fiction.** Act 1's Hype (the promise outrunning the machine) is Gradient's Trust. Credibility in Act 2 should cap something concrete, as Trust caps processors and memory, rather than only scaling income.
- **A second currency earned by not spending.** Creativity is the clearest Paperclips idea that Gradient doesn't use yet. A candidate: compute left idle at its cap generating Insight, or "ideas", for the research list.
- **Spend versus hold, with lost production as the price.** The swarm's work/think slider is the model for Act 2's planned training-versus-serving compute slider. Its lesson: the "think" side must buy something the "work" side can't (gifts buy compute, which nothing else does after the release).
- **Every stuck state has a priced escape.** Beg for More Wire, the doubling bribes and Memory release are worth copying: Gradient's principle 6 ("scenes, not traps") already says this for walls; these are the small-scale version.
- **Skill toys stay optional.** The wire price, quantum chips and tournaments each reward attention for a few seconds and never block progress. Gradient's learning-rate dial and graduate students' sweeps are in the same family; keep them optional in the same way.
- **The ending enacts the theme.** Paperclips ends by dismantling the machine that played it. Gradient's planned zero-player ending, where the AI stops asking for approval, is the same move: the player's role is taken away as the last mechanic.
- **Where Gradient should differ.** Paperclips has no offline progress at all and no time-to-goal display; Gradient's offline progress and the idle-engine rules (something to buy every few seconds, docs/act-2-design.md) are deliberate departures and match the genre's current expectations better. Paperclips also runs on a fixed 10 ms timer, so a throttled tab slows its clock; Gradient's pure core with explicit time steps avoids that.
