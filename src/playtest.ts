/* Playtest jumps: the state a player would typically have at each stage. Pure, like core.ts,
   so the unit tests can check every preset against the rules and the pacing bot.
   SNAP holds photocell, amplifier and patch panel levels; regenerate it with `pnpm pace --snap`
   after any economy change. */
import * as C from './core.ts';
import type { DatasetId, ProblemUpgradeId, State } from './core.ts';

export const ORDER = ['and', 'or', 'nand', 'cloud', 'gap', 'drift', 'hebb', 'ptron', 'noisy', 'demo', 'winter'] as const;
export type Stage = (typeof ORDER)[number];
type Levels = [cell: number, gain: number, patch: number];

export const SNAP: Partial<Record<Stage, Levels>> = {or:[6,0,0],nand:[15,1,0],cloud:[23,2,0],gap:[30,3,0],drift:[35,4,0],hebb:[40,5,0],ptron:[41,5,0],noisy:[45,5,1],demo:[55,7,2],winter:[59,7,3]};
export const SIG: Record<Stage, number> = { and: 0, or: 60, nand: 250, cloud: 900, gap: 3000, drift: 9000, hebb: 2e4, ptron: 6e4, noisy: 3e5, demo: 8e5, winter: 0 };

/** the fields of the current state that a jump keeps */
export type Carried = Pick<State, 'log' | 'run' | 'perk' | 'insight' | 'total'>;

/** a fresh state at stage st, keeping the run-spanning fields of the current state */
export function jumpState(st: Stage, from: Carried): State {
  const k = C.fresh(), oi = ORDER.indexOf(st), li = Math.min(oi, 6);
  Object.assign(k, { log: from.log, run: from.run, perk: from.perk, insight: from.insight, total: from.total });
  C.LADDER.forEach((d, i) => {
    if (i < li) k.solved[d] = true;
    if (i > 0 && i <= Math.min(li, 5)) k.has[`p_${d}` as ProblemUpgradeId] = true;
  });
  if (oi >= 6) k.has.hebb = true;
  if (oi >= 7) k.has.ptron = true;
  if (oi >= 8) k.has.noisy = true;
  const lv = SNAP[st];
  if (lv) [k.lv.cell, k.lv.gain, k.lv.patch] = lv;
  k.signal = SIG[st];
  k.ds = oi < 6 ? (st as DatasetId) : oi === 6 ? 'drift' : oi === 7 ? 'gap' : 'noisy';
  if (st === 'winter') {
    k.has.xor = true;
    k.winter = true;
    k.life = 49 * C.K.INS_DIV;
    k.ds = 'xor';
  }
  return k;
}
