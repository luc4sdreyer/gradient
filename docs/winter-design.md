# Gradient: the winter

The winter runs from the end of Act 1 to backpropagation: 1969 to 1986. The money is gone, the machines are gone, and the act ends with backprop learning XOR on the screen where it failed. This document records four proposals for how to play it, the decision (A) and A's design.

## What the prototype's playtest said

Lucas's feedback on the first winter, which had you place the lines of a hidden layer by hand (decision log, round 10):

- **Watching backprop run is a great reward** for finishing the section. Keep it.
- **Placing two or three lines by hand is frustrating,** and less fun than Act 0's single line. The feeling of starting over matters, but this isn't the way to get it.
- **Insight generation is fine:** your own correct samples earn it.
- **Every upgrade must have an effect on play** (principle 11). Linnainmaa and Werbos only unlocked the next research upgrade.

The bot spent about 8 minutes in that winter. The Act 2 design budgets about 15.

## Four proposals

### A. You are backprop (chosen)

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

## A in detail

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

- XOR's blobs are a little tighter (spread 0.14, was 0.17), so its two blue corners can each be separated from the red points with a margin like the island's and the L's.
- The state gains a blame list per hand-wired network, so the save moves up a version (`gradient-proto-v9` after merging the spring).
- The bot reads each problem, then paints the blame its known wiring implies, as it used to set the known lines.
