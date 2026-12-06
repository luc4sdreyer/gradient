// The learner bot: plays the game core the way an attentive player would, for pacing.
// Ported step for step from the prototype's sim4.js, so its timings match the tuned numbers.
//
// It sees only revealed labels, fits a max-margin line to them made 30% imperfect, probes the
// unknown point nearest its line when it can afford to, fires 3 times a second and buys greedily.
// It learns faster than a person: treat its times as a lower bound.
//
// Everything is seeded (datasets and the bot's rng), so a run is fully deterministic.

import type * as Core from '../src/core.ts';
import type { LevelId, State, Weights } from '../src/core.ts';

type CoreModule = typeof Core;
type Levels = Record<LevelId, number>;

export interface BotRun {
  /** milestone → game seconds, in the order reached */
  marks: Record<string, number>;
  /** probes bought per dataset */
  probes: Record<string, number>;
  /** upgrade levels at each one-time purchase */
  snap: Record<string, Levels>;
  levels: Levels;
  life: number;
  insightGain: number;
  winter: boolean;
  state: State;
}

const CPS = 3; // manual fires per second
const READ = 8; // seconds spent reading a new problem before acting
const DT = 0.1; // simulation step, seconds
const MAX_STEPS = 60 * 600; // one hour of game time
const FARM = 180; // seconds farming after the winter unlocks, before entering it

/** Plays one run from state `s` with core `C`. Returns milestones (game seconds) and end state. */
export function runBot(C: CoreModule, s: State): BotRun {
  const rnd = C.rng(4242);
  const marks: Record<string, number> = {}, probes: Record<string, number> = {}, snap: Record<string, Levels> = {};
  let ca = 0, since = 0, cur: string | null = null, fitT = 0, probeT = 0;

  const fit = (): Weights | null => {
    const D = C.DATA[s.ds], P = D.filter((p, i) => C.known(s, i));
    if (!P.some(p => p.t > 0) || !P.some(p => p.t < 0)) return null;
    const b = C.best(P);
    if (b.m <= 0) return null;
    return [b.w[0], b.w[1], b.w[2] + 0.3 * b.m];
  };
  const nearestUnknown = (): number => {
    const D = C.DATA[s.ds], n = Math.hypot(s.w[0], s.w[1]) || 1;
    let bi = -1, bd = 0.2;
    D.forEach((p, i) => {
      if (C.known(s, i)) return;
      const d = Math.abs(s.w[0] * p.x + s.w[1] * p.y + s.w[2]) / n;
      if (d < bd) { bd = d; bi = i; }
    });
    return bi;
  };

  for (let step = 0; step < MAX_STEPS; step++) {
    if (s.ds !== cur) { cur = s.ds; since = 0; }
    since += DT;

    // manual fire
    ca += CPS * DT;
    const k = Math.floor(ca);
    ca -= k;
    for (let j = 0; j < k; j++) {
      if (s.scene) break;
      C.fire(s, 1, rnd, true);
      if (C.checkSolve(s)) marks['solve_' + s.ds] = s.t;
    }

    // be the learning rule: refit to what has been seen, probe near the line
    if (C.rule(s) === 0 && !s.solved[s.ds] && since > READ) {
      fitT += DT;
      probeT += DT;
      if (fitT >= 1.5) {
        fitT = 0;
        const w = fit();
        if (w) s.w = w;
      }
      if (C.hiddenMode(s) && probeT >= 0.6 && s.signal > 8 * C.probeCost(s)) {
        probeT = 0;
        const i = nearestUnknown();
        if (i >= 0 && C.probe(s, i)) probes[s.ds] = (probes[s.ds] || 0) + 1;
      }
    } else if (C.rule(s) === 0 && s.solved[s.ds] && C.BEST[s.ds]) {
      const b = C.BEST[s.ds]!;
      s.w = [b.w[0], b.w[1], b.w[2] + 0.3 * b.m];
    }

    const ds0 = s.ds, ev = C.tick(s, DT, rnd);
    if (ev.includes('solved')) marks['solve_' + ds0] = s.t;
    if (ev.includes('wall')) marks.wall = s.t;

    // choose a dataset: the next unsolved problem, else the best-paying one
    const av = C.avail(s), unsolved = av.find(d => C.DS[d].need && !s.solved[d]);
    if (C.rule(s) === 0) {
      if (unsolved) C.choose(s, unsolved);
      else {
        const b = av.filter(d => d !== 'drift').pop();
        if (b && b !== s.ds) C.choose(s, b);
      }
    } else {
      const pick = s.has.noisy ? 'noisy' : av.filter(d => C.LADDER.includes(d)).pop();
      if (pick && pick !== s.ds) C.choose(s, pick);
    }

    // buy: the cheapest one-time unlock when affordable, else cheap repeatables
    // (the demonstration waits 4 minutes after Noisy blobs, as a player would farm it first)
    const vis = C.UP.filter(u => C.visible(s, u) && !(u.id === 'xor' && s.t - marks.noisy! < 240));
    const once = vis.filter(u => u.once).sort((a, b) => a.base - b.base)[0];
    for (let g = 0; g < 50; g++) {
      if (once && s.signal >= C.cost(s, once)) {
        C.buy(s, once.id);
        marks[once.id] = s.t;
        snap[once.id] ??= { cell: s.lv.cell, gain: s.lv.gain, patch: s.lv.patch };
        break;
      }
      const rep = vis.filter(u => !u.once).sort((a, b) => C.cost(s, a) - C.cost(s, b))[0];
      if (!rep) break;
      const c = C.cost(s, rep);
      if (s.signal >= c && (!once || c < 0.35 * C.cost(s, once))) C.buy(s, rep.id);
      else break;
    }

    if (s.winter && !marks.wall) marks.wall = s.t;
    if (s.winter && s.t - marks.wall! >= FARM) { marks.reset = s.t; break; }
  }

  return {
    marks: Object.fromEntries(Object.entries(marks).sort((a, b) => a[1] - b[1])),
    probes,
    snap,
    levels: { ...s.lv },
    life: s.life,
    insightGain: C.insightGain(s),
    winter: !!s.winter,
    state: s,
  };
}

const NAMES: Record<string, string> = {
  solve_and: 'AND solved', solve_or: 'OR solved', solve_nand: 'NAND solved',
  solve_cloud: 'Cloud solved', solve_gap: 'Narrow gap solved', solve_drift: 'Drift solved',
  p_or: 'OR bought', p_nand: 'NAND bought', p_cloud: 'Cloud bought',
  p_gap: 'Narrow gap bought', p_drift: 'Drift bought',
  hebb: 'Hebbian rule', ptron: 'Perceptron (Act 1)', noisy: 'Noisy blobs',
  xor: 'Navy demonstration starts', wall: 'Winter unlocked', reset: 'Winter entered',
};
export const milestoneName = (k: string): string => NAMES[k] ?? k;
export const clock = (t: number): string => {
  const r = Math.round(t);
  return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`;
};

/** The pacing summary that the golden test pins: milestones rounded to whole seconds. */
export interface PaceSummary {
  milestones: Record<string, number>;
  probes: Record<string, number>;
  levels: Levels;
  insightGain: number;
}
export function summary(r: BotRun): PaceSummary {
  return {
    milestones: Object.fromEntries(Object.entries(r.marks).map(([k, v]) => [k, Math.round(v)])),
    probes: r.probes,
    levels: r.levels,
    insightGain: r.insightGain,
  };
}
