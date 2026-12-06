// Unit tests for the game rules in src/core.js. Each block names the design decision it protects
// (see docs/handover.md, "Prototype decision log"), so a failing test says which promise broke.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/core.ts';
import type { DatasetId, LadderId, Point, State, Weights } from '../src/core.ts';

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

describe('Insight counts net earnings (round 5)', () => {
  test('idling at zero signal while losing earns nothing toward Insight', () => {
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

  test('Insight is floor(√(earnings ÷ 70,000))', () => {
    const s = C.fresh();
    s.life = 49 * C.K.INS_DIV;
    assert.equal(C.insightGain(s), 7);
    s.life = 49 * C.K.INS_DIV - 1;
    assert.equal(C.insightGain(s), 6);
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

  test('a probe costs 4× the dataset value, reveals one label, and is refused when unaffordable', () => {
    const s = withProblem('cloud', { signal: 100 });
    const cost = C.probeCost(s);
    assert.equal(cost, Math.ceil(4 * C.DS.cloud.val));
    assert.equal(C.probe(s, 3), true);
    assert.equal(s.signal, 100 - cost);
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
    assert.ok(Math.abs(C.cost(s, cell) - 12 * 1.2 ** 3) < 1e-9);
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
    s.signal = 1e9;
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

describe('the Navy demonstration (round 4: a scene, not a trap)', () => {
  const atDemo = () => {
    const s = withProblem('drift');
    Object.assign(s.solved, { drift: true });
    Object.assign(s.has, { hebb: true, ptron: true, noisy: true });
    s.signal = 400000;
    s.lv.cell = 40;
    return s;
  };

  test('is free and starts a scene on XOR', () => {
    const s = atDemo();
    assert.equal(C.cost(s, C.UP.find(u => u.id === 'xor')!), 0);
    assert.equal(C.buy(s, 'xor'), true);
    assert.equal(s.ds, 'xor');
    assert.ok(s.scene);
  });

  test('drains signal on a fixed 40 s schedule with beats at 10, 20 and 30 s, then unlocks the winter', () => {
    const s = atDemo();
    C.buy(s, 'xor');
    const start = s.scene!.start, r = rnd(), events: [string, number][] = [];
    for (let i = 1; i <= 400; i++) {
      const ev = C.tick(s, 0.1, r);
      events.push(...ev.map((e): [string, number] => [e, Math.round(s.t * 10) / 10]));
      if (i === 200) assert.ok(s.signal <= start * 0.5 + 1e-6, 'half gone at 20 s');
    }
    const at = Object.fromEntries(events);
    assert.deepEqual(Object.keys(at), ['beat1', 'beat2', 'beat3', 'wall']);
    assert.ok(Math.abs(at.beat1! - 10) < 0.15 && Math.abs(at.beat2! - 20) < 0.15 && Math.abs(at.beat3! - 30) < 0.15);
    assert.equal(s.scene, null);
    assert.equal(s.winter, true);
    assert.equal(s.signal, 0);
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
    C.tick(s, C.K.SCENE + 1, rnd());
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

describe('the AI Winter reset (prototype only; becomes a phase change in Act 2)', () => {
  test('is refused before the demonstration', () => {
    assert.equal(C.winter(C.fresh()), null);
  });

  test('banks Insight and keeps solved problems and lifetime totals', () => {
    const s = withProblem('drift', { winter: true, life: 49 * C.K.INS_DIV, total: 123 });
    s.solved.drift = true;
    const k = C.winter(s)!;
    assert.equal(k.insight, 7);
    assert.equal(k.run, 2);
    assert.equal(k.total, 123);
    assert.equal(k.signal, 0);
    assert.equal(k.solved.drift, true);
  });
});
