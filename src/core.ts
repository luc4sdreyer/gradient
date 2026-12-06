/* Gradient game core: every rule of the game, with no DOM access.
   Imported by the page (src/main.ts) and by Node (tools/, test/), so the pacing bot and
   the unit tests run exactly the rules the player plays. Keep it pure: no window, document,
   timers or Date.now here. */

// ---------------------------------------------------------------------------------------------
// Types

/** a class label: red (+1) or blue (−1) */
export type Label = 1 | -1;
/** a line w₀x + w₁y + w₂ = 0; the positive side is red */
export type Weights = [number, number, number];
export type Vec2 = [number, number];
export interface Point { x: number; y: number; t: Label }

export type LadderId = 'and' | 'or' | 'nand' | 'cloud' | 'gap' | 'drift';
export type DatasetId = LadderId | 'noisy' | 'xor';
export type ProblemUpgradeId = `p_${Exclude<LadderId, 'and'>}`;
export type LevelId = 'cell' | 'gain' | 'patch';
export type OnceId = ProblemUpgradeId | 'hebb' | 'ptron' | 'noisy' | 'xor';
export type UpgradeId = LevelId | OnceId;
export type PerkId = 'phebb' | 'pcells' | 'pptron' | 'hidden';
/** 0: you are the learning rule; 1: Hebbian; 2: perceptron */
export type Rule = 0 | 1 | 2;
export type TickEvent = 'solved' | 'beat1' | 'beat2' | 'beat3' | 'wall';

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

interface UpgradeBase {
  name: string;
  desc: string;
  base: number;
  req?: (s: State) => boolean;
}
/** bought many times; price grows by `rate` each level */
export interface RepeatUpgrade extends UpgradeBase { id: LevelId; rate: number; once?: undefined }
/** bought once; `ds` switches to that dataset */
export interface OnceUpgrade extends UpgradeBase { id: OnceId; once: true; ds?: DatasetId }
export type Upgrade = RepeatUpgrade | OnceUpgrade;

export interface Perk {
  id: PerkId;
  name: string;
  desc: string;
  cost: number;
  req?: (s: State) => boolean;
}

/** the Navy demonstration while it plays */
export interface Scene {
  /** seconds since it started */
  t: number;
  /** signal when it started: the drain schedule runs from here to zero */
  start: number;
  /** story beats shown so far, 0–3 */
  beat: number;
}

export interface State {
  v: 5;
  /** per dataset, sample index → game time its label was revealed */
  seen: Partial<Record<DatasetId, Record<number, number>>>;
  signal: number;
  /** net signal earned this run: Insight is computed from it */
  life: number;
  /** gross signal earned across all runs */
  total: number;
  insight: number;
  perk: Partial<Record<PerkId, boolean>>;
  run: number;
  lv: Record<LevelId, number>;
  has: Partial<Record<OnceId, boolean>>;
  solved: Partial<Record<DatasetId, boolean>>;
  streak: number;
  w: Weights;
  ds: DatasetId;
  scene: Scene | null;
  winter: boolean;
  /** game time, seconds */
  t: number;
  /** fractional photocell samples carried to the next tick */
  carry: number;
  /** index of the last sample fired */
  last: number;
  ended: boolean;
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
};
export const LADDER: readonly DatasetId[] = ['and', 'or', 'nand', 'cloud', 'gap', 'drift'];
const DATASET_IDS = Object.keys(DS) as DatasetId[];

function corners(r: () => number, lab: (sx: number, sy: number) => Label): Point[] {
  const P: Point[] = [];
  for (let q = 0; q < 4; q++) {
    const sx = q & 1 ? 1 : -1, sy = q & 2 ? 1 : -1;
    for (let i = 0; i < 10; i++) P.push({ x: sx * 0.55 + (r() - 0.5) * 0.26, y: sy * 0.55 + (r() - 0.5) * 0.26, t: lab(sx, sy) });
  }
  return P;
}

const SEEDS: Record<DatasetId, number> = { and: 5, or: 7, nand: 5, cloud: 11, gap: 17, drift: 29, noisy: 23, xor: 37 };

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
// Upgrades, perks and constants

const prob = (k: Exclude<LadderId, 'and'>, base: number, prev: LadderId): OnceUpgrade => ({
  id: `p_${k}`, ds: k, name: 'Problem: ' + DS[k].name, desc: `A new dataset that pays ×${DS[k].val}.`, base, once: true,
  req: s => !!s.solved[prev],
});
export const UP: Upgrade[] = [
  { id: 'cell', name: 'Photocell', desc: 'Fires one sample per second.', base: 12, rate: 1.2 },
  { id: 'gain', name: 'Amplifier', desc: '×1.25 signal per sample, gains and losses alike.', base: 60, rate: 4 },
  prob('or', 100, 'and'), prob('nand', 500, 'or'), prob('cloud', 2000, 'nand'), prob('gap', 7000, 'cloud'), prob('drift', 2e4, 'gap'),
  { id: 'hebb', name: 'Hebbian rule (1949)', desc: 'Moves the weights after every sample. You never have to chase the line again.', base: 5e4, once: true, req: s => !!s.solved.drift },
  { id: 'ptron', name: 'Perceptron rule (1958)', desc: 'Learns only from its mistakes. Starts Act 1.', base: 6e4, once: true, req: s => !!s.has.hebb },
  { id: 'patch', name: 'Patch panel', desc: 'Photocells fire ×1.6 faster.', base: 3e4, rate: 4, req: s => !!s.has.ptron },
  { id: 'noisy', name: 'Dataset: Noisy blobs', desc: 'Pays ×12 per correct answer. Mistakes cost 1.5× that.', ds: 'noisy', base: 1.2e5, once: true, req: s => !!s.has.ptron },
  { id: 'xor', name: 'The Navy demonstration', desc: 'Free. Rosenblatt has promised the Navy his machine can learn XOR. A scene: you can only watch.', ds: 'xor', base: 0, once: true, req: s => !!s.has.noisy },
];
export const PERK: Perk[] = [
  { id: 'phebb', name: 'Hebb remembered', desc: 'Start each run with the Hebbian rule.', cost: 1 },
  { id: 'pcells', name: 'Spare photocells', desc: 'Start each run with 25 photocells.', cost: 2 },
  { id: 'pptron', name: 'Rosenblatt remembered', desc: 'Start each run with the perceptron rule.', cost: 3, req: s => !!s.perk.phebb },
  { id: 'hidden', name: 'Hidden layer', desc: 'A second layer of units. Solves XOR.', cost: 15 },
];

export const K = {
  /** Drift labels fade after this many seconds */
  FADE: 15,
  /** a probe costs this many times the dataset's value */
  PROBE: 4,
  /** the Navy demonstration lasts this many seconds */
  SCENE: 40,
  /** Insight = floor(√(net earnings ÷ INS_DIV)) */
  INS_DIV: 7e4,
  /** each unspent Insight adds this much signal */
  INS_BONUS: 0.1,
  /** signal multiplier per solved problem */
  PROOF: 1.1,
  /** a mistake costs this many times a correct answer */
  LOSS: 1.5,
  /** the widest line earns up to 1 + MARGIN */
  MARGIN: 0.4,
  /** amplifier multiplier per level */
  GAIN: 1.25,
  /** patch panel photocell speed-up per level */
  PATCH: 1.6,
  /** break-even accuracy, from LOSS */
  EVEN: 0,
};
K.EVEN = K.LOSS / (1 + K.LOSS);

// ---------------------------------------------------------------------------------------------
// State

export const fresh = (): State => ({
  v: 5, seen: {}, signal: 0, life: 0, total: 0, insight: 0, perk: {}, run: 1, lv: { cell: 0, gain: 0, patch: 0 }, has: {}, solved: {},
  streak: 0, w: [1, 0.3, 0], ds: 'and', scene: null, winter: false, t: 0, carry: 0, last: 0, ended: false, log: [],
});
/** a new run that keeps lifetime totals, Insight, perks and solved problems */
export function startRun(s: State): State {
  const k = fresh();
  Object.assign(k, { total: s.total, insight: s.insight, perk: s.perk, run: s.run + 1, ended: s.ended, solved: s.solved });
  if (k.perk.phebb) k.has.hebb = true;
  if (k.perk.pptron) k.has.ptron = true;
  if (k.perk.pcells) k.lv.cell = 25;
  return k;
}

export const rule = (s: State): Rule => (s.has.ptron ? 2 : s.has.hebb ? 1 : 0);
export const act = (s: State): number => (s.has.ptron ? 1 : 0);
/** the datasets the player can choose */
export const avail = (s: State): DatasetId[] =>
  LADDER.filter(k => k === 'and' || s.has[`p_${k as Exclude<LadderId, 'and'>}`])
    .concat((['noisy', 'xor'] as const).filter(d => s.has[d]));
export const cost = (s: State, u: Upgrade): number => (u.once ? u.base : u.base * u.rate ** s.lv[u.id]);
export const owned = (s: State, u: Upgrade): boolean => (u.once ? !!s.has[u.id] : false);
export const visible = (s: State, u: Upgrade): boolean => !owned(s, u) && (!u.req || u.req(s));
/** the line's answer for point p */
export const out = (w: Weights, p: Point): Label => (w[0] * p.x + w[1] * p.y + w[2] >= 0 ? 1 : -1);

export function accuracy(s: State): number {
  sync(s);
  const D = DATA[s.ds];
  let c = 0;
  for (const p of D) if (out(s.w, p) === p.t) c++;
  return c / D.length;
}
/** how close the line is to the widest margin: null on datasets without one; mult 1 with any mistake */
export function margin(s: State): { ratio: number; mult: number } | null {
  const b = BEST[s.ds];
  if (!b) return null;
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
/** signal per correct sample */
export const value = (s: State): number => {
  const g = margin(s);
  return DS[s.ds].val * K.GAIN ** s.lv.gain * K.PROOF ** proofs(s) * (g ? g.mult : 1) * (1 + K.INS_BONUS * s.insight);
};
/** photocell samples per second */
export const rate = (s: State): number => s.lv.cell * K.PATCH ** s.lv.patch;

export function learn(s: State, p: Point): void {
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
   Every sample also extends or breaks the streak that proves a problem solved. */

/** hidden labels: while you are the learning rule on an unsolved problem, you only see labels of samples that were fired or probed */
export const hiddenMode = (s: State): boolean => !!DS[s.ds].hidden && rule(s) === 0 && !s.solved[s.ds];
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
    Fire (manual) reveals a label or counts toward the streak. Returns the signal change before clamping. */
export function fire(s: State, n: number, rnd: () => number, manual = false): number {
  if (n <= 0) return 0;
  sync(s);
  const D = DATA[s.ds], m = Math.min(n, 400), v = value(s), hid = manual && hiddenMode(s);
  let c = 0, idx = -1;
  for (let i = 0; i < m; i++) {
    idx = Math.floor(rnd() * D.length);
    const p = D[idx]!;
    if (hid) reveal(s, idx);
    const ok = out(s.w, p) === p.t;
    if (ok) c++;
    if (manual) s.streak = ok ? s.streak + 1 : 0;
    learn(s, p);
  }
  /* Insight counts the net change in signal from firing, so losses cancel lucky streaks and idling at zero earns nothing */
  const g = (c - K.LOSS * (m - c)) * (n / m) * v, b = s.signal;
  s.signal = Math.max(0, b + g);
  const d = s.signal - b;
  s.life += d;
  if (d > 0) s.total += d;
  s.last = idx;
  return g;
}
/** marks the current problem solved once the streak is long enough */
export function checkSolve(s: State): boolean {
  const d = DS[s.ds];
  if (!d.need || s.solved[s.ds] || s.streak < d.need) return false;
  s.solved[s.ds] = true;
  s.streak = 0;
  return true;
}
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
  if (s.signal < c) return false;
  s.signal -= c;
  if (u.once) {
    s.has[u.id] = true;
    if (u.ds) choose(s, u.ds);
    if (u.id === 'xor') s.scene = { t: 0, start: s.signal, beat: 0 };
  } else s.lv[u.id]++;
  return true;
}
export function buyPerk(s: State, id: PerkId): boolean {
  const p = PERK.find(x => x.id === id);
  if (!p || s.perk[id] || (p.req && !p.req(s)) || s.insight < p.cost) return false;
  s.insight -= p.cost;
  s.perk[id] = true;
  if (id === 'phebb') s.has.hebb = true;
  if (id === 'pptron') s.has.ptron = true;
  if (id === 'pcells') s.lv.cell = Math.max(s.lv.cell, 25);
  return true;
}
export const insightGain = (s: State): number => Math.floor(Math.sqrt(Math.max(0, s.life) / K.INS_DIV));

/** advances game time by dt: photocells fire, problems may be solved, the demonstration plays */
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
      s.winter = true;
      ev.push('wall');
    }
  }
  return ev;
}
/** the AI Winter: a new run with this run's Insight banked; null before the demonstration */
export function winter(s: State): State | null {
  if (!s.winter) return null;
  return startRun({ ...s, insight: s.insight + insightGain(s) });
}
/** offline progress: photocells earn at current accuracy, nothing learns, nothing during the scene */
export function offline(s: State, sec: number): number {
  if (s.scene) return 0;
  const a = accuracy(s), g = rate(s) * (a - K.LOSS * (1 - a)) * value(s) * sec;
  if (g <= 0) return 0;
  s.signal += g;
  s.life += g;
  s.total += g;
  return g;
}
