/* Playtest jumps: the state a player would typically have at each stage. Pure, like core.ts,
   so the unit tests can check every preset against the rules and the pacing bot.
   SNAP holds photocell, amplifier and patch panel levels in the lab; regenerate it with
   `pnpm pace --snap` after any economy change. Act 1's chapter stages start where the bot is at
   that point: The rival rule with Widrow–Hoff just bought, The promise with Review 5 just passed.
   The winter stages follow the bot's purchase order: it spends Insight as soon as it can, so each
   stage holds none, except the last, which holds exactly the price of backpropagation so you can
   buy it and watch. The spring stages start just after buying each problem, with XOR learned and
   the earlier problems proved the way the bot proves them, and the bot's workstations, data,
   graduate students and research. */
import * as C from './core.ts';
import type { DatasetId, LevelId, OnceId, ProblemUpgradeId, SpringId, State } from './core.ts';

export const ORDER = ['and', 'or', 'nand', 'cloud', 'gap', 'drift', 'hebb', 'ptron', 'noisy', 'rival', 'promise', 'demo', 'after', 'winter', 'island', 'ell', 'stripes', 'twin', 'backprop', 'spring', 'rings', 'moons', 'spiral', 'checker'] as const;
export type Stage = (typeof ORDER)[number];
type Levels = [cell: number, gain: number, patch: number];

export const SNAP: Partial<Record<Stage, Levels>> = {or:[1,0,0],nand:[5,0,0],cloud:[15,1,0],gap:[26,1,0],drift:[35,2,0],hebb:[41,2,0],ptron:[43,3,0],noisy:[55,3,1],rival:[72,5,2],promise:[93,6,4],demo:[116,8,5],after:[116,8,5]};
export const SIG: Partial<Record<Stage, number>> = { or: 160, nand: 450, cloud: 1300, gap: 3000, drift: 7000, hebb: 1.7e4, ptron: 4e4, noisy: 2e5, rival: 3e5, promise: 1e6, demo: 5e6 };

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
  if (lv) [k.lv.cell, k.lv.gain, k.lv.patch] = lv;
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
  if (at('island')) {
    k.solved.xor = true;
    k.has.p_island = true;
    k.ds = 'island';
  }
  if (at('ell')) {
    k.solved.island = true;
    Object.assign(k.has, { r_linn: true, p_ell: true });
    k.ds = 'ell';
  }
  if (at('stripes')) {
    k.solved.ell = true;
    Object.assign(k.has, { r_werbos: true, c_dram: true, c_4004: true, p_stripes: true });
    k.lv.ug = 5;
    k.ds = 'stripes';
  }
  if (at('twin')) {
    k.solved.stripes = true;
    Object.assign(k.has, { c_altair: true, p_twin: true });
    k.lv.ug = 15;
    k.ds = 'twin';
  }
  if (at('backprop')) {
    Object.assign(k.solved, { ell: true, stripes: true, twin: true });
    Object.assign(k.has, { r_werbos: true, p_stripes: true, p_twin: true });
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
  /** each spring stage: the problems proved before it (units, as the bot proves them), levels, and
      the research the bot has bought by then */
  const SPRUNG: [Exclude<SpringId, 'xor'>, number, Partial<Record<LevelId, number>>, OnceId[]][] = [
    ['rings', 2, { ws: 1, data: 0, gs: 29, pd: 0 }, []],
    ['moons', 4, { ws: 8, data: 0, gs: 139, pd: 0 }, ['t_mom', 'c_nips', 't_stop']],
    ['spiral', 3, { ws: 14, data: 1, gs: 245, pd: 129 }, ['t_obd', 'alumni', 'r_deep']],
    ['checker', 12, { ws: 19, data: 2, gs: 315, pd: 200 }, ['t_batch', 'c_jnl']],
  ];
  SPRUNG.forEach(([d, units, lv, has], i) => {
    if (!at(d)) return;
    const prev = C.SPRING_LADDER[i]!;
    k.proved[prev] = units;
    k.has[`p_${d}`] = true;
    for (const id of has) k.has[id] = true;
    Object.assign(k.lv, lv);
    k.ds = d;
  });
  return k;
}
