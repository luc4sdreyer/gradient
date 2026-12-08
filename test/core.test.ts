// Unit tests for the game rules in src/core.js. Each block names the design decision it protects
// (see docs/handover.md, "Prototype decision log"), so a failing test says which promise broke.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/core.ts';
import type { DatasetId, LadderId, Point, SpringId, State, Weights, WinterId } from '../src/core.ts';
import { PLAN } from '../tools/bot.ts';

const rnd = () => C.rng(99);
const bestLine = (ds: DatasetId): Weights => [...C.BEST[ds]!.w];
const wrongLine = (ds: DatasetId): Weights => {
  const [a, b, c] = C.BEST[ds]!.w;
  return [-a, -b, -c];
};
const withProblem = (ds: LadderId, extra: Partial<State> = {}): State => {
  const s = C.fresh();
  for (const d of C.LADDER.slice(0, C.LADDER.indexOf(ds))) s.solved[d] = true;
  if (ds !== 'and') s.has[`p_${ds}`] = true;
  s.ds = ds;
  return Object.assign(s, extra);
};
const lineAccuracy = (P: readonly Point[], w: Weights): number => P.filter(p => C.out(w, p) === p.t).length / P.length;
/** best accuracy any straight line gets on P, by brute-force sweep */
const bestLineAccuracy = (P: readonly Point[]): number => {
  let best = 0;
  for (let i = 0; i < 360; i += 2) {
    const a = (i * Math.PI) / 180;
    for (let b = -1.2; b <= 1.2; b += 0.02) best = Math.max(best, lineAccuracy(P, [Math.cos(a), Math.sin(a), b]));
  }
  return best;
};

describe('datasets', () => {
  test('each new dataset pays more than the one before, both at their best (clean problems earn the margin bonus)', () => {
    const order: DatasetId[] = [...C.LADDER, 'noisy', 'hydro', 'radar'];
    const best = (d: DatasetId) => C.DS[d].val * (C.BEST[d] ? 1 + C.K.MARGIN : 1);
    for (let i = 1; i < order.length; i++) {
      const [a, b] = [order[i - 1]!, order[i]!];
      assert.ok(best(b) > best(a), `${b} pays up to ×${best(b).toFixed(2)}, ${a} up to ×${best(a).toFixed(2)}`);
    }
  });

  test('are seeded: the same layout on every load', async () => {
    // a second, independent instance of the module
    const again: typeof C = await import(new URL('../src/core.ts?again', import.meta.url).href);
    assert.deepEqual(again.DATA.cloud, C.DATA.cloud);
  });

  test('every ladder problem is linearly separable with a positive margin', () => {
    for (const ds of ['and', 'or', 'nand', 'cloud', 'gap'] as const) {
      const b = C.BEST[ds]!;
      assert.ok(b.m > 0, `${ds} margin ${b.m}`);
      assert.equal(lineAccuracy(C.DATA[ds], b.w), 1, ds);
    }
  });

  test('XOR: no straight line beats 75%, as the game tells the player', () => {
    assert.ok(bestLineAccuracy(C.DATA.xor) <= 0.75);
  });

  test('Noisy blobs: no line gets every point', () => {
    assert.ok(bestLineAccuracy(C.DATA.noisy) < 1);
  });
});

describe('scoring (round 2: XOR must not earn; 60% breaks even)', () => {
  test('a mistake costs 1.5 times a correct answer, so break-even is 60%', () => {
    assert.equal(C.K.LOSS, 1.5);
    assert.equal(C.K.EVEN, 0.6);
  });

  test('a correct sample earns its value, a wrong one costs 1.5× that', () => {
    const s = withProblem('and', { w: bestLine('and'), signal: 100 });
    const v = C.value(s);
    C.fire(s, 1, rnd(), true);
    assert.equal(s.signal, 100 + v);

    s.w = wrongLine('and');
    const v2 = C.value(s); // no margin bonus on a wrong line
    const before = s.signal;
    C.fire(s, 1, rnd(), true);
    assert.ok(Math.abs(s.signal - (before - 1.5 * v2)) < 1e-9);
  });

  test('signal never goes below zero', () => {
    const s = withProblem('and', { w: wrongLine('and') });
    C.fire(s, 50, rnd(), false);
    assert.equal(s.signal, 0);
  });

  test('the margin bonus is ×1.4 for the widest line and none for a line with mistakes', () => {
    const s = withProblem('and', { w: bestLine('and') });
    assert.ok(Math.abs(C.margin(s)!.mult - 1.4) < 1e-9);
    s.w = wrongLine('and');
    assert.equal(C.margin(s)!.mult, 1);
  });
});

describe('net earnings (round 5: lucky XOR batches must not count)', () => {
  test('idling at zero signal while losing earns nothing', () => {
    const s = withProblem('and', { w: wrongLine('and') });
    C.fire(s, 200, rnd(), false);
    assert.equal(s.life, 0);
  });

  test('losses cancel earlier gains', () => {
    const s = withProblem('and', { w: bestLine('and') });
    C.fire(s, 20, rnd(), false);
    const gained = s.life;
    s.w = wrongLine('and');
    C.fire(s, 2, rnd(), false);
    assert.ok(s.life < gained);
    assert.equal(s.life, s.signal);
  });
});

describe('hidden labels and probing (round 5)', () => {
  test('labels are hidden on unsolved problems after AND, shown once solved', () => {
    assert.equal(C.hiddenMode(withProblem('and')), false);
    const s = withProblem('cloud');
    assert.equal(C.hiddenMode(s), true);
    assert.equal(C.known(s, 0), false);
    s.solved.cloud = true;
    assert.equal(C.hiddenMode(s), false);
  });

  test('your own Fire reveals the sampled label', () => {
    const s = withProblem('cloud');
    C.fire(s, 1, rnd(), true);
    assert.equal(C.known(s, s.last), true);
  });

  test('photocells fire blind: no labels revealed, no streak', () => {
    const s = withProblem('cloud', { w: bestLine('cloud') });
    s.lv.cell = 20;
    const r = rnd();
    for (let i = 0; i < 50; i++) C.tick(s, 0.1, r); // 100 correct samples: twice Cloud's streak
    assert.deepEqual(s.seen, {});
    assert.equal(s.streak, 0);
    assert.equal(s.solved.cloud, undefined, 'photocells cannot solve a problem');
    assert.ok(s.signal > 0, 'photocells still earn');
  });

  test('a probe costs 4 samples’ worth of signal, reveals one label, and is refused when unaffordable', () => {
    const s = withProblem('cloud');
    const cost = C.probeCost(s);
    assert.equal(cost, Math.ceil(4 * C.DS.cloud.val * C.labMult(s)));
    s.lv.gain = 2;
    assert.ok(C.probeCost(s) > 3 * cost, 'and grows with the multipliers, so it stays a choice');
    s.lv.gain = 0;
    s.signal = cost + 100;
    assert.equal(C.probe(s, 3), true);
    assert.equal(s.signal, 100);
    assert.equal(C.known(s, 3), true);
    assert.equal(C.probe(s, 3), false, 'already known');
    s.signal = cost - 1;
    assert.equal(C.probe(s, 4), false, 'unaffordable');
    assert.equal(s.signal, cost - 1);
  });

  test('Drift labels fade after 15 s', () => {
    const s = withProblem('drift');
    C.reveal(s, 0);
    s.t += C.K.FADE - 0.1;
    assert.equal(C.known(s, 0), true);
    s.t += 0.2;
    assert.equal(C.known(s, 0), false);
  });
});

describe('streaks and solving (round 3)', () => {
  test('a streak of the needed length solves the problem and resets the streak', () => {
    const s = withProblem('and', { w: bestLine('and') });
    const r = rnd();
    for (let i = 0; i < C.DS.and.need! - 1; i++) {
      C.fire(s, 1, r, true);
      assert.equal(C.checkSolve(s), false);
    }
    C.fire(s, 1, r, true);
    assert.equal(C.checkSolve(s), true);
    assert.equal(s.solved.and, true);
    assert.equal(s.streak, 0);
  });

  test('one mistake breaks the streak', () => {
    const s = withProblem('and', { w: bestLine('and'), streak: 7 });
    s.w = wrongLine('and');
    C.fire(s, 1, rnd(), true);
    assert.equal(s.streak, 0);
  });

  test('re-selecting the current dataset keeps the streak; switching resets it', () => {
    const s = withProblem('or', { streak: 5 });
    C.choose(s, 'or');
    assert.equal(s.streak, 5);
    C.choose(s, 'and');
    assert.equal(s.ds, 'and');
    assert.equal(s.streak, 0);
  });

  test('a dataset that is not unlocked cannot be chosen', () => {
    const s = C.fresh();
    C.choose(s, 'cloud');
    assert.equal(s.ds, 'and');
  });
});

describe('purchases', () => {
  test('repeatable prices grow geometrically', () => {
    const s = C.fresh();
    const cell = C.UP.find(u => u.id === 'cell')!;
    s.lv.cell = 3;
    assert.ok(Math.abs(C.cost(s, cell) - cell.base * (cell as C.RepeatUpgrade).rate ** 3) < 1e-9);
  });

  test('each problem is for sale only once the previous one is solved', () => {
    const s = C.fresh();
    s.signal = 1e9;
    assert.equal(C.buy(s, 'p_or'), false);
    s.solved.and = true;
    assert.equal(C.buy(s, 'p_or'), true);
    assert.equal(s.ds, 'or', 'buying a problem switches to it');
  });

  test('the Hebbian rule needs Drift solved; the perceptron needs Hebb', () => {
    const s = C.fresh();
    s.signal = 1e30;
    assert.equal(C.buy(s, 'ptron'), false);
    assert.equal(C.buy(s, 'hebb'), false);
    s.solved.drift = true;
    assert.equal(C.buy(s, 'hebb'), true);
    assert.equal(C.rule(s), 1);
    assert.equal(C.buy(s, 'ptron'), true);
    assert.equal(C.rule(s), 2);
    assert.equal(C.act(s), 1);
  });
});

describe('the lab’s idle economy (round 19)', () => {
  test('one-time multipliers: each ×5 photocell speed or signal, on sale as the story reaches it', () => {
    const s = C.fresh();
    s.signal = 1e30;
    s.lv.cell = 10;
    const colossus = C.UP.find(u => u.id === 'x_colossus')!;
    assert.equal(C.visible(s, colossus), false);
    s.solved.and = true;
    assert.equal(C.visible(s, colossus), true);
    const r = C.rate(s), v = C.value(s);
    assert.equal(C.buy(s, 'x_colossus'), true);
    assert.ok(Math.abs(C.rate(s) - C.K.LAB * r) < 1e-9 * r, 'Colossus: photocells ×5');
    assert.equal(C.value(s), v);
    s.solved.cloud = true;
    const v2 = C.value(s);
    assert.equal(C.buy(s, 'x_shannon'), true);
    assert.ok(Math.abs(C.value(s) - C.K.LAB * v2) < 1e-9 * v2, 'Shannon: signal ×5');
    assert.ok(C.K.LAB >= 5);
  });

  test('repeatables are about ×2 a level, a solved problem ×2, and the one-time prices rise in story order', () => {
    assert.ok(C.K.GAIN >= 2 && C.K.PATCH >= 2 && C.K.PROOF >= 2);
    const s = C.fresh();
    const v = C.value(s);
    s.solved.and = true;
    assert.ok(Math.abs(C.value(s) - C.K.PROOF * v) < 1e-9);
    // the bot buys them in this order, and the Jump to presets rely on it
    const prices = C.LAB_TECH.map(x => C.UP.find(u => u.id === x[0])!.base);
    assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
  });
});

describe('the Navy demonstration (round 4: a scene, not a trap; Act 1: as loud as the promise)', () => {
  /** after the Congressional briefing, with the given press upgrades bought */
  const atDemo = (press: readonly C.PressId[] = C.PRESS.map(p => p[0])) => {
    const s = withProblem('drift');
    Object.assign(s.solved, { drift: true });
    Object.assign(s.has, { hebb: true, ptron: true, noisy: true, pr_congress: true });
    for (const id of press) s.has[id] = true;
    Object.assign(s, { signal: 400000, reviews: C.REVIEWS.length, hype: 30 });
    s.lv.cell = 40;
    return s;
  };

  test('is the final review, for sale only after the Congressional briefing and every Navy review', () => {
    const xor = C.UP.find(u => u.id === 'xor')!, s = atDemo();
    assert.equal(C.visible(s, xor), true);
    delete s.has.pr_congress;
    assert.equal(C.visible(s, xor), false, 'needs the briefing');
    s.has.pr_congress = true;
    s.reviews = C.REVIEWS.length - 1;
    assert.equal(C.visible(s, xor), false, 'needs review 9 passed');
    assert.equal(C.buy(s, 'xor'), false);
  });

  test('is free and starts a scene on XOR', () => {
    const s = atDemo();
    assert.equal(C.cost(s, C.UP.find(u => u.id === 'xor')!), 0);
    assert.equal(C.buy(s, 'xor'), true);
    assert.equal(s.ds, 'xor');
    assert.ok(s.scene);
  });

  test('lasts 20 s plus 5 per press upgrade, with one beat quoting each claim, between the swing and Minsky', () => {
    const s = atDemo(['pr_nyt', 'pr_congress']);
    C.buy(s, 'xor');
    assert.equal(s.scene!.len, C.K.SCENE + 2 * C.K.SCENE_PER);
    const start = s.scene!.start, len = s.scene!.len, r = rnd(), events: [string, number][] = [];
    for (let i = 1; s.scene; i++) {
      const ev = C.tick(s, 0.1, r);
      events.push(...ev.filter(e => e.startsWith('beat') || e === 'wall').map((e): [string, number] => [e, Math.round(s.t * 10) / 10]));
      if (i === len * 5) {
        assert.ok(s.signal <= start * 0.5 + 1e-6, 'half the signal gone halfway');
        assert.ok(Math.abs(s.hype - 15) < 0.2, 'half the Hype gone halfway');
      }
    }
    assert.deepEqual(events.map(e => e[0]), ['beat:swing', 'beat:pr_nyt', 'beat:pr_congress', 'beat:minsky', 'wall']);
    events.slice(0, 4).forEach(([, t], k) => assert.ok(Math.abs(t - ((k + 1) * len) / 5) < 0.15, `beat ${k + 1} at ${t}`));
    assert.equal(s.scene, null);
    assert.equal(s.wall, true);
    assert.equal(s.signal, 0);
    assert.equal(s.hype, 0);
  });

  test('runs a minute with all eight press upgrades', () => {
    const s = atDemo();
    C.buy(s, 'xor');
    assert.equal(s.scene!.len, 60);
    assert.equal(s.scene!.beats.length, 10);
  });

  test('locks buying and dataset switching while it plays', () => {
    const s = atDemo();
    C.buy(s, 'xor');
    s.signal = 1e9;
    assert.equal(C.buy(s, 'cell'), false);
    C.choose(s, 'and');
    assert.equal(s.ds, 'xor');
  });

  test('nothing stays locked afterwards: every dataset can be chosen, and XOR is not for sale again', () => {
    const s = atDemo();
    C.buy(s, 'xor');
    C.tick(s, s.scene!.len + 1, rnd());
    for (const d of C.avail(s)) {
      C.choose(s, d);
      assert.equal(s.ds, d);
    }
    assert.equal(C.visible(s, C.UP.find(u => u.id === 'xor')!), false);
  });

  test('earns nothing offline while it plays', () => {
    const s = atDemo();
    C.buy(s, 'xor');
    assert.equal(C.offline(s, 3600), 0);
  });
});

/** an Act 1 lab with every rule and dataset, photocells running, on dataset ds */
const act1 = (ds: DatasetId, extra: Partial<State> = {}): State => {
  const s = withProblem('drift');
  s.solved.drift = true;
  Object.assign(s.has, { hebb: true, ptron: true, noisy: true, lms: true, hydro: true, radar: true });
  s.lv.cell = 60;
  s.lv.patch = 1;
  s.ds = ds;
  s.reviews = C.REVIEWS.length; // no reviews interfering
  return Object.assign(s, extra);
};
/** average accuracy over `sec` game seconds, after `warm` seconds to settle */
const settled = (s: State, sec = 240, warm = 30): number => {
  const r = rnd();
  let sum = 0, n = 0;
  for (let t = 0; t < warm + sec; t += 0.1) {
    C.tick(s, 0.1, r);
    if (t >= warm) { sum += C.accuracy(s); n++; }
  }
  return sum / n;
};

describe('Act 1: the Widrow–Hoff rule and its dial', () => {
  test('is rule 3 once bought and switched on; the switch does nothing before', () => {
    const s = act1('noisy');
    delete s.has.lms;
    C.setRule(s, true);
    assert.equal(C.rule(s), 2);
    s.has.lms = true;
    C.setRule(s, true);
    assert.equal(C.rule(s), 3);
    C.setRule(s, false);
    assert.equal(C.rule(s), 2);
  });

  test('beats the perceptron on overlapping data, where reviews ask more than the perceptron holds', () => {
    for (const [ds, eta] of [['noisy', 0.01], ['hydro', 0.01], ['radar', 0.003]] as const) {
      const p = settled(act1(ds)), l = settled(act1(ds, { lms: true, eta }));
      assert.ok(l > p + 0.02, `${ds}: perceptron ${p.toFixed(3)}, Widrow–Hoff ${l.toFixed(3)}`);
      const target = C.REVIEWS.findLast(r => r.ds === ds)!.target;
      assert.ok(p < target && l > target, `${ds}: the review's ${target} sits between them`);
    }
  });

  test('loses to the perceptron on clean data: only the perceptron holds 100%', () => {
    for (const ds of ['cloud', 'gap'] as const) {
      const s = act1(ds, { lms: true, eta: 0.01 });
      assert.ok(settled(s) < 1, ds);
      assert.equal(settled(act1(ds), 60), 1, `${ds}: the perceptron settles at 100%`);
    }
  });

  test('the dial has a sweet spot that moves: radar wants it low, the moving hydrophone contacts not too low', () => {
    const radar = (eta: number) => settled(act1('radar', { lms: true, eta }));
    assert.ok(radar(0.003) > radar(0.1) + 0.02, 'stray echoes punish a high rate');
    const hydro = (eta: number) => settled(act1('hydro', { lms: true, eta }));
    assert.ok(hydro(0.01) > hydro(0.0003) + 0.02, 'a crawling rate falls behind the contacts');
  });

  test('a runaway rate blows up the error but never the numbers', () => {
    const s = act1('noisy', { lms: true });
    C.setEta(s, 50);
    assert.equal(s.eta, C.K.ETA_MAX, 'the dial stops at its top');
    const calm = act1('noisy', { lms: true, eta: 0.01 });
    settled(s, 20, 0);
    settled(calm, 20, 0);
    assert.ok(s.err > 10 * calm.err, `error ${s.err} against ${calm.err}`);
    assert.ok(s.w.every(v => Number.isFinite(v) && Math.abs(v) <= C.K.WMAX));
  });

  test('the hydrophone contacts move with game time; the labels stay with the contacts', () => {
    const s = act1('hydro');
    C.accuracy(s);
    const before = C.DATA.hydro.map(p => ({ ...p }));
    s.t += 45;
    C.accuracy(s);
    assert.notDeepEqual(C.DATA.hydro.map(p => [p.x, p.y]), before.map(p => [p.x, p.y]));
    assert.deepEqual(C.DATA.hydro.map(p => p.t), before.map(p => p.t));
    assert.ok(C.DATA.hydro.every(p => Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1));
  });
});

describe('the dataset chooser: only where a choice matters', () => {
  test('Act 0 offers none: each problem bought is the one you play', () => {
    const s = withProblem('gap');
    s.has.p_drift = true;
    assert.deepEqual(C.chips(s), []);
    s.has.hebb = true;
    assert.deepEqual(C.chips(s), []);
  });

  test('Act 1 offers Drift and the overlapping datasets, not the clean problems reviews send you to', () => {
    const s = act1('gap');
    assert.deepEqual(C.chips(s), ['drift', 'noisy', 'hydro', 'radar']);
    s.has.p_cloud = true;
    C.choose(s, 'cloud');
    assert.equal(s.ds, 'cloud', 'a review can still send you there');
  });

  test('the winter offers every problem', () => {
    const s = act1('noisy', { wall: true });
    C.enterWinter(s);
    s.has.p_island = true;
    assert.deepEqual(C.chips(s), C.avail(s));
  });
});

describe('Act 1: Navy reviews and Hype', () => {
  /** just after buying the perceptron */
  const fresh1 = (): State => {
    const s = act1('gap', { reviews: 0 });
    s.has = { ...s.has, lms: undefined, noisy: undefined, hydro: undefined, radar: undefined };
    s.lv.cell = 0;
    return s;
  };

  test('the first review opens with the perceptron, one at a time', () => {
    const s = fresh1();
    delete s.has.ptron;
    assert.deepEqual(C.tick(s, 0.1, rnd()), []);
    s.has.ptron = true;
    assert.deepEqual(C.tick(s, 0.1, rnd()), ['opened']);
    assert.equal(s.review!.i, 0);
    assert.ok(!C.tick(s, 0.1, rnd()).includes('opened'));
  });

  test('holding fills only on the review\'s dataset at or above the target, and drains below it', () => {
    const s = fresh1();
    C.tick(s, 0.1, rnd());
    s.w = bestLine('gap');
    C.tick(s, 10, rnd());
    assert.ok(Math.abs(s.review!.held - 10) < 1e-6);
    s.w = wrongLine('gap');
    C.tick(s, 4, rnd());
    assert.ok(Math.abs(s.review!.held - 6) < 1e-6);
    s.ds = 'cloud';
    C.tick(s, 5, rnd());
    assert.ok(Math.abs(s.review!.held - 6) < 1e-6, 'paused on other datasets');
  });

  test('passing pays a minute or more of the photocells’ earnings, adds Hype, and opens the next review when it is ready', () => {
    const s = fresh1();
    C.tick(s, 0.1, rnd());
    s.w = bestLine('gap');
    s.hype = 5;
    s.lv.cell = 10;
    s.review!.held = s.review!.need - 0.05;
    const pay = C.reviewPay(s, C.REVIEWS[0]!);
    assert.ok(Math.abs(pay - C.REVIEWS[0]!.pay * C.rate(s) * C.DS.gap.val * C.labMult(s)) < 1e-6 * pay);
    assert.ok(C.REVIEWS.every(r => r.pay >= 60), 'every review pays at least a minute');
    const before = s.signal, ev = C.tick(s, 0.1, rnd());
    assert.deepEqual(ev, ['passed']);
    assert.ok(Math.abs(s.signal - before - pay) < 0.02 * pay, 'the pay, and a tenth of a second of photocells');
    assert.equal(s.hype, 6);
    assert.equal(s.reviews, 1);
    assert.equal(s.review, null);
    assert.ok(!C.tick(s, 1, rnd()).includes('opened'), 'review 2 waits for Noisy blobs');
    s.has.noisy = true;
    assert.ok(C.tick(s, 0.1, rnd()).includes('opened'));
  });

  test('a missed deadline costs one Hype, never signal, and the same review starts again', () => {
    const s = fresh1();
    s.hype = 3;
    C.tick(s, 0.1, rnd());
    const target = s.review!.target;
    s.ds = 'cloud';
    s.signal = 500;
    const ev = C.tick(s, C.REVIEWS[0]!.time, rnd());
    assert.ok(ev.includes('missed'));
    assert.equal(s.hype, 2);
    assert.ok(s.signal >= 500);
    assert.deepEqual([s.review!.i, s.review!.t, s.review!.held, s.review!.target], [0, 0, 0, target]);
  });

  test('Hype multiplies signal, raises overlap targets up to their cap, and stretches every hold', () => {
    const s = act1('noisy');
    const v = C.value(s);
    s.hype = 10;
    assert.ok(Math.abs(C.value(s) - C.K.HYPE ** 10 * v) < 1e-9 * v, 'each Hype point multiplies signal');
    assert.ok(C.K.HYPE > 1);
    const hydro = C.REVIEWS.findIndex(r => r.ds === 'hydro'), spec = C.REVIEWS[hydro]!;
    assert.ok(Math.abs(C.openReview(s, hydro).target - Math.min(spec.cap!, spec.target + 10 * C.K.HYPE_TARGET)) < 1e-9);
    s.hype = 1000;
    assert.equal(C.openReview(s, hydro).target, spec.cap);
    assert.equal(C.openReview(s, 0).target, 1, 'clean data always asks for 100%');
    s.hype = 10;
    assert.ok(Math.abs(C.openReview(s, 0).need - C.REVIEWS[0]!.hold * 1.3) < 1e-9);
  });

  test('press upgrades go on sale in order after Review 5, each adding its Hype', () => {
    const s = act1('radar', { reviews: 4, signal: 1e30 });
    assert.equal(C.visible(s, C.UP.find(u => u.id === 'pr_open')!), false);
    s.reviews = 5;
    let hype = s.hype;
    for (const [id, , h] of C.PRESS) {
      const later = C.PRESS.filter(p => !s.has[p[0]] && p[0] !== id);
      assert.ok(later.every(p => !C.visible(s, C.UP.find(u => u.id === p[0])!)), `only ${id} is for sale`);
      assert.equal(C.buy(s, id), true);
      hype += h;
      assert.equal(s.hype, hype);
    }
  });

  test('the final review waits until the last open review is passed', () => {
    const s = act1('radar', { reviews: 8, signal: 1e9 });
    for (const [id] of C.PRESS) s.has[id] = true;
    const xor = C.UP.find(u => u.id === 'xor')!;
    assert.ok(C.tick(s, 0.1, rnd()).includes('opened'));
    assert.equal(C.visible(s, xor), false, 'review 9 is open');
    s.review!.held = s.review!.need + 1;
    assert.ok(C.tick(s, 0.1, rnd()).includes('passed'));
    assert.equal(C.visible(s, xor), true);
    C.buy(s, 'xor');
    assert.ok(!C.tick(s, 1, rnd()).includes('opened'), 'no review during the demonstration');
  });
});

describe('offline progress', () => {
  test('photocells earn at current accuracy; nothing learns', () => {
    const s = withProblem('and', { w: bestLine('and') });
    s.lv.cell = 10;
    const w = [...s.w];
    const g = C.offline(s, 60);
    assert.ok(Math.abs(g - 10 * 60 * C.value(s)) < 1e-6);
    assert.deepEqual(s.w, w);
  });

  test('below break-even it earns nothing (and never takes signal away)', () => {
    const s = withProblem('and', { w: wrongLine('and'), signal: 500 });
    s.lv.cell = 10;
    assert.equal(C.offline(s, 60), 0);
    assert.equal(s.signal, 500);
  });
});

describe('the winter: a phase change, not a reset', () => {
  /** a state just after the Navy demonstration */
  const afterDemo = (): State => {
    const s = withProblem('drift');
    s.solved.drift = true;
    Object.assign(s.has, { hebb: true, ptron: true, noisy: true, xor: true });
    Object.assign(s, { wall: true, ds: 'xor', signal: 5000, life: 3e6, total: 4e6 });
    s.lv.cell = 55;
    return s;
  };
  const inWinter = (): State => {
    const s = afterDemo();
    C.enterWinter(s);
    return s;
  };
  const winterAll = (): State => {
    const s = inWinter();
    Object.assign(s.has, { p_island: true, p_ell: true, p_stripes: true, p_twin: true });
    return s;
  };
  const unitUp = C.UP.find((u): u is C.RepeatUpgrade => u.id === 'unit')!;
  /** lets the output settle on its weights */
  const settle = (s: State, sec = 2) => {
    const r = rnd();
    for (let k = 0; k < sec * 10; k++) C.tick(s, 0.1, r);
  };

  test('can only be entered once Act 1 is over', () => {
    assert.equal(C.enterWinter(C.fresh()), false);
    const s = afterDemo();
    assert.equal(C.enterWinter(s), true);
    assert.equal(C.enterWinter(s), false, 'only once');
  });

  test('closes the lab: signal and Insight start at zero, the photocells stop, a mainframe fires blind', () => {
    const s = inWinter();
    assert.equal(s.phase, 'winter');
    assert.equal(s.ds, 'xor');
    assert.equal(s.signal, 0);
    assert.equal(s.insight, 0);
    assert.equal(C.rate(s), C.K.MAINFRAME * C.WINTER.xor.start, 'the mainframe runs the units you have');
    C.tick(s, 60, rnd());
    assert.equal(s.signal, 0);
    assert.ok(s.insight > 0, 'the starting network is above break-even, so the mainframe earns');
    assert.deepEqual(C.UP.filter(u => C.visible(s, u)).map(u => u.id), ['unit'], 'only random units until XOR is solved');
    const was = s.insight;
    assert.ok(C.offline(s, 3600) > 0, 'the mainframe earns while you are away');
    assert.ok(s.insight > was);
    assert.equal(s.solved.drift, true, 'what you learned stays');
    assert.equal(s.total, 4e6);
  });

  test('a new network: the problem\'s first random units, seeded, the output already settled, above break-even and far from solved', () => {
    const s = winterAll();
    for (const id of C.WINTER_LADDER) {
      C.choose(s, id);
      const n = C.net(s)!;
      assert.equal(n.h.length, C.WINTER[id].start);
      assert.deepEqual(n, C.randomNet(id), 'the same units every time');
      assert.equal(n.trained, false);
      assert.ok(C.accuracy(s) > 0.6 && C.accuracy(s) < 0.9, `${id} starts at ${C.accuracy(s)}`);
    }
  });

  test('random units are bought per problem at rising prices, with Insight, up to a cap', () => {
    const s = winterAll();
    s.insight = 1e9;
    const price = () => C.cost(s, unitUp);
    assert.equal(price(), C.WINTER.xor.unit);
    assert.equal(C.buy(s, 'unit'), true);
    assert.equal(C.level(s, unitUp), C.WINTER.xor.start + 1);
    assert.equal(s.insight, 1e9 - C.WINTER.xor.unit);
    assert.ok(Math.abs(price() - C.WINTER.xor.unit * unitUp.rate) < 1e-9);
    C.choose(s, 'island');
    assert.equal(price(), C.WINTER.island.unit, 'each problem has its own units and prices');
    while (C.buy(s, 'unit'));
    assert.equal(C.net(s)!.h.length, C.K.MAXR);
    assert.equal(C.visible(s, unitUp), false);
    C.choose(s, 'xor');
    assert.equal(C.net(s)!.h.length, C.WINTER.xor.start + 1, 'XOR keeps its own');
  });

  test('a new unit has no say until the output settles on it, within a second', () => {
    const s = inWinter();
    s.insight = 1e9;
    const before = C.accuracy(s);
    C.buy(s, 'unit');
    const n = C.net(s)!;
    assert.equal(n.o[n.h.length - 1], 0);
    assert.equal(C.accuracy(s), before, 'nothing changes the instant you buy');
    settle(s, 1);
    assert.ok(Math.abs(n.o[n.h.length - 1]! - n.fit![n.h.length - 1]!) < 0.02);
  });

  test('accuracy climbs as units are bought, never dipping: 95% within 16 units on the first three problems, 30 on the last two', () => {
    const s = winterAll();
    s.insight = 1e30;
    const within: Record<WinterId, number> = { xor: 16, island: 16, ell: 16, stripes: 30, twin: 30 };
    for (const id of C.WINTER_LADDER) {
      C.choose(s, id);
      assert.equal(s.ds, id);
      let best = C.accuracy(s), at95 = 0;
      for (let k = C.WINTER[id].start; k < 32; k++) {
        C.buy(s, 'unit');
        settle(s);
        const a = C.accuracy(s);
        assert.ok(a >= best - 0.005, `${id} dipped from ${best} to ${a} at ${k + 1} units`);
        best = Math.max(best, a);
        if (!at95 && a >= 0.95) at95 = k + 1;
      }
      assert.ok(at95 && at95 <= within[id], `${id} reached 95% at ${at95} units`);
    }
  });

  test('your own correct samples earn Insight; mistakes cost 1.5× and Insight never goes negative', () => {
    const s = inWinter();
    const D = C.DATA.xor, ok = D.findIndex(p => C.predict(s, p) === p.t);
    const v = C.value(s);
    assert.equal(v, C.WINTER.xor.val);
    C.fire(s, 1, () => (ok + 0.5) / D.length, true);
    assert.equal(s.insight, v);
    assert.equal(s.signal, 0, 'signal stays at zero');
    const n = C.net(s)!;
    n.o = n.o.map(() => 0);
    n.fit = [...n.o];
    s.insight = 1;
    C.fire(s, 40, rnd(), true);
    assert.equal(s.insight, 0, 'a network that says red everywhere loses on XOR');
  });

  test('winter problems are solved by streak only in the winter: the lab\'s XOR can never be solved', () => {
    const lab = afterDemo();
    lab.streak = 500;
    assert.equal(C.checkSolve(lab), false);
    const s = inWinter();
    s.streak = C.WINTER.xor.need;
    assert.equal(C.checkSolve(s), true);
    assert.equal(s.solved.xor, true);
  });

  test('in the winter a mistake takes one off the streak, never below zero; in the lab it breaks it', () => {
    const s = inWinter(), D = C.DATA.xor;
    const right = D.findIndex(p => C.predict(s, p) === p.t), wrong = D.findIndex(p => C.predict(s, p) !== p.t);
    const at = (i: number) => () => (i + 0.5) / D.length;
    s.streak = 29;
    C.fire(s, 1, at(wrong), true);
    assert.equal(s.streak, 28);
    C.fire(s, 1, at(right), true);
    assert.equal(s.streak, 29);
    s.streak = 0;
    C.fire(s, 1, at(wrong), true);
    assert.equal(s.streak, 0);
    const lab = withProblem('and');
    lab.w = [1, 0, 0];
    const L = C.DATA.and, bad = L.findIndex(p => C.out(lab.w, p) !== p.t);
    lab.streak = 9;
    C.fire(lab, 1, () => (bad + 0.5) / L.length, true);
    assert.equal(lab.streak, 0);
  });

  test('every random unit raises the mainframe\'s output at once, on any problem', () => {
    const s = winterAll();
    s.insight = 1e9;
    settle(s);
    const perSecond = () => C.rate(s) * (C.accuracy(s) - C.K.LOSS * (1 - C.accuracy(s))) * C.value(s);
    const before = perSecond();
    C.buy(s, 'unit');
    assert.equal(C.rate(s), C.K.MAINFRAME * (C.WINTER.xor.start + 1));
    assert.ok(perSecond() > before, 'more Insight a second the moment it is bought, before the output settles');
    C.choose(s, 'island');
    assert.equal(C.wired(s), 2 * C.WINTER.xor.start + 1, 'XOR\'s units keep running');
    C.choose(s, 'xor');
    C.buy(s, 'unit');
    C.choose(s, 'island');
    assert.equal(C.rate(s), C.K.MAINFRAME * C.wired(s), 'units bought on a solved problem still count');
  });

  test('the research chain is paid in Insight and follows the problems', () => {
    const s = inWinter();
    s.signal = 1e12;
    s.insight = 1e30;
    const buyable = () => C.UP.filter(u => C.visible(s, u) && u.id !== 'unit').map(u => u.id).sort();
    assert.deepEqual(buyable(), []);
    s.solved.xor = true;
    assert.deepEqual(buyable(), ['night', 'p_island', 'r_linn', 'ug']);
    assert.equal(C.buy(s, 'r_linn'), true);
    assert.equal(s.signal, 1e12, 'signal is not spent');
    assert.equal(s.insight, 1e30 - C.UP.find(u => u.id === 'r_linn')!.base);
    assert.equal(C.buy(s, 'r_werbos'), false, 'needs the island solved');
    C.buy(s, 'p_island');
    assert.equal(s.ds, 'island');
    s.solved.island = true;
    assert.deepEqual(buyable(), ['night', 'p_ell', 'r_werbos', 'ug']);
    C.buy(s, 'r_werbos');
    C.buy(s, 'p_ell');
    s.solved.ell = true;
    C.buy(s, 'p_stripes');
    assert.equal(s.ds, 'stripes');
    assert.equal(C.buy(s, 'p_twin'), false, 'needs Stripes solved');
    s.solved.stripes = true;
    C.buy(s, 'p_twin');
    assert.equal(C.buy(s, 'r_rumel'), false, 'needs Two islands solved');
    s.solved.twin = true;
    s.insight = 0;
    assert.equal(C.buy(s, 'r_rumel'), false, 'unaffordable');
  });

  test('undergraduates fire for you once XOR is solved: income, and samples that count toward your streak', () => {
    const s = winterAll();
    const ug = C.UP.find(u => u.id === 'ug')!;
    assert.equal(C.visible(s, ug), false, 'not before XOR is solved');
    s.solved.xor = true;
    s.insight = 1e9;
    for (let k = 0; k < 10; k++) C.buy(s, 'ug');
    assert.equal(C.hands(s), 10 * C.K.UG);
    C.buy(s, 'unit');
    for (let k = 0; k < 10; k++) C.buy(s, 'unit');
    settle(s);
    s.streak = 0;
    const r = rnd();
    for (let k = 0; k < 30; k++) C.tick(s, 0.1, r);
    assert.ok(s.streak >= 15, `the streak grew to ${s.streak} in 3 s without a click`);
    const was = s.insight;
    C.offline(s, 60);
    assert.ok(s.insight - was > 60 * C.rate(s) * 0.5 * C.value(s), 'they work while you are away too');
  });

  test('terminals go on sale with the hundredth undergraduate: they then fire at the mainframe\'s speed', () => {
    const s = winterAll();
    s.solved.xor = true;
    s.insight = 1e30;
    s.has.c_dram = true;
    const ta = C.UP.find(u => u.id === 'w_ta')!;
    for (let k = 0; k < C.K.TA_AT - 1; k++) C.buy(s, 'ug');
    assert.equal(C.visible(s, ta), false);
    C.buy(s, 'ug');
    C.buy(s, 'night');
    assert.equal(C.visible(s, ta), true);
    const was = C.hands(s);
    assert.equal(C.buy(s, 'w_ta'), true);
    assert.equal(C.hands(s), was * C.mainframeMult(s));
    assert.equal(C.mainframeMult(s), C.K.CHIP * C.K.NIGHT);
  });

  test('the night shift doubles the mainframe a level; Hopfield and Boltzmann follow the machines and problems', () => {
    const s = winterAll();
    s.solved.xor = true;
    s.insight = 1e30;
    const base = C.rate(s);
    C.buy(s, 'night');
    C.buy(s, 'night');
    assert.equal(C.rate(s), base * C.K.NIGHT ** 2);
    assert.equal(C.buy(s, 'r_hop'), false, 'needs the Altair');
    s.has.c_altair = true;
    const v = C.value(s);
    assert.equal(C.buy(s, 'r_hop'), true);
    assert.equal(C.value(s), v * C.WINTER_X.r_hop!);
    assert.equal(C.buy(s, 'r_boltz'), false, 'needs Two islands solved');
    s.solved.twin = true;
    assert.equal(C.buy(s, 'r_boltz'), true);
  });

  test('every winter one-time upgrade multiplies income by at least ×5: Insight per sample, the mainframe or the undergraduates', () => {
    const chips: string[] = C.CHIPS.map(c => c[0]);
    for (const u of C.UP.filter(u => u.phase === 'winter' && u.once && !u.ds && u.id !== 'r_rumel')) {
      if (u.id === 'w_ta') continue; // multiplies undergraduates by the mainframe's speed-up, ×5 from the first chip
      const x = chips.includes(u.id) ? C.K.CHIP : C.WINTER_X[u.id] ?? 1;
      assert.ok(x >= 5, `${u.id} ×${x}`);
    }
    assert.ok(C.K.WPROOF >= 2.5, 'a solved problem multiplies too');
  });

  test('the semiconductor upgrades come in order, each speeding up the mainframe', () => {
    const s = winterAll();
    Object.assign(s.solved, { xor: true, island: true });
    s.insight = 1e30;
    const base = C.rate(s), chips = C.CHIPS.map(c => c[0]);
    assert.equal(C.buy(s, 'c_dram'), false, 'not before Werbos');
    s.has.r_werbos = true;
    assert.equal(C.buy(s, 'c_4004'), false, 'in order');
    assert.equal(C.buy(s, 'c_dram'), true);
    assert.equal(C.buy(s, 'c_4004'), true);
    assert.equal(C.buy(s, 'c_altair'), false, 'needs the L solved');
    s.solved.ell = true;
    assert.equal(C.buy(s, 'c_altair'), true);
    assert.equal(C.buy(s, 'c_vax'), false, 'needs Stripes solved');
    s.solved.stripes = true;
    assert.equal(C.buy(s, 'c_vax'), true);
    assert.ok(chips.every(c => s.has[c]));
    assert.equal(C.rate(s), base * C.K.CHIP ** 4 + C.K.STUDENT, 'the mainframe runs faster, the student as before');
  });

  test('opening a new late problem never lowers output: its starting network out-earns the last one at 95%', () => {
    const net = (a: number) => a - C.K.LOSS * (1 - a);
    const s = winterAll();
    for (const [prev, next] of [['ell', 'stripes'], ['stripes', 'twin']] as const) {
      C.choose(s, next);
      const start = C.accuracy(s);
      assert.ok(C.WINTER[next].val * net(start) > C.WINTER[prev].val * net(0.95), `${next} starts at ${start}`);
    }
  });

  test('Linnainmaa rewires the weakest unit every few seconds and keeps only what helps: accuracy rises and never falls', () => {
    const s = inWinter();
    s.insight = 1e9;
    C.buy(s, 'unit');
    C.buy(s, 'unit');
    settle(s);
    const start = C.accuracy(s), n = C.net(s)!;
    s.has.r_linn = true;
    const r = rnd();
    let best = start;
    for (let k = 0; k < 1800; k++) {
      C.tick(s, 0.1, r);
      if (k % 10 === 9) {
        assert.ok(C.accuracy(s) >= best - 1e-9, `fell from ${best} to ${C.accuracy(s)}`);
        best = C.accuracy(s);
      }
    }
    assert.equal(n.h.length, 4, 'rewiring replaces units, it does not add them');
    assert.ok((n.edits ?? 0) > 2 + 2, 'some rewirings were kept');
    assert.ok(C.accuracy(s) >= start + 0.1, `3 minutes took XOR from ${start} to ${C.accuracy(s)} with 4 units`);
  });

  test('Werbos: every line drifts down the gradient, and a graduate student fires on their own', () => {
    const s = winterAll();
    s.insight = 1e9;
    C.choose(s, 'ell');
    C.buy(s, 'unit');
    C.buy(s, 'unit');
    settle(s);
    const start = C.accuracy(s), n = C.net(s)!, lines = JSON.stringify(n.h);
    s.has.r_werbos = true;
    assert.equal(C.rate(s), C.K.MAINFRAME * C.wired(s) + C.K.STUDENT);
    s.insight = 0;
    settle(s, 60);
    assert.notEqual(JSON.stringify(n.h), lines, 'the lines moved');
    assert.ok(C.accuracy(s) > start, `the L went from ${start} to ${C.accuracy(s)}`);
    assert.ok(s.insight > 0);
    assert.equal(s.streak, 0, 'only your own Fire proves a problem');
  });
});

describe('backpropagation (the spring)', () => {
  const ready = (): State => {
    const s = C.fresh();
    Object.assign(s, { wall: true });
    C.enterWinter(s);
    Object.assign(s.solved, { xor: true, island: true, ell: true, stripes: true, twin: true });
    Object.assign(s.has, { p_island: true, p_ell: true, p_stripes: true, p_twin: true, r_linn: true, r_werbos: true });
    s.ds = 'ell';
    s.insight = C.UP.find(u => u.id === 'r_rumel')!.base;
    return s;
  };

  test('arrives with the last research: smooth units, from random weights, back on XOR', () => {
    const s = ready();
    s.nets.xor = C.randomNet('xor');
    s.insight += 500;
    assert.equal(C.buy(s, 'r_rumel'), true);
    assert.equal(s.insight, 0, 'the winter\'s numbers stay in the winter');
    assert.equal(s.wunits.xor, C.WINTER.xor.start, 'the winter\'s units are remembered');
    assert.equal(s.phase, 'spring');
    assert.equal(s.ds, 'xor');
    const n = C.net(s)!;
    assert.equal(n.trained, true);
    assert.equal(n.epochs, 0);
    assert.ok(C.accuracy(s) < C.K.LEARNED, 'it has to learn');
  });

  test('learns XOR in a watchable few seconds, then says so once', () => {
    const s = ready();
    C.buy(s, 'r_rumel');
    const r = rnd();
    let thawAt = -1;
    for (let t = 0; t < 120 && thawAt < 0; t += 0.1) if (C.tick(s, 0.1, r).includes('thaw')) thawAt = t;
    assert.ok(thawAt > 3 && thawAt < 20, `learned after ${thawAt.toFixed(1)} s`);
    assert.ok(C.accuracy(s) >= C.K.LEARNED);
    assert.equal(s.thawed, true);
    for (let i = 0; i < 50; i++) assert.ok(!C.tick(s, 0.1, r).includes('thaw'));
  });

  test('firing does nothing: the machine has taken over', () => {
    const s = ready();
    C.buy(s, 'r_rumel');
    const before = s.insight;
    C.fire(s, 10, rnd(), true);
    assert.equal(s.insight, before);
    assert.equal(s.streak, 0);
  });
});

describe('Act 2, the spring: design, train, prove', () => {
  /** in the spring on problem d, with XOR learned and every problem owned (the second layer, which
      multiplies citations, only where a test asks for it) */
  const spring = (d: SpringId, extra: Partial<State> = {}): State => {
    const s = C.fresh();
    Object.assign(s, { phase: 'spring', thawed: true, ds: d });
    Object.assign(s.has, { r_rumel: true, p_rings: true, p_moons: true, p_spiral: true, p_checker: true });
    return Object.assign(s, extra);
  };
  /** epochs until the bot's planned network holds the target on the test set, or -1 */
  const learnsIn = (d: SpringId, data: number, draw: number, max = 6000): number => {
    const s = spring(d);
    s.has.r_deep = true;
    s.lv.data = data;
    s.nets[d] = C.springNet(d, draw);
    C.setUnits(s, 1, PLAN[d].h1);
    C.setUnits(s, 2, PLAN[d].h2);
    const n = C.net(s)!, D = C.trainSet(s, d);
    for (let e = 1; e <= max; e++) {
      C.trainEpoch(n, D, PLAN[d].lr);
      if (e % 20 === 0 && C.testAccuracy(s) >= C.SPRING[d].target) return e;
    }
    return -1;
  };

  test('every problem is learnable by the planned network from one of its first three starting draws', () => {
    for (const d of C.SPRING_LADDER) {
      const data = d === 'moons' || d === 'checker' ? 1 : 0;
      const hits = [0, 1, 2].map(k => learnsIn(d, data, k, d === 'xor' ? 2000 : 6000));
      assert.ok(hits.some(e => e > 0), `${d}: ${hits}`);
    }
  });

  test('Two moons: 24 points are learned perfectly and still miss the test target; more data fixes it', () => {
    const s = spring('moons');
    C.setUnits(s, 1, 3);
    const n = C.net(s)!;
    for (let e = 0; e < 3000; e++) C.trainEpoch(n, C.trainSet(s, 'moons'), 1);
    assert.equal(C.accuracy(s), 1, 'the training set is memorised');
    assert.ok(C.testAccuracy(s) < C.SPRING.moons.target, `test ${C.testAccuracy(s)}`);
    assert.ok(learnsIn('moons', 1, 0) > 0, 'with 48 points it generalises');
  });

  test('test points are held out: never trained on, and not in the training pool', () => {
    for (const d of C.SPRING_LADDER) {
      const pool = new Set(C.DATA[d].map(p => `${p.x},${p.y}`));
      assert.equal(C.TEST[d].filter(p => pool.has(`${p.x},${p.y}`)).length, 0, d);
      assert.equal(C.TEST[d].length, 100);
    }
    const s = spring('rings');
    assert.equal(C.trainSet(s, 'rings').length, 60);
    s.lv.data = 2;
    assert.equal(C.trainSet(s, 'rings').length, 240);
  });

  test('adding a unit keeps every trained weight, and the boundary, until it learns', () => {
    const s = spring('rings');
    const n = C.net(s)!;
    for (let e = 0; e < 200; e++) C.trainEpoch(n, C.trainSet(s, 'rings'), 1);
    const grid = () => Array.from({ length: 400 }, (_, i) => C.netAt(n, (i % 20) / 10 - 0.95, Math.floor(i / 20) / 10 - 0.95)).join();
    const before = grid(), h0 = JSON.stringify(n.h);
    n.rounds = 3;
    assert.equal(C.setUnits(s, 1, 3), true);
    assert.equal(n.h.length, 3);
    assert.equal(JSON.stringify(n.h.slice(0, 2)), h0);
    assert.equal(grid(), before, 'the new unit has no say yet');
    assert.equal(n.rounds, 0, 'a new design starts the proof over');
    C.setUnits(s, 1, 2);
    assert.equal(JSON.stringify(n.h), h0);
    assert.equal(grid(), before);
  });

  test('the second layer needs research; units stay within 1–16 per layer', () => {
    const s = spring('spiral');
    delete s.has.r_deep;
    assert.equal(C.setUnits(s, 2, 4), false);
    s.has.r_deep = true;
    assert.equal(C.setUnits(s, 2, 4), true);
    const n = C.net(s)!;
    assert.equal(n.h2!.length, 4);
    assert.equal(n.h2![0]!.length, n.h.length + 1);
    assert.equal(n.o.length, 5);
    C.setUnits(s, 1, 5);
    assert.ok(n.h2!.every(w => w.length === 6));
    C.setUnits(s, 1, 0);
    assert.equal(n.h.length, 1);
    C.setUnits(s, 2, 99);
    assert.equal(n.h2!.length, C.K.MAXU);
    C.setUnits(s, 2, 0);
    assert.equal(n.h2, undefined);
    assert.equal(n.o.length, 2);
    assert.equal(C.units(n), 1);
  });

  test('a proof is five test evaluations in a row above target; it multiplies citations and pays PROOF_SEC of them', () => {
    const s = spring('xor');
    const n = C.net(s)!;
    for (let e = 0; e < 600; e++) C.trainEpoch(n, C.trainSet(s, 'xor'), 1);
    assert.ok(C.testAccuracy(s) >= C.SPRING.xor.target);
    s.train = false;
    const r = rnd(), ev: C.TickEvent[] = [];
    for (let i = 0; i < (C.K.EVAL * C.K.ROUNDS) / 0.5 - 1; i++) ev.push(...C.tick(s, 0.5, r));
    assert.equal(ev.length, 0, 'not yet');
    assert.equal(n.rounds, C.K.ROUNDS - 1);
    ev.push(...C.tick(s, 0.5, r));
    assert.deepEqual(ev, ['proved']);
    assert.equal(s.proved.xor, 2);
    const rate = C.SPRING.xor.cite * C.K.PROOF_X * 2;
    assert.ok(Math.abs(C.citations(s) - rate) < 1e-9, 'XOR at par: its citations ×5');
    assert.ok(Math.abs(s.insight - C.K.PROOF_SEC * rate) < 0.1, `paid ${s.insight}`);
    // the same network again earns nothing more than citations
    const i0 = s.insight;
    for (let i = 0; i < 60; i++) assert.deepEqual(C.tick(s, 0.5, r), []);
    assert.ok(Math.abs(s.insight - i0 - 30 * C.citations(s)) < 0.5);
  });

  test('elegance: ×2 at par, less above; a leaner proof later raises the multiplier and pays for the rise', () => {
    assert.equal(C.elegance('rings', 3), 2);
    assert.equal(C.elegance('rings', 2), 2);
    assert.equal(C.elegance('rings', 6), 1.5);
    const s = spring('rings', { proved: { rings: 6 } });
    C.setUnits(s, 1, 3);
    const n = C.net(s)!;
    // it overshoots later, so stop as soon as it holds the target: the player's Train switch
    for (let e = 0; e < 3000 && C.testAccuracy(s) < C.SPRING.rings.target; e++) C.trainEpoch(n, C.trainSet(s, 'rings'), 1);
    assert.ok(C.testAccuracy(s) >= C.SPRING.rings.target, 'the first draw, grown to three units, solves the rings');
    s.train = false;
    const r = rnd(), ev: C.TickEvent[] = [];
    for (let i = 0; i < 22; i++) ev.push(...C.tick(s, 0.5, r));
    assert.deepEqual(ev, ['leaner']);
    assert.equal(s.proved.rings, 3);
    // 10 s of citations at ×1.5 elegance, the proof's 30 s of the rise, then 1 s at ×2
    const at = (e: number) => C.SPRING.rings.cite * C.K.PROOF_X * e;
    const want = 10 * at(1.5) + C.K.PROOF_SEC * (at(2) - at(1.5)) + 1 * at(2);
    assert.ok(Math.abs(s.insight - want) < 0.5, `paid ${s.insight}, expected ${want}`);
  });

  test('Train off stops backprop; the learning rate dial is bounded', () => {
    const s = spring('rings', { train: false });
    C.tick(s, 5, rnd());
    assert.equal(C.net(s)!.epochs, 0);
    C.setTrain(s, true);
    C.tick(s, 1, rnd());
    assert.equal(C.net(s)!.epochs, C.K.EPOCHS);
    s.lv.ws = 2;
    assert.equal(C.epochRate(s), C.K.EPOCHS * C.K.WS ** 2);
    C.setLr(s, 1e6);
    assert.equal(C.lrOf(C.net(s)!), C.K.LR_MAX);
    C.setLr(s, 0);
    assert.equal(C.lrOf(C.net(s)!), C.K.LR_MIN);
  });

  test('a runaway learning rate saturates instead of overflowing', () => {
    const s = spring('spiral');
    s.has.r_deep = true;
    C.setUnits(s, 2, 6);
    const n = C.net(s)!;
    for (let e = 0; e < 300; e++) C.trainEpoch(n, C.trainSet(s, 'spiral'), C.K.LR_MAX);
    assert.ok([...n.h.flat(), ...n.h2!.flat(), ...n.o].every(Number.isFinite));
    assert.ok(Number.isFinite(n.loss));
  });

  test('new weights redraw the same design, and differ', () => {
    const s = spring('rings');
    C.setUnits(s, 1, 5);
    const h = JSON.stringify(C.net(s)!.h);
    assert.equal(C.newWeights(s), true);
    const n = C.net(s)!;
    assert.equal(n.h.length, 5);
    assert.equal(n.draw, 1);
    assert.notEqual(JSON.stringify(n.h), h);
  });

  test('citations pay Insight per second for every proved problem, online and offline', () => {
    const s = spring('rings', { proved: { xor: 2, rings: 4 } });
    // the problems' own citations, multiplied by each proof: ×2.5 × elegance
    const rate = (C.SPRING.xor.cite + C.SPRING.rings.cite) * C.K.PROOF_X * 2 * C.K.PROOF_X * 1.75;
    assert.ok(Math.abs(C.citations(s) - rate) < 1e-9);
    s.train = false;
    C.tick(s, 1, rnd());
    assert.ok(Math.abs(s.insight - rate) < 1e-9);
    assert.ok(Math.abs(C.offline(s, 100) - rate * 100) < 1e-9);
  });

  test('the spring sells problems, research, data, workstations, students and postdocs, in order', () => {
    const s = C.fresh();
    Object.assign(s, { phase: 'spring', thawed: true, ds: 'xor', insight: 1e30, signal: 0 });
    const buyable = () => C.UP.filter(u => C.visible(s, u)).map(u => u.id).sort();
    assert.deepEqual(buyable(), []);
    s.proved.xor = 2;
    assert.deepEqual(buyable(), ['gs', 'p_rings', 't_mom', 'ws']);
    C.buy(s, 'p_rings');
    assert.equal(s.ds, 'rings');
    assert.deepEqual(C.avail(s), ['xor', 'rings']);
    s.proved.rings = 3;
    assert.deepEqual(buyable(), ['c_nips', 'gs', 'p_moons', 't_mom', 't_stop', 'ws']);
    C.buy(s, 'p_moons');
    assert.ok(buyable().includes('t_obd'));
    assert.ok(buyable().includes('pd'));
    assert.ok(buyable().includes('data'));
    C.buy(s, 'data');
    C.buy(s, 'data');
    assert.equal(s.lv.data, 2);
    assert.ok(!buyable().includes('data'), 'at most twice');
    assert.equal(C.buy(s, 'data'), false);
    assert.ok(!buyable().includes('r_deep'));
    s.proved.moons = 3;
    for (const id of ['p_spiral', 'r_deep']) assert.ok(buyable().includes(id as C.UpgradeId), id);
    assert.ok(!buyable().includes('t_batch'));
    C.buy(s, 'p_spiral');
    assert.ok(buyable().includes('t_batch'));
    s.proved.spiral = 12;
    assert.ok(buyable().includes('p_checker'));
    assert.ok(buyable().includes('c_jnl'));
    assert.equal(s.signal, 0);
    assert.ok(s.insight < 1e30);
    // students and postdocs have no limit
    for (let i = 0; i < 200; i++) C.buy(s, 'gs');
    assert.equal(s.lv.gs, 200);
  });

  /** epochs until a network of h1 + h2 units from draw 0 holds the target, with the given techniques */
  const epochsTo = (d: SpringId, h1: number, h2: number, data: number, lr: number, tech: C.Tech): number => {
    const s = spring(d);
    s.lv.data = data;
    const n = C.springNet(d, 0, h1, h2), D = C.trainSet(s, d);
    for (let e = 1; e <= 4000; e++) {
      C.trainEpoch(n, D, lr, tech);
      if (e % 20 === 0 && C.testAccuracy(s, n) >= C.SPRING[d].target) return e;
    }
    return Infinity;
  };

  test('momentum trains the spiral much faster at the same dial setting', () => {
    const plain = epochsTo('spiral', 6, 6, 1, 1, C.PLAIN), mom = epochsTo('spiral', 6, 6, 1, 1, { mom: C.K.MOM, batch: 0 });
    assert.ok(mom < plain * 0.5, `momentum ${mom}, plain ${plain}`);
  });

  test('online updates beat the plain rule at its best dial setting on the big checkerboard', () => {
    const plain = epochsTo('checker', 4, 4, 1, 3, C.PLAIN), online = epochsTo('checker', 4, 4, 1, 1, { mom: 0, batch: C.K.BATCH });
    assert.ok(online < plain * 0.5, `online ${online}, plain ${plain}`);
  });

  test('research switches the techniques on, and journals multiply citations', () => {
    const s = spring('rings', { proved: { xor: 2 } });
    assert.deepEqual(C.tech(s), C.PLAIN);
    s.has.t_mom = s.has.t_batch = true;
    assert.deepEqual(C.tech(s), { mom: C.K.MOM, batch: C.K.BATCH });
    delete s.has.t_mom;
    delete s.has.t_batch;
    // every spring purchase raises citations: one-time upgrades at least ×5, repeatables ×2 a level,
    // students and postdocs add citations of their own
    for (const u of C.UP) {
      if (u.phase !== 'spring' || (u.once && u.ds)) continue;
      const before = C.citations(s);
      if (u.once) s.has[u.id] = true;
      else s.lv[u.id]++;
      const x = C.citations(s) / before;
      // the alumni network multiplies students only (its own test: ×8 in play, where students are many)
      if (u.id === 'alumni') assert.ok(x > 1, u.id);
      else if (u.once) assert.ok(x >= 5, `${u.id} ×${x}`);
      else if (C.CITES[u.id]) assert.equal(x, 2, u.id);
      else assert.ok(C.PRODUCERS[u.id]! > 0 && x > 1, u.id);
    }
  });

  test('the alumni network goes on sale at 200 students ever enrolled and makes each student and postdoc 100 times as productive', () => {
    const s = spring('rings', { proved: { xor: 2 }, insight: 1e30 });
    const alumni = C.UP.find(u => u.id === 'alumni')!;
    s.lv.gs = 200;
    s.hired = 199;
    assert.equal(C.visible(s, alumni), false);
    s.hired = 200;
    assert.equal(C.visible(s, alumni), true);
    const students = () => C.citeBase(s) - C.SPRING.xor.cite;
    assert.equal(students(), 200 * C.PRODUCERS.gs!);
    assert.equal(C.buy(s, 'alumni'), true);
    assert.equal(students(), 200 * C.PRODUCERS.gs! * C.K.ALUMNI);
    s.lv.gs++;
    assert.equal(students(), 201 * C.PRODUCERS.gs! * C.K.ALUMNI, 'every student hired later counts 100 times too');
    s.lv.pd = 3;
    assert.equal(students(), (201 * C.PRODUCERS.gs! + 3 * C.PRODUCERS.pd!) * C.K.ALUMNI, 'postdocs are former students: they count 100 times too');
  });

  test('a postdoc costs a graduate student enrolled for 60 s, two once postdocs outnumber students, and never Insight', () => {
    const s = spring('moons', { proved: { xor: 2, rings: 3 }, has: { p_rings: true, p_moons: true }, insight: 1e30 });
    for (let i = 0; i < 3; i++) assert.equal(C.buy(s, 'gs'), true);
    assert.deepEqual([s.lv.gs, s.hired, s.enrolled.length], [3, 3, 3]);
    const pd = C.UP.find(u => u.id === 'pd')!;
    assert.equal(C.visible(s, pd), true);
    assert.equal(C.graduates(s), 0);
    assert.equal(C.nextGraduate(s), C.K.GRAD);
    assert.equal(C.buy(s, 'pd'), false, 'nobody has been enrolled for a minute');
    s.t += C.K.GRAD - 1;
    assert.equal(C.buy(s, 'gs'), true, 'a fourth student, a minute behind');
    s.t += 1;
    assert.equal(C.graduates(s), 3);
    assert.equal(C.cost(s, pd), 1);
    const insight = s.insight;
    assert.equal(C.buy(s, 'pd'), true);
    assert.equal(s.insight, insight, 'postdocs cost no Insight');
    assert.deepEqual([s.lv.gs, s.lv.pd, s.hired], [3, 1, 4], 'the oldest student graduates; the hire count stays');
    assert.equal(C.buy(s, 'pd'), true);
    assert.deepEqual([s.lv.gs, s.lv.pd], [2, 2]);
    assert.equal(C.cost(s, pd), 1, 'as many postdocs as students: still one');
    assert.equal(C.buy(s, 'pd'), true);
    assert.deepEqual([s.lv.gs, s.lv.pd], [1, 3]);
    assert.equal(C.cost(s, pd), 2, 'more postdocs than students: one graduates, one drops out');
    assert.equal(C.graduates(s), 0, 'the fourth student is not ready yet');
    assert.equal(C.buy(s, 'pd'), false);
    C.buy(s, 'gs');
    s.t += C.K.GRAD;
    assert.equal(C.graduates(s), 2);
    assert.equal(C.buy(s, 'pd'), true);
    assert.deepEqual([s.lv.gs, s.lv.pd], [0, 4]);
    // the student's price follows students ever enrolled, so graduating them does not make them cheaper
    const gs = C.UP.find(u => u.id === 'gs')!;
    assert.equal(C.cost(s, gs), gs.base * (gs as C.RepeatUpgrade).rate ** 5);
  });

  test('time away counts toward graduation', () => {
    const s = spring('moons', { proved: { xor: 2, rings: 3 }, has: { p_rings: true, p_moons: true }, insight: 1e30 });
    C.buy(s, 'gs');
    C.offline(s, C.K.GRAD);
    assert.equal(C.graduates(s), 1);
  });

  test('early stopping rests a run that holds its target, and only then', () => {
    const s = spring('xor', { has: { t_stop: true } });
    const n = C.net(s)!;
    assert.equal(C.holding(s, n), false);
    C.tick(s, 1, rnd());
    assert.equal(n.epochs, C.K.EPOCHS, 'below target it trains');
    for (let e = 0; e < 600; e++) C.trainEpoch(n, C.trainSet(s, 'xor'), 1);
    assert.equal(C.holding(s, n), true);
    const e0 = n.epochs;
    C.tick(s, 1, rnd());
    assert.equal(n.epochs, e0, 'at target it rests');
    delete s.has.t_stop;
    C.tick(s, 1, rnd());
    assert.equal(n.epochs, e0 + C.K.EPOCHS);
  });

  test('Optimal Brain Damage removes the unit that matters least; without it, the newest goes', () => {
    const s = spring('rings');
    C.setUnits(s, 1, 4);
    const n = C.net(s)!;
    n.o = [2, 0.01, -3, 1.5, 0];
    const h = n.h.map(w => [...w]);
    C.setUnits(s, 1, 3);
    assert.deepEqual(n.h, h.slice(0, 3), 'the newest unit goes');
    s.has.t_obd = true;
    n.o = [2, 0.01, -3, 0];
    C.setUnits(s, 1, 2);
    assert.deepEqual(n.h, [h[0], h[2]], 'the unit with the smallest output weight goes');
    assert.deepEqual(n.o, [2, -3, 0]);
    // through a second layer, a first-layer unit matters as much as its weights into it
    C.setUnits(s, 1, 3);
    C.setUnits(s, 2, 2);
    n.h2 = [[1, 1, 0.001, 0], [-1, 1, 0.002, 0]];
    C.setUnits(s, 1, 2);
    assert.deepEqual(n.h2.map(w => w.length), [3, 3]);
    assert.equal(C.weakest(n, 2), Math.abs(n.o[0]!) <= Math.abs(n.o[1]!) ? 0 : 1);
  });

  test('graduate students sweep the learning rate on your design, one rate at a time', () => {
    const s = spring('xor');
    const n = C.net(s)!;
    C.tick(s, C.K.SWEEP, rnd());
    assert.equal(n.swept, undefined, 'no students, no sweep');
    s.lv.gs = 1;
    C.tick(s, C.K.SWEEP / 2, rnd());
    assert.equal(n.swept!.length, Math.floor(C.SWEEP_LRS.length / 2), 'half the time, half the rates');
    assert.equal(C.lrHint(n), null, 'no advice until the sweep is done');
    C.tick(s, C.K.SWEEP / 2 + 0.01, rnd());
    const h = C.lrHint(n)!;
    assert.ok(h, 'done');
    const b = C.SWEEP_LRS.indexOf(h.best);
    assert.equal(h.lo, C.SWEEP_LRS[Math.max(0, b - 1)]);
    assert.equal(h.hi, C.SWEEP_LRS[Math.min(C.SWEEP_LRS.length - 1, b + 1)]);
    assert.ok(n.swept!.every((v, i) => v >= n.swept![b]! || i === b));
    // new weights keep the advice (same design); a new design starts the sweep over
    C.newWeights(s);
    assert.deepEqual(C.lrHint(C.net(s)!), h);
    C.setUnits(s, 1, 3);
    assert.equal(C.lrHint(C.net(s)!), null);
    // a new student makes the sweeps longer, so they start over too
    C.tick(s, C.K.SWEEP + 0.01, rnd());
    assert.ok(C.lrHint(C.net(s)!));
    s.insight = 1e6;
    s.proved.moons = 3;
    assert.equal(C.buy(s, 'gs'), true);
    assert.equal(C.lrHint(C.net(s)!), null);
  });

  test('a short sweep can mislead; more students run longer sweeps that get it right', () => {
    // the spiral with momentum and online updates trains at 0.1 and fails at 0.3 (see the plan):
    // one student's short sweep favours 0.3, which looks best early; three students find 0.1
    const best = (gs: number) => {
      const s = spring('spiral', { has: { r_deep: true, t_mom: true, t_batch: true } });
      s.lv.data = 2;
      s.lv.gs = gs;
      const n = C.springNet('spiral', 0, 6, 6);
      n.swept = C.SWEEP_LRS.map(lr => C.trialLoss(s, n, lr));
      return C.lrHint(n)!.best;
    };
    assert.equal(best(1), 0.3);
    assert.equal(best(3), 0.1);
    assert.equal(PLAN.spiral.both, 0.1);
  });

  test('the spring offers every problem it has, with a tick on the proved ones', () => {
    const s = spring('rings', { proved: { xor: 2 } });
    assert.deepEqual(C.chips(s), C.SPRING_LADDER);
    assert.equal(C.done(s, 'xor'), true);
    assert.equal(C.done(s, 'rings'), false);
  });
});
