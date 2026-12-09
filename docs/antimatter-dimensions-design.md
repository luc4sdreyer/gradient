# Antimatter Dimensions: a design document from the source

Dec 9, 2026

## About this document

Antimatter Dimensions (Hevipelle, 2016; the Reality update and Celestials by a team of community developers, 2022) is the model for Gradient's layered automation (docs/handover.md, "Reference games"). This document reconstructs its design from its source: the layers, the formulas, the unlocks, how each layer automates the one below, and what Gradient can take from it.

**Source.** `IvarK/AntimatterDimensionsSourceCode` on GitHub (MIT licence), commit `5409e32` of Jul 17, 2026: the full current game, about 62,000 lines of game logic in `src/core` plus a Vue interface. Numbers below are read from the code. The game's own How to Play text (`src/core/secret-formula/h2p.js`) was used as a guide to what each system is meant to do; formulas were checked against the code itself.

**Scale.** The game is much larger than Universal Paperclips (about 100 projects there; here more than 150 time studies, upgrades and challenges before Reality, and as many again after). This document covers every system and its key numbers, and lists the full content tables where they define a layer's shape (challenges, milestones, upgrade rows). Late Celestial content is summarised rather than itemised.

**Notation.** Numbers like 1e308 are powers of ten. "Infinity" in the game is 2¹⁰²⁴ ≈ 1.8 × 10³⁰⁸, the largest JavaScript double, and the game is built around that limit: it uses break_infinity.js for numbers beyond it.

## The shape of the game

The game is a stack of prestige layers. Each layer resets everything below it, gives a new currency, and usually adds a new set of eight dimensions. Every layer up to Eternity has the same goal: reach 1.8e308 of the previous currency.

| Layer | Resets | Goal to prestige | New currency | New producers | What it automates |
| --- | --- | --- | --- | --- | --- |
| Antimatter | — | — | Antimatter | 8 Antimatter Dimensions, tickspeed | — |
| Dimension Boost, Galaxy | Antimatter and dimensions | 20+ of a dimension / 80+ 8th dimensions | (boost, galaxy counts) | — | — |
| Infinity (Big Crunch) | All the above | 1.8e308 antimatter (forced at first) | Infinity Points (IP) | Later 8 Infinity Dimensions, Replicanti | Antimatter autobuyers, through challenges |
| Eternity | Everything Infinity keeps | 1.8e308 IP | Eternity Points (EP) | 8 Time Dimensions; Time Theorems and a study tree | Infinity, through milestones |
| Dilation | A modified Eternity | 1.8e308 IP while dilated | Tachyon Particles, Dilated Time | Tachyon Galaxies | — |
| Reality | Almost everything, achievements included | 1e4000 EP and 13 achievement rows | Reality Machines (RM), Glyphs, Perk Points | Black Hole (game speed); the Automator | Eternity and Infinity, through perks, upgrades and scripts |
| Celestials (7) | Each has its own restricted Reality | Varies | Relic Shards, stored time, Space Theorems, memories, Imaginary Machines, Dark Matter, Remnants | Dark Matter Dimensions (4), the Galaxy Generator | Glyph choice (filters), Realities (amplification) |
| The end | The whole game | 1e9e15 antimatter inside Pelle's Doomed Reality | — | — | The credits roll; New Game+ |

The game ends: the last Celestial, Pelle, is a run in which most of the game's upgrades are disabled, and reaching 10^(9 × 10¹⁵) antimatter there rolls the credits and offers a New Game+ that keeps only options, scripts, cosmetics and secret achievements.

## The engine

- **Ticks.** The game updates 20 times a second by default (configurable). Production is continuous: each update applies the elapsed time multiplied by game speed.
- **Game speed** is the product of Black Hole power, Time Glyphs, stored-time discharge and some late effects. Eternity Challenge 12 fixes it at 1/1000. Game speed is stronger than any production multiplier because it speeds everything, including systems tickspeed doesn't touch.
- **Offline progress** is simulated on load: the time away is split into 500 to 1,000,000 ticks (the player chooses), with at most a day per tick, and a summary shows what changed. With a Black Hole, offline ticks are rebalanced so active and inactive periods get similar game time per tick. Some Eternity milestones generate resources only while offline, by design.
- **Effect stacking.** Effects are additive, multiplicative or powers, combined in that order; dilation-like effects apply after everything else.
- **Content as data.** Every upgrade, challenge, achievement, study and Celestial unlock lives in data tables under `src/core/secret-formula`, each with a cost, an unlock condition and an effect function, separate from the rules that use them. The same template (an eight-tier dimension class) runs Antimatter, Infinity and Time Dimensions.

## Layer 0: Antimatter

### Antimatter Dimensions

The player starts with 10 antimatter. The 1st Antimatter Dimension (AD) produces antimatter; each higher dimension produces the one below. There are eight.

| Tier | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Base cost | 10 | 100 | 1e4 | 1e6 | 1e9 | 1e13 | 1e18 | 1e24 |
| Cost ×, every 10 bought | 1e3 | 1e4 | 1e5 | 1e6 | 1e8 | 1e10 | 1e12 | 1e15 |

- **Buying in tens.** A dimension's price stays the same for each block of 10 and then jumps by its cost multiplier. Each completed block of 10 multiplies that dimension's output ×2 (the "buy ten" multiplier, raised by an Infinity upgrade and by Eternity Challenge 3). The interface offers "buy 1", "until 10" and "Max all".
- **Post-Infinity cost scaling.** Above 1.8e308 antimatter, the step between price increases itself grows ×10 per purchase, so prices rise super-exponentially. Break Infinity upgrades reduce this.
- **Displayed growth.** Each dimension shows its growth rate per second (100% means doubling every second), which is how the chain's polynomial growth becomes readable.

**The multiplier stack** on a dimension, from the code: a common multiplier (achievements, Infinity Power, many upgrades, studies, challenge rewards, glyphs) × 2^(blocks of 10) × Dimension Boost multiplier × Infinity-count upgrades × tier-specific bonuses (unspent IP on the 1st, sacrifice on the 8th) × achievements, then powers (glyphs, Infinity Challenge 4), then dilation if active. The *Multiplier* tab in the game shows this whole breakdown for every resource.

### Tickspeed

Tickspeed Upgrades cost 1,000 antimatter at first, ×10 each. Each one multiplies the speed of all Antimatter Dimensions. With no galaxies, each upgrade is ×1.1245.

Antimatter Galaxies strengthen each tickspeed upgrade:

- With fewer than 3 galaxies, the per-upgrade multiplier on tick time is 1/1.1245 − 0.02 × galaxies (slightly adjusted for the first two).
- From 3 galaxies, it is 0.8 × 0.965^(G − 4), where G is effective galaxies (bought + Replicanti + Tachyon + generated, times galaxy-strength effects). Each extra galaxy makes every upgrade about 3.6% stronger, and that compounds across hundreds of upgrades, so galaxies are the strongest lever of the first layer.

### Dimension Boosts

A Dimension Boost resets antimatter and all Antimatter Dimensions and:

- **unlocks the next dimension:** the 1st boost needs 20 of the 4th dimension, the 2nd 20 of the 5th, and so on until all eight are open;
- **multiplies output:** each boost gives ×2 to the 1st dimension, and each higher tier gets the multiplier one fewer time (with 3 boosts: ×8, ×4, ×2 to tiers 1–3);
- **after all eight are open,** each further boost costs 15 more 8th dimensions than the last (20, 35, 50…).

### Antimatter Galaxies

A galaxy resets antimatter, dimensions and boosts (back to 4 dimensions), and strengthens tickspeed as above. The first needs 80 8th dimensions and each further one 60 more. From 100 galaxies ("Distant") the step grows by 2 per galaxy; from 800 ("Remote", later moved to 100,000 by a Reality Upgrade) the total grows another 0.2% per galaxy.

### Dimensional Sacrifice

Unlocked at the 5th Dimension Boost. Sacrifice sets dimensions 1–7 to zero (keeping their multipliers and prices) and multiplies the 8th dimension. The total boost to the 8th is (log10(total sacrificed 1st dimensions) / 10)², so each sacrifice is worth taking only once the 1st dimension count has grown well past the last one. Infinity Challenge 2's reward replaces the formula with a much stronger one, and later studies square it or extend it to other dimensions.

### Achievements

144 achievements in 18 rows of 8, plus 32 secret ones that do nothing. Each achievement gives ×1.03 to all Antimatter Dimensions and each completed row another ×1.25; many also have their own reward. Achievements are the game's checklist of tricks ("reach Infinity with only one galaxy"), and several later systems read them: Reality needs the first 13 rows, Pelle all 17 available, and Reality takes them away, then gives one back for free every 30 minutes.

## Layer 1: Infinity

### The Big Crunch

Reaching 1.8e308 antimatter forces a Big Crunch at first: antimatter, dimensions, boosts and galaxies reset, and the player gains 1 Infinity Point and 1 Infinity. The Infinity tab opens with upgrades bought top to bottom.

**Infinity Upgrades** (the full grid):

| Upgrade | Cost (IP) |
| --- | --- |
| AD multiplier based on time played | 1 |
| 1st and 8th AD multiplier based on Infinities | 1 |
| 2nd and 7th, 3rd and 6th, 4th and 5th, likewise | 1 each |
| Dimension Boosts and Galaxies need 9 fewer dimensions | 1 |
| Stronger buy-ten multiplier | 1 |
| All galaxies twice as strong | 2 |
| AD multiplier based on time in this Infinity | 3 |
| 1st AD multiplier based on unspent IP | 5 |
| Stronger Dimension Boost multiplier | 7 |
| Passively generate IP 10× slower than your fastest Infinity | 10 |
| Start each reset with 1, 2, 3 boosts (5th, 6th, 7th dimensions open) | 20, 40, 80 |
| Start with 4 boosts and a galaxy | 300 |
| IP while offline | 1,000 |
| IP ×2 (repeatable, ×10 cost each) | rising |

The "start with" row is the first time the game automates something by changing the starting state: the opening minutes of each Infinity are simply skipped.

### Normal Challenges and autobuyers

After the first Infinity, 12 Normal Challenges open. Each changes the rules; the goal is 1.8e308 antimatter. **The only reward for each is an autobuyer** (or permission to upgrade one):

| # | Rule | Reward |
| --- | --- | --- |
| 1 | None: the first Infinity counts as this | 1st AD autobuyer |
| 2 | Buying anything halts production, which recovers over time | 2nd AD autobuyer |
| 3 | The 1st AD is weak but gains an uncapped, exponentially growing multiplier that resets on boosts and galaxies | 3rd AD autobuyer |
| 4 | Buying a dimension erases all lower tiers | 4th AD autobuyer |
| 5 | Tickspeed starts at ×1.080 instead of ×1.1245 | 5th AD autobuyer |
| 6 | Dimensions cost the dimension two tiers below instead of antimatter | 6th AD autobuyer |
| 7 | The buy-ten multiplier is 1, rising 0.2 per boost to 2 | 7th AD autobuyer |
| 8 | Boosts give no multiplier, no galaxies; sacrifice resets everything but is much stronger | 8th AD autobuyer |
| 9 | Buying tickspeed or ten of a dimension raises the cost of everything at that price | Tickspeed autobuyer |
| 10 | Only 6 dimensions; boosts scale differently | Dimension Boost autobuyer (opens at 16 Infinities) |
| 11 | Rising "normal matter" that destroys your antimatter if it overtakes it | Galaxy autobuyer (16 Infinities) |
| 12 | Each dimension produces the one two tiers below | Big Crunch autobuyer (16 Infinities) |

Each challenge teaches a mechanic by removing it or twisting it, and pays for the lesson with automation of a job the player has been doing by hand. This is Pecorella's "automation as the reward" (docs/design-of-idle-games.md) in its purest form.

**Autobuyers** start slow (AD autobuyers 0.5–1.2 s, tickspeed 0.5 s, boosts 4 s, galaxies 20 s, Big Crunch 150 s) and their intervals are upgraded with IP once their challenge is beaten, down to 0.1 s. After that, each upgrade doubles bulk purchases instead. Boost and galaxy autobuyers take limits (maximum boosts, galaxies before boosting freely); the Big Crunch autobuyer later takes an IP target, a time or a multiple of the last gain.

### Break Infinity

When the Big Crunch autobuyer reaches its 0.1 s minimum, the player can **Break Infinity**: antimatter may exceed 1.8e308, and IP gain becomes

```
IP = 10^(log10(antimatter) / 308 − 0.75) × multipliers
```

about 1.78 IP at 1.8e308, ×10 for every further factor of 1.8e308. Break Infinity Upgrades (IP): AD multipliers from total antimatter (1e4), current antimatter (5e4), Infinities (1e5), achievements (1e6) and slowest challenge time (1e7); passive Infinities (2e7); buy-max boosts (5e9); galaxies 50% stronger (5e11); autobuyers twice as fast (1e15). Three repeatable upgrades cut post-Infinity cost scaling for tickspeed and dimensions and raise passive IP.

### Infinity Dimensions

A second set of eight dimensions, bought with IP in blocks of 10, unlocked by reaching antimatter thresholds:

| Tier | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Unlock at antimatter | 1e1100 | 1e1900 | 1e2400 | 1e10500 | 1e30000 | 1e45000 | 1e54000 | 1e60000 |
| Base cost (IP) | 1e8 | 1e9 | 1e10 | 1e20 | 1e140 | 1e200 | 1e250 | 1e280 |
| Cost × per purchase | 1e3 | 1e6 | 1e8 | 1e10 | 1e15 | 1e20 | 1e25 | 1e30 |
| Multiplier × per purchase | 50 | 30 | 10 | 5 | 5 | 5 | 5 | 5 |

The 1st Infinity Dimension produces **Infinity Power**, which multiplies all Antimatter Dimensions by power⁷ (the exponent is raised by glyphs). Infinity Dimensions ignore tickspeed. Each Big Crunch resets their amounts to the number bought, keeping the multipliers. Purchases are capped at 2,000,000 in total until Tesseracts (a Celestial reward) raise the cap.

### Infinity Challenges

Eight harder challenges, each unlocked by an antimatter threshold. Their rewards are production boosts rather than automation.

| # | Unlock | Goal | Rule | Reward |
| --- | --- | --- | --- | --- |
| 1 | 1e2000 | 1e650 | All Normal Challenge rules at once (except 9 and 12) | ×1.3 to Infinity Dimensions per IC completed |
| 2 | 1e11000 | 1e10500 | Sacrifice is automatic every 0.4 s | A sacrifice autobuyer and a stronger sacrifice formula |
| 3 | 1e12000 | 1e5000 | Tickspeed upgrades do nothing; each gives a static multiplier instead | AD multiplier from galaxies and tickspeed purchases |
| 4 | 1e14000 | 1e13000 | Only the last-bought dimension produces normally | All AD multipliers ^1.05 |
| 5 | 1e18000 | 1e16500 | Buying dimensions raises the cost of others | Galaxies 10% stronger; boosts and galaxies need one fewer dimension |
| 6 | 1e22500 | 2e22222 | Rising matter divides all multipliers | ID multiplier from tickspeed |
| 7 | 1e23000 | 1e10000 | No galaxies; boost base up to ×10 | Boost multiplier at least ×4 |
| 8 | 1e28000 | 1e27000 | Production decays continually; buying resets it | AD 2–7 multiplier from the 1st and 8th AD multipliers |

### Replicanti

Unlocked for 1e140 IP. Replicanti produce themselves: each has a 1% chance to copy itself every second (both raised with IP: chance from 1e150 IP, ×1e15 a level; interval from 1e140, ×1e10). They are capped at 1.8e308 and multiply all Infinity Dimensions, up to ×2²⁰ at the cap. A **Replicanti Galaxy** (max count bought from 1e170 IP, steeply rising) resets Replicanti to 1 in exchange for a galaxy that counts for tickspeed but doesn't raise the price of the next Antimatter Galaxy. Replicanti are a third growth curve (logistic, with a cap) beside the polynomial dimension chains, and they feed two other systems at once.

## Layer 2: Eternity

### The Eternity reset

At 1.8e308 IP the player may Eternity (nothing is forced this time). It resets everything Infinity kept, except achievements, challenge records and statistics, and pays

```
EP = 5^(log10(IP) / 308 − 0.7) × multipliers
```

1 EP at 1.8e308 IP, ×5 per further factor of 1.8e308 (2 EP needs about 1e349).

### Eternity Milestones: the previous layer, automated

Milestones are reached by Eternity count, cost nothing and are permanent. They are how the game removes the Infinity layer's chores:

| Eternities | Milestone |
| --- | --- |
| 1 | IP multiplier autobuyer |
| 2 | Start each Eternity with all Normal Challenges complete (so all their autobuyers) |
| 3 | Replicanti Galaxy autobuyer |
| 4 | Start with all Infinity Upgrades |
| 5 | More Big Crunch autobuyer modes |
| 6 | Passive EP while offline |
| 7 | Infinity Challenges complete themselves as soon as they unlock |
| 8 | Start with all Break Infinity Upgrades |
| 9 | Buy-max galaxies autobuyer mode |
| 10 | Start with Replicanti unlocked |
| 11–18 | Autobuyers for Infinity Dimensions 1–8 |
| 25 | Infinity Dimensions unlock automatically |
| 30 | Start with all Antimatter Dimensions available |
| 40 | Replicanti Galaxies no longer reset antimatter |
| 50, 60, 80 | Replicanti chance, interval and max-galaxy autobuyers |
| 100 | Eternity autobuyer |
| 200 | Passive Eternities while offline |
| 1,000 | Passive Infinities while offline |

By 100 Eternities everything before Eternity runs itself, and the player's attention moves to the new layer. The same happens at Reality (perks and upgrades) and in the Celestials (the Automator, glyph filters, amplification).

### Eternity Upgrades and Time Dimensions

**Eternity Upgrades** (EP): ID multiplier from unspent EP (5), from Eternities (10), from the sum of IC times (5e4); achievements boost Time Dimensions (1e16); TD multiplier from unspent Time Theorems (1e40) and from days played (1e50). A separate repeatable upgrade multiplies EP ×5 per level, at rising cost.

**Time Dimensions** cost EP and produce **Time Shards**, which give free tickspeed upgrades (each threshold 33% more shards than the last, 25% with a study) that don't raise tickspeed's price. Each purchase ×4 to that dimension.

| Tier | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Base cost (EP) | 1 | 5 | 100 | 1,000 | 1e2350 | 1e2650 | 1e3000 | 1e3350 |
| Cost × per purchase | 3 | 9 | 27 | 81 | 24,300 | 72,900 | 218,700 | 656,100 |

Tiers 5–8 are unlocked by studies. Cost multipliers rise at EP thresholds, and past a third threshold each purchase counts as four for pricing. Free tickspeed upgrades are softcapped (each successive threshold rises ~×1.35 per 50,000 upgrades).

### Time Theorems and the Time Study tree

**Time Theorems (TT)** are bought with antimatter (1e20000, ×1e20000), IP (1, ×1e100) or EP (1, ×2), so all three currencies have a use for the rest of the game. TT are never reset; studies are respecced for free at the next Eternity.

**The tree** has 46 normal studies, from 1 TT at the top to 900 near the bottom, plus Eternity Challenge and Dilation studies. Its shape is the design:

- **The Dimension split** (studies 71–103): three paths that boost Antimatter, Infinity or Time Dimensions respectively (sacrifice to all ADs, boosts to IDs, tickspeed to TDs…). Only one path at first; a 900-TT study allows a second, a Dilation upgrade all three.
- **The Pace split** (121–143): Active (EP from how fast recent Eternities were; IP growing while you play), Passive (flat EP, passive IP) or Idle (EP and IP growing with time in this Eternity, Replicanti 10× slower until the cap). This is the game asking the player how they intend to play: at the keyboard, or away from it.
- **The light/dark pairs** (221–228): at the bottom, four pairs where only one of each can be held (for example, TD multiplier from boosts *or* cheaper boost scaling).
- **Triad studies** (301–304, from a late Celestial) cost Space Theorems and need the three studies above them.

Players save trees as presets and switch them per goal, and the game accepts trees as text strings. Choosing a build per Eternity is the closest Antimatter Dimensions gets to Realm Grinder's factions.

### Eternity Challenges

Twelve challenges, each unlocked by its own study (which costs TT and needs a secondary requirement, such as an amount of Eternities, Infinities or galaxies, reached once). Only one can be unlocked at a time. Each can be completed **five times**, with a rising IP goal and a stronger reward each time:

| # | Rule | Goal (first, + per completion) | Reward |
| --- | --- | --- | --- |
| 1 | Time Dimensions disabled | 1e1800 IP, +1e200 | TD multiplier from time this Eternity |
| 2 | Infinity Dimensions disabled | 1e975, +1e175 | 1st ID multiplier from Infinity Power |
| 3 | AD 5–8 produce nothing; no sacrifice | 1e600, +1e75 | Stronger buy-ten multiplier (+0.72 each) |
| 4 | All Infinity multipliers disabled; finish within a number of Infinities | 1e2750, +1e550 | ID multiplier from unspent IP |
| 5 | Galaxy cost scaling starts at once; boosts scale steeply | 1e750, +1e400 | Distant galaxy scaling starts 5 later each |
| 6 | No Antimatter Galaxies; Replicanti galaxies cheap | 1e850, +1e250 | Lower AD cost growth |
| 7 | Dimension tiers are rewired across layers; tickspeed drives IDs and TDs | 1e2000, +1e530 | 1st TD produces 8th IDs |
| 8 | Only 50 ID and 40 Replicanti upgrades; their autobuyers off | 1e1300, +1e900 | Infinity Power strengthens Replicanti Galaxies |
| 9 | No tickspeed upgrades; Infinity Power weakly boosts TDs | 1e1750, +1e250 | ID multiplier from Time Shards |
| 10 | TDs and IDs disabled; Infinities^950 boost ADs | 1e3000, +1e300 | TD multiplier from Infinities |
| 11 | Only Infinity Power and boost multipliers apply | 1e450, +1e200 | Lower tickspeed cost growth |
| 12 | Game speed ×1/1000; finish within a time limit | 1e110000, +1e12000 | Lower ID cost multipliers |

They are puzzles about the economy's structure (what if this layer were missing?), and their permanent rewards free TT for other studies.

### Time Dilation

Unlocked by a study that needs 5,000 unspent TT, a total TT requirement and EC11 and EC12 each completed five times. **Dilating** starts an Eternity in which every dimension and tickspeed multiplier is dilated: its exponent is raised to 0.75 (10^(log10(x)^0.75)), a crushing penalty at these sizes. Reaching 1.8e308 IP while dilated pays **Tachyon Particles**:

```
TP (cap) = (log10(antimatter) / 400)^1.5 × multipliers
```

TP never decrease and can't be farmed: a dilated run only pays the amount by which it beats the best previous result. TP produce **Dilated Time** (DT/s = TP × multipliers / 100,000), which buys Dilation Upgrades and, at thresholds starting at 1,000 DT (each ×4 the last at first), gives **Tachyon Galaxies**, free galaxies like Replicanti ones.

Dilation Upgrades (DT): repeatable ×2 DT (1e4, ×10 each), cheaper Tachyon Galaxy thresholds (1e6, ×100, capped), ×3 TP (1e7, ×20); one-time: double Tachyon Galaxies (5e6), TD multiplier from Replicanti (1e9), AD multiplier from DT that ignores dilation (5e7), IP from DT (2e12), all three Dimension-split paths (1e10), a softer dilation penalty (1e11), passive TT from TP (1e15); later rows after Reality.

Dilation is a layer inside a layer: it reuses the Eternity loop under a penalty and pays in a currency (TP) that only rises when the player's whole build has improved.

## Layer 3: Reality

### The Reality reset

The study that unlocks Reality needs 1e4000 EP and the first 13 achievement rows. A Reality resets almost everything, **achievements included**, and pays:

- **Reality Machines (RM):** the first 10 rise linearly in the exponent between 1e4000 and about 1e5333 EP; beyond that, RM = 1000^(log10(EP)/4000 − 1).
- **A Glyph,** chosen from several offered (one at first, more with a perk).
- **One Perk Point.**

Lost achievements can be re-earned, and one comes back automatically every 30 minutes.

### Glyphs

Glyphs are equippable items with a type, a level, a rarity (0–100%) and up to four effects. Equipping a glyph applies its effects at once; swapping an equipped glyph restarts the Reality.

| Type | Effects (each glyph rolls some of them) |
| --- | --- |
| Power | AD multiplier power, AD multiplier, boost multiplier, buy-ten multiplier |
| Infinity | ID power, Infinity Power conversion rate, IP multiplier, Infinity gain |
| Time | TD power, game speed, Eternity gain, EP multiplier |
| Replication | Replicanti speed, Replicanti multiplier power, DT from Replicanti, Replicanti factor in glyph level |
| Dilation | DT gain, Tachyon Galaxy threshold, TT generation, AD power while dilated |
| Effarig (Celestial) | RM multiplier, later glyph instability, game speed power, achievement power, all dimension power, antimatter exponent |
| Reality, Cursed (Celestial) | Glyph level and galaxy strength / negative effects that pay alchemy |
| Companion | A cosmetic glyph with no effect |

**Glyph level** is the product of four factors from the Reality just played:

```
level ≈ 0.016·√log10(EP) × 0.025·log10(Replicanti)^0.4 × 0.025·log10(DT)^1.3 × (Eternity factor, after an upgrade)
```

Past level 1,000 the level is softcapped ("instability") and again past 4,000 ("hyperinstability"); both thresholds move later with upgrades. Because level reads all three of Replicanti, EP and DT, the best Reality runs all of the earlier systems at once. Later, **Glyph Sacrifice** turns unwanted glyphs into permanent bonuses by type, and **Effarig** adds adjustable weights for the four factors and an automatic glyph filter.

### Reality Upgrades

25 upgrades in five rows. The first row is repeatable: Temporal, Replicative, Eternal, Superluminal and Boundless Amplifiers (1–3 RM, ×30–50 each), each multiplying the gain of one earlier currency. Rows 2–5 (15, 50, 1,500 and 100,000 RM) each need a **challenge-like condition** before they can be bought, for example:

| Upgrade | Condition | Effect |
| --- | --- | --- |
| Existentially Prolong | Eternity for 1e4000 EP with only one glyph | Another glyph slot |
| The Boundless Flow | First manual Eternity with 1e400 IP | Start every Reality with 100 Eternities |
| The Knowing Existence | 1e12 banked Infinities | 10% of Infinity gain per second |
| The Eternal Flow | 1e4000 EP without TD 5–8 | Better Eternity autobuyer; TD and EP autobuyers |
| The Paradoxical Forever | 1e7 Eternities | Eternities per second equal to Reality count |
| Measure of Forever | Four glyphs with 2+ effects each | 50% chance of an extra glyph effect |
| Parity of Singularity | Hold 30 glyphs | Glyph Sacrifice |
| Cosmic Conglomerate | 100 days of game time after the Black Hole | A second Black Hole |
| Temporal Transcendence | 2,800 galaxies of all kinds | Remote galaxy scaling moved to 100,000 |
| Effortless Existence | Reality for 5,000 RM with no glyphs | Another glyph slot |
| (25th) | Reach 1e11111 EP | The Reality autobuyer and its Automator command |

The conditions turn each upgrade into a small challenge, so the player re-plays the earlier layers in odd ways to unlock automation and slots.

### Perks

48 perks on a tree, each costing 1 Perk Point (one per Reality). Most are quality of life: start with more glyph choices, start with Eternities or EP, auto-complete Eternity Challenges over real time, keep studies, autobuyer improvements. Diamond-shaped perks also give Automator Points. Perks are where the game hands over the Eternity layer's chores.

### The Black Hole: game speed as a currency

Unlocked for 100 RM. The Black Hole periodically speeds up the whole game:

| | Black Hole 1 | Black Hole 2 |
| --- | --- | --- |
| Interval (inactive) | 1 hour, ×0.8 per upgrade | 6 minutes, ×0.8 |
| Power | ×180, ×1.35 per upgrade | ×90, ×1.35 |
| Duration | 10 s, ×1.3 per upgrade | 7 s, ×1.3 |
| Upgrade costs (RM) | Interval 15 ×3.5; power 20 ×2; duration 10 ×4 | ×1,000 the first hole's |

The second hole's timer only advances while the first is active, and their powers multiply. A hole active 99.99% of the time becomes permanent. Pausing is allowed, but unpausing takes a few real seconds to accelerate, losing some boosted time. Because game speed affects everything (including idle-path multipliers that grow with time), the Black Hole changes the layer's rhythm: runs are timed around bursts.

### The Automator

Unlocked at a threshold of Automator Points (from perks, upgrades, the Black Hole and Reality count). It is a scripting language with a text editor and a block editor. Commands start and stop autobuyers, buy studies and load tree presets, start challenges, dilate, prestige (Infinity, Eternity, Reality), wait for conditions on any currency, loop, pause and notify; the script runs on real time, independent of game speed. With it the player writes the strategy for whole Realities, which turns automation into the gameplay itself (the Automator is the system The Farmer Was Replaced and Bitburner build entire games on).

## The Celestials

After all 25 Reality Upgrades, the Celestials appear on a map. There are seven; each has its own Reality with restrictions, its own unlocks and a currency or mechanic, and the game is won by defeating all seven. Each Celestial speaks through quotes as the player progresses. Celestial mechanics run on real time unless stated, so the Black Hole can't skip them.

| # | Celestial | Unlock | Mechanic | Key reward |
| --- | --- | --- | --- | --- |
| 1 | Teresa, of Reality | All Reality Upgrades | Pour RM into a container (it can't be taken back) for an RM multiplier; thresholds unlock things: 1e6 RM all Eternity Upgrades kept, 1e14 Teresa's Reality, 1e18 passive EP, 1e21 a Perk Point shop, 1e24 the next Celestial | A Reality with IP and EP ^0.55; rewards glyph sacrifice from antimatter reached |
| 2 | Effarig, of Ancient Relics | 1e24 RM poured | Relic Shards, earned from the number of distinct glyph effects used; buy glyph level weights (1e7), the glyph filter (2e8), glyph presets (3e9) and Effarig's Reality (5e11) | A three-stage Reality (Infinity, then Eternity, then Reality); Effarig Glyphs |
| 3 | The Nameless Ones, of Time | Effarig's Eternity stage | Charge the Black Hole to store game time; halt the game to store real time; **amplify** a Reality by spending stored real time to repeat it many times at once | 1e35 years stored: higher tickspeed softcap; 1e40 years: their Reality, rewarding **Tesseracts** (raise the ID purchase cap) |
| 4 | V, of Achievements | Achievement: 800 galaxies with no 8th dimensions; then 10,000 Realities, 1e60 RM, 1e70 Eternities, 1e160 Infinities, 1e320 DT and 1e320000 Replicanti in one Reality | Six V-Achievements, each completable six times within V's Reality (36 in all), with increasing goals | Space Theorems, which buy normally forbidden studies (both sides of a pair, several paths) |
| 5 | Ra, of the Forgotten | All 36 V-Achievements | Ra's Reality gives Memory Chunks, which make Memories over time; memories level up the four earlier Celestials (to 25; each unlocks the next at 8) | Teresa: charged Infinity Upgrades; Effarig: **Glyph Alchemy** (refine glyphs into 21 resources that react into compounds); Nameless: stronger Black Holes; V: Triad studies |
| 6 | Lai'tela, of Dimensions | Imaginary Upgrade, 1e9 iM | Four Dark Matter Dimensions with intervals (to 10 ms, then "ascend" for ×1,200 interval and a big multiplier); Annihilation, a prestige of Dark Matter; Dark Energy condensed into Singularities at 200+ (adjustable cap) for milestones | **Continuum**: Antimatter Dimensions and tickspeed become continuous, fractional purchases for free, replacing their autobuyers |
| 7 | Pelle, of Antimatter | Imaginary Upgrade, 1.6e15 iM; then all 17 achievement rows and 25,000 of each alchemy resource | **Doom your Reality**: a run where most upgrades, perks, studies and rewards are disabled; Armageddon resets give Remnants and Reality Shards for Pelle Upgrades; **Strikes** at milestones open Rifts that drain resources for bonuses; the Galaxy Generator | The end of the game |

**Imaginary Machines** bridge Ra and the last two Celestials: once a single Reality could give more RM than a hard cap, RM stop at the cap and Imaginary Machines rise toward a cap set by the best uncapped RM, closing half the gap every real minute. Imaginary Upgrades (25: five repeatable, the rest one-time) unlock Lai'tela, Continuum, the Dark Matter Dimensions, Annihilation and Pelle.

## The ending

Inside Pelle's Doomed Reality the screen gradually corrupts as antimatter approaches 1e9e15: tabs fade, interactivity stops, the numbers dissolve and the credits roll with a song. Then **New Game+** starts over, keeping options, Automator scripts and constants, secret achievements, glyph cosmetics and the count of completions. A speedrun mode records timed runs, including whether offline time was used.

The game ends on purpose. Hevipelle's interview (docs/design-of-idle-games.md) says the ending gave him closure, and he stopped rather than "force content". The code reflects that: the ending is a state machine with fixed stages (`END_STATE_MARKERS`) and the save is disabled during it.

## Resource map

| Currency | Comes from | Spent on | Reset by |
| --- | --- | --- | --- |
| Antimatter | 1st AD | ADs, tickspeed, Time Theorems | Boost, galaxy, Infinity and up |
| Infinity Points | Big Crunch, passive generation | Infinity Upgrades, Break Upgrades, IDs, Replicanti, TT | Eternity |
| Infinities | Big Crunch count | (Multiplier input; requirement) | Eternity (except banked) |
| Infinity Power | 1st ID | (AD multiplier, power 7) | Infinity |
| Replicanti | Themselves | Replicanti Galaxies | Infinity (milestones change this) |
| Eternity Points | Eternity | Eternity Upgrades, TDs, TT | Reality |
| Time Shards | 1st TD | (Free tickspeed) | Eternity |
| Time Theorems | Bought with AM, IP or EP; later generated | Time Studies, EC unlocks | Never (respec refunds) |
| Tachyon Particles | Dilated Eternities | (DT production) | Reality |
| Dilated Time | TP | Dilation Upgrades, Tachyon Galaxies | Reality |
| Reality Machines | Reality | Reality Upgrades, Black Hole, Teresa, glyph cosmetics | — |
| Perk Points | 1 per Reality | Perks, Teresa's shop | — |
| Relic Shards | Glyph effect variety | Effarig unlocks | — |
| Stored time | Charging, halting | Discharge, amplification, Nameless unlocks | — |
| Space Theorems | V-Achievements | Forbidden studies | — |
| Memories, Memory Chunks | Ra's Reality | Celestial levels in Ra | — |
| Alchemy resources | Refined glyphs | Effects; reactions; Pelle's unlock | — |
| Imaginary Machines | RM beyond the cap | Imaginary Upgrades | — |
| Dark Matter, Dark Energy, Singularities | Dark Matter Dimensions | DMD upgrades, milestones | Annihilation (DM) |
| Remnants, Reality Shards | Armageddon in Pelle | Pelle Upgrades | — |

## Presentation

- **Tabs that appear as layers unlock,** each with subtabs; a Celestial Navigation map reveals itself as the player approaches each Celestial.
- **The news ticker:** about 1,500 entries, many community-written, some interactive, some that respond to progress. The interview calls the community part of the game; the ticker is where that shows.
- **How to Play** entries unlock with the content they describe and update with live values.
- **The Multiplier tab** breaks every resource's rate into its sources, a full explanation of the effect stack.
- **Notations:** about 20 ways to write large numbers (scientific, engineering, letters, emoji, blind…), and themes.
- **Confirmations** for every reset, each switchable off once the player knows what it does.
- **Monetization:** the code includes a shop of small permanent multipliers for the Steam and mobile versions, kept deliberately optional.

## Why it works: a design analysis

**One template, reused with a twist each time.** Antimatter, Infinity and Time Dimensions are the same eight-tier chain class with different currencies and costs, and Dark Matter Dimensions are a four-tier variant. A player who understood the first layer already knows how the next works, so each layer's new rules (what the 1st tier produces, what resets it, what it multiplies) are the only things to learn. Generator chains grow polynomially and balance themselves against exponential costs (docs/design-of-idle-games.md), so the same balance carries across layers.

**A uniform goal.** Each of the first three prestiges triggers at 1.8e308 of the layer below, and each prestige formula is the same shape: currency = base^(log10(x) / 308 − c). Each new layer is a change of units: reaching "Infinity" once becomes one Infinity Point, and later 1.8e308 IP becomes one Eternity Point. The layers nest because the rule is the same at every level.

**Each layer automates the one below, in a different way.**

| Layer | How the layer below is automated |
| --- | --- |
| Infinity | Challenges, each paying one autobuyer |
| Eternity | Milestones by count: start with everything bought, autobuyers for everything, passive generation offline |
| Reality | Perks and conditional upgrades; then the Automator: the player writes the strategy |
| Celestials | Glyph filters automate choices; amplification automates whole Realities; Continuum replaces purchases with a formula |

This is the arc Gradient's principle 1 asks for ("the player is what gets automated"), done four times over, ending in programming.

**Challenges teach and pay.** Every Normal Challenge removes or twists one mechanic, so the player learns what that mechanic was worth, and is paid in automation of exactly the work the challenge made painful. Eternity Challenges do the same for whole layers ("what if Time Dimensions didn't exist?") and complete five times, so a challenge stays relevant across a long stretch.

**Choices about how to play, not only what to buy.** The Pace split (active, passive, idle), the Dimension split and the light/dark pairs ask the player to commit to a style per Eternity, and presets let them switch. Glyph choice, filters and weights do the same at Reality. The game's long-standing split between "needs more idle" and "needs more active" players (the interview) is answered by giving both a path.

**New dimensions of value, not only bigger numbers.** Game speed (the Black Hole), stored time (the Nameless Ones), capped currencies with a second currency for the overflow (Imaginary Machines), and items with random stats (glyphs) each change what "more" means, so the late game doesn't feel like the early game with more digits.

**Penalised replays.** Dilation, every Celestial Reality, Teresa's ^0.55 and V's ^0.5, and finally Pelle's Doomed Reality are the same game played under a handicap. They reuse all the content built so far and pay for mastery rather than for time.

**Honest about the cost of depth.** The How to Play text is long, the Multiplier tab exists because the stack is hard to follow, and the interview names Time Dilation as weak content. The game's own fixes (more automation, a rebuilt late game, a planned ending) are the lesson: depth needs tools to read it.

## Lessons for Gradient

- **Challenges that pay in automation fit Gradient's theme exactly.** Train under a constraint (fewer units, noisy labels, no learning-rate dial, a frozen layer), and the reward is the automation of the job the constraint made painful: early stopping, a learning-rate schedule, architecture search. It is Normal Challenges with an ML meaning, and it teaches each technique by taking it away. docs/design-of-idle-games.md already lists this as a candidate for Act 2.
- **Milestones by count to retire a layer's chores.** When the spring's problems become routine, "n problems proved" milestones (start with research bought, proofs that complete themselves, students who keep sweeping) would remove the chores the way Eternity milestones do, without a reset.
- **A pace split as a research choice.** "Active, passive or idle" maps onto lab cultures: hands-on tuning (bonus for fast proofs), steady publishing (flat citations) or long training runs (multipliers that grow with time). It would give the spring's research list a choice rather than a sequence.
- **A uniform currency-conversion rule across acts** makes later acts readable: if each act's currency comes from the previous one by the same kind of formula, players can predict the next layer. Gradient's acts change currencies (signal, Insight, money); a consistent conversion shape would help as much as Antimatter Dimensions' 1.8e308 rule.
- **Programming as the endgame.** The Automator is the closest existing system to Gradient's planned Act 4–5 ("the AI writes its own research"). Antimatter Dimensions shows it works best after the player has done every job by hand and wants to stop.
- **Game speed as a late-game currency.** A Black Hole-like burst (a compute cluster that speeds the whole lab for short periods) could be Act 3's "compute" in a form that affects everything at once, including systems that otherwise grow only with time.
- **Where Gradient should differ.** Antimatter Dimensions resets the player many times; Gradient's first prestige is at its ending, about 10 hours in, so its layers should be phase changes (as the winter and spring are), not resets. Its numbers also reach 1e9e15; Gradient's RSI ending (docs/handover.md, the dI/dt equation) will need break_eternity.js only at the very end, and should plan each act's exponent range as the idle-engine rules already require.
