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

## Sources

- Anthony Pecorella, [The Math of Idle Games, Part I](https://gamedeveloper.com/design/the-math-of-idle-games-part-i), [Part II](https://www.gamedeveloper.com/game-platforms/the-math-of-idle-games-part-ii), [Part III](https://gamedeveloper.com/design/the-math-of-idle-games-part-iii) (Game Developer)
- Pecorella, [Quest for Progress: The Math and Design of Idle Games](https://www.slideshare.net/slideshow/quest-for-progress-gdc-europe-2016/65405507) and [Idle Chatter](https://pt.slideshare.net/AnthonyPecorella/idle-chatter-gdc-2016-59734260) (GDC slides)
- Alharthi et al., [Playing to Wait: A Taxonomy of Idle Games](https://par.nsf.gov/servlets/purl/10061230) (CHI 2018)
- ["It Started as a Joke": On the Design of Idle Games](https://par.nsf.gov/servlets/purl/10174274) (CHI PLAY 2019)
- Sonia Fizek, [Interpassivity and the Joy of Delegated Play in Idle Games](https://rke.abertay.ac.uk/en/publications/interpassivity-and-the-joy-of-delegated-play-in-idle-games/) and [Playing at a Distance](https://directory.doabooks.org/handle/20.500.12854/93891) (MIT Press, 2022)
- [Idle Games: A Cozy Genre Turned Exploitative](https://czasopisma.uni.lodz.pl/Replay/article/view/23588) (Replay journal)
- Aaron A. Reed, [2017: Universal Paperclips](https://if50.substack.com/p/2017-universal-paperclips) (50 Years of Text Games)
- [Universal Paperclips](https://en.wikipedia.org/wiki/Universal_Paperclips) (Wikipedia); [GamesBeat interview with Frank Lantz](https://gamesbeat.com/this-clicker-game-lets-you-take-over-the-world-with-paper-clips/)
- [Realm Grinder beginner's guide](https://www.pcgamer.com/au/realm-grinder-guide) (PC Gamer); [Realm Grinder Wiki](https://realm-grinder.fandom.com/wiki/Realm_Grinder_Wiki)
- [Antimatter Dimensions how-to](https://raw.githack.com/aarextiaokhiao/ivark.github.io/master/howto.html); [Antimatter Dimensions Wiki: Celestials](https://antimatter-dimensions.fandom.com/wiki/Celestials); [TV Tropes: Antimatter Dimensions](https://tvtropes.org/pmwiki/pmwiki.php/VideoGame/AntimatterDimensions)
- [Swarm Simulator review](https://jayisgames.com/review/swarm-simulator.php) (JayIsGames); [TouchArcade thread](https://toucharcade.com/community/threads/317986); [r/swarmsim mutagen guide](https://axebps-redlib.hf.space/r/swarmsim)
- [break\_infinity.js](https://patashu.github.io/break_infinity.js/index.html) and [break\_eternity.js](https://www.npmjs.com/package/break_eternity.js)
- [The Modding Tree](https://tvtropes.org/pmwiki/pmwiki.php/MediaNotes/TheModdingTree) (TV Tropes)
- AppMagic, [Idle Games in 2026: Home, Steam Home](https://appmagic.rocks/research/idle-steam-games-2026); [Idler games on Steam, measured](https://www.steampageanalyzer.com/niches/idler)
