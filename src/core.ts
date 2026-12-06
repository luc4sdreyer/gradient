/* Gradient game core: every rule of the game, with no DOM access.
   Imported by the page (src/main.ts) and by Node (tools/, test/), so the pacing bot and
   the unit tests run exactly the rules the player plays. Keep it pure: no window, document,
   timers or Date.now here.

   The game runs in phases, Paperclips-style: nothing resets, each phase changes the rules.
   - lab: Acts 0 and 1. You are the learning rule, then Hebb and the perceptron take over.
     In Act 1 the Navy reviews your progress and Hype climbs with every claim; the Widrow–Hoff
     rule and its learning-rate dial handle data no line can separate. Ends with the Navy
     demonstration, which drains signal and Hype and closes Act 1.
   - winter: 1969–1986. The machines are gone. Hidden units are perceptrons that learn from
     their own mistakes, but nobody can say which unit is to blame for the network's: you do.
     Correct samples earn Insight, which buys the research that automates that job, ending
     with backpropagation.
   - spring: 1986. Backprop trains the hidden layer itself. Act 2 starts here. */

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
/** the problems of the winter, solved with hand-wired hidden layers */
export type WinterId = 'xor' | 'island' | 'ell';
/** Act 1's overlapping data, where the Widrow–Hoff rule beats the perceptron */
export type OverlapId = 'noisy' | 'hydro' | 'radar';
export type DatasetId = LadderId | OverlapId | WinterId;
export type ProblemUpgradeId = `p_${Exclude<LadderId, 'and'>}`;
export type WinterProblemId = `p_${Exclude<WinterId, 'xor'>}`;
export type ResearchId = 'r_linn' | 'r_werbos' | 'r_rumel';
export type LevelId = 'cell' | 'gain' | 'patch';
/** Act 1's press upgrades, in the order they go on sale */
export type PressId = 'pr_open' | 'pr_conf' | 'pr_journal' | 'pr_wire' | 'pr_nyt' | 'pr_popsci' | 'pr_book' | 'pr_congress';
export type OnceId = ProblemUpgradeId | WinterProblemId | ResearchId | PressId | 'hebb' | 'ptron' | 'lms' | OverlapId | 'xor';
export type UpgradeId = LevelId | OnceId;
/** 0: you are the learning rule; 1: Hebbian; 2: perceptron; 3: Widrow–Hoff */
export type Rule = 0 | 1 | 2 | 3;
/** how a winter network's output combines its hidden units: red where all of them say red, or any */
export type Combiner = 'and' | 'or';
/** `beat:<id>` is a story beat of the Navy demonstration; review events are Act 1's Navy reviews */
export type TickEvent = 'solved' | `beat:${string}` | 'wall' | 'thaw' | 'opened' | 'passed' | 'missed';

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
  /** hidden units (lines) you teach by assigning blame */
  units: number;
  /** how the output combines them, fixed by the problem */
  comb: Combiner;
  /** hidden units backprop gets: more than a clever hand-wiring needs */
  bpUnits: number;
  brief: string;
}

interface UpgradeBase {
  name: string;
  desc: string;
  base: number;
  /** the phase in which it is for sale */
  phase: Phase;
  /** what it costs: signal in the lab, Insight in the winter */
  cur: 'signal' | 'insight';
  req?: (s: State) => boolean;
}
/** bought many times; price grows by `rate` each level */
export interface RepeatUpgrade extends UpgradeBase { id: LevelId; rate: number; once?: undefined }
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
  /** signal paid on passing, before the Hype multiplier, and Hype gained */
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

/** A network with one hidden layer. Each hidden unit is a line, in the same form as Act 0's.
    In the winter the units are threshold perceptrons, the output combines them by the problem's
    rule (`comb`), and each unit trains on the points the player blames on it (`blame`);
    in the spring they are smooth (tanh, sigmoid output) and backprop trains `h` and `o`. */
export interface Net {
  h: Weights[];
  /** output weights, one per hidden unit, then the bias (trained nets only) */
  o: number[];
  comb: Combiner;
  /** per data point, the hidden unit it is blamed on, or -1 for nobody (winter nets only) */
  blame: number[];
  trained: boolean;
  /** training epochs run so far, and fractional epochs carried to the next tick */
  epochs: number;
  carry: number;
}

export interface State {
  v: 8;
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
  nets: Partial<Record<WinterId, Net>>;
  ds: DatasetId;
  scene: Scene | null;
  /** the Navy demonstration is over: Act 1 is complete */
  wall: boolean;
  /** backprop has solved XOR */
  thawed: boolean;
  /** game time, seconds */
  t: number;
  /** game time when Act 1 ended and when the winter began */
  wallAt: number | null;
  winterAt: number | null;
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
};
export const LADDER: readonly DatasetId[] = ['and', 'or', 'nand', 'cloud', 'gap', 'drift'];
export const WINTER_LADDER: readonly WinterId[] = ['xor', 'island', 'ell'];
export const isWinterId = (d: DatasetId): d is WinterId => (WINTER_LADDER as readonly DatasetId[]).includes(d);
export const WINTER: Record<WinterId, WinterProblem> = {
  xor: { val: 1, need: 20, units: 2, comb: 'and', bpUnits: 2, brief: 'XOR again. Red only where both units say red, so each blue corner needs one unit to say blue.' },
  island: { val: 1.5, need: 30, units: 3, comb: 'and', bpUnits: 4, brief: 'A red island in a blue sea. Red only where all three units say red: share the sea out between them.' },
  ell: { val: 2, need: 40, units: 2, comb: 'or', bpUnits: 2, brief: 'An L of red around a blue corner. Red wherever either unit says red: share out the red points instead.' },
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

const SEEDS: Record<DatasetId, number> = { and: 5, or: 7, nand: 5, cloud: 11, gap: 17, drift: 29, noisy: 23, hydro: 31, radar: 47, xor: 37, island: 41, ell: 43 };
const rad = (deg: number) => (deg * Math.PI) / 180;

/** the island: a triangle with inradius ISLAND.r around ISLAND.c; the L: two half-planes joined */
export const ISLAND = { c: [0.05, -0.05] as Vec2, r: 0.42, normals: [90, 210, 330].map(a => [Math.cos(rad(a)), Math.sin(rad(a))] as Vec2) };
export const ELL = { lines: [[Math.cos(rad(80)), Math.sin(rad(80)), -0.3], [Math.cos(rad(-10)), Math.sin(rad(-10)), -0.25]] as Weights[] };

function makeData(id: DatasetId): Point[] {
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
      x = sx * 0.5 + gauss(r) * 0.14;
      y = sy * 0.5 + gauss(r) * 0.14;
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
    }
    if (Math.abs(x) > 0.97 || Math.abs(y) > 0.97) continue;
    P.push({ x, y, t });
  }
  return P;
}
export const DATA = Object.fromEntries(DATASET_IDS.map(k => [k, makeData(k)])) as Record<DatasetId, Point[]>;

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
  ['pr_open', 'Lab open day', 1, 2e6],
  ['pr_conf', 'Press conference', 2, 3e6],
  ['pr_journal', 'Technical journal article', 2, 4.5e6],
  ['pr_wire', 'Newspaper syndication', 3, 6.5e6],
  ['pr_nyt', 'The New York Times', 5, 9e6],
  ['pr_popsci', 'Popular science feature', 3, 1.5e7],
  ['pr_book', 'Book: Principles of Neurodynamics', 4, 2.5e7],
  ['pr_congress', 'Congressional briefing', 5, 4e7],
];
export const pressBought = (s: State): PressId[] => PRESS.map(p => p[0]).filter(id => s.has[id]);
const cold = { phase: 'winter', cur: 'insight' } as const;
/* Act 0 prices are set so each problem takes a new player about 5 minutes (`pnpm pace --novice`):
   the first photocell costs about 300 Fires on AND and barely helps, so the opening is clicking
   and learning the controls, and each next problem must be earned rather than bought at once. */
export const UP: Upgrade[] = [
  { id: 'cell', name: 'Photocell', desc: 'Fires one sample per second.', base: 300, rate: 1.1, ...lab },
  { id: 'gain', name: 'Amplifier', desc: '×1.25 signal per sample, gains and losses alike.', base: 1000, rate: 4, ...lab },
  prob('or', 900, 'and'), prob('nand', 1300, 'or'), prob('cloud', 3500, 'nand'), prob('gap', 1e4, 'cloud'), prob('drift', 2.2e4, 'gap'),
  { id: 'hebb', name: 'Hebbian rule (1949)', desc: 'Moves the weights after every sample. You never have to chase the line again.', base: 4e4, once: true, ...lab, req: s => !!s.solved.drift },
  { id: 'ptron', name: 'Perceptron rule (1958)', desc: 'Learns only from its mistakes. Starts Act 1.', base: 5e4, once: true, ...lab, req: s => !!s.has.hebb },
  { id: 'patch', name: 'Patch panel', desc: 'Photocells fire ×1.6 faster.', base: 3e4, rate: 4, ...lab, req: s => !!s.has.ptron },
  { id: 'noisy', name: 'Dataset: Noisy blobs', desc: 'Pays ×12 per correct answer. Mistakes cost 1.5× that.', ds: 'noisy', base: 1.6e5, once: true, ...lab, req: s => !!s.has.ptron },
  // Act 1, chapter 2: the rival rule
  { id: 'lms', name: 'Widrow–Hoff rule (1960)', desc: 'Learns from how wrong it was, not only whether. Settles where no line is perfect. Comes with a learning-rate dial.', base: 7.5e5, once: true, ...lab, req: s => s.reviews >= 2 },
  { id: 'hydro', name: 'Dataset: Hydrophone contacts', desc: 'Pays ×18. Heavy overlap, and the contacts move.', ds: 'hydro', base: 1.75e6, once: true, ...lab, req: s => !!s.has.lms },
  { id: 'radar', name: 'Dataset: Radar clutter', desc: 'Pays ×45. Heavier overlap, with stray echoes.', ds: 'radar', base: 4.8e6, once: true, ...lab, req: s => s.reviews >= 4 },
  // Act 1, chapter 3: the promise. Each press upgrade buys Hype, and the last opens the final review
  ...PRESS.map(([id, name, hype, base], i): OnceUpgrade => ({
    id, name, desc: `+${hype} Hype.`, base, once: true, ...lab,
    req: s => s.reviews >= 5 && (i === 0 || !!s.has[PRESS[i - 1]![0]]),
  })),
  { id: 'xor', name: 'The final review: XOR', desc: 'Free. Rosenblatt has promised Congress his machine can learn XOR. The Navy demonstration: you can only watch.', ds: 'xor', base: 0, once: true, ...lab,
    req: s => !!s.has.pr_congress && s.reviews >= REVIEWS.length },
  // the winter: problems and the research chain to backpropagation, paid in Insight
  { id: 'p_island', name: 'Problem: Island', desc: `Three units, one closed region. Pays ×${WINTER.island.val} Insight.`, ds: 'island', base: 90, once: true, ...cold, req: s => !!s.solved.xor },
  { id: 'p_ell', name: 'Problem: L', desc: `Two units joined the other way. Pays ×${WINTER.ell.val} Insight.`, ds: 'ell', base: 300, once: true, ...cold, req: s => !!s.solved.island },
  { id: 'r_linn', name: 'Reverse-mode differentiation (1970)', desc: 'Seppo Linnainmaa: the gradient of any calculation, for the price of running it backwards. Shows which unit to blame for each mistake, and samples are worth ×2 Insight.', base: 180, once: true, ...cold, req: s => !!s.solved.xor },
  { id: 'r_werbos', name: 'Errors, propagated backwards (1974)', desc: 'Paul Werbos: use those gradients to train hidden units. A graduate student fires 2 samples a second, and their mistakes blame themselves.', base: 700, once: true, ...cold, req: s => !!s.has.r_linn && !!s.solved.island },
  { id: 'r_rumel', name: 'Backpropagation (1986)', desc: 'Rumelhart, Hinton and Williams: smooth units, and blame flows back to every unit at once. The hidden layer trains itself. Ends the winter.', base: 3500, once: true, ...cold, req: s => !!s.has.r_werbos && !!s.solved.ell },
];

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
  /** Hype: signal is multiplied by 1 + Hype/HYPE; each point raises overlap review targets by
      HYPE_TARGET and every review's hold time by HYPE_HOLD of itself */
  HYPE: 10,
  HYPE_TARGET: 0.002,
  HYPE_HOLD: 0.03,
  /** signal (lab) or Insight (winter) multiplier per solved problem */
  PROOF: 1.1,
  /** a mistake costs this many times a correct answer */
  LOSS: 1.5,
  /** the widest line earns up to 1 + MARGIN */
  MARGIN: 0.4,
  /** amplifier multiplier per level */
  GAIN: 1.25,
  /** patch panel photocell speed-up per level */
  PATCH: 1.6,
  /** backprop: learning rate, epochs per second of game time, and the accuracy that counts as learned */
  LR: 1,
  /** perceptron steps per second each winter unit takes on its own targets */
  TEACH: 40,
  /** a winter unit's step size (Act 1's perceptron uses the same) */
  TEACH_STEP: 0.06,
  /** Linnainmaa's Insight multiplier, and Werbos's graduate student's samples per second */
  LINN: 2,
  STUDENT: 2,
  EPOCHS: 20,
  LEARNED: 0.97,
  /** break-even accuracy, from LOSS */
  EVEN: 0,
};
K.EVEN = K.LOSS / (1 + K.LOSS);

/* Act 1's Navy reviews, in order. They alternate between clean data, where only the perceptron
   reaches 100%, and overlapping data, where Widrow–Hoff with a well-set dial is needed. The last
   four open as the press upgrades are bought, so the proof gets harder as the claims grow. */
const pressN = (n: number) => (s: State) => pressBought(s).length >= n;
export const REVIEWS: ReviewSpec[] = [
  { ds: 'gap', target: 1, hold: 30, time: 300, pay: 4.5e4, hype: 1 },
  { ds: 'noisy', target: 0.88, hold: 60, time: 360, pay: 1.2e5, hype: 1, req: s => !!s.has.noisy },
  { ds: 'hydro', target: 0.84, cap: 0.86, hold: 60, time: 420, pay: 3.6e5, hype: 1, req: s => !!s.has.hydro },
  { ds: 'cloud', target: 1, hold: 45, time: 360, pay: 4.5e5, hype: 1 },
  { ds: 'radar', target: 0.74, cap: 0.755, hold: 60, time: 420, pay: 9e5, hype: 1, req: s => !!s.has.radar },
  { ds: 'noisy', target: 0.93, cap: 0.945, hold: 60, time: 420, pay: 9e5, hype: 1, req: pressN(1) },
  { ds: 'gap', target: 1, hold: 60, time: 420, pay: 1.5e6, hype: 1, req: pressN(3) },
  { ds: 'hydro', target: 0.85, cap: 0.865, hold: 75, time: 480, pay: 2.4e6, hype: 1, req: pressN(5) },
  { ds: 'radar', target: 0.745, cap: 0.76, hold: 75, time: 480, pay: 3.6e6, hype: 1, req: pressN(7) },
];
/** the next review, if every earlier one is passed and it is ready to open */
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
  v: 8, phase: 'lab', seen: {}, signal: 0, life: 0, total: 0, insight: 0, run: 1, lv: { cell: 0, gain: 0, patch: 0 }, has: {}, solved: {},
  streak: 0, w: [1, 0.3, 0], lms: false, eta: K.ETA, err: 0, hype: 0, review: null, reviews: 0,
  nets: {}, ds: 'and', scene: null, wall: false, thawed: false, t: 0, wallAt: null, winterAt: null,
  carry: 0, last: 0, log: [],
});

export const rule = (s: State): Rule => (s.has.lms && s.lms ? 3 : s.has.ptron ? 2 : s.has.hebb ? 1 : 0);
/** switches between the perceptron and Widrow–Hoff, once both are owned */
export function setRule(s: State, lms: boolean): void {
  if (s.has.lms) s.lms = lms;
}
export function setEta(s: State, eta: number): void {
  s.eta = Math.max(K.ETA_MIN, Math.min(K.ETA_MAX, eta));
}
export const hypeMult = (s: State): number => 1 + s.hype / K.HYPE;
export const act = (s: State): number => (s.phase !== 'lab' ? 2 : s.has.ptron ? 1 : 0);
/** the datasets the player can choose */
export const avail = (s: State): DatasetId[] => {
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
export const cost = (s: State, u: Upgrade): number => (u.once ? u.base : u.base * u.rate ** s.lv[u.id]);
export const owned = (s: State, u: Upgrade): boolean => (u.once ? !!s.has[u.id] : false);
export const visible = (s: State, u: Upgrade): boolean => u.phase === s.phase && !owned(s, u) && (!u.req || u.req(s));
/** the line's answer for point p */
export const out = (w: Weights, p: Point): Label => (w[0] * p.x + w[1] * p.y + w[2] >= 0 ? 1 : -1);

// ---------------------------------------------------------------------------------------------
// Networks: hand-wired in the winter, trained by backprop in the spring

/** a new winter network: level, stacked lines, red side up, and nobody blamed for anything */
export function wiredNet(id: WinterId): Net {
  const { units, comb } = WINTER[id];
  const h = Array.from({ length: units }, (_, i): Weights => [0, 1, -((i - (units - 1) / 2) * 0.5)]);
  return { h, o: [], comb, blame: DATA[id].map(() => -1), trained: false, epochs: 0, carry: 0 };
}
/** the label a winter network's units can disagree on: with AND, blue (one unit saying blue is
    enough); with OR, red. Points of the other label must have that label from every unit. */
export const choiceLabel = (n: Net): Label => (n.comb === 'and' ? -1 : 1);
/** what unit u is taught for point i: its label if every unit must agree, the choice label if the
    point is blamed on u, and nothing (0) if it is blamed on another unit or nobody */
export function unitTarget(n: Net, u: number, i: number, p: Point): Label | 0 {
  const c = choiceLabel(n);
  if (p.t !== c) return p.t;
  return n.blame[i] === u ? c : 0;
}
/** each unit takes `steps` perceptron steps on one of its own wrong targets, chosen at random */
export function teach(n: Net, D: readonly Point[], steps: number, rnd: () => number): void {
  n.h.forEach((w, u) => {
    for (let k = 0; k < steps; k++) {
      const wrong: number[] = [];
      D.forEach((p, i) => {
        const t = unitTarget(n, u, i, p);
        if (t && out(w, p) !== t) wrong.push(i);
      });
      if (!wrong.length) return;
      const i = wrong[Math.floor(rnd() * wrong.length)]!, p = D[i]!, t = unitTarget(n, u, i, p) as Label, e = K.TEACH_STEP;
      w[0] += e * t * p.x;
      w[1] += e * t * p.y;
      w[2] += e * t;
      // keep the weights small, so a unit re-blamed late still moves as quickly as a new one
      const m = Math.hypot(w[0], w[1]);
      if (m > 2) for (let j = 0; j < 3; j++) w[j]! *= 2 / m;
    }
  });
}
/** the unit nearest to changing its mind about point p: the one whose line is closest to it.
    A gradient puts most of the blame there too. Linnainmaa shows it; Werbos applies it. */
export function nearestUnit(n: Net, p: Point): number {
  let bi = 0, bd = Infinity;
  n.h.forEach((w, i) => {
    const d = Math.abs(w[0] * p.x + w[1] * p.y + w[2]) / (Math.hypot(w[0], w[1]) || 1);
    if (d < bd) { bd = d; bi = i; }
  });
  return bi;
}
/** seeds for backprop's starting weights, chosen so each problem learns in a watchable few seconds */
export const BP_SEEDS: Record<WinterId, number> = { xor: 3 * 7919, island: 7 * 7919, ell: 1 * 7919 };
/** a network for backprop: small random weights, seeded */
export function trainedNet(id: WinterId): Net {
  const r = rng(BP_SEEDS[id]), g = () => r() * 2 - 1, H = WINTER[id].bpUnits;
  const h = Array.from({ length: H }, (): Weights => [g(), g(), g() * 0.5]);
  const o = [...Array.from({ length: H }, () => g()), 0];
  return { h, o, comb: 'and', blame: [], trained: true, epochs: 0, carry: 0 };
}
/** the trained network's output in (0, 1), with the hidden activations */
function forward(n: Net, x: number, y: number): { a: number[]; y: number } {
  const H = n.h.length, a = n.h.map(w => Math.tanh(w[0] * x + w[1] * y + w[2]));
  let z = n.o[H]!;
  for (let i = 0; i < H; i++) z += n.o[i]! * a[i]!;
  return { a, y: 1 / (1 + Math.exp(-z)) };
}
/** the network's answer at (x, y) */
export function netAt(n: Net, x: number, y: number): Label {
  if (n.trained) return forward(n, x, y).y >= 0.5 ? 1 : -1;
  const says = n.h.map(w => w[0] * x + w[1] * y + w[2] >= 0);
  return (n.comb === 'and' ? says.every(Boolean) : says.some(Boolean)) ? 1 : -1;
}
/** one epoch of full-batch gradient descent on cross-entropy */
export function trainEpoch(n: Net, D: readonly Point[]): void {
  const H = n.h.length, gh = n.h.map(() => [0, 0, 0]), go = n.o.map(() => 0);
  for (const p of D) {
    const { a, y } = forward(n, p.x, p.y), dz = y - (p.t > 0 ? 1 : 0);
    for (let i = 0; i < H; i++) {
      go[i]! += dz * a[i]!;
      const da = dz * n.o[i]! * (1 - a[i]! * a[i]!), g = gh[i]!;
      g[0]! += da * p.x;
      g[1]! += da * p.y;
      g[2]! += da;
    }
    go[H]! += dz;
  }
  for (let i = 0; i < H; i++) for (let k = 0; k < 3; k++) n.h[i]![k]! -= (K.LR * gh[i]![k]!) / D.length;
  for (let i = 0; i <= H; i++) n.o[i]! -= (K.LR * go[i]!) / D.length;
  n.epochs++;
}
/** the current problem's network, created on first use */
export function net(s: State): Net | null {
  if (s.phase === 'lab' || !isWinterId(s.ds)) return null;
  return (s.nets[s.ds] ??= s.phase === 'spring' ? trainedNet(s.ds) : wiredNet(s.ds));
}

/** what the player's model says about point p: the line in the lab, the network after */
export function predict(s: State, p: Point): Label {
  const n = net(s);
  return n ? netAt(n, p.x, p.y) : out(s.w, p);
}

export function accuracy(s: State): number {
  sync(s);
  const D = DATA[s.ds];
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
/** signal per correct sample in the lab; Insight per correct sample in the winter */
export const value = (s: State): number => {
  if (s.phase !== 'lab') return isWinterId(s.ds) ? WINTER[s.ds].val * K.PROOF ** winterProofs(s) * (s.has.r_linn ? K.LINN : 1) : 0;
  const g = margin(s);
  return DS[s.ds].val * K.GAIN ** s.lv.gain * K.PROOF ** proofs(s) * (g ? g.mult : 1) * hypeMult(s);
};
/** samples fired per second without you: photocells in the lab; in the winter, Werbos's graduate student */
export const rate = (s: State): number =>
  s.phase === 'lab' ? s.lv.cell * K.PATCH ** s.lv.patch : s.phase === 'winter' && s.has.r_werbos ? K.STUDENT : 0;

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
   Every sample also extends or breaks the streak that proves a problem solved. In the lab the
   earnings are signal; in the winter they are Insight, earned by your own Fire and, after
   Werbos, by a graduate student. */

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
export const probeCost = (s: State): number => Math.ceil(K.PROBE * DS[s.ds].val);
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
    else if (s.phase === 'winter' && s.has.r_werbos) autoBlame(s, idx);
    if (manual) s.streak = ok ? s.streak + 1 : 0;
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
}
export function buy(s: State, id: UpgradeId): boolean {
  const u = UP.find(x => x.id === id);
  if (s.scene || !u || !visible(s, u)) return false;
  const c = cost(s, u);
  if (s[u.cur] < c) return false;
  s[u.cur] -= c;
  if (u.once) {
    s.has[u.id] = true;
    if (u.ds) choose(s, u.ds);
    if (u.id === 'xor') startScene(s);
    const press = PRESS.find(pr => pr[0] === u.id);
    if (press) s.hype += press[2];
    if (u.id === 'r_rumel') thaw(s);
  } else s.lv[u.id]++;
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
/** blames point i of the current winter problem on unit u (-1: nobody). Only points of the
    choice label can be blamed; returns whether anything changed. */
export function setBlame(s: State, i: number, u: number): boolean {
  const n = net(s);
  if (!n || n.trained || s.phase !== 'winter') return false;
  const p = DATA[s.ds][i];
  if (!p || p.t !== choiceLabel(n) || u < -1 || u >= n.h.length || n.blame[i] === u) return false;
  n.blame[i] = u;
  return true;
}
/** after Werbos: a wrong sample nobody is blamed for blames itself on the nearest unit (the unit
    Linnainmaa's hint names) */
function autoBlame(s: State, i: number): void {
  const n = net(s), p = DATA[s.ds][i];
  if (n && p && n.blame[i] === -1 && p.t === choiceLabel(n)) n.blame[i] = nearestUnit(n, p);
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
  s.phase = 'spring';
  s.streak = 0;
  s.nets = {};
  s.ds = 'xor'; // the payoff: XOR learned on the screen where it failed
}
/** forgets the current winter problem's blame and puts its lines back where they started */
export function clearBlame(s: State): void {
  if (s.phase === 'winter' && isWinterId(s.ds)) s.nets[s.ds] = wiredNet(s.ds);
}

/** advances game time by dt: photocells fire, problems may be solved, the demonstration plays, networks train */
export function tick(s: State, dt: number, rnd: () => number): TickEvent[] {
  const ev: TickEvent[] = [];
  s.t += dt;
  s.carry += rate(s) * dt;
  const n = Math.floor(s.carry);
  s.carry -= n;
  fire(s, n, rnd);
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
      const pay = spec.pay * hypeMult(s);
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
  /* the winter: each unit of the current problem's network learns from its own mistakes */
  const wn = s.phase === 'winter' ? net(s) : null;
  if (wn) {
    wn.carry += K.TEACH * dt;
    const k = Math.floor(wn.carry);
    wn.carry -= k;
    if (k) teach(wn, DATA[s.ds], Math.min(k, 600), rnd);
  }
  /* the spring: backprop trains the current problem's network, a fixed number of epochs per second */
  const nt = s.phase === 'spring' ? net(s) : null;
  if (nt && accuracy(s) < 1) {
    nt.carry += K.EPOCHS * dt;
    const e = Math.floor(nt.carry);
    nt.carry -= e;
    const D = DATA[s.ds];
    for (let i = 0; i < Math.min(e, 2000); i++) trainEpoch(nt, D);
    if (!s.thawed && s.ds === 'xor' && accuracy(s) >= K.LEARNED) {
      s.thawed = true;
      ev.push('thaw');
    }
  }
  return ev;
}
/** offline progress: photocells earn at current accuracy, nothing learns, nothing during the scene or after the lab closes */
export function offline(s: State, sec: number): number {
  if (s.scene || s.phase !== 'lab') return 0;
  const a = accuracy(s), g = rate(s) * (a - K.LOSS * (1 - a)) * value(s) * sec;
  if (g <= 0) return 0;
  s.signal += g;
  s.life += g;
  s.total += g;
  return g;
}
