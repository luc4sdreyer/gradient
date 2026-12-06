# The Design of Idle Games

Dec 6, 2026 · @Lucas Dreyer

## What the best idle games share

The idle games with real depth keep changing their own rules, where generic ones only make the numbers bigger. Realm Grinder, Antimatter Dimensions, Universal Paperclips and Swarm Simulator all skip the AdVenture Capitalist model, in which the whole game is a race between rising costs and production, padded with timers.

- **Antimatter Dimensions** stacks one reset layer on top of another.
- **Universal Paperclips** uses changes of scale as story beats.
- **Realm Grinder** gives each run a build choice that changes how you play.
- **Swarm Simulator** turns a chain of generators into resource-management puzzles.

All four treat automation as something the player earns, never something sold. Most of the design writing below comes back to that split between incrementals with depth and generic ones.

## The core engine: costs vs production

Costs grow exponentially while production grows linearly or polynomially, so the designer's real job is deciding how long it takes costs to win. Anthony Pecorella (Kongregate, producer of AdVenture Capitalist) calls this a seesaw: production leads early, costs overtake later, and balancing keeps the player moving.

```latex
\text{cost}_{next} = \text{cost}_{base} \times \text{rate}^{\,owned}
```

```latex
\text{production} = (\text{production}_{base} \times owned) \times \text{multipliers}
```

AdVenture Capitalist's lemonade stand uses a growth rate of 1.07, a base cost of about 4 (3.738) and base production of 1.67 per second. At 10 owned, the next stand costs about 7.87 and total production is 16.7 per second.

The main levers:

- **Milestone multipliers.** Stacking x2 bonuses at milestones such as 25 and 50 owned pull production back level with or ahead of costs.
- **Keeping older generators relevant.** If the newest generator always dominates, the older ones stop mattering. Varying multiplier values makes different generators take priority at different stages.
- **Generator chains (the Antimatter Dimensions and Swarm model).** If generator 2 produces generator 1, and so on, each tier is the rate of change of the tier below it. The total grows like x, x²/2, x³/6 and so on. With finite tiers, growth stays slightly below exponential, so exponential costs still win. That's why chain games balance themselves so well.
- **The chain-game problem.** Once higher tiers produce the lower ones for free, nobody buys the lower tiers by hand. Derivative Clicker bases cost on the number purchased, not the total owned, and gives a small production boost per manual purchase. Antimatter Dimensions does the same: every 10 of a dimension bought by hand (not produced by the tier above) boosts that dimension.

Pecorella's bulk-buy formulas, valid only for simple exponential costs (b = base price, r = growth rate, k = owned, n = number to buy, c = currency held):

```latex
\text{cost}(n) = b \cdot \frac{r^{k}\,(r^{n}-1)}{r-1}
```

```latex
\text{max} = \left\lfloor \log_r\!\left(\frac{c\,(r-1)}{b\,r^{k}} + 1\right) \right\rfloor
```

## Prestige and layering

The exponent in the prestige formula decides how hard each reset is to beat. Resets give players a burst of power and also bring growth back to numbers that are easier to tune. Most games use a fractional exponent, such as a square or cube root, rather than a true logarithm.

| Game | Prestige formula | Earnings needed to double prestige currency |
| --- | --- | --- |
| Realm Grinder | √ of max earnings | about 4x the previous run |
| AdVenture Capitalist | √ of lifetime earnings | roughly 3–4x the previous run |
| Cookie Clicker | ∛ of lifetime earnings | roughly 8x the previous run |
| Egg, Inc. | exponent near 1/7 of this run's earnings | about 128x, which pushes active play and offsets its 2-hour offline cap |

Two finer points from Pecorella's series:

- Whether the formula counts lifetime earnings or only this run's earnings decides whether resetting at the same point again pays anything.
- Prestige pacing should be uneven, with stretches of fast resets and stretches of slow ones.

Antimatter Dimensions is the textbook case of stacked layers. In order: Dimension Boosts and Galaxies, then Infinity, then Eternity, then Reality, then the Celestials (added in the Reality update, 17 December 2022). Each layer brings its own currency and producers, and its rewards automate the layer below. The first wall is a joke on the hardware: Infinity sits at 2^1024 ≈ 1.79e308, the largest number a JavaScript double can hold.

To prototype layered prestige quickly, use The Modding Tree. It is a JavaScript engine for idle games by Acamaeda, built from Jacorb90's Prestige Tree.

## What Antimatter Dimensions' creator says

Hevipelle, who made Antimatter Dimensions, talked about its design in an Incremental DB interview around the Reality update, which he called the last content update. Points that matter for a designer:

- **Borrow mechanics, then push them further.** The game began as his project for learning JavaScript, and he wanted to build a game he would want to play himself. Each core system came from another game: polynomial growth from Derivative Clicker, prestige layers from Realm Grinder, automation from Transport Defender and challenges from Idle Wizard. He says he took most of them "further than in their original games."
- **It grew without a plan.** The game "basically just evolved over time" with no end in mind. The layers stacked up one after another, and nothing was designed backwards from an ending.
- **The opening can be thin if it sets up what follows.** He admits the start is "just 'click the green button' -simulator", with little choice, but he says it is necessary for what comes after.
- **Weak content is worse than no content.** His regret is Time Dilation, the stretch just before the first Reality. The Reality update sped that part up. He redid the last Celestial four times because the first three versions didn't satisfy him. He ended the game rather than "force content that would end up being like time dilation", and says the ending gave him closure.
- **The community is part of the game.** The news ticker was community-written from the start, full of in-jokes, until there were more suggestions than he could curate. He leaned on players who were better at maths than he was. He also notes a lasting split among players between "needs more idle" and "needs more active".
- **A good game first.** The game has in-app purchases, but he says its purpose "has always been to make a good game, not to make money." His advice to new developers is to build the game you'd like to play, and to try something unique.

I couldn't find a video talk by him. The interview is the main first-hand source.

## The core systems of the genre

Hevipelle built Antimatter Dimensions from four systems taken from other games. The genre has a few dozen recurring systems. Deep games combine perhaps five to ten of them and push one or two further than anyone had before. Three models give the vocabulary first; a catalogue of the systems follows.

### Three models

**Where a game sits: the CHI 2018 taxonomy.** Alharthi et al. coded 66 games. A game counts as idle only if all five hold: most play happens in the background; waiting is playing; the player can set it aside with little or no penalty; one save is often played for a year or more; and there is no game over. Incremental games are idle games in which you choose what to generate, wait, then spend to automate generation. The paper names four kinds:

- **Micromanagement** (Kittens Game, CivClicker): many resources forming an internal economy, slow progress, many ways to advance, usually a New Game+ reset.
- **Single-resource** (Cookie Clicker, Clicker Heroes): one currency, frequent interaction, fast progress.
- **Derivative:** generators that build generators.
- **Multiplayer:** a resource pool that several players build together.

Across all four runs an interactivity spectrum: clicker, then minimalist, then zero-player (set up once, or played entirely by the game's AI). Most games don't sit at one point: different phases invite different levels of interaction. The paper's design implications:

- **Rules that force idling.** Every action costs resources that are slow to earn and quick to spend, and costs rise. The longer the player is away, the more options they have on return.
- **Waiting is rewarded, never punished.** Social games such as FarmVille use waiting as a penalty to sell skips; idle games don't put existing progress at risk.
- **Experts interact less and plan more.** Play moves from tactics to strategy.
- **Offload the plan.** Queues (Trimps) and tooltips showing real time to a goal (Kittens Game) save the player remembering plans between sessions.
- **Pull players back without punishing absence.** Boss fights that need enough clicks in a time limit (Clicker Heroes) frame clicking as skill. Random events with a short window (Cookie Clicker's golden cookies, Kittens Game's astronomical events) give bonuses and no penalties: attention is welcome but not required.
- **Unlocking as usability.** Trimps and Kittens Game have great depth but reveal features gradually, and always show what comes next and how to get it.

**What a session looks like: the FDG 2019 loop.** Villareale et al. surveyed 11 popular idle games and found the same cycle in all of them, repeated dozens of times: active participation, then inactive progress, then a return reward. The patterns that support it:

- **Inactive progress.** Timed actions (6 of the 11; FarmVille's crops take 15 minutes to several days). Auto-play the player directs, introduced over time, such as Realm Grinder's spell autocast; the authors note it also moves play from repetitive actions to strategy. System automation: the world keeps running, as in Swarm Simulator.
- **Return rewards.** Highlighting what changed while you were away (all 11 games; Cookie Clicker's look turns gradually sinister). Time-sensitive content such as seasonal events. Halted progression: in A Dark Room materials pile up but the story waits for you, and in Clicker Heroes heroes left on auto-progress eventually stall on zones too hard for them.

**When players come back: Eric Guan's clocks.** A 2025 practitioner essay. Engagement decays: a first session of 15 to 60 minutes, then hourly check-ins, then a few times a day, then weekly, and pacing should follow that decay. Give producers caps that fill at different rates (his example: 20 minutes, 5 hours and 2 days), so players optimise the clock that fits their schedule. How often a player checks in becomes their playstyle. He scales output by ×1.1 per level against cost ×1.15, and argues for multiplicative steps because people notice proportional changes (100 to 120) but not small absolute ones (100 to 101).

### A catalogue of core systems

**Growth engines**

| System | How it works, with examples | What it does for the design |
| --- | --- | --- |
| Generators | Buy producers whose costs grow exponentially. Cookie Clicker, AdVenture Capitalist | The cost-versus-production seesaw (see above) |
| Generator chains | Each tier produces the tier below. Derivative Clicker, Antimatter Dimensions, Swarm Simulator | Polynomial growth that balances itself |
| Multipliers and milestones | Upgrades that multiply output, often at owned counts such as 25. AdVenture Capitalist | Pulls production back level with costs |
| Resource networks | Currencies convert into each other and workers are assigned to jobs. Kittens Game, Swarm Simulator, A Dark Room | The puzzle is the flow, not the count; balancing gets harder as resources multiply |
| Softcaps | Growth deliberately weakens past a threshold. NGU Idle, Antimatter Dimensions, many Modding Tree games | Stops a layer running away without a hard wall. Overuse is a community joke: one Modding Tree game is called Too Many Softcaps |

**Resets and meta-progress**

| System | How it works, with examples | What it does for the design |
| --- | --- | --- |
| Prestige | Trade the run for a permanent currency. Realm Grinder, AdVenture Capitalist | See Prestige and layering |
| Stacked prestige | A reset of the reset. Clicker Heroes: Ascension pays hero souls, spent on Ancients; Transcendence, from zone 300, sacrifices those for ancient souls, spent on Outsiders. Antimatter Dimensions | Each layer reframes the one below |
| Spend versus hold | A currency that boosts you while unspent and is consumed when spent. AdVenture Capitalist's angel investors (+2% profit each, sacrificed to buy angel upgrades), Swarm's mutagen | A real decision inside the meta layer |
| Achievements that pay | Cookie Clicker: each achievement raises milk, which powers the kitten upgrades. Antimatter Dimensions | Collecting becomes part of the economy |
| Research trees | A currency unlocks branches. Kittens Game's science, Antimatter Dimensions' time studies, Realm Grinder's research (from the 16th reincarnation) | Long-term planning and visible goals |
| Persistent collections | Items that survive resets. Egg, Inc.'s artifacts, found by launching spaceships; Trimps' heirlooms | Progress that a prestige can't take away |

**Choice**

| System | How it works, with examples | What it does for the design |
| --- | --- | --- |
| Builds per run | A faction or class per run. Realm Grinder's factions; Idle Wizard's 12 base and 6 hybrid classes, each earning through different mechanics | Replayability and playstyle |
| Challenges | Runs under handicaps, for rewards. Idle Wizard imposes a class or familiar; Trimps has over 50 through its Portal; Antimatter Dimensions pays in automation; Realm Grinder hides the requirements | Teach a mechanic, then reward mastery |
| Time loops | A fixed-length loop in which you queue actions and keep skills between loops. Idle Loops, which a reviewer credits with a sub-genre of "move list" time loopers, Stuck in Time | The queue is the game: planning in its purest form |

**Attention and absence**

| System | How it works, with examples | What it does for the design |
| --- | --- | --- |
| Active play | Clicking or tapping, usually fading as the game goes on. Cookie Clicker, Clicker Heroes. Idle Wizard inverts it with an idle mode that rewards not clicking | The clicker end of the spectrum |
| Boss timers | Defeat a boss in a time limit to advance. Clicker Heroes, every fifth zone | Active play framed as skill |
| Random events | Short-window bonuses. Cookie Clicker's golden cookies, Kittens Game's astronomical events. Cookie Clicker's wrath cookies break the usual rule and can hurt | Attention welcome, not required |
| Minigames | Self-contained side systems. Cookie Clicker's garden, stock market, pantheon and grimoire | Depth beside the main loop |
| Time-sensitive content | Seasonal events, temporary boosts. Cookie Clicker's seasons, Egg, Inc.'s prestige boost events | A reason to return after a long absence |
| Timed actions and caps | Actions that take real time, producers that stop when full. FarmVille's crops, Guan's clocks, Egg, Inc.'s offline cap | Sets the check-in rhythm |
| Halted progression | Some progress waits for the player. A Dark Room's story, Clicker Heroes' auto-progress | A reason to return that doesn't punish absence |
| Offline progress | See Time, absence and offline progress | |

**Automation**

| System | How it works, with examples | What it does for the design |
| --- | --- | --- |
| Earned automation | Autobuyers improved by challenges. Antimatter Dimensions | Automation as the reward |
| Bought automation | AdVenture Capitalist's managers | What Pecorella calls a design error |
| Automation with a cost | Realm Grinder's autocast halves mana regeneration and doesn't cast offline; later upgrades reduce the penalty and add priorities | Automating becomes a trade-off |
| Programming | Antimatter Dimensions' Automator; Bitburner, scripted in JavaScript; The Farmer Was Replaced | Automation becomes the gameplay |
| Queues | Trimps, Idle Loops | Offloads the plan to the game |

**Presentation and structure**

| System | How it works, with examples | What it does for the design |
| --- | --- | --- |
| Unfolding interface | Features appear as you progress. A Dark Room, Candy Box, Kittens Game, Trimps. A Dark Room tells its story through environmental cues rather than exposition, and its minimal look was a choice rather than a budget limit | Usability, mystery and story at once |
| Changes of scale | Universal Paperclips | Story beats (see below) |
| Maths as content | Exponential Idle, where the player performs changes of variables to speed growth and later works through mathematical theories such as the Basel problem | The subject itself becomes the mechanics |
| Flavour layer | Antimatter Dimensions' news ticker; Cookie Clicker's news and its gradually sinister look | Humour and story without text-heavy interfaces |
| Spatial progression | Zones and maps on top of the economy. Trimps (100 cells per zone, maps from zone 6), Clicker Heroes | A visible frontier |

**Social**

| System | How it works, with examples | What it does for the design |
| --- | --- | --- |
| Co-ops and shared pools | Egg, Inc.'s contracts: timed goals with eggs pooled across a co-op. The taxonomy's multiplayer games | Social obligation. The taxonomy warns that social games tend to punish waiting |
| Community secrets | Realm Grinder's hidden challenge requirements, Candy Box, A Dark Room | The community becomes part of the game |

### How Gradient maps onto them

Gradient already uses generators (photocells), multipliers (amplifier, patch panel), active play (Fire), an unfolding interface, changes of scale as phases (lab, winter, spring), a research tree (the winter), offline progress and a flavour layer (newsreels). Two of its systems don't appear in the catalogue: probing, which spends currency on information rather than production, and automation earned as learning rules, where automation is the subject of the game, not just a convenience.

Candidates from the catalogue that fit the theme, to weigh in the Act 2 design:

- **Challenges**, in the Antimatter Dimensions mould: train under constraints (fewer units, noisier labels) and get paid in automation.
- **Spend versus hold**: the Insight hold bonus, parked for the prestige after the ending.
- **Achievements that pay**, already planned for humour.
- **Timed actions or queues**: training runs or experiments that take real time and run while the player is away.
- **Programming**: late on, the player writes the training loop, which suits a game about recursive self-improvement.
- **Halted progression and highlighted change**: a reason to return that never punishes absence.

## Unfolding, pacing and story through mechanics

Each shift in interface or scale is a story beat, and that is the real gap between deep incrementals and clones. A 2019 CHI PLAY study that interviewed six idle-game designers (Frank Lantz and Eric Fredricksen among them) found progression structured as acts, with mechanics layered to build rising action. The designers' advice:

- Alternate heavy active play with enforced idleness, so tension rises and falls.
- Treat the maths as the story: write the storyline before the formulas, and keep every variable meaningful to the player.
- Design plateaus where players can step away.

Universal Paperclips is the clearest case. Each stage adds a resource or rule: funds and unsold inventory, then operations, creativity, trust and "yomi", then drones, power and matter. The story is never told; you read it from the numbers and the interface changing. Lantz says a good clicker game makes exponential growth feel tangible, something the brain doesn't grasp by intuition. About 450,000 people played it in its first 11 days, most of them to the end.

The 2018 CHI taxonomy of 66 idle games found that players "play less and plan more" as they progress. The moment-to-moment game becomes a planning game. That makes time-to-completion tooltips and queues essential, and the authors found many games unplayable because of poor interfaces.

## Choice and build variety

Realm Grinder's per-run faction choice changes the whole play style, and its wiki calls it the first incremental with real replayability. Factions are tuned to how long you'll be at the screen: Elves reward active clicking in sessions of 30 minutes or more, while Undead and Evil earn better offline bonuses for long absences. The structure has two reset layers:

- **Abdication** trades the run for gems, each adding 3% to gold production in every later run.
- **Reincarnation** unlocks at one octillion gems and keeps trophies, upgrades, heritages, rubies and artifacts.

Challenges unlock after two reincarnations, and their requirements are hidden in the game. That makes the community part of the game, the same way Candy Box and A Dark Room rely on mystery.

Swarm Simulator gets its choices from the economy itself. You sacrifice larvae for queens, and queens to build hives; one reviewer described it as turning prestige into the main gameplay. Its best trick is mutagen, the prestige currency, which also produces larvae while it sits unspent. Experienced players hold about 90% of it until normal larvae production overtakes it. That creates real tension between spending and holding inside the prestige layer, which few other games manage.

## Automation as the reward

When a task becomes rote, the cure for it should be something the player earns. Pecorella's sharpest line is that auto-clickers are "not cheating, this is an error in design."

Antimatter Dimensions takes this seriously. Normal challenges improve the interval and bulk of the autobuyers until they become unlimited, and later the game hands you a real scripting language, the Automator. Challenges double as tutorials: each one teaches a mechanic and pays you in automation for it.

## Time, absence and offline progress

In an idle game, waiting counts as playing. The 2018 taxonomy defines the genre this way: most play happens in the background, players can set the game aside with little penalty, and there is no game-over condition. Sonia Fizek reads it through "interpassivity", Pfaller and Žižek's term for enjoyment delegated to something else. A useful balancing rule from the designers: draw players back to active clicking with boss fights and bonus events, without punishing those who stay away.

Three common ways to implement offline progress:

| Approach | How it works | Trade-off |
| --- | --- | --- |
| Closed-form calculation | Solve the elapsed interval directly | Fast, but only for systems simple enough to solve |
| One big tick | Pass the elapsed time to the normal game loop as one large step | Simple, but wrong for compounding systems |
| Fast-forward simulation | Run the logic headless at thousands of ticks per second | Accurate; one developer reports a real minute per several offline hours is acceptable to players |

Generator chains are a trap for the one-big-tick approach, because the higher tiers compound within the interval. Either solve the polynomial exactly or simulate in chunks.

## Endings, ethics and monetization

The designers interviewed in the 2019 study favoured donations or premium pricing over microtransactions. They worried about addiction and tried to minimize wasted computation. They also argue for designed endings, which give players permission to stop. Universal Paperclips has no microtransactions and a very definite conclusion, unlike the endless grind of social games. The criticism in recent academic work is that the genre slid from cosy to extractive; one recent paper is titled "Idle Games: A Cozy Genre Turned Exploitative".

## Engineering notes

- **Large numbers.** break\_infinity.js handles values beyond 1e308 (up to about 1e9e15) and favours speed over accuracy. Antimatter Dimensions' script time improved 4.5x after switching to it from decimal.js. break\_eternity.js extends the range to tetration-scale numbers, and BreakInfinity.cs is a C# port for Unity.
- **Float ceiling.** Universal Paperclips hit the 64-bit float limit, and Lantz added string manipulation to hide the final slowdown.
- **Balancing tools.** Pecorella's balancing spreadsheets are linked from his GDC slides. He warns they are rough guides, not accurate simulations, so build a headless simulator as well.

## Where the genre is now (2025–26)

Idle games are booming on Steam: 572 games tagged Idler came out in 2024, 940 in 2025, and 1,566 so far in 2026. The tag has blurred, though. AppMagic notes that "Idle" now reads more like a way to play than a genre, and its 2025 sales leader, Ball x Pit, is not really an idle game.

| Game | Type | Reported figure |
| --- | --- | --- |
| IdleOn | Deep idle systems, MMO-style | over $22M revenue in 2025 |
| The Farmer Was Replaced | Automation by programming | $6.8M+, 960K+ copies; D30 retention above 10% |
| Cast n Chill | Desktop companion (fishing) | about $6.8M, 550K+ copies |
| Rusty's Retirement | Desktop companion | $4.5M+, 880K+ copies |
| Revolution Idle | Traditional incremental | $3.1M |

AppMagic's revenue figures cover different timeframes, so they are not directly comparable. D30 retention is the share of players still playing 30 days after starting. The Farmer Was Replaced is essentially Antimatter Dimensions' Automator turned into a whole game.

## Design checklist

1. **Write the acts before the formulas.** List the paradigm shifts (new currency, new interface panel, change of scale), then tune the curves so each one arrives on schedule.
2. **Make every prestige layer change the rules.** A bigger multiplier alone isn't enough; each layer should bring a new resource, producer or choice.
3. **Reward automation for the previous layer** through challenges or milestones. Never sell it.
4. **Choose the prestige exponent on purpose.** A square root means 4x per doubling and suits a relaxed game; smaller exponents force longer, more active runs.
5. **Keep old generators alive** with per-purchase boosts or rotating multipliers.
6. **Add at least one spend-vs-hold dilemma**, like Swarm's mutagen, or a build choice per run, like Realm Grinder's factions.
7. **Design the interface for planning:** time-to-afford, projected prestige gain, queues.
8. **Make absence meaningful but capped,** and decide early between solving offline progress exactly and simulating it.
9. **Ship an ending**, even if optional content follows it.
10. **Place each act on the interactivity spectrum on purpose**, from clicker to zero-player, and move between points as the game goes on.
11. **Design the return:** show what changed while the player was away, and give at least one reason to come back that doesn't punish absence.
12. **Give every upgrade an effect on play.** The genre is about making a number grow faster, so a purchase that only unlocks the next purchase, or only tells a story, is a dead click. Theme and history belong on top of a mechanic, never in place of one.

## Sources

- Anthony Pecorella, [The Math of Idle Games, Part I](https://gamedeveloper.com/design/the-math-of-idle-games-part-i), [Part II](https://www.gamedeveloper.com/game-platforms/the-math-of-idle-games-part-ii), [Part III](https://gamedeveloper.com/design/the-math-of-idle-games-part-iii) (Game Developer)
- Pecorella, [Quest for Progress: The Math and Design of Idle Games](https://www.slideshare.net/slideshow/quest-for-progress-gdc-europe-2016/65405507) and [Idle Chatter](https://pt.slideshare.net/AnthonyPecorella/idle-chatter-gdc-2016-59734260) (GDC slides)
- Alharthi et al., [Playing to Wait: A Taxonomy of Idle Games](https://par.nsf.gov/servlets/purl/10061230) (CHI 2018)
- ["It Started as a Joke": On the Design of Idle Games](https://par.nsf.gov/servlets/purl/10174274) (CHI PLAY 2019)
- Villareale et al., [Enhancing Social Exergames through Idle Game Design](https://doi.org/10.1145/3337722.3341827) (FDG 2019)
- Eric Guan, [Idle Game Design Principles](https://ericguan.substack.com/p/idle-game-design-principles) (2025)
- Sonia Fizek, [Interpassivity and the Joy of Delegated Play in Idle Games](https://rke.abertay.ac.uk/en/publications/interpassivity-and-the-joy-of-delegated-play-in-idle-games/) and [Playing at a Distance](https://directory.doabooks.org/handle/20.500.12854/93891) (MIT Press, 2022)
- [Idle Games: A Cozy Genre Turned Exploitative](https://czasopisma.uni.lodz.pl/Replay/article/view/23588) (Replay journal)
- Aaron A. Reed, [2017: Universal Paperclips](https://if50.substack.com/p/2017-universal-paperclips) (50 Years of Text Games)
- [Universal Paperclips](https://en.wikipedia.org/wiki/Universal_Paperclips) (Wikipedia); [GamesBeat interview with Frank Lantz](https://gamesbeat.com/this-clicker-game-lets-you-take-over-the-world-with-paper-clips/)
- [Realm Grinder beginner's guide](https://www.pcgamer.com/au/realm-grinder-guide) (PC Gamer); [Realm Grinder Wiki](https://realm-grinder.fandom.com/wiki/Realm_Grinder_Wiki)
- [Interview with Hevipelle, creator of Antimatter Dimensions](https://www.incrementaldb.com/community/interview/31) (Incremental DB)
- [Antimatter Dimensions how-to](https://raw.githack.com/aarextiaokhiao/ivark.github.io/master/howto.html); [Antimatter Dimensions Wiki: Celestials](https://antimatter-dimensions.fandom.com/wiki/Celestials); [TV Tropes: Antimatter Dimensions](https://tvtropes.org/pmwiki/pmwiki.php/VideoGame/AntimatterDimensions)
- [Swarm Simulator review](https://jayisgames.com/review/swarm-simulator.php) (JayIsGames); [TouchArcade thread](https://toucharcade.com/community/threads/317986); [r/swarmsim mutagen guide](https://axebps-redlib.hf.space/r/swarmsim)
- [Clicker Heroes](https://en.wikipedia.org/wiki/Clicker_Heroes) (Wikipedia); [Clicker Heroes transcendence guide](https://www.gameskinny.com/tips/clicker-heroes-transcendence-guide/) (GameSkinny)
- [Trimps](https://store.steampowered.com/app/1877960/Trimps) (Steam); [Trimps review](https://games.jayisgames.com/review/trimps.php) (JayIsGames)
- [Idle Wizard Wiki](https://idlewizard.wiki.gg/wiki/Idle_Wizard_Wiki) and [Basic Mechanics](https://idlewizard.wiki.gg/wiki/Basic_Mechanics)
- [Kittens Game](https://store.steampowered.com/app/1097410/Kittens_Game/) (Steam)
- [Cookie Clicker Wiki: Achievements](https://cookieclicker.wiki.gg/wiki/Achievement); [Cookie Clicker](https://en.wikipedia.org/wiki/Cookie_Clicker) (Wikipedia)
- [AdVenture Capitalist Wiki: Angel Upgrades](https://adventure-capitalist.fandom.com/wiki/Angel_Upgrades); [AdVenture Capitalist basic guide](https://gameplay.tips/guides/adventure-capitalist-basic-guide-angels-events-suits-badges.html)
- [Egg, Inc. Wiki: Contracts](https://egg-inc.fandom.com/wiki/Contracts?oldid=9822); [Egg, Inc.](https://en.wikipedia.org/wiki/Egg,_Inc.) (Wikipedia)
- [Bitburner is an idle game about hacking that teaches real JavaScript](https://pcgamer.com/uk/bitburner-is-an-idle-game-about-hacking-that-teaches-real-javascript) (PC Gamer)
- [Idle Loops review](https://www.incrementaldb.com/community/review/4766) (Incremental DB)
- [Exponential Idle](https://apps.apple.com/app/id1538487382) (App Store)
- [TV Tropes: Too Many Softcaps](https://www.tvtropes.org/pmwiki/pmwiki.php/VideoGame/TooManySoftcaps)
- [Interface Lessons from A Dark Room](https://informit.com/articles/article.aspx?p=2228802) (InformIT); [Shedding light: the making of A Dark Room](https://www.pocketgamer.biz/shedding-light-the-making-of-a-dark-room) (PocketGamer.biz)
- [break\_infinity.js](https://patashu.github.io/break_infinity.js/index.html) and [break\_eternity.js](https://www.npmjs.com/package/break_eternity.js)
- [The Modding Tree](https://tvtropes.org/pmwiki/pmwiki.php/MediaNotes/TheModdingTree) (TV Tropes)
- AppMagic, [Idle Games in 2026: Home, Steam Home](https://appmagic.rocks/research/idle-steam-games-2026); [Idler games on Steam, measured](https://www.steampageanalyzer.com/niches/idler)
