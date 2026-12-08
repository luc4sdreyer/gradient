// Pacing report: runs the learner bot through the game core and prints milestone times,
// compared with the saved baseline (test/pace-baseline.json).
//
//   pnpm pace                                  report run 1
//   pnpm pace --set "C.K.LOSS=2"               try a change (JS run with the core as C; repeatable)
//   pnpm pace --novice                         also run the novice profile, a stand-in for a first-time player
//   pnpm pace --snap                           also print Jump to presets for src/playtest.ts
//   pnpm pace --json                           machine-readable summary
//   pnpm pace --write-baseline                 accept the current pacing as the new baseline
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import * as C from '../src/core.ts';
import type { DatasetId } from '../src/core.ts';
import { runBot, PROFILES, summary, milestoneName, clock, type BotRun, type PaceSummary } from './bot.ts';

const BASELINE = new URL('../test/pace-baseline.json', import.meta.url);

const { values: opt } = parseArgs({
  options: {
    set: { type: 'string', multiple: true, default: [] },
    snap: { type: 'boolean', default: false },
    novice: { type: 'boolean', default: false },
    json: { type: 'boolean', default: false },
    'write-baseline': { type: 'boolean', default: false },
  },
});

// Overrides are evaluated with the core in scope as C, e.g. C.UP.find(u=>u.id==='hebb').base=8e4
for (const code of opt.set) eval(code);

if (opt['write-baseline'] && opt.set.length) {
  console.error('Refusing to write a baseline with --set overrides: put the values in src/core.ts first.');
  process.exit(1);
}

let baseline: PaceSummary | null = null;
try {
  baseline = JSON.parse(readFileSync(BASELINE, 'utf8'));
} catch {}

const runs: BotRun[] = [runBot(C, C.fresh())];
if (opt.novice) runs.push(runBot(C, C.fresh(), PROFILES.novice));
const title = (i: number) => (i === 0 ? 'Attentive player (the baseline)' : 'Novice player');

if (opt['write-baseline']) {
  writeFileSync(BASELINE, JSON.stringify(summary(runs[0]!), null, 2) + '\n');
  console.log(`Wrote ${BASELINE.pathname}`);
}

if (opt.json) {
  console.log(JSON.stringify(runs.map(summary), null, 2));
  process.exit(0);
}

const delta = (k: string, t: number): string => {
  const b = baseline?.milestones?.[k];
  if (b === undefined) return 'new';
  const d = Math.round(t) - b;
  return d === 0 ? '=' : `${d > 0 ? '+' : '−'}${clock(Math.abs(d))}`;
};

runs.forEach((r, i) => {
  const first = i === 0;
  console.log(`\n${title(i)}`);
  console.log(`  ${'Milestone'.padEnd(28)}${'Time'.padStart(6)}${'Step'.padStart(7)}  ${first && baseline ? 'vs baseline' : ''}`);
  let prev = 0;
  for (const [k, t] of Object.entries(r.marks)) {
    console.log(`  ${milestoneName(k).padEnd(28)}${clock(t).padStart(6)}${('+' + clock(t - prev)).padStart(7)}  ${first && baseline ? delta(k, t) : ''}`);
    prev = t;
  }
  if (first && baseline) {
    for (const k of Object.keys(baseline.milestones)) {
      if (!(k in r.marks)) console.log(`  ${milestoneName(k).padEnd(28)}${'—'.padStart(6)}  missing (was ${clock(baseline.milestones[k])})`);
    }
  }
  const probes = Object.entries(r.probes).map(([k, n]) => `${C.DS[k as DatasetId].name} ${n}`).join(', ') || 'none';
  console.log(`  Probes: ${probes}`);
  console.log(`  Missed review deadlines: ${r.misses.length ? r.misses.map(clock).join(', ') : 'none'}`);
  const held = Object.entries(r.insightAt).map(([k, n]) => `${milestoneName(k)} ${Math.round(n)}`).join(', ');
  console.log(`  Lab: ${r.levels.cell} photocells, ${r.levels.gain} amplifiers, ${r.levels.patch} patch panels; earned ${r.life.toExponential(2)}`);
  const wu = Object.entries(r.wunits).map(([k, n]) => `${C.DS[k as DatasetId].name} ${n}`).join(', ');
  console.log(`  Winter: random units at the end ${wu || 'none'}`);
  console.log(`  Insight left after each winter and spring purchase: ${held || 'none'}`);
  const inc = Object.entries(r.incomeAt).map(([k, n]) => `${milestoneName(k)} ${n < 100 ? n.toFixed(1) : Math.round(n)}`).join(', ');
  console.log(`  Insight a second at each winter purchase: ${inc || 'none'}`);
  if (r.buys.length) {
    const gaps = r.buys.slice(1).map((t, i) => t - r.buys[i]!).sort((a, b) => a - b), q = (f: number) => clock(gaps[Math.floor(f * (gaps.length - 1))] ?? 0);
    console.log(`  Spring purchases: ${r.buys.length}; time between them: median ${q(0.5)}, 90% under ${q(0.9)}, longest ${q(1)}; Insight at the end ${C.K.PROOF_X ? r.state.insight.toExponential(2) : ''}, citations ${C.citations(r.state).toExponential(2)} a second`);
  }
  console.log(`  Spring: workstations ${r.levels.ws}, data ${r.levels.data}, graduate students ${r.levels.gs}, postdocs ${r.levels.pd}${r.finished ? '' : ' (the spring never finished within three hours)'}`);
});

if (opt.snap) {
  // Jump to presets: lab levels at each stage
  const r = runs[0]!, lv = (o: BotRun['snap'][string]) => `[${o.cell},${o.gain},${o.patch},${o.x}]`;
  const at = {
    or: r.snap.p_or, nand: r.snap.p_nand, cloud: r.snap.p_cloud, gap: r.snap.p_gap, drift: r.snap.p_drift,
    hebb: r.snap.hebb, ptron: r.snap.ptron, noisy: r.snap.noisy, rival: r.snap.lms, promise: r.snap.pr_open, demo: r.snap.xor,
  };
  const end: BotRun['snap'][string] = { cell: r.levels.cell, gain: r.levels.gain, patch: r.levels.patch, x: C.LAB_TECH.length, income: 0 };
  const body = Object.entries({ ...at, after: end }).filter(([, v]) => v).map(([k, v]) => `${k}:${lv(v!)}`).join(',');
  // starting signal: half a minute of the lab's income at that stage, to one figure
  const sig = Object.entries(at).filter(([, v]) => v).map(([k, v]) => `${k}: ${Number((30 * v!.income).toPrecision(1)).toExponential().replace('e+', 'e')}`).join(', ');
  console.log(`\nJump to presets for src/playtest.ts:\nexport const SNAP: Partial<Record<Stage, Levels>> = {${body}};\nexport const SIG: Partial<Record<Stage, number>> = { ${sig} };`);
}
