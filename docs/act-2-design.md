# Gradient: Act 2 design

Dec 6, 2026 · @Lucas Dreyer

## The arc: one 10-hour run to a real ending

The recommended shape is one continuous run of about 10 hours of active play (7 to 12 depending on the player), from a single threshold unit to the singularity, with the first prestige only at the ending. That is the Universal Paperclips model: phases change the interface and the rules, nothing resets along the way, and the ending is the natural place to stop.

Time budget for a typical active player:

| Act | Era | Player's role | Hours | Ends with |
| --- | --- | --- | --- | --- |
| 0 | Threshold logic, 1943–1949 | The learning rule | 0:00–0:45 | Hebb takes over the line |
| 1 | The perceptron, 1958–1969 | The trainer | 0:45–1:45 | The Navy demonstration and the winter |
| 2 | Backprop to ImageNet, 1970–2012 | The architect | 1:45–4:45 | The ImageNet moment |
| 3 | Scale, 2012 onwards | The lab director | 4:45–7:30 | The compute wall |
| 4 | Meta-learning | The research director | 7:30–9:15 | The AI writes its own research |
| 5 | Self-modification | The approver, then nobody | 9:15–10:30 | Singularity: ending and first prestige |

What this changes in the current prototype:

- **The AI Winter stops being a reset.** It becomes the opening of Act 2: the Navy demonstration drains signal, the Act 1 interface goes quiet, and the winter is played as a short interlude (see Opening, below).
- **Insight changes job.** In the prototype it is a prestige currency. In this arc it becomes Act 2's research currency, earned mostly while the money is gone. The Insight perks (Hebb remembered and so on) move to the post-ending prestige.
- **Acts 0 and 1 must grow from about 20 minutes to about 1 hour 45.** Candidates: three-input gates and a majority function in Act 0; the Widrow–Hoff (LMS) rule and early contracts in Act 1. That expansion is a separate design pass.

## Where the first prestige goes

Put the first prestige at the singularity ending, about 10 hours in. It is the only placement where the stopping point is a real conclusion rather than a pause, and it lets the reset itself carry the theme.

| Option | When | Stopping point | Thematic fit | Main risk |
| --- | --- | --- | --- | --- |
| **A. The ending (recommended)** | About 10 h, end of Act 5 | A full conclusion, like Paperclips' finale | The next run starts with the AI you built doing the improving: recursion made literal | 10 hours without a reset needs strong phase changes to stay fresh |
| B. The compute wall | About 7.5 h, end of Act 3 | A chapter end; Acts 4 and 5 still ahead | Distillation as the reset: a smaller model keeps part of the big one's ability | Players stop before the best part (the AI improving itself) |
| C. The ImageNet moment | About 5 h, end of Act 2 | A triumphant beat after the second winter | Weak: deep learning working is not a reason to start over | Under the 6-hour target; the reset undoes a high point |

Why A:

- **The ending is the point to stop at.** Paperclips works because it ends. A reset in the middle invites players to leave at the reset; an ending tells them they finished.
- **The reset says something.** In run 2 the previous run's AI starts as your collaborator: Acts 0 and 1 run themselves within minutes, new branches open (an alignment path, a different history), and the Insight perks live here.
- **There are still places to pause.** Each act ends on a scene (the Navy demonstration, the ImageNet moment, the compute wall). The game should mark them as chapter ends with a short summary screen, so a player who stops after 3 hours stops on a high, not mid-grind.

If playtests show 10 hours is too long without a reset, B is the fallback: it keeps the arc intact and only moves Acts 4 and 5 behind the first prestige.

## Act 2 at a glance

In Act 2 the player stops touching weights and starts designing networks: backpropagation trains them, and the player's job becomes choosing what to build. It covers 1970 to 2012 and runs about 3 hours.

- **Fantasy:** keeping a discredited idea alive through a winter, then proving it right twice.
- **Role:** the architect. You decide the layers, the units, the activation, the data and the learning rate. You never set a weight again.
- **Entry:** signal at zero after the Navy demonstration. The perceptron interface goes quiet and the winter interlude begins.
- **Exit:** the ImageNet moment. A deep network on GPUs wins by a wide margin, money floods back, and Act 3 hands you a lab and a compute budget.
- **Emotional shape:** a quiet winter, a rediscovery (backprop, 1986), real commercial success (reading zip codes and bank cheques), a second winter (rival methods and networks too deep to train), then a revival and a triumph.
- **What replaces the player:** at the start, backprop replaces you as the trainer. At the end, automated hyperparameter search replaces your hand on the dials, which is what pushes you up to lab director in Act 3.

## Opening: the winter as an interlude

> **As built:** the prototype's winter follows docs/winter-design.md, which supersedes the mechanics below. Nobody can train a hidden layer, so the player buys units wired at random, as Rosenblatt's Mark I was, and the output learns to weigh them; the research chain improves the units until backprop trains them all. The 15-minute budget and the research chain's history still apply.

The winter should be a short, quiet stretch of about 15 minutes in which money is gone and only thinking pays. It is the breath between Act 1's collapse and Act 2's rise, and it sets up the act's first big payoff: XOR solved on the same screen where it failed.

**Recommended (W1): a quiet research interlude.**

- The photocells stop and signal stays at zero. The plot dims to a winter palette, the XOR points still there and the line frozen mid-thrash.
- Insight trickles in on its own. It is the only currency, and it buys a short research chain that follows the real history: reverse-mode differentiation (Linnainmaa, 1970), using it to train networks (Werbos, 1974), and the paper that made it stick (Rumelhart, Hinton and Williams, 1986).
- Each step takes time as well as Insight, and the log tells the story of work nobody would publish.
- The last step unlocks the hidden layer. Two units appear, each drawing its own line, and XOR is solved in front of the player.

**Alternatives:**

| Option | What happens | Gain | Cost |
| --- | --- | --- | --- |
| W2. Skip the winter | Act 2 starts straight after the demonstration | Faster; nothing to build | Loses the breath, the history and the payoff of solving XOR where it failed |
| W3. The underground lab | Keep three researchers going on scraps (teaching posts, small contracts); each makes Insight, and any of them can leave the field | Real decisions during the winter | A management layer that Act 3 does better; more to build and balance |

A light touch of W3 fits inside W1: one choice in the middle of the winter, such as which researcher to keep, decides which Act 2 branch unlocks first (vision or sequences).

## Core mechanic: four options

Build Act 2 around a network builder (A), wrapped in a light research-and-contracts economy (C), with the loss landscape (B) reduced to one skill element: a learning-rate dial and a live loss curve. A keeps the hands-on plot that made Acts 0 and 1 work; C supplies the long-session structure that 3 hours needs.

| Option | What the player does | Continuity with Acts 0–1 | Depth over 3 h | Idle fit | Build cost |
| --- | --- | --- | --- | --- | --- |
| **A. Network builder** | Adds layers and units, picks activations and data, watches backprop train on the plot | Strong: every hidden unit is a line from Act 0 | High: capacity, overfitting and compute pull against each other | Good: training runs by itself | Medium: real backprop in the browser for small nets |
| B. Loss landscape | Steers an optimizer across a loss surface, tuning step size and momentum | Medium: you are still the learning rule | Low: one idea, thin across 3 hours | Poor: it is a skill toy | Low |
| C. Research lab economy | Runs grants, contracts, staff and a research tree, Paperclips-style | Weak: the plot disappears | High and easy to extend | Excellent | Low to medium |
| D. Architecture cards | Drafts components into a model for each benchmark, roguelite-style | Weak | High, but a different game | Poor | High |

Why this mix:

- **A alone is a sandbox.** Without contracts and research it has no pull from one goal to the next.
- **C alone is a spreadsheet.** It loses what playtests of Act 0 showed works: understanding a picture well enough to act on it.
- **B works as a dial, not a mode.** Too high a learning rate makes the loss curve explode and too low makes it crawl. That is a satisfying skill test for 10 seconds at a time, and it later becomes something you automate.
- **D is a good idea for a different game.** Keep it in mind for the post-ending runs, where variety matters more than continuity.

## The network builder in detail

The core loop is design, train, prove, deploy: you build a network for a problem, backprop trains it, you prove it on held-out data, and you deploy it to a contract that pays while you design the next one.

&#91;embedded content: Act 2 core loop · 4 steps, 2 feeders\]

Research and compute feed the loop from above; the money from deployed models flows back to pay for the next design.

**1. The network canvas.** A strip beside the plot shows inputs, hidden layers as columns of units, and the output. You add or remove units and layers. Each unit in the first hidden layer draws its own faint line on the plot, the line from Act 0, and the network's decision boundary is drawn as a curved, shaded region. Watching two lines become a bent boundary is the moment the act teaches.

**2. Training.** A Train switch runs backprop continuously. Every step costs compute. The panel shows a loss curve, training accuracy and, new in this act, test accuracy on points the network never trains on. When the two accuracies split, the player is looking at overfitting.

**3. The learning-rate dial.** A log-scale dial with a live loss curve. Too high and the loss explodes; too low and it crawls. The sweet spot moves with each problem and architecture, so it stays a small skill test until it is automated (schedules first, then search).

**4. Activations as research.** The threshold unit cannot be trained by gradients, which is a teaching moment: backprop needs a smooth unit. Sigmoid arrives with backprop; later research adds tanh and finally ReLU, which is part of the cure for vanishing gradients (see Walls and scenes).

**5. Data as a resource.** Each problem has a training set of limited size, and more data shrinks overfitting. Data comes from three places: labelling it yourself in a short hands-on task (the Act 0 skill returning), buying datasets, and contracts that bring their own. Act 0's probe becomes a label request.

**6. Proving a problem.** A problem is solved when test accuracy holds above its target across several evaluation rounds, replacing Act 0's streak. The margin bonus becomes an elegance bonus: solving with fewer units pays more, so a working network still has a better answer to find.

**7. Contracts and deployment.** A proved model can be deployed to a contract slot, where it earns signal per second for as long as it stays above the contract's accuracy threshold; below it, it costs penalties, like Act 1's break-even. Slots are few, so you choose which models to deploy. This is the idle engine of the act.

**8. Compute.** Compute is a rate shared by training and serving. A slider splits it between the two: train to build the next model, or serve to earn from the ones you have. Hardware upgrades raise the rate, ending with GPUs at the close of the act.

## Economy and resources

Act 2 runs on four resources and one meter. Signal stays the money; Insight becomes research; compute and data are new; credibility plays the part trust plays in Paperclips, gating how much the world lets you do.

| Resource | Kind | Comes from | Goes to |
| --- | --- | --- | --- |
| Signal | Money | Deployed models on contracts; benchmark wins | Hardware, datasets, contract slots |
| Insight | Research | The winter trickle, solved problems, published results | The research tree: activations, regularisation, convolutions, memory cells |
| Compute | A rate, never spent | Hardware | Split by a slider between training and serving |
| Data | Stock, per problem | Labelling by hand, purchases, contracts | Less overfitting; required by the image and sequence problems |
| Credibility | A meter | Proved problems, contracts held above threshold, benchmark wins | Sets the number of contract slots and the size of grants |

Balancing rules carried over from the Act 0–1 prototype:

- **Space one-time unlocks closely.** Between unlocks, income only crawls, so a wide price gap turns into minutes of waiting. Aim for something new every 5 to 10 minutes early in the act and every 15 to 20 near its end.
- **Keep a break-even line.** Contracts penalise models below threshold, so a bad deployment costs money rather than merely earning less.
- **Let money fall to zero only in scenes.** Signal can be drained on purpose (the second winter), never by accident.

Scale: Act 1 ends near a million signal and resets to zero in the winter. A target for the end of Act 2 is around 10 billion, roughly three orders of magnitude per hour, with each new contract tier worth about ten times the last.

## Content ladder

Twelve problems carry the act, in three bands: curved boundaries on the familiar 2D plot, then images, then sequences. Each one introduces exactly one new idea, and most come with a contract that pays once the problem is proved.

| # | Problem | Era | New idea | Contract | Lands at |
| --- | --- | --- | --- | --- | --- |
| 1 | XOR | 1986 | Hidden layer, sigmoid units, backprop | None: it is the winter's payoff | 0:15 |
| 2 | Rings | late 1980s | More units bend the boundary into a loop | Sonar returns: mines or rocks | 0:25 |
| 3 | Two moons | late 1980s | Test set, overfitting, buying data | Industrial sensor alarms | 0:35 |
| 4 | Spiral | late 1980s | Two hidden layers; the learning-rate dial starts to matter | None: a benchmark that raises credibility | 0:50 |
| 5 | Checkerboard | early 1990s | Capacity against elegance: the unit budget bonus | Quality inspection | 1:00 |
| 6 | Digits, 8×8 | 1989 | 64 inputs: the plot becomes a grid of digit tiles; labelling by hand | Postal sorting pilot | 1:15 |
| 7 | Zip codes, 16×16 | 1989 | Convolution: shared weights mean far fewer weights to learn | The postal service | 1:30 |
| 8 | Bank cheques | 1996 | Reliability: a high threshold, steady income | Cheque reading for banks | 1:45 |
| 9 | Parity strings | 1991 | Recurrent networks, and the vanishing gradient wall | None | 2:05 |
| 10 | Handwritten lines | 1997 | Memory cells (LSTM) carry information across time | Handwriting and speech | 2:25 |
| 11 | Deep stack | 2006 | Layer-by-layer pretraining, ReLU and better starting weights make depth trainable | None: the revival | 2:45 |
| 12 | ImageNet | 2012 | GPUs and scale | The scene that ends the act | 3:00 |

The real history gives the image band its weight. In 1989 a Bell Labs convolutional network trained by backprop read postal zip codes with about 1% error, and from 1996 descendants of it read bank cheques; by 2001 they were estimated to handle 10% of all cheques in the US. Problems 7 and 8 let the player rebuild that success, and losing ground on them is what makes the second winter hurt.

## Walls and scenes

Act 2 has two walls and one scene. The first wall can be climbed inside the act through research; the second is a slow squeeze rather than a crash; the scene at the end is the Navy demonstration played in reverse.

### Wall 1: vanishing gradients

When the player stacks more than two hidden layers, or tries sequences, training stalls. The canvas shows a gradient bar under each layer, and the bars fade to grey from the output back towards the inputs: the early layers stop learning, and adding depth makes accuracy worse. Money cannot fix it. Research can: memory cells for sequences, then ReLU, better starting weights and layer-by-layer pretraining for depth. It is the XOR wall again, except this time the player is the one who finds the way through.

### Wall 2: the second winter

Around the middle of the act a rival lab arrives with support vector machines. On contracts with small datasets the rival's accuracy beats your networks, and those contracts move to the rival one by one. Credibility falls and grants shrink, against a backdrop of the wider AI bust of the late 1980s. Income drops by about half for 20 to 30 minutes.

The way out is the one history took: data and scale. Contracts with large datasets, cheque reading above all, are where networks still win, and they keep the lab alive until the revival.

| Option | How it plays | Verdict |
| --- | --- | --- |
| **S1. The rival lab (recommended)** | Contracts churn to a visible competitor; you win them back with data and depth | A squeeze with a cause the player can act on |
| S2. A scripted drain | A second Navy-style scene where signal falls to zero | Repeats Act 1's beat and its lock; weaker the second time |
| S3. No second winter | Act 2 rises steadily to ImageNet | Simpler, but the triumph lands with no dip before it |

### Scene: the ImageNet moment

The act ends with the Navy demonstration's mirror image. The player buys GPUs, and a deep convolutional network trains on a million images while the interface locks for about 40 seconds. A leaderboard fills in: the rival's error rate, then yours, far lower (AlexNet's real top-5 error in 2012 was 15.3% against 26.2% for the runner-up). Signal climbs on a fixed schedule instead of draining, the old panels fold away, and the Act 3 lab slides in.

## Automation handoffs

Every job the player does by hand in Act 2 is later taken over, and each handoff should arrive just after the job has become tedious, as Hebb did after Drift. The last handoff takes away the dials themselves, which is what promotes the player to lab director.

| When | What you did by hand | What takes over | What you do instead |
| --- | --- | --- | --- |
| End of the winter | Set or trained every weight | Backprop | Design the network |
| About 0:40 | Start and stop training, judge when it is done | Early stopping: training halts when test accuracy stops improving | Pick architectures and data |
| About 1:30 | Label digits by hand | Bought and contracted data, then crowd labelling | Manage a data budget |
| About 2:00 | Redeploy models that slip below a contract's threshold | Automatic retraining when accuracy drifts | Choose which contracts to hold |
| End of the act | Turn the learning-rate dial and choose layer sizes | Schedules, then automated hyperparameter search | Choose which problems the lab attacks (Act 3) |

The act's last handoff matters most. Hyperparameter search does the architect's fiddly work better than the player did, and the game should say so with a number: the searched network beats the player's best on the same problem. It is the same feeling as Hebb overruling the hand-placed line, one level up.

## Pacing plan

Act 2 falls into five chapters of 15 to 50 minutes, alternating hands-on stretches with idle ones so the act breathes the way Paperclips does. Times are from the start of the act; the problem numbers refer to the content ladder.

| Chapter | Time | Problems | What is new | Feel |
| --- | --- | --- | --- | --- |
| Winter | 0:00–0:15 | 1 | The Insight trickle, the backprop research chain | Quiet and mostly idle; ends on XOR solved |
| Spring | 0:15–1:00 | 2–5 | Network canvas, test set, learning-rate dial, elegance bonus | Hands-on: understanding the picture again |
| Industry | 1:00–1:50 | 6–8 | Images, data, convolution, contracts, credibility | Mixed: building an income engine |
| Second winter | 1:50–2:30 | 9–10 | The rival lab, sequences, the vanishing gradient wall | A squeeze; research-led |
| Revival | 2:30–3:00 | 11–12 | Pretraining, ReLU, GPUs, hyperparameter search, the ImageNet scene | Rising to a triumph |

Three rules keep the act from sagging:

- **Something new at least every 15 minutes.** A problem, a research result, a contract tier or a scene. The longest gap in the plan is the second winter, and the rival lab gives that stretch its own events.
- **Each chapter ends on a beat.** XOR solved, the first contract income, the postal service won, memory cells working, ImageNet. These are the natural places for a player to stop for the evening.
- **Deployed models earn while away.** Contracts keep paying offline, capped at a few hours, so a player who steps away during Industry comes back to progress, not to a frozen lab.

## Implementation, risks and the next prototype

The next prototype should be the winter plus the Spring chapter (problems 1 to 5): about an hour of play that tests whether designing networks is as satisfying as placing the line was, before any of the economy is built.

**Built, December 2026.** Decision: the spring pays in Insight only (proofs, and citations from proved problems as the idle income); signal, contracts, compute and credibility wait for the Industry chapter. Problems: XOR, Rings, Two moons, Spiral, Checkerboard. The player sets the units in each layer (a second layer is research), the learning rate, new starting weights and a Train switch; buys more data and faster workstations. A problem is proved when test accuracy holds its target over 5 checks 2 s apart; the elegance bonus is ×2 at par, falling as the network grows, and a leaner proof later pays the difference. Training is real full-batch backprop in the page (no simulation yet). The bot takes about 36 minutes from XOR learned to Checkerboard proved. Early stopping, hands-on labelling and the compute slider are not in it.

**Implementation notes:**

- **2D problems use real training.** A small network (two layers of up to 16 units) trains at full frame rate in plain JavaScript; TensorFlow Playground shows it can be done in a browser. No library is needed.
- **Images need a data decision.** An 8×8 digit set can be generated (glyphs drawn with noise and distortion) or taken from a public set after checking its licence. Generating avoids the question and lets difficulty be tuned.
- **Past a certain size, simulate.** Real convolutional training on 16×16 zip codes is possible but slow. After the first real image problem, accuracy curves can come from formulas tuned to look right, the same zoom-out trick the earlier pitch proposed for leaving the 2D plot.
- **Balance against the simulation, not the real nets.** Real training varies from run to run; income and pacing should come from the simulated curves, with the real network only drawing the picture.

**Risks:**

| Risk | Why it matters | Mitigation |
| --- | --- | --- |
| Content cost | Act 2 is about three times as long as Acts 0 and 1 together | Prototype one chapter first; reuse the problem-and-proof template from Act 0 |
| Panel creep | Canvas, dial, data, contracts and compute all want screen space | Reveal one panel at a time, Paperclips-style, and fold old ones away at each chapter end |
| Overfitting is abstract | The idea most new players will not know | Draw test points hollow on the plot so the split is visible, not just a number |
| The architect's job can feel like menus | Adding units is less tactile than dragging a line | Keep the plot central: every change redraws the boundary at once |

## Open questions

- [ ] **Is 10 hours without a reset right for this audience?** If playtests say no, move the first prestige to the compute wall (option B).
  - [ ] Answer: yes, keep it as is.
- [ ] **How much real history, and how literally?** The Navy demonstration is already dramatised. Is a named rival (support vector machines) fine, or should rivals be fictional?
  - [ ] The game style should be at least somewhat historically accurate, but not a stiff documentary. Some humour through newsreels or achievements keeps the gameplay fun while not degrading the core historical story.
- [ ] **Hands-on labelling: in or out?** It brings back the Act 0 skill, but risks feeling like busywork by problem 8.
  - [ ] Try it and see how it feels?
- [ ] **Does the winter choice (vision first or sequences first) earn its place,** or should the order be fixed for the first run?
  - [ ] I don't understand.
  - [x] Explained: one choice mid-winter would have decided whether images (problems 6–8) or sequences (9–10) come first. Decision: drop it; the order is fixed for the first run, and branching waits for the runs after the ending.
- [ ] **How does Act 1 grow to 1 hour 45?** The Act 0–1 expansion needs its own pass before Act 2 can be tuned against it.
  - [ ] Act 1 still very rough, the basic shape is there but it still needs a lot of work. It automates much to fast.
- [ ] **What does run 2 change after the ending?** Alignment branch, alternate history or both; this decides how the Insight perks are rebuilt.
  - [ ] We'll revisit this one the base game is done.

## Sources

- [LeNet](https://en.wikipedia.org/wiki/LeNet) (Wikipedia): 1989 zip-code network at Bell Labs, about 1% error; cheque reading from June 1996; 10% of US cheques by 2001.
- [AlexNet](https://en.wikipedia.org/wiki/AlexNet) (Wikipedia) and [ImageNet Classification with Deep Convolutional Neural Networks](https://cacm.acm.org/research/imagenet-classification-with-deep-convolutional-neural-networks) (Communications of the ACM): 15.3% top-5 error against 26.2% for the runner-up; two GPUs.
- [AI winter](https://en.wikipedia.org/wiki/AI_winter) (Wikipedia): the 1987 Lisp machine collapse and the second winter.
- [Neural Networks Regularization Through Representation Learning](https://arxiv.org/pdf/1807.05292), appendix on backprop history: Linnainmaa 1970, Werbos 1974, Rumelhart, Hinton and Williams 1986.
- [Seppo Linnainmaa](https://Www.wikipedia.org/wiki/Seppo_Linnainmaa) (Wikipedia): reverse-mode differentiation in his 1970 thesis.
- [Vanishing gradient problem](https://en.wikipedia.org/wiki/Vanishing_gradient_problem) and [Sepp Hochreiter](https://en.wikipedia.org/wiki/Sepp_Hochreiter) (Wikipedia): the problem identified in 1991; LSTM published in 1997.

Not checked against a source here, from general knowledge: support vector machines (Cortes and Vapnik, 1995), the sonar mines-or-rocks network (late 1980s) and layer-wise pretraining (2006). Confirm these before they appear in game text.
