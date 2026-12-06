/* Gradient game core: every rule of the game, with no DOM access.
   Imported by the page (src/main.ts) and by Node (tools/, test/), so the pacing bot and
   the unit tests run exactly the rules the player plays. Keep it pure: no window, document,
   timers or Date.now here.

   The game runs in phases, Paperclips-style: nothing resets, each phase changes the rules.
   - lab: Acts 0 and 1. You are the learning rule, then Hebb and the perceptron take over.
     Ends with the Navy demonstration, which drains signal and closes Act 1.
   - winter: 1969–1986. The machines are gone. You wire hidden layers by hand, and correct
     samples earn Insight, which buys the research that leads to backpropagation.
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
export type DatasetId = LadderId | 'noisy' | WinterId;
export type ProblemUpgradeId = `p_${Exclude<LadderId, 'and'>}`;
export type WinterProblemId = `p_${Exclude<WinterId, 'xor'>}`;
export type ResearchId = 'r_linn' | 'r_werbos' | 'r_rumel';
export type LevelId = 'cell' | 'gain' | 'patch';
export type OnceId = ProblemUpgradeId | WinterProblemId | ResearchId | 'hebb' | 'ptron' | 'noisy' | 'xor';
export type UpgradeId = LevelId | OnceId;
/** 0: you are the learning rule; 1: Hebbian; 2: perceptron */
export type Rule = 0 | 1 | 2;
/** how a hand-wired output unit combines its hidden units: red where all of them say red, or any */
export type Combiner = 'and' | 'or';
export type TickEvent = 'solved' | 'beat1' | 'beat2' | 'beat3' | 'wall' | 'thaw';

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
  /** hidden units (lines) you wire by hand */
  units: number;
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
  /** seconds since it started */
  t: number;
  /** signal when it started: the drain schedule runs from here to zero */
  start: number;
  /** story beats shown so far, 0–3 */
  beat: number;
}

/** A network with one hidden layer. Each hidden unit is a line, in the same form as Act 0's.
    In the winter the units are threshold units and the output is wired by hand (`comb`);
    in the spring they are smooth (tanh, sigmoid output) and backprop trains `h` and `o`. */
export interface Net {
  h: Weights[];
  /** output weights, one per hidden unit, then the bias (trained nets only) */
  o: number[];
  comb: Combiner;
  trained: boolean;
  /** training epochs run so far, and fractional epochs carried to the next tick */
  epochs: number;
  carry: number;
}

export interface State {
  v: 6;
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
  drift: { name: 'Drift', val: 3.5, need: 25, hidden: true, brief: 'The true boundary keeps turning, so what you learn goes stale: revealed labels fade after 15 s. Keep sampling and keep the line on it.' },
  noisy: { name: 'Noisy blobs', val: 12, brief: 'Overlapping clusters. No line gets them all, so the perceptron never settles.' },
  xor: { name: 'XOR', val: 40, brief: 'Matching corners are red, opposite corners blue. No straight line can beat 75%.' },
  island: { name: 'Island', val: 0, brief: '' },
  ell: { name: 'L', val: 0, brief: '' },
};
export const LADDER: readonly DatasetId[] = ['and', 'or', 'nand', 'cloud', 'gap', 'drift'];
export const WINTER_LADDER: readonly WinterId[] = ['xor', 'island', 'ell'];
export const isWinterId = (d: DatasetId): d is WinterId => (WINTER_LADDER as readonly DatasetId[]).includes(d);
export const WINTER: Record<WinterId, WinterProblem> = {
  xor: { val: 1, need: 20, units: 2, bpUnits: 2, brief: 'XOR again. One line tops out at 75%, but two lines and an output unit can do it: find the band.' },
  island: { val: 1.5, need: 30, units: 3, bpUnits: 4, brief: 'A red island in a blue sea. Fence it in: three lines, and red only where every line says red.' },
  ell: { val: 2, need: 40, units: 2, bpUnits: 2, brief: 'An L of red around a blue corner. This time red is wherever any line says red.' },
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

const SEEDS: Record<DatasetId, number> = { and: 5, or: 7, nand: 5, cloud: 11, gap: 17, drift: 29, noisy: 23, xor: 37, island: 41, ell: 43 };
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
    } else if (id === 'xor') {
      const q = P.length % 4, sx = q & 1 ? 1 : -1, sy = q & 2 ? 1 : -1;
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
/** relabels Drift's points for the current game time; a no-op on other datasets */
export function sync(s: State): void {
  if (s.ds !== 'drift') return;
  const w = driftW(s);
  for (const p of DATA.drift) p.t = w[0] * p.x + w[1] * p.y >= 0 ? 1 : -1;
}

// ---------------------------------------------------------------------------------------------
// Upgrades and constants

const prob = (k: Exclude<LadderId, 'and'>, base: number, prev: LadderId): OnceUpgrade => ({
  id: `p_${k}`, ds: k, name: 'Problem: ' + DS[k].name, desc: `A new dataset that pays ×${DS[k].val}.`, base, once: true,
  phase: 'lab', cur: 'signal', req: s => !!s.solved[prev],
});
const lab = { phase: 'lab', cur: 'signal' } as const;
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
  { id: 'noisy', name: 'Dataset: Noisy blobs', desc: 'Pays ×12 per correct answer. Mistakes cost 1.5× that.', ds: 'noisy', base: 8e4, once: true, ...lab, req: s => !!s.has.ptron },
  { id: 'xor', name: 'The Navy demonstration', desc: 'Free. Rosenblatt has promised the Navy his machine can learn XOR. A scene: you can only watch.', ds: 'xor', base: 0, once: true, ...lab, req: s => !!s.has.noisy },
  // the winter: problems and the research chain to backpropagation, paid in Insight
  { id: 'p_island', name: 'Problem: Island', desc: `Three units, one closed region. Pays ×${WINTER.island.val} Insight.`, ds: 'island', base: 90, once: true, ...cold, req: s => !!s.solved.xor },
  { id: 'p_ell', name: 'Problem: L', desc: `Two units joined the other way. Pays ×${WINTER.ell.val} Insight.`, ds: 'ell', base: 300, once: true, ...cold, req: s => !!s.solved.island },
  { id: 'r_linn', name: 'Reverse-mode differentiation (1970)', desc: 'Seppo Linnainmaa: the gradient of any calculation, for the price of running it backwards.', base: 180, once: true, ...cold, req: s => !!s.solved.xor },
  { id: 'r_werbos', name: 'Errors, propagated backwards (1974)', desc: 'Paul Werbos: use those gradients to train a network’s hidden units.', base: 520, once: true, ...cold, req: s => !!s.has.r_linn && !!s.solved.island },
  { id: 'r_rumel', name: 'Backpropagation (1986)', desc: 'Rumelhart, Hinton and Williams: smooth units, and the hidden layer trains itself. Ends the winter.', base: 1200, once: true, ...cold, req: s => !!s.has.r_werbos && !!s.solved.ell },
];

export const K = {
  /** Drift labels fade after this many seconds */
  FADE: 15,
  /** a probe costs this many times the dataset's value */
  PROBE: 4,
  /** the Navy demonstration lasts this many seconds */
  SCENE: 40,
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
  EPOCHS: 20,
  LEARNED: 0.97,
  /** break-even accuracy, from LOSS */
  EVEN: 0,
};
K.EVEN = K.LOSS / (1 + K.LOSS);

// ---------------------------------------------------------------------------------------------
// State

export const fresh = (): State => ({
  v: 6, phase: 'lab', seen: {}, signal: 0, life: 0, total: 0, insight: 0, run: 1, lv: { cell: 0, gain: 0, patch: 0 }, has: {}, solved: {},
  streak: 0, w: [1, 0.3, 0], nets: {}, ds: 'and', scene: null, wall: false, thawed: false, t: 0, wallAt: null, winterAt: null,
  carry: 0, last: 0, log: [],
});

export const rule = (s: State): Rule => (s.has.ptron ? 2 : s.has.hebb ? 1 : 0);
export const act = (s: State): number => (s.phase !== 'lab' ? 2 : s.has.ptron ? 1 : 0);
/** the datasets the player can choose */
export const avail = (s: State): DatasetId[] => {
  if (s.phase !== 'lab') return WINTER_LADDER.filter(k => k === 'xor' || s.has[`p_${k as Exclude<WinterId, 'xor'>}`]);
  return LADDER.filter(k => k === 'and' || s.has[`p_${k as Exclude<LadderId, 'and'>}`])
    .concat((['noisy', 'xor'] as const).filter(d => s.has[d]));
};
export const cost = (s: State, u: Upgrade): number => (u.once ? u.base : u.base * u.rate ** s.lv[u.id]);
export const owned = (s: State, u: Upgrade): boolean => (u.once ? !!s.has[u.id] : false);
export const visible = (s: State, u: Upgrade): boolean => u.phase === s.phase && !owned(s, u) && (!u.req || u.req(s));
/** the line's answer for point p */
export const out = (w: Weights, p: Point): Label => (w[0] * p.x + w[1] * p.y + w[2] >= 0 ? 1 : -1);

// ---------------------------------------------------------------------------------------------
// Networks: hand-wired in the winter, trained by backprop in the spring

/** the lines a new hand-wired network starts with: level, stacked, red side up */
export function wiredNet(units: number): Net {
  const h = Array.from({ length: units }, (_, i): Weights => [0, 1, -((i - (units - 1) / 2) * 0.5)]);
  return { h, o: [], comb: 'and', trained: false, epochs: 0, carry: 0 };
}
/** seeds for backprop's starting weights, chosen so each problem learns in a watchable few seconds */
export const BP_SEEDS: Record<WinterId, number> = { xor: 3 * 7919, island: 7 * 7919, ell: 1 * 7919 };
/** a network for backprop: small random weights, seeded */
export function trainedNet(id: WinterId): Net {
  const r = rng(BP_SEEDS[id]), g = () => r() * 2 - 1, H = WINTER[id].bpUnits;
  const h = Array.from({ length: H }, (): Weights => [g(), g(), g() * 0.5]);
  const o = [...Array.from({ length: H }, () => g()), 0];
  return { h, o, comb: 'and', trained: true, epochs: 0, carry: 0 };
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
  return (s.nets[s.ds] ??= s.phase === 'spring' ? trainedNet(s.ds) : wiredNet(WINTER[s.ds].units));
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
  if (s.phase !== 'lab') return isWinterId(s.ds) ? WINTER[s.ds].val * K.PROOF ** winterProofs(s) : 0;
  const g = margin(s);
  return DS[s.ds].val * K.GAIN ** s.lv.gain * K.PROOF ** proofs(s) * (g ? g.mult : 1);
};
/** photocell samples per second: the photocells stop when the lab closes */
export const rate = (s: State): number => (s.phase === 'lab' ? s.lv.cell * K.PATCH ** s.lv.patch : 0);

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
  }
}

// ---------------------------------------------------------------------------------------------
// Rules

/* scoring: a correct answer earns the sample's value, a mistake costs 1.5 times as much, so 60% accuracy is break-even.
   Every sample also extends or breaks the streak that proves a problem solved. In the lab the
   earnings are signal; in the winter they are Insight, and only your own Fire earns any. */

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
    if (u.id === 'xor') s.scene = { t: 0, start: s.signal, beat: 0 };
    if (u.id === 'r_rumel') thaw(s);
  } else s.lv[u.id]++;
  return true;
}
/** the hand-wired network's units, for the player to move */
export function setUnit(s: State, i: number, w: Weights): void {
  const n = net(s);
  if (n && !n.trained && n.h[i]) n.h[i] = w;
}
export function setComb(s: State, comb: Combiner): void {
  const n = net(s);
  if (n && !n.trained) n.comb = comb;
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

/** advances game time by dt: photocells fire, problems may be solved, the demonstration plays, networks train */
export function tick(s: State, dt: number, rnd: () => number): TickEvent[] {
  const ev: TickEvent[] = [];
  s.t += dt;
  s.carry += rate(s) * dt;
  const n = Math.floor(s.carry);
  s.carry -= n;
  fire(s, n, rnd);
  if (checkSolve(s)) ev.push('solved');
  /* the Navy demonstration: signal falls on a fixed 40 s schedule (photocell losses can only make it fall faster), with story beats along the way */
  const sc = s.scene;
  if (sc) {
    sc.t += dt;
    s.signal = Math.min(s.signal, sc.start * Math.max(0, 1 - sc.t / K.SCENE));
    while (sc.beat < 3 && sc.t >= ((sc.beat + 1) * K.SCENE) / 4) {
      sc.beat++;
      ev.push(`beat${sc.beat}` as TickEvent);
    }
    if (sc.t >= K.SCENE) {
      s.signal = 0;
      s.scene = null;
      s.wall = true;
      s.wallAt = s.t;
      ev.push('wall');
    }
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
