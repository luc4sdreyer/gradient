// Screenshots of injected game states at laptop (1280, light) and phone (390, dark) sizes,
// written to shots/ for eyeballing a build. Ported from the prototype's shot2.py.
// Run with `pnpm shots`. Not a pixel-diff test: the web font makes pixels vary between machines.
import { test, SAVE_KEY } from './fixtures.ts';
import * as C from '../src/core.ts';
import type { State } from '../src/core.ts';

const ladderSolved = Object.fromEntries(C.LADDER.map(k => [k, true]));
const allBought = { hebb: true, ptron: true, noisy: true, xor: true, p_or: true, p_nand: true, p_cloud: true, p_gap: true, p_drift: true };

const STATES: Record<string, Partial<State> | null> = {
  a_fresh: null,
  b_gap: {
    signal: 900, lv: { cell: 14, gain: 2, patch: 0 },
    solved: { and: true, or: true, nand: true, cloud: true },
    has: { p_or: true, p_nand: true, p_cloud: true, p_gap: true },
    streak: 37, ds: 'gap', w: [0.42, -0.92, 0.17],
    log: ['Cloud solved: all 140 samples right. Next: Narrow gap.'],
  },
  c_xor: {
    life: 3e6, lv: { cell: 59, gain: 7, patch: 5 }, has: allBought, solved: ladderSolved,
    ds: 'xor', w: [0.06, 0.05, 0.02], scene: { t: 22, start: 900000, beat: 2 }, signal: 400000,
    log: ['XOR. Matching corners are red, opposite corners blue.'],
  },
  d_after: {
    signal: 0, life: 3.1e6, lv: { cell: 59, gain: 7, patch: 3 }, has: allBought, solved: ladderSolved,
    ds: 'xor', w: [0.06, 0.05, 0.02], winter: true, log: ['Signal is gone, and confidence with it.'],
  },
};
const VIEWS = [
  { width: 1280, height: 860, theme: 'light', fullPage: false },
  { width: 390, height: 844, theme: 'dark', fullPage: true },
];

for (const [name, patch] of Object.entries(STATES)) {
  for (const v of VIEWS) {
    test(`${name} at ${v.width} px, ${v.theme}`, async ({ page }) => {
      await page.setViewportSize({ width: v.width, height: v.height });
      if (patch) {
        const saved = { ...C.fresh(), ...patch };
        await page.addInitScript(([k, s]) => localStorage.setItem(k, s), [SAVE_KEY, JSON.stringify(saved)]);
      }
      await page.goto('/');
      await page.evaluate(t => { document.documentElement.dataset.theme = t; }, v.theme);
      if (name === 'a_fresh' || name === 'b_gap') for (let i = 0; i < 3; i++) await page.click('#fire');
      await page.waitForTimeout(700);
      await page.screenshot({ path: `shots/${name}_${v.width}.png`, fullPage: v.fullPage });
    });
  }
}
