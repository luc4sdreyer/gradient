// Golden pacing test: the learner bot is fully deterministic, so any change to the rules or the
// economy shows up here. If the change was intended, review `pnpm pace` and then accept it with
// `pnpm pace --write-baseline`, and refresh the Jump to presets with `pnpm pace --snap`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../src/core.ts';
import { SNAP, jumpState, ORDER } from '../src/playtest.ts';
import { runBot, summary, type BotRun } from '../tools/bot.ts';

const baseline = JSON.parse(readFileSync(new URL('./pace-baseline.json', import.meta.url), 'utf8'));
const run = runBot(C, C.fresh());

test('pacing matches the baseline (see `pnpm pace` for the differences)', () => {
  assert.deepEqual(summary(run), baseline);
});

test('Jump to presets match the levels the bot had at each stage (`pnpm pace --snap`)', () => {
  const lv = (o: BotRun['snap'][string] | undefined) => (o ? [o.cell, o.gain, o.patch, o.x] : undefined);
  const at = {
    or: run.snap.p_or, nand: run.snap.p_nand, cloud: run.snap.p_cloud, gap: run.snap.p_gap,
    drift: run.snap.p_drift, hebb: run.snap.hebb, ptron: run.snap.ptron, noisy: run.snap.noisy,
    rival: run.snap.lms, promise: run.snap.pr_open, demo: run.snap.xor, after: { ...run.levels, x: C.LAB_TECH.length, income: 0 },
  };
  assert.deepEqual(SNAP, Object.fromEntries(Object.entries(at).map(([k, v]) => [k, lv(v)])));
});

test('every Jump to stage lands on a dataset that is unlocked and playable', () => {
  const from = { log: [], run: 1 };
  for (const st of ORDER) {
    const s = jumpState(st, from);
    assert.ok(C.avail(s).includes(s.ds), `${st}: ${s.ds} not available`);
    if (C.LADDER.includes(s.ds) && s.ds === st) assert.equal(s.solved[s.ds], undefined, `${st} should still be unsolved`);
    if (st === 'demo') assert.equal(C.visible(s, C.UP.find(u => u.id === 'xor')!), true, 'demonstration for sale');
    if (st === 'rival') assert.equal(C.rule(s), 3, 'Widrow–Hoff on');
    if (st === 'promise') assert.equal(C.visible(s, C.UP.find(u => u.id === 'pr_open')!), true, 'press for sale');
    if (st === 'after') assert.ok(s.wall && s.phase === 'lab');
    if (st === 'winter') assert.equal(s.phase, 'winter');
    if (st === 'backprop') assert.equal(C.buy(s, 'r_rumel'), true, 'backprop is affordable');
    if (st === 'spring') assert.ok(s.phase === 'spring' && s.thawed && C.accuracy(s) >= C.K.LEARNED, 'XOR learned');
    if (C.isSpringId(s.ds) && st !== 'spring') assert.equal(s.proved[s.ds], undefined, `${st} still to prove`);
  }
});

test('spring presets hold the levels and research the bot had when it bought each problem', () => {
  for (const st of ['rings', 'moons', 'spiral', 'checker'] as const) {
    const s = jumpState(st, { log: [], run: 1 }), t = run.marks[`p_${st}`]!;
    const research = (has: (id: C.OnceId) => boolean) =>
      C.UP.filter(u => u.once && u.phase === 'spring' && !u.ds && has(u.id)).map(u => u.id).sort();
    assert.deepEqual(research(id => !!s.has[id]), research(id => (run.marks[id] ?? Infinity) <= t), st);
    for (const id of ['ws', 'data', 'gs', 'pd'] as const) assert.equal(s.lv[id], run.stageAt[`p_${st}`]![id], `${st}: ${id}`);
    assert.equal(s.hired, run.stageAt[`p_${st}`]!.hired, `${st}: students ever enrolled`);
    assert.equal(s.enrolled.length, s.lv.gs, `${st}: one enrolment time per student`);
  }
});

test('winter presets hold the undergraduates, night shifts and random units the bot had at each stage', () => {
  for (const [st, id, prev] of [['island', 'p_island', 'xor'], ['ell', 'p_ell', 'island'], ['stripes', 'p_stripes', 'ell'], ['twin', 'p_twin', 'stripes'], ['backprop', 'r_rumel', 'twin']] as const) {
    const s = jumpState(st, { log: [], run: 1 });
    for (const lv of ['ug', 'night'] as const) assert.equal(s.lv[lv], run.stageAt[id]![lv], `${st}: ${lv}`);
    assert.equal(s.nets[prev]!.h.length, run.wunits[prev], `${st}: ${prev}'s units`);
    const t = run.marks[id]!, bought = (has: (u: C.OnceId) => boolean) =>
      C.UP.filter(u => u.once && u.phase === 'winter' && !u.ds && u.id !== 'r_rumel' && has(u.id)).map(u => u.id).sort();
    assert.deepEqual(bought(u => !!s.has[u]), bought(u => (run.marks[u] ?? Infinity) < t), `${st}: upgrades`);
  }
});
