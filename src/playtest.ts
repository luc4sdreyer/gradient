/* Playtest jumps: the state a player would typically have at each stage. Pure, like core.ts,
   so the unit tests can check every preset against the rules and the pacing bot.
   SNAP holds photocell, amplifier and patch panel levels in the lab; regenerate it with
   `pnpm pace --snap` after any economy change. The winter stages follow the bot's purchase order:
   it spends Insight as soon as it can, so each stage holds none, except the last, which holds
   exactly the price of backpropagation so you can buy it and watch. */
import * as C from './core.ts';
import type { DatasetId, ProblemUpgradeId, State } from './core.ts';

export const ORDER = ['and', 'or', 'nand', 'cloud', 'gap', 'drift', 'hebb', 'ptron', 'noisy', 'demo', 'after', 'winter', 'island', 'ell', 'backprop'] as const;
export type Stage = (typeof ORDER)[number];
type Levels = [cell: number, gain: number, patch: number];

export const SNAP: Partial<Record<Stage, Levels>> = {or:[1,0,0],nand:[7,0,0],cloud:[17,1,0],gap:[26,1,0],drift:[35,2,0],hebb:[41,2,0],ptron:[43,3,0],noisy:[48,3,0],demo:[60,4,1],after:[60,4,1]};
export const SIG: Partial<Record<Stage, number>> = { or: 200, nand: 500, cloud: 1300, gap: 3000, drift: 7000, hebb: 1.7e4, ptron: 4e4, noisy: 2e5, demo: 5e5 };

/** the fields of the current state that a jump keeps */
export type Carried = Pick<State, 'log' | 'run'>;

/** a fresh state at stage st, keeping the log and run of the current state */
export function jumpState(st: Stage, from: Carried): State {
  const k = C.fresh(), oi = ORDER.indexOf(st), li = Math.min(oi, 6);
  Object.assign(k, { log: from.log, run: from.run });
  C.LADDER.forEach((d, i) => {
    if (i < li) k.solved[d] = true;
    if (i > 0 && i <= Math.min(li, 5)) k.has[`p_${d}` as ProblemUpgradeId] = true;
  });
  if (oi >= 6) k.has.hebb = true;
  if (oi >= 7) k.has.ptron = true;
  if (oi >= 8) k.has.noisy = true;
  const lv = SNAP[st] ?? (oi >= 10 ? SNAP.after : undefined);
  if (lv) [k.lv.cell, k.lv.gain, k.lv.patch] = lv;
  k.signal = SIG[st] ?? 0;
  k.ds = oi < 6 ? (st as DatasetId) : oi === 6 ? 'drift' : oi === 7 ? 'gap' : 'noisy';
  if (oi >= 10) {
    // after the demonstration: Act 1 is complete
    k.has.xor = true;
    k.wall = true;
    k.t = k.wallAt = 40 * 60 + 21;
    k.ds = 'xor';
  }
  if (oi >= 11) {
    C.enterWinter(k);
  }
  if (oi >= 12) {
    k.solved.xor = true;
    k.has.p_island = true;
    k.ds = 'island';
  }
  if (oi >= 13) {
    k.solved.island = true;
    Object.assign(k.has, { r_linn: true, p_ell: true });
    k.ds = 'ell';
  }
  if (oi >= 14) {
    k.solved.ell = true;
    k.has.r_werbos = true;
    k.ds = 'xor';
    k.insight = C.UP.find(u => u.id === 'r_rumel')!.base;
  }
  return k;
}
