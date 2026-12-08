// Drives the real page: Fire, line controls, probing, every Jump to stage, the Navy demonstration,
// saving and offline progress. Ported from the prototype's interact.py, with assertions.
import type { Page } from '@playwright/test';
import { test, expect, state, setState, jump, SAVE_KEY } from './fixtures.ts';
import * as C from '../src/core.ts';
import type { DatasetId, Vec2, Weights } from '../src/core.ts';
import type { Stage } from '../src/playtest.ts';

const STAGES: Record<Stage, DatasetId> = {
  and: 'and', or: 'or', nand: 'nand', cloud: 'cloud', gap: 'gap', drift: 'drift',
  hebb: 'drift', ptron: 'gap', noisy: 'noisy', rival: 'noisy', promise: 'radar', demo: 'radar', after: 'xor',
  winter: 'xor', island: 'island', ell: 'ell', stripes: 'stripes', twin: 'twin', backprop: 'xor',
  spring: 'xor', rings: 'rings', moons: 'moons', spiral: 'spiral', checker: 'checker',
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

test('clicking grey points probes them for 4 samples’ worth of signal each', async ({ page }) => {
  await jump(page, 'cloud');
  await setState(page, { signal: 1e6, lv: { cell: 0, gain: 2, patch: 0, ws: 0, data: 0, unit: 0, ug: 0, night: 0, gs: 0, pd: 0 } });
  const px = await plot(page);
  const seen = (s: { seen: { cloud?: object } }) => Object.keys(s.seen.cloud ?? {}).length;
  const before = await state(page), cost = await page.evaluate(() => window.gradient.core.probeCost(window.gradient.state));
  expect(cost).toBe(Math.ceil(4 * C.DS.cloud.val * C.labMult(before)));
  for (const p of C.DATA.cloud.slice(0, 40)) await page.mouse.click(...px(p.x, p.y));
  const after = await state(page);
  const probes = seen(after) - seen(before);
  expect(probes).toBeGreaterThan(20);
  expect(before.signal - after.signal).toBeCloseTo(probes * cost, 6);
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
  const mid = await page.evaluate(() => new Promise<{ t: number; len: number; signal: number; start: number }>(done => {
    const look = () => {
      const s = window.gradient.state, sc = s.scene;
      if (sc && sc.t >= 20) done({ t: sc.t, len: sc.len, signal: s.signal, start: sc.start });
      else requestAnimationFrame(look);
    };
    look();
  }));
  expect(mid.len).toBe(60); // all eight press upgrades bought
  expect(mid.t).toBeLessThan(mid.len);
  expect(mid.signal).toBeLessThanOrEqual(mid.start * (1 - mid.t / mid.len) + 1e-6);
  await expect(page.locator('#log')).toContainText('conscious of XOR');

  // Act 1 ends on a card (60 s of game time at 20×)
  await expect(page.locator('#endh')).toHaveText('Act 1 complete', { timeout: 15_000 });
  await expect(page.locator('#endstats')).toContainText('9 of 9 Navy reviews passed · 8 press upgrades');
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
  await page.click('[data-d="noisy"]');
  expect((await state(page)).ds).toBe('noisy');

  // the winter waits in the panel; entering it closes the lab
  await page.click('#winter');
  const k = await state(page);
  expect(k.phase).toBe('winter');
  expect(k.ds).toBe('xor');
  await expect(page.locator('#era')).toHaveText('The AI Winter · 1969–1986');
  await expect(page.locator('#siglab')).toHaveText('Insight');
  expect(k.signal).toBe(0);
  expect(k.insight).toBeLessThan(5); // only what the mainframe has earned since
  await expect(page.locator('#rate')).toContainText('from the mainframe');
  await expect(page.locator('[data-u="cell"]')).toHaveCount(0);
  await expect(page.locator('#ins')).toBeHidden();
  await expect(page.locator('#log li').first()).toContainText('Lighthill');
});

test('Act 0 has no dataset chooser: buying a problem switches to it', async ({ page }) => {
  await jump(page, 'cloud');
  await expect(page.locator('[data-d]')).toHaveCount(0);
  await setState(page, { signal: 1e30, solved: { ...(await state(page)).solved, cloud: true } });
  await page.click('[data-u="p_gap"]');
  expect((await state(page)).ds).toBe('gap');
  await expect(page.locator('[data-d]')).toHaveCount(0);
});

test('Act 1: a Navy review opens with the perceptron, holds on its dataset, and pays in signal and Hype', async ({ page }) => {
  await jump(page, 'ptron');
  await expect(page.locator('#review')).toBeVisible();
  await expect(page.locator('#rvtext')).toHaveText('Review 1 of 9: hold 100% on Narrow gap.');
  await expect(page.locator('#rvgo')).toBeHidden(); // already on Narrow gap
  // Act 1's chooser offers where you earn (Drift); the review's clean dataset is reached from the review
  await expect(page.locator('[data-d]')).toHaveText(['Drift ×4.5 ✓']);
  await page.click('[data-d="drift"]');
  await expect(page.locator('#rvlab')).toHaveText('Paused: switch to Narrow gap');
  await page.click('#rvgo');
  expect((await state(page)).ds).toBe('gap');
  // the perceptron settles at 100% on clean data; hold it
  await page.click('[data-sp="20"]');
  await expect(page.locator('#hypew')).toBeVisible({ timeout: 15_000 });
  const s = await state(page);
  expect(s.reviews).toBe(1);
  expect(s.hype).toBe(1);
  await expect(page.locator('#log')).toContainText('Review 1 passed');
  await expect(page.locator('#log')).toContainText('first reporters');
});

test('Act 1: Widrow–Hoff adds a rule switch and a learning-rate dial with a live error curve', async ({ page }) => {
  await jump(page, 'rival');
  await expect(page.locator('#rules')).toBeVisible();
  await expect(page.locator('[data-r="lms"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#dial')).toBeVisible();
  await page.locator('#eta').fill('-2'); // a range input: 10^-2
  expect((await state(page)).eta).toBeCloseTo(0.01, 6);
  await expect(page.locator('#etav')).toHaveText('0.010');
  await expect(page.locator('#acclab')).toContainText('Widrow–Hoff, learning rate 0.010');
  // a runaway rate: the error curve's latest point climbs
  await page.locator('#eta').fill('0.48');
  await page.click('[data-sp="5"]');
  await expect.poll(async () => (await state(page)).err, { timeout: 10_000 }).toBeGreaterThan(5);
  await page.click('[data-r="ptron"]');
  await expect(page.locator('#dial')).toBeHidden();
  expect(C.rule(await state(page))).toBe(2);
});

test('Act 1: the promise puts press upgrades on sale, each adding Hype; the final review needs the briefing and every review', async ({ page }) => {
  await jump(page, 'promise');
  await expect(page.locator('#hype')).toHaveText('5');
  await setState(page, { signal: 1e30 });
  for (const [id, , h] of C.PRESS) {
    const before = (await state(page)).hype;
    await page.click(`[data-u="${id}"]`);
    expect((await state(page)).hype).toBe(before + h);
  }
  await expect(page.locator('#hype')).toHaveText('30');
  await expect(page.locator('#hypex')).toHaveText(`×${(C.K.HYPE ** 30).toFixed(1)} signal`);
  // the final review waits for the Navy reviews still to come
  await expect(page.locator('[data-u="xor"]')).toHaveCount(0);
  await setState(page, { reviews: C.REVIEWS.length });
  await expect(page.locator('[data-u="xor"]')).toContainText('The final review: XOR');
  await expect(page.locator('#log')).toContainText('conscious of its existence');
});

test('in the winter you buy random units: each adds a line and mainframe time, accuracy climbs, and your streak solves', async ({ page }) => {
  await jump(page, 'winter');
  await expect(page.locator('#dsname')).toHaveText('XOR · 2 random units');
  await expect(page.locator('#flip')).toBeHidden();
  await expect(page.locator('#reset')).toBeHidden();
  await expect(page.locator('#netsvg')).toBeVisible();
  await expect(page.locator('#rate')).toContainText('from the mainframe');
  const acc = () => page.evaluate(() => window.gradient.core.accuracy(window.gradient.state));
  const start = await acc();
  expect(start).toBeGreaterThan(0.6);
  expect(start).toBeLessThan(0.8);
  // buy units until the network can do XOR
  await setState(page, { insight: 1e5 });
  const rate = async () => (await page.evaluate(() => window.gradient.core.rate(window.gradient.state)));
  const r0 = await rate();
  for (let k = 0; k < 8; k++) await page.click('[data-u="unit"]');
  expect(await rate()).toBe(r0 + 8 * C.K.MAINFRAME); // every unit adds mainframe time
  await expect(page.locator('#dsname')).toHaveText('XOR · 10 random units');
  await expect(page.locator('[data-u="unit"] .lv')).toHaveText('10');
  await expect.poll(acc, { timeout: 5000 }).toBeGreaterThan(0.95);
  // firing proves it
  for (let i = 0; i < 200 && !(await state(page)).solved.xor; i++) await page.click('#fire');
  expect((await state(page)).solved.xor).toBe(true);
  await expect(page.locator('#log')).toContainText('XOR, solved');
  await expect(page.locator('[data-u="p_island"]')).toBeVisible();
  await expect(page.locator('[data-u="r_linn"]')).toBeVisible();
});

test('the late winter: undergraduates fire for you, semiconductor upgrades speed the mainframe, and bigger problems pay more', async ({ page }) => {
  await jump(page, 'twin');
  await expect(page.locator('#dsname')).toHaveText('Two islands · 2 random units');
  await expect(page.locator('#rate')).toContainText('221 undergraduates');
  await expect(page.locator('[data-u="ug"] .lv')).toHaveText('221');
  await expect(page.locator('[data-u="c_vax"]')).toContainText('VAX-11/780');
  const rate = () => page.evaluate(() => window.gradient.core.rate(window.gradient.state));
  const before = await rate();
  await setState(page, { insight: 1e30 });
  // the shop redraws when Insight changes: click once it has
  await expect.poll(async () => { await page.click('[data-u="c_vax"]'); return (await state(page)).has.c_vax; }, { timeout: 5000 }).toBe(true);
  expect(await rate()).toBeCloseTo(C.K.CHIP * (before - C.K.STUDENT) + C.K.STUDENT, 6); // the mainframe speeds up; the graduate student does not
  await expect(page.locator('#log')).toContainText('VAX-11/780');
  // the undergraduates' samples count toward the streak, with no clicks
  await expect.poll(async () => (await state(page)).streak, { timeout: 5000 }).toBeGreaterThan(5);
});

test('backprop ends the winter and learns XOR on screen', async ({ page }) => {
  await jump(page, 'backprop');
  await page.click('[data-sp="5"]');
  await page.click('[data-u="r_rumel"]');
  await expect(page.locator('#era')).toHaveText('Act 2 · The spring, 1986–1990');
  await expect(page.locator('#fire')).toContainText('Pause');
  await expect(page.locator('#dsname')).toHaveText('XOR · 2 hidden units');
  await expect(page.locator('#endh')).toHaveText('Backpropagation, 1986', { timeout: 15_000 });
  await expect(page.locator('#endbody')).toContainText('passes over the data');
  expect((await state(page)).thawed).toBe(true);
  await page.click('#endok');
  await expect(page.locator('#end')).toBeHidden();
  // XOR holds on the test points, is proved, and Rings goes on sale
  await expect(page.locator('#log')).toContainText('XOR proved with 2 units', { timeout: 15_000 });
  await expect(page.locator('[data-u="p_rings"]')).toBeVisible();
  expect((await state(page)).insight).toBeGreaterThan(0);
});

test('in the spring you design the network: units, layers, weights, training and the learning rate', async ({ page }) => {
  await jump(page, 'rings');
  await expect(page.locator('#design')).toBeVisible();
  await expect(page.locator('#netsvg')).toBeVisible();
  await expect(page.locator('#unitsvg')).toBeHidden();
  await expect(page.locator('#testw')).toBeVisible();
  await expect(page.locator('#testlab')).toContainText('target 97%');
  await expect(page.locator('#l2w')).toBeHidden(); // no second layer before the research
  await page.click('[data-l="1"][data-step="1"]');
  await expect(page.locator('#dsname')).toHaveText('Rings · 3 hidden units');
  await expect(page.locator('#netsvg circle')).toHaveCount(2 + 3 + 1);
  await page.click('[data-l="1"][data-step="-1"]');
  await page.click('[data-l="1"][data-step="1"]');
  await expect(page.locator('#goal')).toContainText('(par 3), the proof multiplies citations ×5.00');
  // the Train switch is the old Fire button, and Space works it too
  await page.click('#fire');
  expect((await state(page)).train).toBe(false);
  await expect(page.locator('#fire')).toContainText('Train');
  await page.keyboard.press('Space');
  expect((await state(page)).train).toBe(true);
  // New weights redraws the same design
  await page.click('#neww');
  const s = await state(page);
  expect(s.nets.rings!.draw).toBe(1);
  expect(s.nets.rings!.h.length).toBe(3);
  // the dial sets backprop's learning rate on a log scale
  await expect(page.locator('#dial')).toBeVisible();
  await page.locator('#eta').fill('0.5');
  expect((await state(page)).nets.rings!.lr).toBeCloseTo(10 ** 0.5, 1); // the slider snaps to its 0.02 step
  await expect(page.locator('#errlab')).toContainText('Training loss');
  // the second layer arrives with its research
  await setState(page, { has: { ...s.has, r_deep: true } });
  await page.click('[data-l="2"][data-step="1"]');
  await page.click('[data-l="2"][data-step="1"]');
  await expect(page.locator('#dsname')).toHaveText('Rings · 3 + 2 hidden units');
  await expect(page.locator('#netsvg circle')).toHaveCount(2 + 3 + 2 + 1);
});

test('graduate students sweep the learning rate and mark the rates they rule out on the dial', async ({ page }) => {
  await jump(page, 'checker');
  await page.click('[data-sp="20"]');
  await expect(page.locator('#lrhint')).toBeVisible();
  await expect(page.locator('#lrhtxt')).toContainText('sweeping the learning rate');
  await expect(page.locator('#lrhtxt')).toContainText('not below', { timeout: 10_000 });
  const h = await page.evaluate(() => window.gradient.core.lrHint(window.gradient.core.net(window.gradient.state)!));
  expect(h).not.toBeNull();
  const w = await page.locator('#lrband').evaluate(e => parseFloat((e as HTMLElement).style.width));
  expect(w).toBeGreaterThan(5);
  expect(w).toBeLessThan(60);
  // a new design starts the sweep over
  await page.click('[data-l="1"][data-step="1"]');
  await expect(page.locator('#lrhtxt')).toContainText('sweeping');
  // no students, no advice
  await jump(page, 'spring');
  await expect(page.locator('#lrhint')).toBeHidden();
  // a research purchase speaks in the log
  await jump(page, 'moons');
  await setState(page, { insight: 1e14 });
  await page.click('[data-u="t_obd"]');
  await expect(page.locator('#log')).toContainText('LeCun, Denker and Solla');
  expect((await state(page)).has.t_obd).toBe(true);
});

test('postdocs cost graduate students who have been enrolled a minute, two once postdocs outnumber them', async ({ page }) => {
  await jump(page, 'moons');
  const card = page.locator('[data-u="pd"]');
  await expect(card).toContainText('139 students are ready to graduate.');
  await expect(card.locator('.c')).toHaveText('1 student');
  const insight = (await state(page)).insight;
  await card.click();
  let s = await state(page);
  expect([s.lv.gs, s.lv.pd]).toEqual([138, 1]);
  expect(s.insight).toBeGreaterThanOrEqual(insight);
  await setState(page, { lv: { ...s.lv, gs: 2, pd: 3 }, enrolled: [s.t - 60, s.t - 60] });
  await expect(card.locator('.c')).toHaveText('2 students');
  await card.click();
  s = await state(page);
  expect([s.lv.gs, s.lv.pd]).toEqual([0, 4]);
  await page.click('[data-u="gs"]');
  await expect(card).toContainText(/0 students are ready to graduate; the next in (60|59) s\./);
  await expect(card).toHaveAttribute('aria-disabled', 'true');
});

test('the last problem proved closes the prototype with the spring card', async ({ page }) => {
  await jump(page, 'checker');
  await page.click('[data-sp="20"]');
  // train to the target first, then hold still, so frame timing can't decide the proof
  await page.evaluate(() => {
    const g = window.gradient, C = g.core, s = g.state;
    const D = C.trainSet(s, 'checker');
    for (let draw = 0; draw < 6 && C.testAccuracy(s) < C.SPRING.checker.target; draw++) {
      if (draw) C.newWeights(s);
      C.setUnits(s, 1, 4);
      C.setUnits(s, 2, 4);
      const n = C.net(s)!;
      for (let e = 0; e < 3000 && C.testAccuracy(s) < C.SPRING.checker.target; e++) C.trainEpoch(n, D, 3);
    }
    C.setTrain(s, false);
  });
  await expect(page.locator('#endh')).toHaveText('The spring, 1986–1990', { timeout: 20_000 });
  await expect(page.locator('#log')).toContainText('Checkerboard proved with 8 units');
  expect((await state(page)).proved.checker).toBe(8);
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
  const s = { ...C.fresh(), w: C.BEST.and!.w, lv: { cell: 10, gain: 0, patch: 0, ws: 0, data: 0, unit: 0, ug: 0 }, saved: Date.now() - 3600e3 };
  // planted before the page's scripts run: the old page saves over it as it unloads
  await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [SAVE_KEY, JSON.stringify(s)]);
  await page.reload();
  await expect(page.locator('#log li').first()).toContainText('Away 60 min: photocells earned');
  // 10 photocells, an hour, every answer right at ×1.4 for the widest line
  expect((await state(page)).signal).toBeGreaterThan(10 * 3600 * 1.39);
});
