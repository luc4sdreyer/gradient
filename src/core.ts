/* Gradient game core: every rule of the game, with no DOM access.
   Imported by the page (src/main.ts) and by Node (tools/, test/), so the pacing bot and
   the unit tests run exactly the rules the player plays. Keep it pure: no window, document,
   timers or Date.now here.

   The game runs in phases, Paperclips-style: nothing resets, each phase changes the rules.
   - lab: Acts 0 and 1. You are the learning rule, then Hebb and the perceptron take over.
     In Act 1 the Navy reviews your progress and Hype climbs with every claim; the Widrow–Hoff
     rule and its learning-rate dial handle data no line can separate. Ends with the Navy
     demonstration, which drains signal and Hype and closes Act 1.
   - winter: 1969–1986. The machines are gone. Nobody can train a hidden layer, so you buy units
     wired at random, as Rosenblatt's Mark I was, and the output learns how much to trust each.
     Correct samples earn Insight, which buys more units and the research that leads to
     backpropagation.
   - spring: 1986–1990, Act 2's first chapter. Backprop trains the network; you design it (units,
     layers, the learning rate, the data) and prove it on held-out test points. Proofs and their
     citations earn Insight, which buys new problems, research, data and faster workstations. The
     research list adds real training techniques; graduate students sweep the learning rate and
     tell you where not to set it. */

// ---------------------------------------------------------------------------------------------
// Types

/** a class label: red (+1) or blue (−1) */
export type Label = 1 | -1;
/** a line w₀x + w₁y + w₂ = 0; the positive side is red */
export type Weights = [number, number, number];
export type Vec2 = [number, number];
export interface Point { x: number; y: number; t: Label }

export type Phase = 'lab' | 'winter' | 'spring';
export type LadderId = 'and' | 'or' | 'nand' | 'cloud' | 'gap' | 'drift';
/** the problems of the winter, solved with random hidden layers */
export type WinterId = 'xor' | 'island' | 'ell' | 'stripes' | 'twin';
/** Act 1's overlapping data, where the Widrow–Hoff rule beats the perceptron */
export type OverlapId = 'noisy' | 'hydro' | 'radar';
/** the problems of the spring, designed by you and trained by backprop: XOR, then four new ones */
export type SpringId = 'xor' | 'rings' | 'moons' | 'spiral' | 'checker';
export type DatasetId = LadderId | OverlapId | WinterId | SpringId;
export type ProblemUpgradeId = `p_${Exclude<LadderId, 'and'>}`;
export type WinterProblemId = `p_${Exclude<WinterId, 'xor'>}`;
export type SpringProblemId = `p_${Exclude<SpringId, 'xor'>}`;
export type ResearchId = 'r_linn' | 'r_werbos' | 'r_rumel' | 'r_deep';
/** the winter's other one-time upgrades: two papers that multiply Insight, and the undergraduates' milestone */
export type WinterTechId = 'r_hop' | 'r_boltz' | 'w_ta';
/** the lab's one-time multipliers, the machines and papers of 1944–1962: each ×5 photocell speed or signal */
export type LabTechId = 'x_colossus' | 'x_eniac' | 'x_trans' | 'x_shannon' | 'x_wiener' | 'x_turing' | 'x_704' | 'x_onr' | 'x_7090' | 'x_memistor' | 'x_madaline';
/** the winter's semiconductor upgrades, each speeding up the mainframe */
export type ChipId = 'c_dram' | 'c_4004' | 'c_altair' | 'c_vax';
/** the spring's research list: training techniques, and the journals that multiply citations */
export type TechId = 't_mom' | 't_stop' | 't_obd' | 't_batch' | 'c_nips' | 'c_jnl' | 'alumni';
/** lab: photocell, amplifier, patch panel; winter: random units, undergraduates, the night shift; spring: workstation speed, training
    data, graduate students, postdocs */
export type LevelId = 'cell' | 'gain' | 'patch' | 'ws' | 'data' | 'unit' | 'ug' | 'night' | 'gs' | 'pd';
/** Act 1's press upgrades, in the order they go on sale */
export type PressId = 'pr_open' | 'pr_conf' | 'pr_journal' | 'pr_wire' | 'pr_nyt' | 'pr_popsci' | 'pr_book' | 'pr_congress';
export type OnceId = ProblemUpgradeId | WinterProblemId | SpringProblemId | ResearchId | WinterTechId | LabTechId | ChipId | TechId | PressId | 'hebb' | 'ptron' | 'lms' | OverlapId | 'xor';
export type UpgradeId = LevelId | OnceId;
/** 0: you are the learning rule; 1: Hebbian; 2: perceptron; 3: Widrow–Hoff */
export type Rule = 0 | 1 | 2 | 3;
/** `beat:<id>` is a story beat of the Navy demonstration; review events are Act 1's Navy reviews */
/** `proved` is a spring problem's first proof, `leaner` a later proof with fewer units */
export type TickEvent = 'solved' | `beat:${string}` | 'wall' | 'thaw' | 'opened' | 'passed' | 'missed' | 'proved' | 'leaner';

export interface Dataset {
  name: string;
  /** signal per correct sample, before multipliers */
  val: number;
  /** correct samples in a row, fired by you, that prove the problem solved */
  need?: number;
  /** labels hidden until fired or probed, while you are the learning rule */
  hidden?: true;
  brief: string;
}

/** how each winter problem plays */
export interface WinterProblem {
  /** Insight per correct sample, before multipliers */
  val: number;
  /** correct samples in a row that prove it solved */
  need: number;
  /** random hidden units it starts with, and the Insight price of the first one bought */
  start: number;
  unit: number;
  brief: string;
}

/** how each spring problem plays */
export interface SpringProblem {
  /** Insight per second from citations once proved, before multipliers */
  cite: number;
  /** test accuracy to hold across K.ROUNDS evaluations */
  target: number;
  /** hidden units (both layers) in an elegant solution: proving with this many or fewer gives the
      most citations */
  par: number;
  /** training points before more data is collected; the pool holds 4 times as many */
  n: number;
  brief: string;
}

interface UpgradeBase {
  name: string;
  desc: string;
  base: number;
  /** the phase in which it is for sale */
  phase: Phase;
  /** what it costs: signal in the lab, Insight in the winter and spring; postdocs cost graduates
      (graduate students enrolled at least K.GRAD seconds) */
  cur: 'signal' | 'insight' | 'grads';
  req?: (s: State) => boolean;
}
/** bought many times; price grows by `rate` each level */
export interface RepeatUpgrade extends UpgradeBase { id: LevelId; rate: number; once?: undefined; max?: number }
/** bought once; `ds` switches to that dataset */
export interface OnceUpgrade extends UpgradeBase { id: OnceId; once: true; ds?: DatasetId }
export type Upgrade = RepeatUpgrade | OnceUpgrade;

/** the Navy demonstration while it plays */
export interface Scene {
  /** seconds since it started, and how long it lasts: longer the more was promised */
  t: number;
  len: number;
  /** signal and Hype when it started: both drain from here to zero */
  start: number;
  hype: number;
  /** the story beats, in order, and how many have been shown */
  beats: string[];
  beat: number;
}

/** a Navy review: hold an accuracy on one dataset for a while, before a deadline */
export interface ReviewSpec {
  ds: DatasetId;
  /** accuracy to hold; on overlapping data each Hype point raises it, up to `cap` */
  target: number;
  cap?: number;
  /** seconds to hold it, before Hype stretches it, and the deadline in game seconds */
  hold: number;
  time: number;
  /** seconds of the photocells' earnings on its dataset, at full accuracy, paid on passing; and Hype gained */
  pay: number;
  hype: number;
  /** opens once this holds (and every earlier review is passed) */
  req?: (s: State) => boolean;
}
/** the review that is open: its target and hold are fixed when it opens */
export interface Review {
  i: number;
  target: number;
  need: number;
  /** seconds since it opened, and seconds held so far */
  t: number;
  held: number;
}

/** A network with one or two hidden layers. Each first-layer unit is a line, in the same form as
    Act 0's. In the winter the units are threshold units wired at random and never trained (until
    Werbos nudges them), and only the output weights `o` learn, settling towards `fit`; in the
    spring the units are smooth (tanh, sigmoid output) and backprop trains `h`, `h2` and `o`. */
export interface Net {
  h: Weights[];
  /** the second hidden layer, if any: per unit, a weight for each first-layer unit, then the bias */
  h2?: number[][];
  /** output weights, one per unit of the last hidden layer, then the bias (trained nets only) */
  o: number[];
  /** the winter: the output weights Widrow–Hoff settles on for these units (recomputed when they
      change), the unit last bought or rewired, and how many such changes there have been */
  fit?: number[];
  last?: number;
  edits?: number;
  trained: boolean;
  /** training epochs run so far, and fractional epochs carried to the next tick */
  epochs: number;
  carry: number;
  /** how many sets of starting weights (spring) or random units (winter) have been drawn, and the
      last epoch's loss (spring) */
  draw?: number;
  loss?: number;
  /** momentum's last step for each weight, in the order h, h2, o */
  vel?: number[];
  /** the spring: this problem's learning rate, and test evaluations passed in a row */
  lr?: number;
  rounds?: number;
  /** the graduate students' sweep of this design: seconds spent, and the loss at each rate in
      SWEEP_LRS tried so far */
  sweep?: number;
  swept?: number[];
}

export interface State {
  v: 13;
  phase: Phase;
  /** per dataset, sample index → game time its label was revealed */
  seen: Partial<Record<DatasetId, Record<number, number>>>;
  signal: number;
  /** net signal earned this run */
  life: number;
  /** gross signal earned */
  total: number;
  /** the winter's currency: earned by your own correct samples on hand-wired networks */
  insight: number;
  /** the spring: graduate students ever enrolled (their price rises with it), and the game time each
      student now in the lab enrolled, oldest first (they can graduate into postdocs after K.GRAD s) */
  hired: number;
  enrolled: number[];
  run: number;
  lv: Record<LevelId, number>;
  has: Partial<Record<OnceId, boolean>>;
  solved: Partial<Record<DatasetId, boolean>>;
  streak: number;
  /** the single unit's line, in the lab */
  w: Weights;
  /** Act 1: the Widrow–Hoff rule is switched on (once bought), its learning rate, and a moving
      average of its squared error */
  lms: boolean;
  eta: number;
  err: number;
  /** Act 1: how much has been promised; multiplies signal and raises review targets */
  hype: number;
  /** Act 1: the open Navy review, and how many have been passed */
  review: Review | null;
  reviews: number;
  /** the networks of the winter and spring, one per problem */
  nets: Partial<Record<WinterId | SpringId, Net>>;
  /** the random units each winter problem had when the winter ended */
  wunits: Partial<Record<WinterId, number>>;
  /** the spring: whether training runs, game time since the last test evaluation, and the fewest
      hidden units each problem was proved with */
  train: boolean;
  evalT: number;
  proved: Partial<Record<SpringId, number>>;
  ds: DatasetId;
  scene: Scene | null;
  /** the Navy demonstration is over: Act 1 is complete */
  wall: boolean;
  /** backprop has learned XOR */
  thawed: boolean;
  /** game time, seconds */
  t: number;
  /** game time when Act 1 ended and when the winter began */
  wallAt: number | null;
  winterAt: number | null;
  /** the winter's undergraduates: fractional samples carried to the next tick */
  hands: number;
  /** fractional photocell samples carried to the next tick */
  carry: number;
  /** index of the last sample fired */
  last: number;
  log: string[];
  /** wall-clock ms of the last save (set by the page) */
  saved?: number;
}

// ---------------------------------------------------------------------------------------------
// Seeded randomness and datasets

/** Park–Miller minimal standard generator: a seeded rng returning values in (0, 1) */
export const rng = (seed: number): (() => number) => {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};
const gauss = (r: () => number): number => {
  let u = 0;
  while (!u) u = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
};

export const DS: Record<DatasetId, Dataset> = {
  and: { name: 'AND', val: 1, need: 10, brief: 'AND gate: only the top-right corner is red. McCulloch and Pitts showed one threshold unit can compute it.' },
  or: { name: 'OR', val: 1.3, need: 20, hidden: true, brief: 'OR gate: every corner except the bottom-left is red.' },
  nand: { name: 'NAND', val: 1.7, need: 30, hidden: true, brief: 'NAND is AND with the answer inverted. Find the AND line, then Flip sides.' },
  cloud: { name: 'Cloud', val: 2.2, need: 50, hidden: true, brief: '140 samples, labels hidden. Fire or probe until you can see where the classes split. One wrong point breaks the streak.' },
  gap: { name: 'Narrow gap', val: 2.8, need: 80, hidden: true, brief: 'Labels hidden, and the gap between the classes is barely wider than the line. Probe the points nearest your line: that is where you are least sure.' },
  drift: { name: 'Drift', val: 4.5, need: 25, hidden: true, brief: 'The true boundary keeps turning, so what you learn goes stale: revealed labels fade after 15 s. Keep sampling and keep the line on it.' },
  noisy: { name: 'Noisy blobs', val: 12, brief: 'Overlapping clusters. No line gets them all, so the perceptron never settles.' },
  hydro: { name: 'Hydrophone contacts', val: 18, brief: 'Underwater contacts, heavily overlapping, and they move. A slow learning rate falls behind them; a fast one chases the noise.' },
  radar: { name: 'Radar clutter', val: 45, brief: 'Heavy overlap, and a few stray echoes far inside the other class. Every echo yanks a fast learner off course: keep the learning rate low.' },
  xor: { name: 'XOR', val: 40, brief: 'Matching corners are red, opposite corners blue. No straight line can beat 75%.' },
  island: { name: 'Island', val: 0, brief: '' },
  ell: { name: 'L', val: 0, brief: '' },
  stripes: { name: 'Stripes', val: 0, brief: '' },
  twin: { name: 'Two islands', val: 0, brief: '' },
  rings: { name: 'Rings', val: 0, brief: '' },
  moons: { name: 'Two moons', val: 0, brief: '' },
  spiral: { name: 'Spiral', val: 0, brief: '' },
  checker: { name: 'Checkerboard', val: 0, brief: '' },
};
export const LADDER: readonly DatasetId[] = ['and', 'or', 'nand', 'cloud', 'gap', 'drift'];
export const WINTER_LADDER: readonly WinterId[] = ['xor', 'island', 'ell', 'stripes', 'twin'];
export const isWinterId = (d: DatasetId): d is WinterId => (WINTER_LADDER as readonly DatasetId[]).includes(d);
export const WINTER: Record<WinterId, WinterProblem> = {
  xor: { val: 1, need: 30, start: 2, unit: 12, brief: 'XOR again, the problem that ended Act 1. Two random lines will not do it; a dozen might.' },
  island: { val: 1.5, need: 40, start: 2, unit: 40, brief: 'A red island in a blue sea. Most of it is sea, so even a poor network earns; fencing the island in takes many more units.' },
  ell: { val: 2, need: 50, start: 2, unit: 8e3, brief: 'An L of red around a blue corner: two arms, and units cost more here.' },
  stripes: { val: 8, need: 60, start: 2, unit: 2.5e8, brief: 'Diagonal stripes, red and blue in turn. Every boundary is parallel, and random lines almost never are: this takes a crowd of them.' },
  twin: { val: 25, need: 70, start: 2, unit: 3e12, brief: 'Two red islands in a blue sea: two closed regions for one network to fence in.' },
};
export const SPRING_LADDER: readonly SpringId[] = ['xor', 'rings', 'moons', 'spiral', 'checker'];
export const isSpringId = (d: DatasetId): d is SpringId => (SPRING_LADDER as readonly DatasetId[]).includes(d);
/* Each problem brings one new idea: XOR backprop itself, Rings more units, Two moons the test set
   and more data, Spiral a second layer and the learning rate, Checkerboard elegance against
   capacity. Pars and targets come from training runs (see the unit tests): Rings is solvable with
   3 units from some starting weights, Two moons needs 48 training points to reach 93% on the test
   set, Spiral trains about three times faster with two layers than one (a learning rate near 1;
   3 thrashes, 0.3 crawls), and Checkerboard needs a second layer to hold 96% with few units (a
   learning rate near 3). */
export const SPRING: Record<SpringId, SpringProblem> = {
  xor: { cite: 0.25, target: 0.95, par: 2, n: 60, brief: 'XOR, learned by backprop. Prove it on the hollow points, which it never trains on.' },
  rings: { cite: 0.6, target: 0.97, par: 3, n: 60, brief: 'A red disc inside a blue ring. Two lines cannot close a loop: add units until the boundary bends all the way round.' },
  moons: { cite: 1.5, target: 0.93, par: 3, n: 24, brief: 'Two interleaved moons, and only 24 training points. The network learns them perfectly and still misses on the test points: it has learned the sample, not the shape. More data is the cure.' },
  spiral: { cite: 4, target: 0.9, par: 12, n: 120, brief: 'Two arms wound round each other. One layer of lines struggles; a second layer combines them. Watch the loss: too high a learning rate thrashes, too low crawls.' },
  checker: { cite: 10, target: 0.96, par: 8, n: 120, brief: 'A three-by-three checkerboard. Plenty of units will do it; a lean network that does it multiplies citations the most.' },
};
const DATASET_IDS = Object.keys(DS) as DatasetId[];

function corners(r: () => number, lab: (sx: number, sy: number) => Label): Point[] {
  const P: Point[] = [];
  for (let q = 0; q < 4; q++) {
    const sx = q & 1 ? 1 : -1, sy = q & 2 ? 1 : -1;
    for (let i = 0; i < 10; i++) P.push({ x: sx * 0.55 + (r() - 0.5) * 0.26, y: sy * 0.55 + (r() - 0.5) * 0.26, t: lab(sx, sy) });
  }
  return P;
}

const SEEDS: Record<DatasetId, number> = { and: 5, or: 7, nand: 5, cloud: 11, gap: 17, drift: 29, noisy: 23, hydro: 31, radar: 47, xor: 37, island: 41, ell: 43, stripes: 71, twin: 73, rings: 53, moons: 59, spiral: 61, checker: 67 };
const rad = (deg: number) => (deg * Math.PI) / 180;

/** the island: a triangle with inradius ISLAND.r around ISLAND.c; the L: two half-planes joined */
export const ISLAND = { c: [0.05, -0.05] as Vec2, r: 0.42, normals: [90, 210, 330].map(a => [Math.cos(rad(a)), Math.sin(rad(a))] as Vec2) };
/** Stripes: bands STRIPES.w wide across the direction n; Two islands: two red discs (x, y, radius) */
export const STRIPES = { n: [Math.cos(rad(30)), Math.sin(rad(30))] as Vec2, w: 0.62 };
export const TWIN: [number, number, number][] = [[-0.4, 0.38, 0.4], [0.42, -0.36, 0.42]];
export const ELL = { lines: [[Math.cos(rad(80)), Math.sin(rad(80)), -0.3], [Math.cos(rad(-10)), Math.sin(rad(-10)), -0.25]] as Weights[] };

/** points of a spring problem: the training pool (seed) or the test set (seed + 1000) */
function springData(id: Exclude<SpringId, 'xor'>, seed: number, N: number): Point[] {
  const r = rng(seed), P: Point[] = [];
  while (P.length < N) {
    let x = r() * 2 - 1, y = r() * 2 - 1, t: Label = 1;
    if (id === 'rings') {
      const d = Math.hypot(x, y);
      if ((d > 0.42 && d < 0.6) || d > 0.95) continue;
      t = d < 0.5 ? 1 : -1;
    } else if (id === 'moons') {
      const a = r() * Math.PI;
      t = P.length % 2 ? 1 : -1;
      [x, y] = t > 0 ? [Math.cos(a) * 0.62 - 0.3, Math.sin(a) * 0.62 - 0.12] : [0.3 - Math.cos(a) * 0.62, 0.12 - Math.sin(a) * 0.62];
      x += gauss(r) * 0.09;
      y += gauss(r) * 0.09;
    } else if (id === 'spiral') {
      const u = r(), d = 0.12 + 0.8 * u, a = u * 3.2 * Math.PI + (P.length % 2) * Math.PI;
      t = P.length % 2 ? 1 : -1;
      x = d * Math.cos(a) + gauss(r) * 0.03;
      y = d * Math.sin(a) + gauss(r) * 0.03;
    } else {
      // checker: three by three cells, with a thin empty border around each
      const cx = Math.floor((x + 1) * 1.5), cy = Math.floor((y + 1) * 1.5), fx = (x + 1) * 1.5 - cx, fy = (y + 1) * 1.5 - cy;
      if (Math.min(fx, 1 - fx, fy, 1 - fy) < 0.06) continue;
      t = (cx + cy) % 2 ? 1 : -1;
    }
    if (Math.abs(x) > 0.97 || Math.abs(y) > 0.97) continue;
    P.push({ x, y, t });
  }
  return P;
}

function makeData(id: DatasetId): Point[] {
  if (id !== 'xor' && isSpringId(id)) return springData(id, SEEDS[id], SPRING[id].n * 4);
  const r = rng(SEEDS[id]), P: Point[] = [];
  if (id === 'and') return corners(r, (a, b) => (a > 0 && b > 0 ? 1 : -1));
  if (id === 'or') return corners(r, (a, b) => (a > 0 || b > 0 ? 1 : -1));
  if (id === 'nand') return corners(r, (a, b) => (a > 0 && b > 0 ? -1 : 1));
  while (P.length < 140) {
    let x = r() * 2 - 1, y = r() * 2 - 1, t: Label = 1;
    if (id === 'cloud') {
      const m = 0.8 * x - y + 0.15;
      if (Math.abs(m) < 0.1) continue;
      t = m > 0 ? 1 : -1;
    } else if (id === 'gap') {
      const m = (-0.45 * x + y - 0.18) / 1.097;
      if (Math.abs(m) < 0.045 || (Math.abs(m) > 0.35 && r() < 0.6)) continue;
      t = m > 0 ? -1 : 1;
    } else if (id === 'noisy') {
      t = P.length % 2 ? 1 : -1;
      x = t * 0.36 + gauss(r) * 0.3;
      y = -t * 0.3 + gauss(r) * 0.3;
    } else if (id === 'hydro') {
      // drawn in the contacts' own frame, inside the unit circle so they stay on the plot as it turns
      t = P.length % 2 ? 1 : -1;
      x = t * 0.47 + gauss(r) * 0.45;
      y = gauss(r) * 0.45;
      if (Math.hypot(x, y) > 0.95) continue;
    } else if (id === 'radar') {
      t = P.length % 2 ? 1 : -1;
      // the first few are stray echoes, deep inside the other class's side
      if (P.length < 8) [x, y] = [-t * (0.55 + r() * 0.3), t * (0.5 + r() * 0.35)];
      else [x, y] = [t * 0.36 + gauss(r) * 0.5, -t * 0.3 + gauss(r) * 0.5];
    } else if (id === 'xor') {
      const q = P.length % 4, sx = q & 1 ? 1 : -1, sy = q & 2 ? 1 : -1;
      // tight enough that each blue corner can be fenced off from both red ones by a margin
      x = sx * 0.5 + gauss(r) * 0.17;
      y = sy * 0.5 + gauss(r) * 0.17;
      t = sx * sy > 0 ? 1 : -1;
    } else if (id === 'island') {
      const cx = x - ISLAND.c[0], cy = y - ISLAND.c[1];
      const m = ISLAND.r - Math.max(...ISLAND.normals.map(n => n[0] * cx + n[1] * cy));
      if (Math.abs(m) < 0.06) continue;
      t = m > 0 ? 1 : -1;
    } else if (id === 'ell') {
      const m = Math.max(...ELL.lines.map(w => w[0] * x + w[1] * y + w[2]));
      if (Math.abs(m) < 0.06) continue;
      t = m > 0 ? 1 : -1;
    } else if (id === 'stripes') {
      // diagonal bands STRIPES.w wide, red in the middle: every boundary is parallel, which random lines rarely are
      const d = x * STRIPES.n[0] + y * STRIPES.n[1], m = Math.cos((Math.PI * d) / STRIPES.w);
      if (Math.abs(m) < 0.2) continue;
      t = m > 0 ? 1 : -1;
    } else if (id === 'twin') {
      const m = Math.max(...TWIN.map(([cx, cy, r]) => r - Math.hypot(x - cx, y - cy)));
      if (Math.abs(m) < 0.05) continue;
      t = m > 0 ? 1 : -1;
    }
    if (Math.abs(x) > 0.97 || Math.abs(y) > 0.97) continue;
    P.push({ x, y, t });
  }
  return P;
}
export const DATA = Object.fromEntries(DATASET_IDS.map(k => [k, makeData(k)])) as Record<DatasetId, Point[]>;
/** the spring's held-out test points: backprop never trains on them, and proofs are judged on them.
    XOR's come from the same four blobs as its training points, with another seed. */
export const TEST: Record<SpringId, Point[]> = Object.fromEntries(SPRING_LADDER.map(k => {
  if (k !== 'xor') return [k, springData(k, SEEDS[k] + 1000, 100)];
  const r = rng(SEEDS.xor + 1000), P: Point[] = [];
  for (let i = 0; i < 100; i++) {
    const sx = i & 1 ? 1 : -1, sy = i & 2 ? 1 : -1;
    P.push({ x: sx * 0.5 + gauss(r) * 0.17, y: sy * 0.5 + gauss(r) * 0.17, t: sx * sy > 0 ? 1 : -1 });
  }
  return [k, P.map(p => ({ ...p, x: Math.max(-0.97, Math.min(0.97, p.x)), y: Math.max(-0.97, Math.min(0.97, p.y)) }))];
})) as Record<SpringId, Point[]>;

/** The max-margin line for points P, found by sweeping angles; m < 0 when no line separates them. */
export function best(P: readonly Point[]): { m: number; w: Weights } {
  let bm = -1, bw: Weights | null = null;
  for (let i = 0; i < 720; i++) {
    const a = (i * Math.PI) / 360, c = Math.cos(a), s = Math.sin(a);
    let lo = Infinity, hi = -Infinity;
    for (const p of P) {
      const v = c * p.x + s * p.y;
      if (p.t > 0) lo = Math.min(lo, v);
      else hi = Math.max(hi, v);
    }
    const m = (lo - hi) / 2;
    if (m > bm) { bm = m; bw = [c, s, -(lo + hi) / 2]; }
  }
  return { m: bm, w: bw! };
}
/** the best achievable margin for each separable problem */
export const BEST: Partial<Record<DatasetId, { m: number; w: Weights }>> = {};
for (const k of ['and', 'or', 'nand', 'cloud', 'gap'] as const) BEST[k] = best(DATA[k]);

/** Drift's true boundary turns once every 4 minutes of game time */
export const driftW = (s: State): Weights => {
  const a = 0.4 + (s.t * 2 * Math.PI) / 240;
  return [Math.cos(a), Math.sin(a), 0];
};
/** the hydrophone contacts sweep back and forth, ±34° every 3 minutes of game time */
export const hydroAngle = (t: number): number => 0.6 * Math.sin((t * 2 * Math.PI) / 180);
const HYDRO_FRAME = DATA.hydro.map(p => ({ ...p }));
/** moves the data that changes with game time: relabels Drift, turns the hydrophone contacts */
export function sync(s: State): void {
  if (s.ds === 'drift') {
    const w = driftW(s);
    for (const p of DATA.drift) p.t = w[0] * p.x + w[1] * p.y >= 0 ? 1 : -1;
  } else if (s.ds === 'hydro') {
    const a = hydroAngle(s.t), c = Math.cos(a), n = Math.sin(a);
    DATA.hydro.forEach((p, i) => {
      const f = HYDRO_FRAME[i]!;
      p.x = f.x * c - f.y * n;
      p.y = f.x * n + f.y * c;
    });
  }
}

// ---------------------------------------------------------------------------------------------
// Upgrades and constants

const prob = (k: Exclude<LadderId, 'and'>, base: number, prev: LadderId): OnceUpgrade => ({
  id: `p_${k}`, ds: k, name: 'Problem: ' + DS[k].name, desc: `A new dataset that pays ×${DS[k].val}.`, base, once: true,
  phase: 'lab', cur: 'signal', req: s => !!s.solved[prev],
});
const lab = { phase: 'lab', cur: 'signal' } as const;
/** id, name, Hype, price */
export const PRESS: [PressId, string, number, number][] = [
  ['pr_open', 'Lab open day', 1, 2e23],
  ['pr_conf', 'Press conference', 2, 3e23],
  ['pr_journal', 'Technical journal article', 2, 4e23],
  ['pr_wire', 'Newspaper syndication', 3, 5e23],
  ['pr_nyt', 'The New York Times', 5, 8e23],
  ['pr_popsci', 'Popular science feature', 3, 3e24],
  ['pr_book', 'Book: Principles of Neurodynamics', 4, 7e24],
  ['pr_congress', 'Congressional briefing', 5, 1.9e25],
];
export const pressBought = (s: State): PressId[] => PRESS.map(p => p[0]).filter(id => s.has[id]);
/** the lab's one-time multipliers: id, name, what it was, what it multiplies (photocell speed or
    signal per sample, each ×LAB_X), price, and when it goes on sale */
export const LAB_TECH: [LabTechId, string, string, 'cells' | 'signal', number, (s: State) => boolean][] = [
  ['x_colossus', 'Colossus (1944)', 'At Bletchley Park, photocells read the code-breakers’ paper tape at five thousand characters a second.', 'cells', 2000, s => !!s.solved.and],
  ['x_eniac', 'ENIAC (1946)', 'Eighteen thousand vacuum tubes, and a machine that computes rather than counts.', 'cells', 7.3e5, s => !!s.solved.or],
  ['x_trans', 'The transistor (1947)', 'At Bell Labs, a switch with no glass, no heater and no warm-up.', 'cells', 5.4e7, s => !!s.solved.nand],
  ['x_shannon', 'A Mathematical Theory of Communication (1948)', 'Claude Shannon measures information, and how much of it survives the noise.', 'signal', 2.4e9, s => !!s.solved.cloud],
  ['x_wiener', 'Cybernetics (1948)', 'Norbert Wiener: control and communication in the animal and the machine, feedback in both.', 'signal', 8.8e10, s => !!s.solved.gap],
  ['x_turing', 'Computing Machinery and Intelligence (1950)', 'Alan Turing asks whether machines can think, and proposes a test.', 'signal', 3e12, s => !!s.has.hebb],
  ['x_704', 'The IBM 704', 'Rosenblatt’s perceptron first runs as a program, on the Weather Bureau’s IBM 704.', 'cells', 7.7e13, s => !!s.has.ptron],
  ['x_onr', 'Office of Naval Research contract', 'The Navy funds the perceptron project at Cornell.', 'signal', 8.4e14, s => s.reviews >= 1],
  ['x_7090', 'The IBM 7090 (1959)', 'IBM’s 709 rebuilt with transistors, about six times as fast.', 'cells', 6.6e17, s => !!s.has.noisy],
  ['x_memistor', 'The memistor (1960)', 'Widrow’s resistor with a memory: a weight held in a plating bath, set by current.', 'signal', 2.5e19, s => !!s.has.lms],
  ['x_madaline', 'MADALINE (1962)', 'Many ADALINEs in one machine, voting.', 'signal', 2e21, s => !!s.has.hydro],
];
const cold = { phase: 'winter', cur: 'insight' } as const;
/** the winter's machines: id, name, what it was, Insight price. Each doubles the mainframe. */
export const CHIPS: [ChipId, string, string, number][] = [
  ['c_dram', 'Semiconductor memory (1970)', 'The Intel 1103, the first DRAM chip on sale: core memory is on its way out.', 1.6e7],
  ['c_4004', 'The microprocessor (1971)', 'The Intel 4004: a whole processor on one chip.', 3.8e9],
  ['c_altair', 'The Altair 8800 (1975)', 'A computer kit for $439, and a department can have its own.', 1.9e12],
  ['c_vax', 'The VAX-11/780 (1977)', 'DEC’s minicomputer: a million instructions a second, and the department’s own.', 1.6e16],
];
const warm = { phase: 'spring', cur: 'insight' } as const;
const grads = { phase: 'spring', cur: 'grads' } as const;
/** for upgrade descriptions, which are built before K */
const K_GRAD = 60, K_BATCH = 16, K_ALUMNI = 100, K_CHIP = 5, K_NIGHT = 2, K_TA_AT = 100, K_GAIN = 2, K_PATCH = 2, K_LAB = 5;
const sprob = (k: Exclude<SpringId, 'xor'>, base: number, prev: SpringId, desc: string): OnceUpgrade => ({
  id: `p_${k}`, ds: k, name: 'Problem: ' + DS[k].name, desc, base, once: true, ...warm, req: s => s.proved[prev] !== undefined,
});
/* Act 0 prices are set so each problem takes a new player about 5 minutes (`pnpm pace --novice`):
   the first photocell costs about 300 Fires on AND and barely helps, so the opening is clicking
   and learning the controls, and each next problem must be earned rather than bought at once. */
export const UP: Upgrade[] = [
  { id: 'cell', name: 'Photocell', desc: 'Fires one sample per second.', base: 25, rate: 1.08, ...lab },
  { id: 'gain', name: 'Amplifier', desc: `×${K_GAIN} signal per sample, gains and losses alike.`, base: 100, rate: 15, ...lab },
  prob('or', 1.6e5, 'and'), prob('nand', 7.4e6, 'or'), prob('cloud', 5.9e8, 'nand'), prob('gap', 2e10, 'cloud'), prob('drift', 7e11, 'gap'),
  { id: 'hebb', name: 'Hebbian rule (1949)', desc: 'Moves the weights after every sample. You never have to chase the line again.', base: 5.6e12, once: true, ...lab, req: s => !!s.solved.drift },
  { id: 'ptron', name: 'Perceptron rule (1958)', desc: 'Learns only from its mistakes. Starts Act 1.', base: 3.7e13, once: true, ...lab, req: s => !!s.has.hebb },
  { id: 'patch', name: 'Patch panel', desc: `Photocells fire ×${K_PATCH} as fast.`, base: 5e13, rate: 15, ...lab, req: s => !!s.has.ptron },
  { id: 'noisy', name: 'Dataset: Noisy blobs', desc: 'Pays ×12 per correct answer. Mistakes cost 1.5× that.', ds: 'noisy', base: 1.7e16, once: true, ...lab, req: s => !!s.has.ptron },
  // Act 1, chapter 2: the rival rule
  { id: 'lms', name: 'Widrow–Hoff rule (1960)', desc: 'Learns from how wrong it was, not only whether. Settles where no line is perfect. Comes with a learning-rate dial.', base: 6e18, once: true, ...lab, req: s => s.reviews >= 2 },
  { id: 'hydro', name: 'Dataset: Hydrophone contacts', desc: 'Pays ×18. Heavy overlap, and the contacts move.', ds: 'hydro', base: 2.7e20, once: true, ...lab, req: s => !!s.has.lms },
  { id: 'radar', name: 'Dataset: Radar clutter', desc: 'Pays ×45. Heavier overlap, with stray echoes.', ds: 'radar', base: 2.2e22, once: true, ...lab, req: s => s.reviews >= 4 },
  // Act 1, chapter 3: the promise. Each press upgrade buys Hype, and the last opens the final review
  ...PRESS.map(([id, name, hype, base], i): OnceUpgrade => ({
    id, name, desc: `+${hype} Hype.`, base, once: true, ...lab,
    req: s => s.reviews >= 5 && (i === 0 || !!s.has[PRESS[i - 1]![0]]),
  })),
  ...LAB_TECH.map(([id, name, what, kind, base, req]): OnceUpgrade => ({
    id, name, desc: `${what} ${kind === 'cells' ? 'Photocells fire' : 'Signal'} ×${K_LAB}.`, base, once: true, ...lab, req,
  })),
  { id: 'xor', name: 'The final review: XOR', desc: 'Free. Rosenblatt has promised Congress his machine can learn XOR. The Navy demonstration: you can only watch.', ds: 'xor', base: 0, once: true, ...lab,
    req: s => !!s.has.pr_congress && s.reviews >= REVIEWS.length },
  // the winter: problems and the research chain to backpropagation, paid in Insight
  { id: 'unit', name: 'Random unit', desc: 'A hidden unit wired at random and never trained: one more line, which the output learns to weigh. The mainframe runs every unit you wire: half a sample a second, more on faster machines.', base: 0, rate: 1.3, ...cold,
    req: s => { const n = net(s); return !!n && !n.trained && n.h.length < K.MAXR; } },
  { id: 'p_island', name: 'Problem: Island', desc: `A closed region. Pays ×${WINTER.island.val} Insight.`, ds: 'island', base: 2.1e3, once: true, ...cold, req: s => !!s.solved.xor },
  { id: 'p_ell', name: 'Problem: L', desc: `Two arms of red. Pays ×${WINTER.ell.val} Insight.`, ds: 'ell', base: 3.9e5, once: true, ...cold, req: s => !!s.solved.island },
  { id: 'r_linn', name: 'Reverse-mode differentiation (1970)', desc: 'Seppo Linnainmaa: the gradient of any calculation, for the price of running it backwards. It shows which unit the output barely uses: every few seconds the weakest is rewired at random, and kept if that helps.', base: 2.8e4, once: true, ...cold, req: s => !!s.solved.xor },
  { id: 'r_werbos', name: 'Errors, propagated backwards (1974)', desc: 'Paul Werbos: use those gradients to train hidden units. Every line drifts towards where it helps, and a graduate student fires 2 samples a second.', base: 7.1e6, once: true, ...cold, req: s => !!s.has.r_linn && !!s.solved.island },
  // the second half of the winter: grunt work, faster machines, harder problems
  /* the winter's idle engine (docs/act-2-design.md, "The idle engine"): undergraduates are the
     producer, cheap and gently priced; the night shift the repeatable multiplier; the semiconductor
     upgrades, the research and every solved problem multiply what the winter earns */
  { id: 'ug', name: 'Undergraduate', desc: 'Fires a sample a second for you, as you would, and counts toward your streak. Grunt work.', base: 15, rate: 1.15, ...cold, req: s => !!s.solved.xor },
  { id: 'night', name: 'Night shift', desc: `The mainframe runs your jobs overnight, when nobody else wants it: ×${K_NIGHT} as fast each.`, base: 60, rate: 10, ...cold, req: s => !!s.solved.xor },
  { id: 'w_ta', name: 'Terminals for the undergraduates', desc: 'Every undergraduate gets a terminal on the mainframe: they fire as fast as it runs, semiconductors and night shift included.', base: 3.5e8, once: true, ...cold, req: s => s.lv.ug >= K_TA_AT },
  ...CHIPS.map(([id, name, desc, base], i): OnceUpgrade => ({
    id, name, desc: `${desc} The mainframe runs ×${K_CHIP} as fast.`, base, once: true, ...cold,
    req: s => (i === 0 ? !!s.has.r_werbos : !!s.has[CHIPS[i - 1]![0]]) && (i < 2 || !!s.solved[i === 2 ? 'ell' : 'stripes']),
  })),
  { id: 'p_stripes', name: 'Problem: Stripes', desc: `Parallel bands. Pays ×${WINTER.stripes.val} Insight.`, ds: 'stripes', base: 1.1e11, once: true, ...cold, req: s => !!s.solved.ell && !!s.has.r_werbos },
  { id: 'p_twin', name: 'Problem: Two islands', desc: `Two closed regions. Pays ×${WINTER.twin.val} Insight.`, ds: 'twin', base: 1.1e15, once: true, ...cold, req: s => !!s.solved.stripes },
  { id: 'r_hop', name: 'Hopfield networks (1982)', desc: 'John Hopfield, a physicist, shows that a network of units can store memories as the valleys of an energy. Physicists take neural networks seriously again.', base: 4.2e13, once: true, ...cold, req: s => !!s.has.c_altair },
  { id: 'r_boltz', name: 'Boltzmann machines (1985)', desc: 'Ackley, Hinton and Sejnowski: a network with hidden units that learns, slowly, from the statistics of its data. A hidden layer can be trained after all.', base: 3e17, once: true, ...cold, req: s => !!s.has.r_hop && !!s.solved.twin },
  { id: 'r_rumel', name: 'Backpropagation (1986)', desc: 'Rumelhart, Hinton and Williams: smooth units, and every unit trains at once. A couple of trained units do what dozens of random ones did. Ends the winter; the spring’s Insight starts from nothing.', base: 1.3e19, once: true, ...cold, req: s => !!s.has.r_werbos && !!s.solved.twin },
  /* the spring: Act 2's first chapter, paid in Insight from citations. Students and postdocs write
     papers (citations they add); everything else multiplies citations. Producers are cheap and
     their price grows gently, so there is nearly always one to buy; multipliers are dear. */
  { id: 'gs', name: 'Graduate student', desc: 'Writes papers, and sweeps the learning rate on your designs: each of the first three makes the sweep longer and the advice more reliable.', base: 10, rate: 1.15, ...warm, req: s => s.proved.xor !== undefined },
  { id: 'ws', name: 'Faster workstation', desc: 'Backprop runs ×1.5 as many passes a second, up to the sixth.', base: 100, rate: 10, ...warm, req: s => s.proved.xor !== undefined },
  sprob('rings', 1.6e3, 'xor', 'A closed boundary: more units bend it into a loop.'),
  sprob('moons', 7.1e9, 'rings', 'Too few training points: the test set shows what was memorised.'),
  { id: 'pd', name: 'Postdoc', desc: `Writes papers, many more than a student. Costs a graduate student enrolled at least ${K_GRAD} s, or two once postdocs outnumber students: one drops out.`, base: 1, rate: 1, ...grads, req: s => !!s.has.p_moons },
  { id: 'data', name: 'Collect more data', desc: 'Twice as many training points on every problem.', base: 9e10, rate: 8.9e7, max: 2, ...warm, req: s => !!s.has.p_moons },
  { id: 'r_deep', name: 'Two hidden layers', desc: 'A second layer of units that combines the first layer’s lines into shapes.', base: 7.5e16, once: true, ...warm, req: s => s.proved.moons !== undefined },
  sprob('spiral', 2.4e18, 'moons', 'Two interleaved arms: depth, and the learning rate.'),
  sprob('checker', 5e22, 'spiral', 'Nine squares: capacity against elegance.'),
  /* the research list: techniques that change how backprop trains, and the journals that spread the
     lab's results. Each was measured on these problems (see the unit tests); weight decay, symmetric
     data and Nguyen–Widrow starting weights were tried and left out, as they did not help here. */
  { id: 't_mom', name: 'Momentum (1986)', desc: 'Each step carries most of the last one with it: faster down long slopes. The dial’s sweet spot moves lower.', base: 1e4, once: true, ...warm, req: s => s.proved.xor !== undefined },
  { id: 'c_nips', name: 'The first NIPS conference (1987)', desc: 'A meeting place for the field: every result reaches more readers.', base: 9.5e6, once: true, ...warm, req: s => s.proved.rings !== undefined },
  { id: 't_stop', name: 'Early stopping', desc: 'A network that holds its target on the test points stops training, so it can’t overtrain.', base: 2.7e8, once: true, ...warm, req: s => s.proved.rings !== undefined },
  { id: 't_obd', name: 'Optimal Brain Damage (1989)', desc: 'LeCun, Denker and Solla: removing a unit takes the one that matters least, not the newest.', base: 1.1e13, once: true, ...warm, req: s => !!s.has.p_moons },
  { id: 't_batch', name: 'Online updates', desc: `A step after every ${K_BATCH} training points instead of one per pass: many more steps on big datasets. Turn the dial down.`, base: 9.9e19, once: true, ...warm, req: s => !!s.has.p_spiral },
  { id: 'alumni', name: 'Alumni network', desc: `Former students cite the lab’s work and send it their own students: graduate students and postdocs ×${K_ALUMNI} as productive.`, base: 2.4e14, once: true, ...warm, req: s => s.hired >= 200 },
  { id: 'c_jnl', name: 'Neural Computation, the journal (1989)', desc: 'A journal of the field’s own: every result reaches more readers.', base: 1e21, once: true, ...warm, req: s => s.proved.spiral !== undefined },
];
/* Every spring purchase raises the citation rate. Producers add citations a second (before
   multipliers); everything else multiplies them: ×2 a level for workstations and data, at least ×5
   for each one-time upgrade. A proved problem multiplies them too, by PROOF_X × its elegance. */
export const PRODUCERS: Partial<Record<LevelId, number>> = { gs: 1, pd: 30 };
export const CITES: Partial<Record<UpgradeId, number>> = {
  ws: 2, data: 2, t_mom: 5, t_stop: 5, t_obd: 5, r_deep: 5, t_batch: 5, c_nips: 10, c_jnl: 10,
};
/** the winter's one-time Insight multipliers: research, each Insight per sample ×N */
export const WINTER_X: Partial<Record<UpgradeId, number>> = { r_linn: 5, r_werbos: 5, r_hop: 10, r_boltz: 10 };
for (const u of UP) {
  if (WINTER_X[u.id]) u.desc += ` Insight ×${WINTER_X[u.id]}.`;
  if (PRODUCERS[u.id as LevelId]) u.desc += ` +${PRODUCERS[u.id as LevelId]} Insight a second each, before multipliers.`;
  if (CITES[u.id]) u.desc += ` Citations ×${CITES[u.id]}${u.once ? '' : ' each'}.`;
}

export const K = {
  /** Drift labels fade after this many seconds */
  FADE: 15,
  /** a probe costs this many times the dataset's value */
  PROBE: 4,
  /** the Navy demonstration lasts SCENE seconds, plus SCENE_PER for each press upgrade bought */
  SCENE: 20,
  SCENE_PER: 5,
  /** Widrow–Hoff: the learning-rate dial's range and default, the error average's weight per
      sample, and a bound on the weights so a runaway rate cannot overflow */
  ETA_MIN: 3e-4,
  ETA_MAX: 3,
  ETA: 0.03,
  ERR: 0.02,
  WMAX: 25,
  /** Hype: signal is multiplied by HYPE for each point; each point raises overlap review targets by
      HYPE_TARGET and every review's hold time by HYPE_HOLD of itself */
  HYPE: 1.1,
  HYPE_TARGET: 0.002,
  HYPE_HOLD: 0.03,
  /** signal multiplier per solved problem in the lab (the winter has WPROOF) */
  PROOF: 2,
  /** a mistake costs this many times a correct answer */
  LOSS: 1.5,
  /** the widest line earns up to 1 + MARGIN */
  MARGIN: 0.4,
  /** amplifier multiplier per level, patch panel photocell speed-up per level, and each of the
      lab's one-time multipliers (LAB_TECH) */
  GAIN: K_GAIN,
  PATCH: K_PATCH,
  LAB: K_LAB,
  /** backprop: learning rate (the spring's dial starts here, within LR_MIN to LR_MAX), epochs per
      second of game time, and the training accuracy at which XOR counts as learned */
  LR: 1,
  LR_MIN: 0.03,
  LR_MAX: 30,
  /** the winter: random units per problem at most; how fast the output settles on its weights
      (per second); the mainframe's and Werbos's graduate student's samples per second; seconds
      between Linnainmaa's rewirings; Werbos's step along the gradient, per second */
  MAXR: 40,
  SETTLE: 4,
  MAINFRAME: 0.5,
  /** undergraduates' samples a second each, and each semiconductor upgrade's mainframe multiplier;
      the night shift's mainframe multiplier a level; how many undergraduates unlock their terminals; Insight per sample ×WPROOF for each winter problem solved */
  UG: 1,
  CHIP: K_CHIP,
  NIGHT: K_NIGHT,
  TA_AT: K_TA_AT,
  WPROOF: 3,
  STUDENT: 2,
  PRUNE: 15,
  NUDGE: 0.03,
  EPOCHS: 20,
  LEARNED: 0.97,
  /** the spring: each workstation multiplies epochs per second by WS; units per layer at most
      MAXU; a test evaluation every EVAL seconds, ROUNDS in a row above target prove a problem */
  WS: 1.5,
  MAXU: 16,
  EVAL: 2,
  ROUNDS: 5,
  /** research: momentum's share of each step carried into the next, the batch size of online
      updates, and the citation multiplier per journal */
  MOM: 0.8,
  /** graduate students: seconds for a whole sweep, passes per rate for each student, and how many
      training points the sweep uses */
  SWEEP: 21,
  SWEEP_E: 60,
  SWEEP_N: 60,
  BATCH: K_BATCH,
  /** a proved problem multiplies citations by PROOF_X × elegance; a proof pays PROOF_SEC seconds of
      the citations it adds; workstations speed up training only up to WS_MAX levels */
  PROOF_X: 2.5,
  /** the alumni network multiplies what each graduate student and postdoc writes; a graduate
      student can become a postdoc after GRAD seconds enrolled */
  GRAD: K_GRAD,
  ALUMNI: K_ALUMNI,
  PROOF_SEC: 30,
  WS_MAX: 6,
  /** break-even accuracy, from LOSS */
  EVEN: 0,
};
K.EVEN = K.LOSS / (1 + K.LOSS);

/* Act 1's Navy reviews, in order. They alternate between clean data, where only the perceptron
   reaches 100%, and overlapping data, where Widrow–Hoff with a well-set dial is needed. The last
   four open as the press upgrades are bought, so the proof gets harder as the claims grow. */
const pressN = (n: number) => (s: State) => pressBought(s).length >= n;
export const REVIEWS: ReviewSpec[] = [
  { ds: 'gap', target: 1, hold: 30, time: 300, pay: 60, hype: 1 },
  { ds: 'noisy', target: 0.88, hold: 60, time: 360, pay: 60, hype: 1, req: s => !!s.has.noisy },
  { ds: 'hydro', target: 0.84, cap: 0.86, hold: 60, time: 420, pay: 60, hype: 1, req: s => !!s.has.hydro },
  { ds: 'cloud', target: 1, hold: 45, time: 360, pay: 75, hype: 1 },
  { ds: 'radar', target: 0.74, cap: 0.755, hold: 60, time: 420, pay: 75, hype: 1, req: s => !!s.has.radar },
  { ds: 'noisy', target: 0.93, cap: 0.945, hold: 60, time: 420, pay: 90, hype: 1, req: pressN(1) },
  { ds: 'gap', target: 1, hold: 60, time: 420, pay: 90, hype: 1, req: pressN(3) },
  { ds: 'hydro', target: 0.85, cap: 0.865, hold: 75, time: 480, pay: 105, hype: 1, req: pressN(5) },
  { ds: 'radar', target: 0.745, cap: 0.76, hold: 75, time: 480, pay: 120, hype: 1, req: pressN(7) },
];
/** the next review, if every earlier one is passed and it is ready to open */
/** what passing a review pays: `pay` seconds of what the photocells earn on its dataset at full accuracy */
export const reviewPay = (s: State, r: ReviewSpec): number => r.pay * rate(s) * DS[r.ds].val * labMult(s);
const nextReview = (s: State): ReviewSpec | null => {
  const r = REVIEWS[s.reviews];
  return r && s.has.ptron && s.phase === 'lab' && !s.scene && (!r.req || r.req(s)) ? r : null;
};
/** a review's target and hold time, set by the Hype at the moment it opens */
export function openReview(s: State, i: number): Review {
  const r = REVIEWS[i]!, target = r.target < 1 ? Math.min(r.cap ?? r.target, r.target + K.HYPE_TARGET * s.hype) : 1;
  return { i, target, need: r.hold * (1 + K.HYPE_HOLD * s.hype), t: 0, held: 0 };
}

// ---------------------------------------------------------------------------------------------
// State

export const fresh = (): State => ({
  v: 13, phase: 'lab', seen: {}, signal: 0, life: 0, total: 0, insight: 0, hired: 0, enrolled: [], run: 1, lv: { cell: 0, gain: 0, patch: 0, ws: 0, data: 0, unit: 0, ug: 0, night: 0, gs: 0, pd: 0 }, has: {}, solved: {},
  streak: 0, w: [1, 0.3, 0], lms: false, eta: K.ETA, err: 0, hype: 0, review: null, reviews: 0,
  nets: {}, wunits: {}, train: true, evalT: 0, proved: {}, ds: 'and', scene: null, wall: false, thawed: false, t: 0, wallAt: null, winterAt: null,
  carry: 0, hands: 0, last: 0, log: [],
});

export const rule = (s: State): Rule => (s.has.lms && s.lms ? 3 : s.has.ptron ? 2 : s.has.hebb ? 1 : 0);
/** switches between the perceptron and Widrow–Hoff, once both are owned */
export function setRule(s: State, lms: boolean): void {
  if (s.has.lms) s.lms = lms;
}
export function setEta(s: State, eta: number): void {
  s.eta = Math.max(K.ETA_MIN, Math.min(K.ETA_MAX, eta));
}
export const hypeMult = (s: State): number => K.HYPE ** s.hype;
export const act = (s: State): number => (s.phase !== 'lab' ? 2 : s.has.ptron ? 1 : 0);
/** the datasets the player can choose */
export const avail = (s: State): DatasetId[] => {
  if (s.phase === 'spring') return SPRING_LADDER.filter(k => k === 'xor' || s.has[`p_${k as Exclude<SpringId, 'xor'>}`]);
  if (s.phase !== 'lab') return WINTER_LADDER.filter(k => k === 'xor' || s.has[`p_${k as Exclude<WinterId, 'xor'>}`]);
  return LADDER.filter(k => k === 'and' || s.has[`p_${k as Exclude<LadderId, 'and'>}`])
    .concat((['noisy', 'hydro', 'radar', 'xor'] as const).filter(d => s.has[d]));
};
/** the datasets offered in the chooser. Act 0 has none: each problem bought is the one you play,
    and going back never pays. Act 1 offers only where you earn: Drift, the best of the ladder,
    and the overlapping datasets; a review's clean dataset is reached from the review itself.
    The winter and spring offer every problem. `choose` still accepts anything in `avail`. */
export const chips = (s: State): DatasetId[] => {
  if (s.phase !== 'lab') return avail(s);
  if (!s.has.ptron) return [];
  return avail(s).filter(d => d === 'drift' || d === 'noisy' || d === 'hydro' || d === 'radar');
};
/** a repeatable's level: random units are counted per winter problem, the rest across the game */
export const level = (s: State, u: RepeatUpgrade): number => (u.id === 'unit' ? net(s)?.h.length ?? 0 : s.lv[u.id]);
export const cost = (s: State, u: Upgrade): number => {
  if (u.once) return u.base;
  if (u.id === 'pd') return s.lv.pd > s.lv.gs ? 2 : 1;
  if (u.id === 'gs') return u.base * u.rate ** s.hired;
  if (u.id === 'unit') return isWinterId(s.ds) ? WINTER[s.ds].unit * u.rate ** (level(s, u) - WINTER[s.ds].start) : Infinity;
  return u.base * u.rate ** s.lv[u.id];
};
/** graduate students enrolled long enough to graduate into postdocs */
export const graduates = (s: State): number => {
  let n = 0;
  while (n < s.enrolled.length && s.enrolled[n]! <= s.t - K.GRAD + 1e-9) n++;
  return n;
};
/** seconds until the next enrolled student can graduate, or null if none is waiting */
export const nextGraduate = (s: State): number | null => {
  const t = s.enrolled[graduates(s)];
  return t === undefined ? null : t + K.GRAD - s.t;
};
/** what the player has to pay with, in an upgrade's currency */
export const funds = (s: State, u: Upgrade): number => (u.cur === 'grads' ? graduates(s) : s[u.cur]);
export const owned = (s: State, u: Upgrade): boolean => (u.once ? !!s.has[u.id] : false);
export const visible = (s: State, u: Upgrade): boolean =>
  u.phase === s.phase && !owned(s, u) && (u.once || u.max === undefined || s.lv[u.id] < u.max) && (!u.req || u.req(s));
/** a problem is done: solved by streak in the lab and winter, proved in the spring */
export const done = (s: State, d: DatasetId): boolean => (s.phase === 'spring' ? isSpringId(d) && s.proved[d] !== undefined : !!s.solved[d]);
/** the line's answer for point p */
export const out = (w: Weights, p: Point): Label => (w[0] * p.x + w[1] * p.y + w[2] >= 0 ? 1 : -1);

// ---------------------------------------------------------------------------------------------
// Networks: hand-wired in the winter, trained by backprop in the spring

/* The winter's networks. Each problem draws its units from its own seeded sequence, so a run is
   repeatable: unit k is a line through a random point of the data's box at a random angle, red on
   one side. The output weights are what Widrow–Hoff settles on (least squares on the units' ±1
   answers, a little ridge to keep them finite); `fit` caches them and `o` eases towards it. */
const WINTER_SEEDS: Record<WinterId, number> = { xor: 458 * 7919, island: 94 * 7919, ell: 310 * 7919, stripes: 505 * 7919, twin: 287 * 7919 };
const BOXES: Partial<Record<WinterId, [number, number, number, number]>> = {};
function box(id: WinterId): [number, number, number, number] {
  const D = DATA[id], xs = D.map(p => p.x), ys = D.map(p => p.y);
  return (BOXES[id] ??= [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]);
}
/** the k-th random unit of a winter problem */
export function randomUnit(id: WinterId, k: number): Weights {
  const r = rng(WINTER_SEEDS[id] + 104729 * k), b = box(id);
  const a = r() * Math.PI * 2, px = b[0] + r() * (b[1] - b[0]), py = b[2] + r() * (b[3] - b[2]);
  return [Math.cos(a), Math.sin(a), -(Math.cos(a) * px + Math.sin(a) * py)];
}
const says = (w: Weights, x: number, y: number): number => (w[0] * x + w[1] * y + w[2] >= 0 ? 1 : -1);
/** the units' answers for each point, with a constant 1 for the bias */
const answers = (h: readonly Weights[], D: readonly Point[]): number[][] => D.map(p => [...h.map(w => says(w, p.x, p.y)), 1]);
/** least-squares output weights for these units, the squared error they leave and the points they get wrong */
export function fitOutput(h: readonly Weights[], D: readonly Point[]): { o: number[]; err: number; wrong: number } {
  const F = answers(h, D), n = h.length + 1;
  const M = Array.from({ length: n }, (_, i) => {
    const row = Array.from({ length: n + 1 }, () => 0);
    for (let k = 0; k < F.length; k++) {
      const f = F[k]!, fi = f[i]!;
      for (let j = 0; j < n; j++) row[j]! += fi * f[j]!;
      row[n]! += fi * D[k]!.t;
    }
    row[i]! += 0.5;
    return row;
  });
  for (let i = 0; i < n; i++) {
    let m = i;
    for (let k = i + 1; k < n; k++) if (Math.abs(M[k]![i]!) > Math.abs(M[m]![i]!)) m = k;
    [M[i], M[m]] = [M[m]!, M[i]!];
    const pi = M[i]!;
    for (let k = 0; k < n; k++) {
      if (k === i) continue;
      const rk = M[k]!, f = rk[i]! / pi[i]!;
      if (f) for (let j = i; j <= n; j++) rk[j]! -= f * pi[j]!;
    }
  }
  const o = M.map((r, i) => r[n]! / r[i]!);
  let err = 0, wrong = 0;
  F.forEach((f, k) => {
    let z = 0;
    for (let j = 0; j < n; j++) z += f[j]! * o[j]!;
    err += (z - D[k]!.t) ** 2;
    if ((z >= 0 ? 1 : -1) !== D[k]!.t) wrong++;
  });
  return { o, err, wrong };
}
/** a new winter network: the problem's first random units, the output already settled on them */
export function randomNet(id: WinterId): Net {
  const k = WINTER[id].start, h = Array.from({ length: k }, (_, i) => randomUnit(id, i)), { o } = fitOutput(h, DATA[id]);
  return { h, o: [...o], fit: o, trained: false, epochs: 0, carry: 0, draw: k };
}
/** buys the next random unit for the current winter problem: no say in the output until it settles */
function addUnit(s: State): void {
  const n = net(s);
  if (!n || n.trained || !isWinterId(s.ds)) return;
  n.h.push(randomUnit(s.ds, n.draw ?? n.h.length));
  n.draw = (n.draw ?? n.h.length - 1) + 1;
  n.o.splice(n.h.length - 1, 0, 0);
  delete n.fit;
  n.last = n.h.length - 1;
  n.edits = (n.edits ?? 0) + 1;
}
/** Linnainmaa: rewire the unit the output trusts least, and keep the new line only if it helps:
    fewer points wrong, or as many and a smaller squared error */
export function rewire(n: Net, id: WinterId): boolean {
  const D = DATA[id], cur = fitOutput(n.h, D);
  let m = 0;
  for (let j = 1; j < n.h.length; j++) if (Math.abs(cur.o[j]!) < Math.abs(cur.o[m]!)) m = j;
  const old = n.h[m]!;
  n.h[m] = randomUnit(id, n.draw ?? n.h.length);
  n.draw = (n.draw ?? n.h.length) + 1;
  const next = fitOutput(n.h, D);
  if (next.wrong > cur.wrong || (next.wrong === cur.wrong && next.err > cur.err)) {
    n.h[m] = old;
    return false;
  }
  // the swap is instant, so the output snaps to its new weights rather than easing
  n.fit = next.o;
  n.o = [...next.o];
  n.last = m;
  n.edits = (n.edits ?? 0) + 1;
  return true;
}
/** Werbos: each unit's line moves a step down the gradient of the squared error, through a smooth
    stand-in for its threshold (tanh of 8 times its signed distance); then the output refits */
export function nudge(n: Net, id: WinterId, step: number): void {
  const D = DATA[id], H = n.h.length, o = n.fit ?? n.o, g = n.h.map(() => [0, 0, 0]);
  for (const p of D) {
    let z = o[H]!;
    const a = n.h.map((w, j) => {
      const v = Math.tanh(8 * (w[0] * p.x + w[1] * p.y + w[2]));
      z += o[j]! * v;
      return v;
    });
    const e = z - p.t;
    a.forEach((v, j) => {
      const d = e * o[j]! * 8 * (1 - v * v), gj = g[j]!;
      gj[0]! += d * p.x;
      gj[1]! += d * p.y;
      gj[2]! += d;
    });
  }
  n.h.forEach((w, j) => {
    for (let i = 0; i < 3; i++) w[i] = w[i]! - (step / D.length) * g[j]![i]!;
    const m = Math.hypot(w[0], w[1]) || 1;
    for (let i = 0; i < 3; i++) w[i] = w[i]! / m;
  });
  n.fit = fitOutput(n.h, D).o;
}
/** seeds for backprop's starting weights; XOR's is chosen so it learns in a watchable few seconds */
export const BP_SEEDS: Record<SpringId, number> = { xor: 3 * 7919, rings: 5 * 7919, moons: 2 * 7919, spiral: 9 * 7919, checker: 4 * 7919 };
/** A network for backprop: small random weights, seeded by the problem and the draw. The first
    layer and the output are drawn first, as they always were, so XOR's first draw is unchanged. */
export function springNet(id: SpringId, draw = 0, h1 = 2, h2 = 0): Net {
  const r = rng(BP_SEEDS[id] + draw * 104729), g = () => r() * 2 - 1;
  const h = Array.from({ length: h1 }, (): Weights => [g(), g(), g() * 0.5]);
  let o = [...Array.from({ length: h1 }, () => g()), 0];
  const n: Net = { h, o, trained: true, epochs: 0, carry: 0, draw };
  if (h2) {
    n.h2 = Array.from({ length: h2 }, () => [...Array.from({ length: h1 }, () => g() / Math.sqrt(h1)), 0]);
    o = [...Array.from({ length: h2 }, () => g()), 0];
    n.o = o;
  }
  return n;
}
/** the network's hidden units, first layer then second */
export const units = (n: Net): number => n.h.length + (n.h2?.length ?? 0);
/** the trained network's output in (0, 1), with the activations of each hidden layer */
function forward(n: Net, x: number, y: number): { a: number[]; b: number[] | null; y: number } {
  const a = n.h.map(w => Math.tanh(w[0] * x + w[1] * y + w[2]));
  let b: number[] | null = null;
  if (n.h2) {
    const H = a.length;
    b = n.h2.map(w => {
      let z = w[H]!;
      for (let i = 0; i < H; i++) z += w[i]! * a[i]!;
      return Math.tanh(z);
    });
  }
  const last = b ?? a, L = last.length;
  let z = n.o[L]!;
  for (let i = 0; i < L; i++) z += n.o[i]! * last[i]!;
  return { a, b, y: 1 / (1 + Math.exp(-Math.max(-40, Math.min(40, z)))) };
}
/** the network's answer at (x, y) */
export function netAt(n: Net, x: number, y: number): Label {
  if (n.trained) return forward(n, x, y).y >= 0.5 ? 1 : -1;
  let z = n.o[n.h.length] ?? 0;
  n.h.forEach((w, j) => { z += (n.o[j] ?? 0) * says(w, x, y); });
  return z >= 0 ? 1 : -1;
}
/** the training techniques that research adds: momentum (the share of each step carried into the
    next) and the batch size (0 for one step per pass over the data, else a step every `batch` points) */
export interface Tech { mom: number; batch: number }
export const PLAIN: Tech = { mom: 0, batch: 0 };
/** One pass over the data D by gradient descent on cross-entropy, at learning rate lr; returns the
    mean loss before each step. Weights are bounded so a runaway rate saturates instead of overflowing. */
export function trainEpoch(n: Net, D: readonly Point[], lr = K.LR, tech: Tech = PLAIN): number {
  const N = D.length, B = tech.batch > 0 && tech.batch < N ? tech.batch : N;
  // batches start somewhere new each pass, so the same points are not always batched together
  const off = B < N ? (n.epochs * 37) % N : 0;
  let loss = 0;
  for (let i = 0; i < N; i += B) loss += step(n, D, off + i, Math.min(B, N - i), lr, tech);
  n.epochs++;
  n.loss = loss / N;
  return n.loss;
}
/** one gradient step on the m points of D from index i0 (wrapping); returns their summed loss */
function step(n: Net, D: readonly Point[], i0: number, m: number, lr: number, tech: Tech): number {
  const H = n.h.length, h2 = n.h2, H2 = h2?.length ?? 0, L = h2 ? H2 : H, N = D.length;
  const gh = n.h.map(() => [0, 0, 0]), g2 = h2?.map(w => w.map(() => 0)) ?? [], go = n.o.map(() => 0);
  let loss = 0;
  for (let q = 0; q < m; q++) {
    const p = D[(i0 + q) % N]!;
    const { a, b, y } = forward(n, p.x, p.y), t = p.t > 0 ? 1 : 0, dz = y - t, last = b ?? a;
    loss -= Math.log(Math.max(1e-12, t ? y : 1 - y));
    for (let i = 0; i < L; i++) go[i]! += dz * last[i]!;
    go[L]! += dz;
    // the error at each first-layer unit: straight from the output, or through the second layer
    let da: number[];
    if (h2 && b) {
      da = a.map(() => 0);
      for (let j = 0; j < H2; j++) {
        const db = dz * n.o[j]! * (1 - b[j]! * b[j]!), w = h2[j]!, g = g2[j]!;
        for (let i = 0; i < H; i++) {
          g[i]! += db * a[i]!;
          da[i]! += db * w[i]!;
        }
        g[H]! += db;
      }
    } else da = a.map((_, i) => dz * n.o[i]!);
    for (let i = 0; i < H; i++) {
      const d = da[i]! * (1 - a[i]! * a[i]!), g = gh[i]!;
      g[0]! += d * p.x;
      g[1]! += d * p.y;
      g[2]! += d;
    }
  }
  /* the step for each weight: the gradient, plus momentum's share of the last step; velocities are
     kept in the order h, h2, o */
  const k = lr / m, mu = tech.mom, size = 3 * H + H2 * (H + 1) + L + 1;
  const vel = mu ? (n.vel?.length === size ? n.vel : (n.vel = new Array<number>(size).fill(0))) : null;
  let v = 0;
  const upd = (w: number, g: number): number => {
    let d = k * g;
    if (vel) d = vel[v] = mu * vel[v]! + d;
    v++;
    return Math.max(-K.WMAX, Math.min(K.WMAX, w - d));
  };
  for (let i = 0; i < H; i++) for (let j = 0; j < 3; j++) n.h[i]![j] = upd(n.h[i]![j]!, gh[i]![j]!);
  if (h2) h2.forEach((w, j) => w.forEach((x, i) => { w[i] = upd(x, g2[j]![i]!); }));
  for (let i = 0; i <= L; i++) n.o[i] = upd(n.o[i]!, go[i]!);
  return loss;
}
/** the current problem's network, created on first use */
export function net(s: State): Net | null {
  if (s.phase === 'winter') return isWinterId(s.ds) ? (s.nets[s.ds] ??= randomNet(s.ds)) : null;
  if (s.phase === 'spring') return isSpringId(s.ds) ? (s.nets[s.ds] ??= springNet(s.ds)) : null;
  return null;
}
/** a network's learning rate */
export const lrOf = (n: Net): number => n.lr ?? K.LR;
/** the techniques research has added to backprop */
export const tech = (s: State): Tech => ({ mom: s.has.t_mom ? K.MOM : 0, batch: s.has.t_batch ? K.BATCH : 0 });

/* Designing the network, in the spring. Adding a unit keeps every trained weight and gives the new
   unit a random line and no say in the output yet, so the boundary changes only as it learns.
   Removing one takes the newest, or with Optimal Brain Damage the one that matters least.
   Any change starts the proof over, and the graduate students' sweep. */
const unitRng = (s: State, n: Net) => {
  const r = rng(BP_SEEDS[s.ds as SpringId] + 7 * n.epochs + 131 * units(n) + 1);
  return () => r() * 2 - 1;
};
/** Optimal Brain Damage's choice: the unit in a layer whose outgoing weights are smallest */
export function weakest(n: Net, layer: 1 | 2): number {
  const out = layer === 2 || !n.h2 ? (i: number) => Math.abs(n.o[i]!) : (i: number) => n.h2!.reduce((a, w) => a + Math.abs(w[i]!), 0);
  const k = layer === 1 ? n.h.length : n.h2?.length ?? 0;
  let bi = k - 1;
  for (let i = 0; i < k; i++) if (out(i) < out(bi)) bi = i;
  return bi;
}
/** sets the number of units in hidden layer 1 or 2 (0 removes the second layer, which needs research) */
export function setUnits(s: State, layer: 1 | 2, count: number): boolean {
  const n = net(s);
  if (!n || s.phase !== 'spring') return false;
  const g = unitRng(s, n), H = n.h.length, H2 = n.h2?.length ?? 0, at = (l: 1 | 2) => (s.has.t_obd ? weakest(n, l) : (l === 1 ? n.h.length : n.h2!.length) - 1);
  if (layer === 1) {
    const c = Math.max(1, Math.min(K.MAXU, Math.round(count)));
    if (c === H) return false;
    while (n.h.length < c) {
      n.h.push([g(), g(), g() * 0.5]);
      const i = n.h.length - 1;
      if (n.h2) n.h2.forEach(w => w.splice(i, 0, 0));
      else n.o.splice(i, 0, 0);
    }
    while (n.h.length > c) {
      const i = at(1);
      n.h.splice(i, 1);
      if (n.h2) n.h2.forEach(w => w.splice(i, 1));
      else n.o.splice(i, 1);
    }
  } else {
    if (!s.has.r_deep) return false;
    const c = Math.max(0, Math.min(K.MAXU, Math.round(count)));
    if (c === H2) return false;
    if (!c) {
      delete n.h2;
      n.o = [...n.h.map(() => g()), 0];
    } else {
      if (!n.h2) {
        n.h2 = [];
        n.o = [0];
      }
      while (n.h2.length < c) {
        n.h2.push([...n.h.map(() => g() / Math.sqrt(H)), 0]);
        n.o.splice(n.h2.length - 1, 0, n.h2.length === 1 ? g() : 0);
      }
      while (n.h2.length > c) {
        const i = at(2);
        n.h2.splice(i, 1);
        n.o.splice(i, 1);
      }
    }
  }
  delete n.vel;
  delete n.sweep;
  delete n.swept;
  n.rounds = 0;
  return true;
}
/** fresh random starting weights for the same design: a way out of a bad start */
export function newWeights(s: State): boolean {
  const n = net(s);
  if (!n || s.phase !== 'spring' || !isSpringId(s.ds)) return false;
  const m = springNet(s.ds, (n.draw ?? 0) + 1, n.h.length, n.h2?.length ?? 0);
  // the same design keeps its learning rate and the students' sweep of it
  Object.assign(m, { lr: n.lr, sweep: n.sweep, swept: n.swept });
  s.nets[s.ds] = m;
  return true;
}
/** sets the current problem's learning rate */
export function setLr(s: State, lr: number): void {
  const n = s.phase === 'spring' ? net(s) : null;
  if (n) n.lr = Math.max(K.LR_MIN, Math.min(K.LR_MAX, lr));
}
export function setTrain(s: State, on: boolean): void {
  s.train = on;
}
/** a spring problem's training points: more data collected, more of the pool. XOR uses all its points. */
export const trainSet = (s: State, d: SpringId): Point[] =>
  d === 'xor' ? DATA.xor : DATA[d].slice(0, SPRING[d].n * 2 ** Math.min(2, s.lv.data));
/** a network's accuracy on the held-out test points of the current problem (0 outside the spring) */
export function testAccuracy(s: State, n: Net | null = net(s)): number {
  if (!n || s.phase !== 'spring' || !isSpringId(s.ds)) return 0;
  const T = TEST[s.ds];
  let c = 0;
  for (const p of T) if (netAt(n, p.x, p.y) === p.t) c++;
  return c / T.length;
}
/** elegance: ×2 at or under par, falling towards ×1 as the network grows */
export const elegance = (d: SpringId, u: number): number => 1 + Math.min(1, SPRING[d].par / Math.max(1, u));
/** the citation multiplier from purchases (CITES) and proved problems */
export const citeMult = (s: State): number =>
  Object.entries(CITES).reduce((m, [id, f]) => m * (id in s.lv ? f ** s.lv[id as LevelId] : s.has[id as OnceId] ? f : 1), 1) *
  SPRING_LADDER.reduce((m, k) => m * (s.proved[k] !== undefined ? K.PROOF_X * elegance(k, s.proved[k]) : 1), 1);
/** citations a second before multipliers: proved problems, and the papers students and postdocs write */
export const citeBase = (s: State): number =>
  SPRING_LADDER.reduce((a, k) => a + (s.proved[k] !== undefined ? SPRING[k].cite : 0), 0) +
  Object.entries(PRODUCERS).reduce((a, [id, c]) => a + c * s.lv[id as LevelId], 0) * (s.has.alumni ? K.ALUMNI : 1);
/** Insight per second from citations */
export const citations = (s: State): number => (s.phase === 'spring' ? citeBase(s) * citeMult(s) : 0);
/** Proves the current problem with a network of u units, which multiplies citations by PROOF_X ×
    its elegance (a leaner proof later raises it), and pays PROOF_SEC seconds of the citations it
    adds. Returns the event, or null if it earns nothing. */
function prove(s: State, d: SpringId, u: number): 'proved' | 'leaner' | null {
  const was = s.proved[d];
  if (was !== undefined && u >= was) return null;
  const before = citations(s);
  s.proved[d] = u;
  s.insight += K.PROOF_SEC * (citations(s) - before);
  return was === undefined ? 'proved' : 'leaner';
}
/** whether a proof of the network would earn anything */
export const provable = (s: State, n: Net | null = net(s)): boolean => {
  if (!n || s.phase !== 'spring' || !isSpringId(s.ds)) return false;
  const was = s.proved[s.ds];
  return was === undefined || units(n) < was;
};
/* Graduate students sweep the learning rate, as a student did by hand in 1988: they train your
   design from its starting weights for a short while at each rate in SWEEP_LRS, on part of the
   training set, and compare the losses. Each rate takes SWEEP / SWEEP_LRS.length seconds of game
   time, and a changed design starts the sweep over. The hint rules out every rate more than one
   step from the best one. A short sweep can mislead (a fast rate often looks best early and
   thrashes later), so the hint is evidence, not an answer; each student lengthens the sweep by
   SWEEP_E passes, which makes it more reliable. */
export const SWEEP_LRS = [0.03, 0.1, 0.3, 1, 3, 10, 30];
/** how long the students' sweeps run: each of the first three students lengthens them */
export const seniority = (s: State): number => Math.min(3, s.lv.gs);
/** the students' loss for the current design at one learning rate */
export function trialLoss(s: State, n: Net, lr: number): number {
  if (!isSpringId(s.ds)) return Infinity;
  const m = springNet(s.ds, n.draw ?? 0, n.h.length, n.h2?.length ?? 0);
  const D = trainSet(s, s.ds).slice(0, K.SWEEP_N), T = tech(s);
  for (let e = 0; e < K.SWEEP_E * 4 ** (seniority(s) - 1); e++) trainEpoch(m, D, lr, T);
  const loss = trainEpoch(m, D, 0, T);
  return Number.isFinite(loss) ? loss : Infinity;
}
/** advances the students' sweep of network n by dt seconds, trying each rate as its turn comes */
function sweepStep(s: State, n: Net, dt: number): void {
  if (!s.lv.gs || !s.thawed) return;
  const L = SWEEP_LRS.length, done = (n.swept ??= []);
  if (done.length >= L) return;
  n.sweep = (n.sweep ?? 0) + dt;
  while (done.length < L && n.sweep >= ((done.length + 1) * K.SWEEP) / L) done.push(trialLoss(s, n, SWEEP_LRS[done.length]!));
}
/** the students' advice once the sweep is done: the range of rates they have not ruled out */
export function lrHint(n: Net): { lo: number; hi: number; best: number } | null {
  const sw = n.swept, L = SWEEP_LRS.length;
  if (!sw || sw.length < L) return null;
  let b = 0;
  sw.forEach((v, i) => { if (v < sw[b]!) b = i; });
  return { lo: SWEEP_LRS[Math.max(0, b - 1)]!, hi: SWEEP_LRS[Math.min(L - 1, b + 1)]!, best: SWEEP_LRS[b]! };
}
/** early stopping: a network holding its target on the test points stops training, so it can't overtrain */
export const holding = (s: State, n: Net): boolean =>
  !!s.has.t_stop && isSpringId(s.ds) && testAccuracy(s, n) >= SPRING[s.ds].target - 1e-9;

/** what the player's model says about point p: the line in the lab, the network after */
export function predict(s: State, p: Point): Label {
  const n = net(s);
  return n ? netAt(n, p.x, p.y) : out(s.w, p);
}

/** the points the model is scored and trained on: in the spring, the training set */
export const points = (s: State): Point[] => (s.phase === 'spring' && isSpringId(s.ds) ? trainSet(s, s.ds) : DATA[s.ds]);
export function accuracy(s: State): number {
  sync(s);
  const D = points(s);
  let c = 0;
  for (const p of D) if (predict(s, p) === p.t) c++;
  return c / D.length;
}
/** how close the line is to the widest margin: null on datasets without one; mult 1 with any mistake */
export function margin(s: State): { ratio: number; mult: number } | null {
  const b = BEST[s.ds];
  if (!b || s.phase !== 'lab') return null;
  const n = Math.hypot(s.w[0], s.w[1]) || 1;
  let m = Infinity;
  for (const p of DATA[s.ds]) {
    const v = ((s.w[0] * p.x + s.w[1] * p.y + s.w[2]) * p.t) / n;
    if (v < 0) return { ratio: 0, mult: 1 };
    m = Math.min(m, v);
  }
  const ratio = Math.min(1, m / b.m);
  return { ratio, mult: 1 + K.MARGIN * ratio };
}
export const proofs = (s: State): number => LADDER.filter(k => s.solved[k]).length;
export const winterProofs = (s: State): number => WINTER_LADDER.filter(k => s.solved[k]).length;
/** the winter's multiplier on Insight per sample: ×WPROOF for each problem solved, and the research */
export const winterMult = (s: State): number =>
  K.WPROOF ** winterProofs(s) * Object.entries(WINTER_X).reduce((m, [id, x]) => (s.has[id as OnceId] ? m * x! : m), 1);
/** signal per correct sample in the lab; Insight per correct sample in the winter */
export const value = (s: State): number => {
  if (s.phase !== 'lab') return s.phase === 'winter' && isWinterId(s.ds) ? WINTER[s.ds].val * winterMult(s) : 0;
  const g = margin(s);
  return DS[s.ds].val * labMult(s) * (g ? g.mult : 1);
};
const labTech = (s: State, kind: 'cells' | 'signal'): number => K.LAB ** LAB_TECH.filter(x => x[3] === kind && s.has[x[0]]).length;
/** the lab's multiplier on signal per sample: amplifiers, solved problems, papers and Hype */
export const labMult = (s: State): number => K.GAIN ** s.lv.gain * K.PROOF ** proofs(s) * labTech(s, 'signal') * hypeMult(s);
/** how much faster each photocell fires: patch panels and machines */
export const cellMult = (s: State): number => K.PATCH ** s.lv.patch * labTech(s, 'cells');
/** every random unit wired in the winter, on every problem opened (the current one's network is
    created on first use, so its starting units count from the start) */
export const wired = (s: State): number => {
  if (s.phase === 'winter') net(s);
  return WINTER_LADDER.reduce((a, k) => a + (s.nets[k] && !s.nets[k].trained ? s.nets[k].h.length : 0), 0);
};
/** samples fired per second without you: photocells in the lab; in the winter, the mainframe, which
    runs every unit you have wired (MAINFRAME samples a second each), and Werbos's graduate student */
export const rate = (s: State): number =>
  s.phase === 'lab' ? s.lv.cell * cellMult(s) : s.phase === 'winter' ? K.MAINFRAME * wired(s) * mainframeMult(s) + (s.has.r_werbos ? K.STUDENT : 0) : 0;
/** the mainframe's speed-up from the semiconductor upgrades bought */
export const chipMult = (s: State): number => K.CHIP ** CHIPS.filter(c => s.has[c[0]]).length;
/** how much faster the mainframe runs: the semiconductor upgrades and the night shift */
export const mainframeMult = (s: State): number => chipMult(s) * K.NIGHT ** s.lv.night;
/** samples fired per second for you, counting toward your streak: the winter's undergraduates */
export const hands = (s: State): number => (s.phase === 'winter' ? K.UG * s.lv.ug * (s.has.w_ta ? mainframeMult(s) : 1) : 0);

export function learn(s: State, p: Point): void {
  if (s.phase !== 'lab') return;
  const r = rule(s), w = s.w;
  if (r === 1) {
    const k = 0.012;
    w[0] = w[0] * (1 - k) + k * p.t * p.x;
    w[1] = w[1] * (1 - k) + k * p.t * p.y;
    w[2] = w[2] * (1 - k) + k * p.t * 0.5;
  } else if (r === 2 && out(w, p) !== p.t) {
    const e = 0.06;
    w[0] += e * p.t * p.x;
    w[1] += e * p.t * p.y;
    w[2] += e * p.t;
  } else if (r === 3) {
    // Widrow–Hoff (LMS): move by the learning rate times how wrong the weighted sum was
    const e = p.t - (w[0] * p.x + w[1] * p.y + w[2]), k = s.eta * e, m = K.WMAX;
    w[0] = Math.max(-m, Math.min(m, w[0] + k * p.x));
    w[1] = Math.max(-m, Math.min(m, w[1] + k * p.y));
    w[2] = Math.max(-m, Math.min(m, w[2] + k));
    s.err += K.ERR * (Math.min(e * e, 1e4) - s.err);
  }
}

// ---------------------------------------------------------------------------------------------
// Rules

/* scoring: a correct answer earns the sample's value, a mistake costs 1.5 times as much, so 60% accuracy is break-even.
   Each of your own samples also extends the streak that proves a problem solved; a mistake breaks
   it in the lab and takes one off it in the winter. In the lab the
   earnings are signal; in the winter they are Insight, earned by your own Fire and the mainframe's,
   and after Werbos a graduate student's. */

/** hidden labels: while you are the learning rule on an unsolved problem, you only see labels of samples that were fired or probed */
export const hiddenMode = (s: State): boolean => s.phase === 'lab' && !!DS[s.ds].hidden && rule(s) === 0 && !s.solved[s.ds];
export function reveal(s: State, i: number): void {
  (s.seen[s.ds] ??= {})[i] = s.t;
}
export function known(s: State, i: number): boolean {
  if (!hiddenMode(s)) return true;
  const t = s.seen[s.ds]?.[i];
  if (t === undefined) return false;
  return s.ds !== 'drift' || s.t - t < K.FADE;
}
/** a probe costs PROBE samples' worth of signal, so it stays a choice as signal grows */
export const probeCost = (s: State): number => Math.ceil(K.PROBE * DS[s.ds].val * labMult(s));
/** pay to reveal sample i's label; false if not allowed or not affordable */
export function probe(s: State, i: number): boolean {
  if (!hiddenMode(s) || known(s, i) || s.scene) return false;
  const c = probeCost(s);
  if (s.signal < c) return false;
  s.signal -= c;
  reveal(s, i);
  return true;
}
/** accuracy over the labels the player has seen */
export function revealed(s: State): { n: number; acc: number } {
  sync(s);
  const D = DATA[s.ds];
  let n = 0, c = 0;
  D.forEach((p, i) => {
    if (known(s, i)) {
      n++;
      if (out(s.w, p) === p.t) c++;
    }
  });
  return { n, acc: n ? c / n : 0 };
}

/** Fires n samples (at most 400 simulated, the rest scaled). Photocells fire blind: only your own
    Fire (manual) reveals a label or counts toward the streak. Returns the change before clamping. */
export function fire(s: State, n: number, rnd: () => number, manual = false): number {
  if (n <= 0 || s.phase === 'spring') return 0;
  sync(s);
  const D = DATA[s.ds], m = Math.min(n, 400), v = value(s), hid = manual && hiddenMode(s);
  let c = 0, idx = -1;
  for (let i = 0; i < m; i++) {
    idx = Math.floor(rnd() * D.length);
    const p = D[idx]!;
    if (hid) reveal(s, idx);
    const ok = predict(s, p) === p.t;
    if (ok) c++;
    // a mistake breaks the streak in the lab; in the winter it only costs one
    if (manual) s.streak = ok ? s.streak + 1 : s.phase === 'winter' ? Math.max(0, s.streak - 1) : 0;
    learn(s, p);
  }
  const g = (c - K.LOSS * (m - c)) * (n / m) * v;
  s.last = idx;
  if (s.phase === 'winter') {
    s.insight = Math.max(0, s.insight + g);
    return g;
  }
  /* life counts the net change in signal, so losses cancel lucky streaks and idling at zero earns nothing */
  const b = s.signal;
  s.signal = Math.max(0, b + g);
  const d = s.signal - b;
  s.life += d;
  if (d > 0) s.total += d;
  return g;
}
/** the streak a problem needs in the current phase, or 0 if it can't be solved by streak */
const need = (s: State): number =>
  s.phase === 'lab' ? (isWinterId(s.ds) ? 0 : DS[s.ds].need ?? 0) : s.phase === 'winter' && isWinterId(s.ds) ? WINTER[s.ds].need : 0;
/** marks the current problem solved once the streak is long enough */
export function checkSolve(s: State): boolean {
  const n = need(s);
  if (!n || s.solved[s.ds] || s.streak < n) return false;
  s.solved[s.ds] = true;
  s.streak = 0;
  return true;
}
export const streakNeed = need;
/** switches dataset; re-choosing the current one keeps the streak */
export function choose(s: State, ds: DatasetId): void {
  if (s.scene || ds === s.ds || !avail(s).includes(ds)) return;
  s.ds = ds;
  s.streak = 0;
  const n = isSpringId(ds) ? s.nets[ds] : undefined;
  if (n) n.rounds = 0;
}
export function buy(s: State, id: UpgradeId): boolean {
  const u = UP.find(x => x.id === id);
  if (s.scene || !u || !visible(s, u)) return false;
  const c = cost(s, u);
  if (funds(s, u) < c) return false;
  if (u.cur === 'grads') {
    // the oldest students graduate (and with two, one drops out)
    s.enrolled.splice(0, c);
    s.lv.gs -= c;
  } else s[u.cur] -= c;
  if (u.once) {
    s.has[u.id] = true;
    if (u.ds) choose(s, u.ds);
    if (u.id === 'xor') startScene(s);
    const press = PRESS.find(pr => pr[0] === u.id);
    if (press) s.hype += press[2];
    if (u.id === 'r_rumel') thaw(s);
  } else {
    s.lv[u.id]++;
    if (u.id === 'unit') addUnit(s);
    if (u.id === 'gs') {
      s.hired++;
      s.enrolled.push(s.t);
    }
    // a new student makes every sweep longer, so each starts over
    if (u.id === 'gs' && s.lv.gs <= 3) for (const n of Object.values(s.nets)) {
      delete n.sweep;
      delete n.swept;
    }
  }
  return true;
}
/** the Navy demonstration: as long and as public as the promise was loud */
function startScene(s: State): void {
  const press = pressBought(s);
  s.review = null;
  s.scene = {
    t: 0, len: K.SCENE + K.SCENE_PER * press.length, start: s.signal, hype: s.hype,
    beats: ['swing', ...(press.length ? press : ['papers']), 'minsky'], beat: 0,
  };
}
/** Act 1 is over: the lab closes, signal is gone, and the winter begins on XOR */
export function enterWinter(s: State): boolean {
  if (!s.wall || s.phase !== 'lab') return false;
  s.phase = 'winter';
  s.winterAt = s.t;
  s.signal = 0;
  s.insight = 0;
  s.streak = 0;
  s.ds = 'xor';
  s.nets = {};
  return true;
}
/** backprop arrives: every network becomes a smooth one that trains itself from random weights */
function thaw(s: State): void {
  for (const k of WINTER_LADDER) if (s.nets[k]) s.wunits[k] = s.nets[k].h.length;
  // the winter's numbers were its own: the spring's Insight starts from nothing
  s.insight = 0;
  s.phase = 'spring';
  s.streak = 0;
  s.evalT = 0;
  s.nets = {};
  s.ds = 'xor'; // the payoff: XOR learned on the screen where it failed
}
/** advances game time by dt: photocells fire, problems may be solved, the demonstration plays, networks train */
export function tick(s: State, dt: number, rnd: () => number): TickEvent[] {
  const ev: TickEvent[] = [];
  s.t += dt;
  s.carry += rate(s) * dt;
  const n = Math.floor(s.carry);
  s.carry -= n;
  fire(s, n, rnd);
  // the undergraduates fire as you would: their samples count toward the streak
  s.hands += hands(s) * dt;
  const u = Math.floor(s.hands);
  s.hands -= u;
  if (u) fire(s, u, rnd, true);
  if (checkSolve(s)) ev.push('solved');
  /* Navy reviews: one open at a time. Time at or above the target fills the hold, time below
     drains it, and time on other datasets pauses it. A missed deadline costs Hype, never signal,
     and the same review starts again. */
  if (!s.review) {
    const r = nextReview(s);
    if (r) {
      s.review = openReview(s, s.reviews);
      ev.push('opened');
    }
  }
  const rv = s.review;
  if (rv && s.phase === 'lab' && !s.scene) {
    const spec = REVIEWS[rv.i]!;
    rv.t += dt;
    if (s.ds === spec.ds) rv.held = Math.max(0, rv.held + (accuracy(s) >= rv.target - 1e-9 ? dt : -dt));
    if (rv.held >= rv.need) {
      const pay = reviewPay(s, spec);
      s.signal += pay;
      s.life += pay;
      s.total += pay;
      s.hype += spec.hype;
      s.reviews++;
      s.review = null;
      ev.push('passed');
    } else if (rv.t >= spec.time) {
      s.hype = Math.max(0, s.hype - 1);
      rv.t = rv.held = 0;
      ev.push('missed');
    }
  }
  /* the Navy demonstration: signal and Hype fall on a fixed schedule (photocell losses can only
     make signal fall faster), with one story beat per claim along the way */
  const sc = s.scene;
  if (sc) {
    sc.t += dt;
    const left = Math.max(0, 1 - sc.t / sc.len);
    s.signal = Math.min(s.signal, sc.start * left);
    s.hype = sc.hype * left;
    while (sc.beat < sc.beats.length && sc.t >= ((sc.beat + 1) * sc.len) / (sc.beats.length + 1)) {
      ev.push(`beat:${sc.beats[sc.beat]!}`);
      sc.beat++;
    }
    if (sc.t >= sc.len) {
      s.signal = 0;
      s.hype = 0;
      s.scene = null;
      s.wall = true;
      s.wallAt = s.t;
      ev.push('wall');
    }
  }
  /* the winter: the output settles on its weights; Linnainmaa rewires the weakest unit every
     PRUNE seconds, and Werbos nudges every unit along the gradient */
  const wn = s.phase === 'winter' && isWinterId(s.ds) ? net(s) : null;
  if (wn && isWinterId(s.ds)) {
    if (s.has.r_werbos) nudge(wn, s.ds, K.NUDGE * Math.min(dt, 1));
    if (s.has.r_linn) {
      wn.carry += dt / K.PRUNE;
      for (let k = 0; k < 20 && wn.carry >= 1; k++) {
        wn.carry -= 1;
        rewire(wn, s.ds);
      }
      wn.carry = Math.min(wn.carry, 1);
    }
    const f = (wn.fit ??= fitOutput(wn.h, DATA[s.ds]).o), e = Math.min(1, K.SETTLE * dt);
    wn.o = wn.o.map((v, j) => v + (f[j]! - v) * e);
  }
  /* the spring: backprop trains the current problem's network while Train is on (early stopping
     rests it while it holds its target); the graduate students sweep the learning rate; citations
     pay Insight; every EVAL seconds the test set is checked, and ROUNDS passes in a row prove it */
  if (s.phase === 'spring') s.insight += citations(s) * dt;
  const nt = s.phase === 'spring' ? net(s) : null;
  if (nt && isSpringId(s.ds)) {
    if (s.train && !holding(s, nt)) {
      nt.carry += epochRate(s) * dt;
      const e = Math.floor(nt.carry);
      nt.carry -= e;
      const D = trainSet(s, s.ds), T = tech(s);
      for (let i = 0; i < Math.min(e, 2000); i++) trainEpoch(nt, D, lrOf(nt), T);
    }
    sweepStep(s, nt, dt);
    if (!s.thawed && s.ds === 'xor' && accuracy(s) >= K.LEARNED) {
      s.thawed = true;
      ev.push('thaw');
    }
    s.evalT += dt;
    while (s.evalT >= K.EVAL) {
      s.evalT -= K.EVAL;
      if (!s.thawed || !provable(s, nt)) {
        nt.rounds = 0;
        continue;
      }
      nt.rounds = testAccuracy(s, nt) >= SPRING[s.ds].target - 1e-9 ? (nt.rounds ?? 0) + 1 : 0;
      if (nt.rounds >= K.ROUNDS) {
        nt.rounds = 0;
        const r = prove(s, s.ds, units(nt));
        if (r) ev.push(r);
      }
    }
  }
  return ev;
}
/** backprop's passes over the data per second of game time */
export const epochRate = (s: State): number => K.EPOCHS * K.WS ** Math.min(K.WS_MAX, s.lv.ws);
/** offline progress: photocells earn signal and the winter's mainframe Insight, both at current
    accuracy; citations pay Insight in the spring. Nothing learns, nothing during the scene.
    Returns what was earned. */
export function offline(s: State, sec: number): number {
  if (s.phase === 'spring') {
    // time away counts toward graduation
    s.enrolled = s.enrolled.map(t => t - sec);
    const g = citations(s) * sec;
    s.insight += g;
    return g;
  }
  if (s.scene) return 0;
  const a = accuracy(s), g = (rate(s) + hands(s)) * (a - K.LOSS * (1 - a)) * value(s) * sec;
  if (g <= 0) return 0;
  if (s.phase === 'winter') {
    s.insight += g;
    return g;
  }
  s.signal += g;
  s.life += g;
  s.total += g;
  return g;
}
