// Tests for the One Banana Two Banana mockup (mockups/banana/). The golden pacing test plays whole games
// with the bot; if a change moved the pacing on purpose, review `pnpm pace:banana` and accept it with
// `pnpm pace:banana --write-baseline`. The unit tests below each name the rule they protect.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../mockups/banana/core.ts';
import * as A from '../mockups/banana/autoplay.ts';
import { BASELINE, measure } from '../mockups/banana/pace.ts';
import type { State } from '../mockups/banana/core.ts';

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
/** A bot game played until `until`, with the bot that played it. */
function played(until: (s: State) => boolean, clicks = 4): { s: State; b: A.Bot } {
  const s = C.fresh(1);
  const b = A.bot(clicks, true);
  A.play(s, b, 20 * 3600, x => until(x) && !x.challenge);
  return { s, b };
}

test('pacing matches the baseline (see `pnpm pace:banana` for what moved)', () => {
  assert.deepEqual(measure(), JSON.parse(readFileSync(BASELINE, 'utf8')));
});

test('a slower player is never ahead from Act 3 on, and both games reach the end', () => {
  // Act 2 is the exception: the bots buy Act 1's upgrades in a different order, and the slow one arrives a minute sooner
  const { attentive, slow } = JSON.parse(readFileSync(BASELINE, 'utf8')) as ReturnType<typeof measure>;
  for (const a of ['3', '4', '5', '6']) assert.ok(slow.acts[a] >= attentive.acts[a], `act ${a}: slow ${slow.acts[a]} < attentive ${attentive.acts[a]}`);
  assert.ok(attentive.end !== null && slow.end !== null, 'both games end');
  assert.ok(slow.end >= attentive.end, 'the end');
});

describe('saves', () => {
  test('a game saved to JSON and loaded plays on exactly as if it had never stopped', () => {
    const { s, b } = played(x => x.act >= 2 && x.ha >= 1);
    const s2 = clone(s), b2 = clone(b);
    A.play(s, b, 1800);
    A.play(s2, b2, 1800);
    assert.deepEqual(s2, s);
  });
});

describe('challenges', () => {
  const at3 = played(x => x.act >= 3).s;
  at3.won = {}; // the bot won them all in Act 2

  test('can be entered in Act 3 and run under Act 2’s rules; leaving restores the game as it was', () => {
    const s = clone(at3);
    s.bought.challenges = 1;
    const before = clone(s);
    assert.equal(C.enterChallenge(s, 'desert'), true);
    assert.equal(s.act, 2);
    assert.ok(Number.isFinite(C.pickRate(s)), 'picking is limited again, as in Act 2');
    for (let i = 0; i < 600; i++) C.step(s, 0.1);
    C.leaveChallenge(s, false);
    const { t, said, log, seed, ...rest } = s;
    const { t: t0, said: said0, log: log0, seed: seed0, ...rest0 } = before;
    assert.deepEqual(rest, rest0, 'the main game waited');
    assert.ok(t > t0, 'the time spent still counts');
  });

  test('reaching the goal wins the challenge and its reward, and returns to the main game', () => {
    const s = clone(at3);
    s.bought.challenges = 1;
    assert.equal(C.enterChallenge(s, 'peelfloor'), true);
    s.counted = s.chStart + C.T.challengeGoal;
    C.step(s, 0.1);
    assert.equal(s.challenge, null);
    assert.equal(s.won.peelfloor, true);
    assert.equal(s.act, 3);
  });
});

describe('Act 2: cutting', () => {
  test('one click of Cut clears a batch, not the whole plantation, so cutters are worth hiring', () => {
    const s = played(x => x.act >= 2 && x.ha >= 1).s;
    s.x = 10 * C.T.cutPerClick;
    assert.equal(C.cut(s), C.T.cutPerClick);
    assert.equal(s.x, 9 * C.T.cutPerClick);
  });
});

describe('the daybook', () => {
  test('bread and products add to the total of bananas used, so the daybook can show them', () => {
    const s = played(x => x.act >= 2 && x.ovens.length > 0 && x.ha >= 1).s;
    const before = s.used;
    s.buckets.push({ age: C.T.ripe.rot * 0.95, counted: 30, uncounted: 0 });
    s.ovens = s.ovens.map(() => 0);
    const loaves = C.bake(s);
    assert.ok(loaves > 0);
    assert.equal(s.used - before, loaves * C.T.breadIn);
  });
});

describe('Act 3: estates', () => {
  test('an estate adds the same land however much you own, so Act 2’s hectares are not a multiplier', () => {
    const small = clone(played(x => x.act >= 3).s), big = clone(small);
    big.ha += 100;
    small.money = big.money = 1e15;
    const ha0 = [small.ha, big.ha];
    for (let i = 0; i < 5; i++) { assert.ok(C.buy(small, 'estate')); assert.ok(C.buy(big, 'estate')); }
    assert.equal(small.ha - ha0[0], big.ha - ha0[1]);
  });
});

describe('Act 4: breeding filters', () => {
  test('the filter leaves the seeds for the next edit, so automation never starves a choice made by hand', () => {
    const s = played(x => x.act >= 4).s;
    s.bought.genetics = 1;
    s.filter = 1;
    s.filterT = 0;
    s.edits = {};
    s.seeds = 7; // enough for one cross, but not for a cross and an edit
    for (let i = 0; i < 10; i++) C.step(s, 0.5);
    assert.ok(s.seeds >= C.seedReserve(s), `kept ${s.seeds} of the ${C.seedReserve(s)} an edit needs`);
    s.research = 1e30;
    assert.equal(C.edit(s, 'size'), true);
  });
});

describe('the end and New Game+', () => {
  test('the final number is said in words', () => {
    assert.equal(C.words(C.T.planckCount), 'one hundred sexagintillion');
  });

  test('Two banana starts again with two plants, the bred varieties and the chosen mutation', () => {
    const s = C.fresh(1);
    s.varieties.push({ ...s.varieties[0], id: 'bred1', name: 'Test Prince', bred: true });
    s.ended = true;
    const n = C.twoBanana(s, 'gravity');
    assert.equal(n.act, 1);
    assert.equal(n.ng, 1);
    assert.equal(n.mutation, 'gravity');
    assert.equal(n.plants.length, 2);
    assert.ok(n.varieties.some(v => v.name === 'Test Prince'));
  });
});
