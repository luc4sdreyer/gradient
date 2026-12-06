// The learner bot: plays the game core the way an attentive player would, for pacing.
// Ported step for step from the prototype's sim4.js, so its timings match the tuned numbers.
//
// In the lab it sees only revealed labels, fits a max-margin line to them made 30% imperfect,
// probes the unknown point nearest its line when it can afford to, fires 3 times a second and
// buys greedily. In Act 1 it works on the open Navy review's dataset (otherwise the best-paying
// one), uses the perceptron on clean data and Widrow–Hoff on overlapping data, and tunes the
// learning rate by trying the neighbouring settings and keeping the best. In the winter it spends THINK seconds on each new problem, then wires the
// known solution and fires; it enters the winter shortly after Act 1 ends. In the spring it reads
// each problem, then builds a network it knows works (PLAN), with the learning rate that suits the
// techniques owned; draws new starting weights if a proof
// hasn't come within STUCK seconds, and stops when Checkerboard is proved, the end of the
// prototype. It learns faster than a person: treat its times as a lower bound.
//
// The novice profile plays the same way, slower and less precisely: 2 Fires a second, half a
// minute reading each problem, a refit every 6 s with the line well off centre, fewer probes,
// and a learning rate that starts far too high and is tuned slowly. It stands in for a first-time player; the golden test pins the default profile only.
//
// Everything is seeded (datasets and the bot's rng), so a run is fully deterministic.

import type * as Core from '../src/core.ts';
import type { Combiner, LevelId, SpringId, State, Weights, WinterId } from '../src/core.ts';

type CoreModule = typeof Core;
/** the lab's levels, which the Jump to presets copy */
type Levels = Record<'cell' | 'gain' | 'patch', number>;

export interface BotRun {
  /** milestone → game seconds, in the order reached */
  marks: Record<string, number>;
  /** game seconds of each missed review deadline */
  misses: number[];
  /** probes bought per dataset */
  probes: Record<string, number>;
  /** upgrade levels at each one-time purchase */
  snap: Record<string, Levels>;
  levels: Record<LevelId, number>;
  /** Insight held right after each winter purchase */
  insightAt: Record<string, number>;
  life: number;
  thawed: boolean;
  /** the spring's last problem was proved: the prototype is finished */
  finished: boolean;
  /** game seconds of every purchase in the spring */
  buys: number[];
  /** spring levels when each spring problem was bought, for the Jump to presets */
  springAt: Record<string, Record<LevelId, number>>;
  state: State;
}

/** how a bot player plays */
export interface Profile {
  /** manual fires per second */
  cps: number;
  /** seconds spent reading a new problem before acting */
  read: number;
  /** seconds between refits of the line to the labels seen */
  refit: number;
  /** how far the line sits off the max-margin centre, as a fraction of the margin */
  slack: number;
  /** seconds between probes */
  probe: number;
  /** seconds spent trying each learning rate, and the index in ETAS it starts from */
  tune: number;
  eta0: number;
}
export const PROFILES = {
  attentive: { cps: 3, read: 8, refit: 1.5, slack: 0.3, probe: 0.6, tune: 12, eta0: 4 },
  novice: { cps: 2, read: 30, refit: 6, slack: 0.7, probe: 3, tune: 30, eta0: 6 },
} as const satisfies Record<string, Profile>;
/** the learning rates the bot tries, a factor of about 3 apart */
const ETAS = [0.0003, 0.001, 0.003, 0.01, 0.03, 0.1, 0.3, 1];
const DT = 0.1; // simulation step, seconds
const MAX_STEPS = 180 * 600; // three hours of game time
const CARD = 15; // seconds reading the Act 1 card before entering the winter
const THINK = 45; // seconds working out how to wire each winter problem, or design each spring network
const STUCK = 150; // seconds without a proof before the bot draws new starting weights
/** the network the bot builds for each spring problem: units in each layer and the learning rate,
    which moves with the techniques bought: plain, with momentum, with online updates, with both */
export const PLAN: Record<SpringId, { h1: number; h2: number; lr: number; mom: number; batch: number; both: number }> = {
  xor: { h1: 2, h2: 0, lr: 1, mom: 1, batch: 1, both: 0.3 },
  rings: { h1: 4, h2: 0, lr: 1, mom: 1, batch: 1, both: 0.3 },
  moons: { h1: 3, h2: 0, lr: 1, mom: 1, batch: 1, both: 0.3 },
  spiral: { h1: 6, h2: 6, lr: 1, mom: 1, batch: 0.3, both: 0.1 },
  checker: { h1: 4, h2: 4, lr: 3, mom: 0.3, batch: 1, both: 0.1 },
};
/** the learning rate the bot sets for a plan, given the techniques owned */
export const planLr = (s: State, d: SpringId): number => {
  const p = PLAN[d];
  return s.has.t_mom && s.has.t_batch ? p.both : s.has.t_mom ? p.mom : s.has.t_batch ? p.batch : p.lr;
};

/** a hand-wiring that solves each winter problem (the unit tests check these too) */
export const wiring = (C: CoreModule): Record<WinterId, { h: Weights[]; comb: Combiner }> => ({
  // a band along the diagonal: red between two lines (99.3%: the blobs overlap by one point)
  xor: { h: [[Math.cos(2.356), Math.sin(2.356), 0.45], [Math.cos(5.341), Math.sin(5.341), 0.4]], comb: 'and' },
  // the triangle's three sides, red inside: −n·p + n·c + r ≥ 0
  island: { h: C.ISLAND.normals.map((n): Weights => [-n[0], -n[1], C.ISLAND.r + n[0] * C.ISLAND.c[0] + n[1] * C.ISLAND.c[1]]), comb: 'and' },
  // the two half-planes, red on either
  ell: { h: C.ELL.lines.map((w): Weights => [...w]), comb: 'or' },
});

/** Plays one run from state `s` with core `C`. Returns milestones (game seconds) and end state. */
export function runBot(C: CoreModule, s: State, play: Profile = PROFILES.attentive): BotRun {
  const rnd = C.rng(4242);
  const marks: Record<string, number> = {}, probes: Record<string, number> = {}, snap: Record<string, Levels> = {};
  const insightAt: Record<string, number> = {}, WIRING = wiring(C);
  let ca = 0, since = 0, cur: string | null = null, fitT = 0, probeT = 0, stuck = 0, finished = false;
  const buys: number[] = [], springAt: Record<string, Record<LevelId, number>> = {};
  const misses: number[] = [];
  /* tuning the dial, per dataset: the rate being tried, the average accuracy seen at each rate tried,
     and the accuracy summed over the current trial; settled once neither neighbour of the best is better */
  const tuning: Partial<Record<string, { i: number; score: Record<number, number>; sum: number; n: number; t: number; done: boolean }>> = {};
  const tuneDial = () => {
    const k = (tuning[s.ds] ??= { i: play.eta0, score: {}, sum: 0, n: 0, t: 0, done: false });
    C.setEta(s, ETAS[k.i]!);
    if (k.done) return;
    k.t += DT;
    if (k.t < 2) return; // let the line settle first
    k.sum += C.accuracy(s);
    k.n++;
    if (k.t < 2 + play.tune) return;
    k.score[k.i] = k.sum / k.n;
    k.sum = k.n = k.t = 0;
    const best = +Object.entries(k.score).sort((a, b) => b[1] - a[1])[0]![0];
    const next = [best - 1, best + 1].find(j => j >= 0 && j < ETAS.length && k.score[j] === undefined);
    if (next === undefined) {
      k.i = best;
      k.done = true;
    } else k.i = next;
  };

  const fit = (): Weights | null => {
    const D = C.DATA[s.ds], P = D.filter((p, i) => C.known(s, i));
    if (!P.some(p => p.t > 0) || !P.some(p => p.t < 0)) return null;
    const b = C.best(P);
    if (b.m <= 0) return null;
    return [b.w[0], b.w[1], b.w[2] + play.slack * b.m];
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
    ca += play.cps * DT;
    const k = Math.floor(ca);
    ca -= k;
    for (let j = 0; j < k; j++) {
      if (s.scene) break;
      C.fire(s, 1, rnd, true);
      if (C.checkSolve(s)) marks['solve_' + s.ds] = s.t;
    }

    // be the learning rule: refit to what has been seen, probe near the line; Drift's boundary
    // keeps turning, so keep chasing it after it is solved
    if (C.rule(s) === 0 && (!s.solved[s.ds] || s.ds === 'drift') && since > play.read) {
      fitT += DT;
      probeT += DT;
      if (fitT >= play.refit) {
        fitT = 0;
        const w = fit();
        if (w) s.w = w;
      }
      if (C.hiddenMode(s) && probeT >= play.probe && s.signal > 8 * C.probeCost(s)) {
        probeT = 0;
        const i = nearestUnknown();
        if (i >= 0 && C.probe(s, i)) probes[s.ds] = (probes[s.ds] || 0) + 1;
      }
    } else if (C.rule(s) === 0 && s.solved[s.ds] && C.BEST[s.ds]) {
      const b = C.BEST[s.ds]!;
      s.w = [b.w[0], b.w[1], b.w[2] + play.slack * b.m];
    }

    // the winter: think, then wire the known solution
    if (s.phase === 'winter' && since > THINK && C.isWinterId(s.ds)) {
      const n = C.net(s)!, wiring = WIRING[s.ds];
      if (n.comb !== wiring.comb || n.h[0]![2] !== wiring.h[0]![2]) {
        wiring.h.forEach((w, i) => C.setUnit(s, i, [...w]));
        C.setComb(s, wiring.comb);
      }
    }

    // the spring: read the problem, then build the planned network; redraw weights if stuck.
    // It knows the right learning rate already, so it has no use for the students' advice.
    if (s.phase === 'spring' && C.isSpringId(s.ds) && since > play.read + (s.ds === 'xor' ? 0 : THINK) && s.proved[s.ds] === undefined) {
      const n = C.net(s)!, p = PLAN[s.ds];
      if (n.h.length !== p.h1 || (n.h2?.length ?? 0) !== p.h2) {
        if (p.h2 && !s.has.r_deep) { /* wait for the research */ } else {
          C.setUnits(s, 1, p.h1);
          C.setUnits(s, 2, p.h2);
          stuck = 0;
        }
      }
      C.setLr(s, planLr(s, s.ds));
      // early stopping by hand, until the research does it: pause while the test points hold the
      // target, so a fast workstation can't overtrain the network during the proof
      C.setTrain(s, !s.thawed || C.testAccuracy(s) < C.SPRING[s.ds].target);
      stuck += DT;
      if (stuck > STUCK) {
        C.newWeights(s);
        stuck = 0;
      }
    }

    // Act 1: the perceptron for clean data, Widrow–Hoff with a tuned dial for overlapping data
    if (s.has.lms && s.phase === 'lab' && !s.scene) {
      const overlap = s.ds === 'noisy' || s.ds === 'hydro' || s.ds === 'radar';
      C.setRule(s, overlap);
      if (overlap) tuneDial();
    }

    const ds0 = s.ds, ev = C.tick(s, DT, rnd);
    if (ev.includes('solved')) marks['solve_' + ds0] = s.t;
    if (ev.includes('passed')) marks['rv' + s.reviews] = s.t;
    if (ev.includes('missed')) misses.push(s.t);
    if (ev.includes('wall')) marks.wall = s.t;
    if (ev.includes('thaw')) marks.thaw = s.t;
    if (ev.includes('proved')) {
      marks['proved_' + ds0] = s.t;
      stuck = 0;
      if (ds0 === 'checker') { finished = true; break; }
    }
    if (s.phase === 'lab' && s.wall && s.t - marks.wall! >= CARD && C.enterWinter(s)) marks.enter = s.t;

    // choose a dataset, as the chooser allows: none in Act 0; in Act 1 the open review's, else the best payer
    const av = C.avail(s);
    if (s.phase !== 'lab') {
      const pick = av.find(d => !C.done(s, d)) ?? av[av.length - 1];
      if (pick && pick !== s.ds && (s.phase === 'winter' || s.thawed)) C.choose(s, pick);
    } else if (!s.has.ptron) {
      // Act 0 has no chooser: buying a problem switches to it
    } else {
      // the open review's dataset, else the best payer for the rules owned
      const best = s.has.lms && s.has.radar ? 'radar' : s.has.lms && s.has.hydro ? 'hydro' : s.has.noisy ? 'noisy' : av.filter(d => C.LADDER.includes(d)).pop();
      const pick = s.review ? C.REVIEWS[s.review.i]!.ds : best;
      if (pick && pick !== s.ds) C.choose(s, pick);
    }

    // buy: the cheapest one-time unlock when affordable, else cheap repeatables
    const vis = C.UP.filter(u => C.visible(s, u));
    const once = vis.filter(u => u.once).sort((a, b) => a.base - b.base)[0];
    for (let g = 0; g < 50; g++) {
      if (once && s[once.cur] >= C.cost(s, once)) {
        C.buy(s, once.id);
        marks[once.id] = s.t;
        if (s.phase === 'spring') {
          buys.push(s.t);
          if (once.once && once.ds) springAt[once.id] = { ...s.lv };
        }
        snap[once.id] ??= { cell: s.lv.cell, gain: s.lv.gain, patch: s.lv.patch };
        if (once.cur === 'insight') insightAt[once.id] = s.insight;
        break;
      }
      const rep = vis.filter(u => !u.once).sort((a, b) => C.cost(s, a) - C.cost(s, b))[0];
      if (!rep) break;
      const c = C.cost(s, rep);
      if (s[rep.cur] >= c && (!once || c < 0.35 * C.cost(s, once))) {
        C.buy(s, rep.id);
        if (s.phase === 'spring') buys.push(s.t);
        if (rep.id === 'cell' && s.lv.cell === 1) marks.cell1 = s.t;
        // spring repeatables: every workstation and data level, students and postdocs at 1, 10, 25, 50, 100
        const lv = s.lv[rep.id];
        if (rep.id === 'ws' || rep.id === 'data' || ((rep.id === 'gs' || rep.id === 'pd') && [1, 10, 25, 50, 100, 200].includes(lv))) marks[rep.id + lv] ??= s.t;
      }
      else break;
    }

  }

  return {
    marks: Object.fromEntries(Object.entries(marks).sort((a, b) => a[1] - b[1])),
    misses,
    probes,
    snap,
    levels: { ...s.lv },
    insightAt,
    life: s.life,
    thawed: s.thawed,
    finished,
    buys,
    springAt,
    state: s,
  };
}

const NAMES: Record<string, string> = {
  solve_and: 'AND solved', cell1: 'First photocell', solve_or: 'OR solved', solve_nand: 'NAND solved',
  solve_cloud: 'Cloud solved', solve_gap: 'Narrow gap solved', solve_drift: 'Drift solved',
  p_or: 'OR bought', p_nand: 'NAND bought', p_cloud: 'Cloud bought',
  p_gap: 'Narrow gap bought', p_drift: 'Drift bought',
  hebb: 'Hebbian rule', ptron: 'Perceptron (Act 1)', noisy: 'Noisy blobs',
  rv1: 'Review 1 passed', rv2: 'Review 2 passed', rv3: 'Review 3 passed', rv4: 'Review 4 passed', rv5: 'Review 5 passed',
  rv6: 'Review 6 passed', rv7: 'Review 7 passed', rv8: 'Review 8 passed', rv9: 'Review 9 passed',
  lms: 'Widrow–Hoff rule', hydro: 'Hydrophone contacts', radar: 'Radar clutter',
  pr_open: 'Lab open day', pr_conf: 'Press conference', pr_journal: 'Journal article', pr_wire: 'Newspaper syndication',
  pr_nyt: 'The New York Times', pr_popsci: 'Popular science feature', pr_book: 'Principles of Neurodynamics',
  pr_congress: 'Congressional briefing',
  xor: 'Navy demonstration starts', wall: 'Act 1 complete', enter: 'Winter entered',
  solve_xor: 'XOR wired by hand', p_island: 'Island bought', solve_island: 'Island wired',
  r_linn: 'Linnainmaa (1970)', p_ell: 'L bought', solve_ell: 'L wired', r_werbos: 'Werbos (1974)',
  r_rumel: 'Backprop (1986)', thaw: 'Backprop learns XOR',
  proved_xor: 'XOR proved', ws1: 'Workstation 1', ws2: 'Workstation 2', ws3: 'Workstation 3', ws4: 'Workstation 4', ws5: 'Workstation 5', ws6: 'Workstation 6', ws7: 'Workstation 7', data1: 'More data 1', data2: 'More data 2', p_rings: 'Rings bought', proved_rings: 'Rings proved',
  p_moons: 'Two moons bought', proved_moons: 'Two moons proved', r_deep: 'Two hidden layers',
  p_spiral: 'Spiral bought', proved_spiral: 'Spiral proved', p_checker: 'Checkerboard bought', proved_checker: 'Checkerboard proved',
  gs1: 'Graduate student 1', gs10: 'Graduate students 10', gs25: 'Graduate students 25', gs50: 'Graduate students 50', gs100: 'Graduate students 100',
  pd1: 'Postdoc 1', pd10: 'Postdocs 10', pd25: 'Postdocs 25', pd50: 'Postdocs 50', pd100: 'Postdocs 100',
  ws8: 'Workstation 8', ws9: 'Workstation 9', ws10: 'Workstation 10', t_mom: 'Momentum (1986)', c_nips: 'NIPS (1987)',
  t_stop: 'Early stopping', t_obd: 'Optimal Brain Damage', t_batch: 'Online updates', alumni: 'Alumni network', gs200: 'Graduate students 200', c_jnl: 'Neural Computation (1989)',
};
export const milestoneName = (k: string): string => NAMES[k] ?? k;
export const clock = (t: number): string => {
  const r = Math.round(t);
  return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`;
};

/** The pacing summary that the golden test pins: milestones rounded to whole seconds. */
export interface PaceSummary {
  milestones: Record<string, number>;
  misses: number[];
  probes: Record<string, number>;
  levels: Record<LevelId, number>;
  insightAt: Record<string, number>;
}
export function summary(r: BotRun): PaceSummary {
  return {
    milestones: Object.fromEntries(Object.entries(r.marks).map(([k, v]) => [k, Math.round(v)])),
    misses: r.misses.map(Math.round),
    probes: r.probes,
    levels: r.levels,
    insightAt: Object.fromEntries(Object.entries(r.insightAt).map(([k, v]) => [k, Math.round(v)])),
  };
}
