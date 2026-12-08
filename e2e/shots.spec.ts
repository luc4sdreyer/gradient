// Screenshots of injected game states at laptop (1280, light) and phone (390, dark) sizes,
// written to shots/ for eyeballing a build. Ported from the prototype's shot2.py.
// Run with `pnpm shots`. Not a pixel-diff test: the web font makes pixels vary between machines.
import { test, SAVE_KEY } from './fixtures.ts';
import * as C from '../src/core.ts';
import type { State } from '../src/core.ts';
import { jumpState } from '../src/playtest.ts';

const ladderSolved = Object.fromEntries(C.LADDER.map(k => [k, true]));
const labTech = (n: number) => Object.fromEntries(C.LAB_TECH.slice(0, n).map(x => [x[0], true]));
const allBought = { hebb: true, ptron: true, noisy: true, xor: true, p_or: true, p_nand: true, p_cloud: true, p_gap: true, p_drift: true, ...labTech(C.LAB_TECH.length) };

const STATES: Record<string, Partial<State> | null> = {
  a_fresh: null,
  b_gap: {
    signal: 1.2e10, lv: { cell: 253, gain: 7, patch: 0, ws: 0, data: 0, unit: 0, ug: 0, night: 0, gs: 0, pd: 0 },
    solved: { and: true, or: true, nand: true, cloud: true },
    has: { p_or: true, p_nand: true, p_cloud: true, p_gap: true, ...labTech(4) },
    streak: 37, ds: 'gap', w: [0.42, -0.92, 0.17],
    log: ['Cloud solved: all 140 samples right. Next: Narrow gap.'],
  },
  c_xor: {
    life: 3e25, lv: { cell: 707, gain: 20, patch: 10, ws: 0, data: 0, unit: 0, ug: 0, night: 0, gs: 0, pd: 0 }, has: allBought, solved: ladderSolved,
    ds: 'xor', w: [0.06, 0.05, 0.02], scene: { t: 22, len: 60, start: 9e24, hype: 30, beats: ['swing', 'pr_nyt', 'minsky'], beat: 2 }, signal: 4e24, hype: 19,
    log: ['XOR. Matching corners are red, opposite corners blue.'],
  },
  d_after: {
    signal: 0, life: 3.1e25, lv: { cell: 707, gain: 20, patch: 10, ws: 0, data: 0, unit: 0, ug: 0, night: 0, gs: 0, pd: 0 }, has: allBought, solved: ladderSolved,
    ds: 'xor', w: [0.06, 0.05, 0.02], wall: true, log: ['Signal is gone, and confidence with it.'],
  },
  c_act1: (() => {
    // chapter 3 on Hydrophone contacts: Widrow–Hoff with the dial, a review half held, Hype rising
    const s = jumpState('promise', { log: ['The New York Times: it will “walk, talk, see, write, reproduce itself and be conscious of its existence”.'], run: 1 });
    Object.assign(s.has, { pr_open: true, pr_conf: true, pr_journal: true, pr_wire: true, pr_nyt: true });
    Object.assign(s, { reviews: 7, hype: 20, eta: 0.01, ds: 'hydro', signal: 4e23 });
    const r = C.rng(3);
    for (let i = 0; i < 300; i++) C.tick(s, 0.1, r);
    s.review!.held = s.review!.need * 0.45;
    return s;
  })(),
  e_winter: (() => {
    // XOR with a few random units bought: the network part of the way there, a unit just added
    const s = jumpState('winter', { log: ['Rosenblatt’s Mark I had an answer of sorts: a layer of units wired at random and never trained.'], run: 1 });
    s.insight = 1e4;
    for (let k = 0; k < 4; k++) C.buy(s, 'unit');
    const r = C.rng(3);
    for (let i = 0; i < 40; i++) C.tick(s, 0.1, r);
    s.insight = 12;
    return s;
  })(),
  e2_stripes: (() => {
    // the late winter: Stripes with a crowd of units, undergraduates on terminals and two chips
    const s = jumpState('stripes', { log: ['1971. The Intel 4004 puts a processor on a single chip. The mainframe runs five times as fast again.'], run: 1 });
    s.insight = 1e30;
    for (let k = 0; k < 14; k++) C.buy(s, 'unit');
    const r = C.rng(3);
    for (let i = 0; i < 40; i++) C.tick(s, 0.1, r);
    s.insight = 3.14e11;
    return s;
  })(),
  f_spring: (() => {
    // backprop a few seconds into learning XOR
    const s = jumpState('backprop', { log: ['1986. Backpropagation.'], run: 1 });
    C.buy(s, 'r_rumel');
    for (let i = 0; i < 40; i++) C.tick(s, 0.1, C.rng(1));
    return s;
  })(),
  g_moons: (() => {
    // Two moons on 24 points: learned perfectly, and short on the test set, partway through a proof
    const s = jumpState('moons', { log: ['Two moons, from a handful of measurements.'], run: 1 });
    C.setUnits(s, 1, 3);
    for (let i = 0; i < 1500; i++) C.trainEpoch(C.net(s)!, C.trainSet(s, 'moons'), 1);
    s.insight = 140;
    return s;
  })(),
  h_spiral: (() => {
    // the spiral with two layers, learning, a proof under way
    const s = jumpState('spiral', { log: ['A second hidden layer.'], run: 1 });
    C.setUnits(s, 1, 6);
    C.setUnits(s, 2, 6);
    for (let i = 0; i < 1400; i++) C.trainEpoch(C.net(s)!, C.trainSet(s, 'spiral'), 1);
    C.net(s)!.rounds = 2;
    return s;
  })(),
  i_checker: (() => {
    // the checkerboard with a graduate student's advice on the dial, partway into training
    const s = jumpState('checker', { log: ['A graduate student joins the lab.'], run: 1 });
    C.setUnits(s, 1, 4);
    C.setUnits(s, 2, 4);
    C.setLr(s, 0.1);
    const r = C.rng(2);
    for (let i = 0; i < 230; i++) C.tick(s, 0.1, r);
    s.insight = 900;
    return s;
  })(),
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
