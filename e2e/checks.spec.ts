// Drives the real page: Fire, line controls, probing, every Jump to stage, the Navy demonstration,
// saving and offline progress. Ported from the prototype's interact.py, with assertions.
import type { Page } from '@playwright/test';
import { test, expect, state, setState, jump, SAVE_KEY } from './fixtures.ts';
import * as C from '../src/core.ts';
import { wiring } from '../tools/bot.ts';
import type { DatasetId, Vec2, Weights } from '../src/core.ts';
import type { Stage } from '../src/playtest.ts';

const STAGES: Record<Stage, DatasetId> = {
  and: 'and', or: 'or', nand: 'nand', cloud: 'cloud', gap: 'gap', drift: 'drift',
  hebb: 'drift', ptron: 'gap', noisy: 'noisy', demo: 'noisy', after: 'xor',
  winter: 'xor', island: 'island', ell: 'ell', backprop: 'xor',
};

/** maps data coordinates (−1…1) to page pixels, as the page's geo() does */
async function plot(page: Page): Promise<(x: number, y: number) => Vec2> {
  const box = (await page.locator('#cv').boundingBox())!;
  const sc = Math.min(box.width, box.height) / 2 - 18;
  return (x, y) => [box.x + box.width / 2 + x * sc, box.y + box.height / 2 - y * sc];
}
const unit = (w: Weights) => {
  const m = Math.hypot(w[0], w[1]);
  return { n: [w[0] / m, w[1] / m], b: w[2] / m, m };
};

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#era')).toHaveText(/Act 0/);
});

test('starts fresh in Act 0 on AND', async ({ page }) => {
  const s = await state(page);
  expect(s.ds).toBe('and');
  expect(s.signal).toBe(0);
  await expect(page.locator('#dsname')).toHaveText('AND');
  await expect(page.locator('#log li').first()).toContainText('1943');
});

test('Fire and Space each fire one sample that counts toward the streak', async ({ page }) => {
  await setState(page, { w: C.BEST.and!.w });
  await page.click('#fire');
  expect((await state(page)).streak).toBe(1);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); // Space fires only when nothing has focus
  await page.keyboard.press('Space');
  expect((await state(page)).streak).toBe(2);
  await expect(page.locator('#stk')).toHaveText('2 / 10');
  expect((await state(page)).signal).toBeGreaterThan(0);
});

test('dragging the handle moves the line without turning it; the ring turns it, even far outside the plot', async ({ page }) => {
  await jump(page, 'cloud');
  const px = await plot(page);
  const w0 = (await state(page)).w, u0 = unit(w0);
  const hc: Vec2 = [-u0.b * u0.n[0], -u0.b * u0.n[1]];
  const [hx, hy] = px(...hc);

  // move: the normal is unchanged, and the line now runs through where the handle was dropped
  await page.mouse.move(hx, hy);
  await page.mouse.down();
  await page.mouse.move(hx + 40, hy - 60, { steps: 8 });
  await page.mouse.up();
  const w1 = (await state(page)).w, u1 = unit(w1);
  expect(u1.n[0]).toBeCloseTo(u0.n[0], 6);
  expect(u1.n[1]).toBeCloseTo(u0.n[1], 6);
  expect(u1.b).not.toBeCloseTo(u0.b, 2);
  const sc = (px(1, 0)[0] - px(0, 0)[0]);
  const hc1: Vec2 = [hc[0] + 40 / sc, hc[1] + 60 / sc];
  expect(u1.n[0] * hc1[0] + u1.n[1] * hc1[1] + u1.b).toBeCloseTo(0, 2);

  // rotate: grab the ring on whichever side of the handle is inside the plot, sweep far outside
  const dir = [u1.n[1], -u1.n[0]];
  const ring = [1, -1].map((k): Vec2 => [hc1[0] + k * 0.42 * dir[0], hc1[1] + k * 0.42 * dir[1]])
    .find(p => Math.abs(p[0]) <= 1 && Math.abs(p[1]) <= 1)!;
  const [rx, ry] = px(...ring);
  await page.mouse.move(rx, ry);
  await page.mouse.down();
  for (let ang = 0; ang <= 180; ang += 20) {
    const a = (ang * Math.PI) / 180;
    await page.mouse.move(hx + 40 + 600 * Math.cos(a), hy - 60 - 600 * Math.sin(a));
  }
  await page.mouse.up();
  const w2 = (await state(page)).w, u2 = unit(w2);
  expect(w2.every(Number.isFinite)).toBe(true);
  expect(u2.m).toBeCloseTo(u1.m, 6); // turning keeps the weights' size
  // the pointer ended level with the handle, so the line is horizontal: the normal is vertical
  expect(Math.abs(u2.n[0])).toBeLessThan(0.02);
  // and it turned around the handle, which stays on the line
  expect(u2.n[0] * hc1[0] + u2.n[1] * hc1[1] + u2.b).toBeCloseTo(0, 2);
});

test('clicking grey points probes them for 4× the dataset value each', async ({ page }) => {
  await jump(page, 'cloud');
  await setState(page, { signal: 10000, lv: { cell: 0, gain: 2, patch: 0 } });
  const px = await plot(page);
  const seen = (s: { seen: { cloud?: object } }) => Object.keys(s.seen.cloud ?? {}).length;
  const before = await state(page);
  for (const p of C.DATA.cloud.slice(0, 40)) await page.mouse.click(...px(p.x, p.y));
  const after = await state(page);
  const probes = seen(after) - seen(before);
  expect(probes).toBeGreaterThan(20);
  expect(before.signal - after.signal).toBeCloseTo(probes * Math.ceil(4 * C.DS.cloud.val), 6);
  await expect(page.locator('#acclab')).toHaveText(`Accuracy on the ${seen(after)} labels you have seen`);
});

test('every Jump to stage loads without errors and lands on its dataset', async ({ page }) => {
  for (const [stage, ds] of Object.entries(STAGES)) {
    await jump(page, stage);
    expect((await state(page)).ds, stage).toBe(ds);
    await expect(page.locator('#dsname')).toHaveText(new RegExp(`^${C.DS[ds].name}( · |$)`));
    await expect(page.locator('#jump')).toHaveValue('');
  }
});

test('the Navy demonstration locks the lab, drains signal, ends Act 1 on a card, and the winter starts when you choose', async ({ page }) => {
  await jump(page, 'demo');
  await page.click('[data-sp="20"]');
  await page.click('[data-u="xor"]');
  await expect(page.locator('#fire')).toBeDisabled();
  await expect(page.locator('#warn')).toContainText('Navy demonstration');
  await expect(page.locator('main')).toHaveClass(/locked/);

  // signal follows the fixed drain schedule: read scene time and signal in the same frame
  const mid = await page.evaluate(() => new Promise<{ t: number; signal: number; start: number }>(done => {
    const look = () => {
      const s = window.gradient.state, sc = s.scene;
      if (sc && sc.t >= 20) done({ t: sc.t, signal: s.signal, start: sc.start });
      else requestAnimationFrame(look);
    };
    look();
  }));
  expect(mid.t).toBeLessThan(C.K.SCENE);
  expect(mid.signal).toBeLessThanOrEqual(mid.start * (1 - mid.t / C.K.SCENE) + 1e-6);

  // Act 1 ends on a card (40 s of game time at 20×)
  await expect(page.locator('#endh')).toHaveText('Act 1 complete', { timeout: 10_000 });
  await expect(page.locator('#endstats')).toContainText('of 6 problems solved');
  // (signal may climb again afterwards: the perceptron thrashing on XOR has lucky stretches)
  expect((await state(page)).wall).toBe(true);
  await expect(page.locator('#log')).toContainText('Signal is gone, and confidence with it.');
  await expect(page.locator('#log')).toContainText('Minsky and Papert');

  // scenes, not traps: decline the card and nothing stays locked
  await page.click('#endalt');
  await expect(page.locator('#end')).toBeHidden();
  await expect(page.locator('#fire')).toBeEnabled();
  await expect(page.locator('main')).not.toHaveClass(/locked/);
  await page.click('[data-d="and"]');
  expect((await state(page)).ds).toBe('and');

  // the winter waits in the panel; entering it closes the lab
  await page.click('#winter');
  const k = await state(page);
  expect(k.phase).toBe('winter');
  expect(k.ds).toBe('xor');
  await expect(page.locator('#era')).toHaveText('The AI Winter · 1969–1986');
  await expect(page.locator('#siglab')).toHaveText('Insight');
  await expect(page.locator('#sig')).toHaveText('0');
  await expect(page.locator('[data-u="cell"]')).toHaveCount(0);
  await expect(page.locator('#ins')).toBeHidden();
  await expect(page.locator('#log li').first()).toContainText('Lighthill');
});

test('in the winter you wire XOR by hand: move one line, flip it, set the output, and earn Insight', async ({ page }) => {
  await jump(page, 'winter');
  await expect(page.locator('#combs')).toBeVisible();
  const before = (await state(page)).nets.xor ?? null;
  const px = await plot(page);
  // the second unit starts level at y = 0.25; its centre handle is where it crosses x = 0
  const h0 = before ? before.h : [[0, 1, 0.25], [0, 1, -0.25]];
  const [hx, hy] = px(0, 0.25);
  await page.mouse.move(hx, hy);
  await page.mouse.down();
  await page.mouse.move(hx, hy - 40, { steps: 5 });
  await page.mouse.up();
  let n = (await state(page)).nets.xor!;
  expect(n.h[0]).toEqual(h0[0]); // the other line stays put
  expect(n.h[1]![2]).not.toBeCloseTo(h0[1]![2]!, 2);

  await page.click('#flip'); // flips the line you last touched
  const flipped = (await state(page)).nets.xor!.h[1]!;
  expect(flipped[1]).toBeCloseTo(-n.h[1]![1]!, 6);
  await page.click('[data-c="or"]');
  expect((await state(page)).nets.xor!.comb).toBe('or');
  await expect(page.locator('[data-c="or"]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('[data-c="and"]');

  // wire the known solution and fire until the streak proves it
  const solution = wiring(C).xor;
  await page.evaluate(sol => {
    const g = window.gradient;
    sol.h.forEach((w, i) => g.core.setUnit(g.state, i, w));
    g.core.setComb(g.state, sol.comb);
  }, solution);
  for (let i = 0; i < 120 && !(await state(page)).solved.xor; i++) await page.click('#fire');
  n = (await state(page)).nets.xor!;
  expect((await state(page)).solved.xor).toBe(true);
  await expect(page.locator('#log')).toContainText('XOR, solved by hand');
  expect((await state(page)).insight).toBeGreaterThan(0);
  await expect(page.locator('[data-u="p_island"]')).toBeVisible();
  await expect(page.locator('[data-u="r_linn"]')).toBeVisible();
});

test('backprop ends the winter and learns XOR on screen', async ({ page }) => {
  await jump(page, 'backprop');
  await page.click('[data-sp="5"]');
  await page.click('[data-u="r_rumel"]');
  await expect(page.locator('#era')).toHaveText('Act 2 · Backpropagation, 1986');
  await expect(page.locator('#fire')).toBeDisabled();
  await expect(page.locator('#dsname')).toHaveText('XOR · 2 hidden units');
  await expect(page.locator('#endh')).toHaveText('Backpropagation, 1986', { timeout: 15_000 });
  await expect(page.locator('#endbody')).toContainText('passes over the data');
  expect((await state(page)).thawed).toBe(true);
  await page.click('#endok');
  await expect(page.locator('#end')).toBeHidden();
  // keep playing: backprop trains the other problems too
  await page.click('[data-d="island"]');
  await expect(page.locator('#dsname')).toHaveText('Island · 4 hidden units');
});

test('Wipe save starts over', async ({ page }) => {
  await jump(page, 'noisy');
  await page.click('#wipe');
  const s = await state(page);
  expect(s.ds).toBe('and');
  expect(s.has).toEqual({});
});

test('progress is saved in the browser and survives a reload', async ({ page }) => {
  await jump(page, 'gap');
  await expect(page.locator('#saved')).toHaveText('Saved in this browser', { timeout: 8_000 });
  await page.reload();
  const s = await state(page);
  expect(s.ds).toBe('gap');
  expect(s.solved.cloud).toBe(true);
});

test('a save from an hour ago earns photocell signal offline', async ({ page }) => {
  const s = { ...C.fresh(), w: C.BEST.and!.w, lv: { cell: 10, gain: 0, patch: 0 }, saved: Date.now() - 3600e3 };
  // planted before the page's scripts run: the old page saves over it as it unloads
  await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [SAVE_KEY, JSON.stringify(s)]);
  await page.reload();
  await expect(page.locator('#log li').first()).toContainText('Away 60 min: photocells earned');
  // 10 photocells, an hour, every answer right at ×1.4 for the widest line
  expect((await state(page)).signal).toBeGreaterThan(10 * 3600 * 1.39);
});
