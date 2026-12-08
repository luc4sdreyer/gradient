/* Playtest jumps: the state a player would typically have at each stage. Pure, like core.ts,
   so the unit tests can check every preset against the rules and the pacing bot.
   SNAP holds photocell, amplifier and patch panel levels in the lab, and how many of its one-time
   multipliers (LAB_TECH, which the bot buys in order) are owned; SIG is half a minute of the lab's
   income at that stage. Regenerate both with
   `pnpm pace --snap` after any economy change. Act 1's chapter stages start where the bot is at
   that point: The rival rule with Widrow–Hoff just bought, The promise with Review 5 just passed.
   The winter stages follow the bot's purchase order: it spends Insight as soon as it can, so each
   stage holds none, except the last, which holds exactly the price of backpropagation so you can
   buy it and watch. Each holds the bot's undergraduates, night shifts and random units at that point. The spring stages start just after buying each problem, with XOR learned and
   the earlier problems proved the way the bot proves them, and the bot's workstations, data,
   graduate students and research. */
import * as C from './core.ts';
import type { DatasetId, LevelId, OnceId, ProblemUpgradeId, SpringId, State, WinterId } from './core.ts';

export const ORDER = ['and', 'or', 'nand', 'cloud', 'gap', 'drift', 'hebb', 'ptron', 'noisy', 'rival', 'promise', 'demo', 'after', 'winter', 'island', 'ell', 'stripes', 'twin', 'backprop', 'spring', 'rings', 'moons', 'spiral', 'checker'] as const;
export type Stage = (typeof ORDER)[number];
type Levels = [cell: number, gain: number, patch: number, techs: number];

export const SNAP: Partial<Record<Stage, Levels>> = {or:[101,3,0,1],nand:[151,4,0,2],cloud:[207,6,0,3],gap:[253,7,0,4],drift:[299,8,0,5],hebb:[326,9,0,5],ptron:[351,10,0,6],noisy:[431,12,2,8],rival:[507,14,4,9],promise:[625,18,8,11],demo:[707,20,10,11],after:[707,20,10,11]};
export const SIG: Partial<Record<Stage, number>> = { or: 3e5, nand: 1e7, cloud: 9e8, gap: 3e10, drift: 1e12, hebb: 5e12, ptron: 5e13, noisy: 7e16, rival: 7e18, promise: 3e23, demo: 7e25 };

/** the fields of the current state that a jump keeps */
export type Carried = Pick<State, 'log' | 'run'>;

/** a fresh state at stage st, keeping the log and run of the current state */
export function jumpState(st: Stage, from: Carried): State {
  const k = C.fresh(), oi = ORDER.indexOf(st), at = (s: Stage) => oi >= ORDER.indexOf(s), li = Math.min(oi, 6);
  Object.assign(k, { log: from.log, run: from.run });
  C.LADDER.forEach((d, i) => {
    if (i < li) k.solved[d] = true;
    if (i > 0 && i <= Math.min(li, 5)) k.has[`p_${d}` as ProblemUpgradeId] = true;
  });
  if (at('hebb')) k.has.hebb = true;
  if (at('ptron')) k.has.ptron = true;
  if (at('noisy')) Object.assign(k, { reviews: 1, hype: 1 }, { has: { ...k.has, noisy: true } });
  const lv = SNAP[st] ?? (at('after') ? SNAP.after : undefined);
  if (lv) {
    [k.lv.cell, k.lv.gain, k.lv.patch] = lv;
    for (const x of C.LAB_TECH.slice(0, lv[3])) k.has[x[0]] = true;
  }
  k.signal = SIG[st] ?? 0;
  k.ds = oi < 6 ? (st as DatasetId) : st === 'hebb' ? 'drift' : st === 'ptron' ? 'gap' : 'noisy';
  if (at('rival')) Object.assign(k, { reviews: 2, hype: 2, lms: true }, { has: { ...k.has, lms: true } });
  if (at('promise')) {
    Object.assign(k, { reviews: 5, hype: 5, eta: 0.003, ds: 'radar' }, { has: { ...k.has, hydro: true, radar: true } });
  }
  if (at('demo')) {
    for (const [id] of C.PRESS) k.has[id] = true;
    k.reviews = C.REVIEWS.length;
    k.hype = C.REVIEWS.reduce((n, r) => n + r.hype, 0) + C.PRESS.reduce((n, p) => n + p[2], 0);
  }
  if (at('after')) {
    // after the demonstration: Act 1 is complete
    k.has.xor = true;
    k.wall = true;
    k.hype = 0;
    k.t = k.wallAt = 72 * 60 + 28;
    k.ds = 'xor';
  }
  if (at('winter')) C.enterWinter(k);
  /** each later winter stage: the problem before it, solved, with the random units the bot left it
      with; undergraduates and night shifts; and the upgrades the bot bought on the way */
  const WINTERED: [Exclude<WinterId, 'xor'> | 'backprop', WinterId, number, Partial<Record<LevelId, number>>, OnceId[]][] = [
    ['island', 'xor', 18, { ug: 28, night: 2 }, []],
    ['ell', 'island', 34, { ug: 66, night: 4 }, ['r_linn']],
    ['stripes', 'ell', 40, { ug: 156, night: 9 }, ['r_werbos', 'c_dram', 'w_ta', 'c_4004']],
    ['twin', 'stripes', 40, { ug: 221, night: 13 }, ['c_altair', 'r_hop']],
    ['backprop', 'twin', 40, { ug: 289, night: 17 }, ['c_vax', 'r_boltz']],
  ];
  WINTERED.forEach(([st, prev, units, lv, has]) => {
    if (!at(st)) return;
    k.solved[prev] = true;
    k.ds = prev;
    k.insight = Infinity;
    while ((C.net(k)?.h.length ?? units) < units) C.buy(k, 'unit');
    k.insight = 0;
    for (const id of has) k.has[id] = true;
    Object.assign(k.lv, lv);
    if (st !== 'backprop') {
      k.has[`p_${st}`] = true;
      k.ds = st;
    }
  });
  if (at('backprop')) {
    k.ds = 'xor';
    k.insight = C.UP.find(u => u.id === 'r_rumel')!.base;
  }
  if (at('spring')) {
    // backprop bought, and XOR learned on screen
    C.buy(k, 'r_rumel');
    const n = C.net(k)!;
    while (C.accuracy(k) < C.K.LEARNED && n.epochs < 5000) C.trainEpoch(n, C.trainSet(k, 'xor'), C.lrOf(n));
    k.thawed = true;
    k.insight = 0;
  }
  /** each spring stage: the problems proved before it (units, as the bot proves them), levels,
      graduate students ever enrolled, and the research the bot has bought by then. Every student
      in the lab has been enrolled long enough to graduate. */
  const SPRUNG: [Exclude<SpringId, 'xor'>, number, Partial<Record<LevelId, number>>, number, OnceId[]][] = [
    ['rings', 2, { ws: 1, data: 0, gs: 29, pd: 0 }, 29, []],
    ['moons', 4, { ws: 8, data: 0, gs: 139, pd: 0 }, 139, ['t_mom', 'c_nips', 't_stop']],
    ['spiral', 3, { ws: 16, data: 1, gs: 1, pd: 174 }, 279, ['t_obd', 'alumni', 'r_deep']],
    ['checker', 12, { ws: 21, data: 2, gs: 2, pd: 209 }, 350, ['t_batch', 'c_jnl']],
  ];
  SPRUNG.forEach(([d, units, lv, hired, has], i) => {
    if (!at(d)) return;
    k.hired = hired;
    k.enrolled = Array.from({ length: lv.gs ?? 0 }, () => k.t - C.K.GRAD);
    const prev = C.SPRING_LADDER[i]!;
    k.proved[prev] = units;
    k.has[`p_${d}`] = true;
    for (const id of has) k.has[id] = true;
    Object.assign(k.lv, lv);
    k.ds = d;
  });
  return k;
}
