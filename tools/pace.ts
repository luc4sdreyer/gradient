// Pacing report: runs the learner bot through the game core and prints milestone times,
// compared with the saved baseline (test/pace-baseline.json).
//
//   pnpm pace                                  report run 1
//   pnpm pace --set "C.K.LOSS=2"               try a change (JS run with the core as C; repeatable)
//   pnpm pace --snap                           also print Jump to presets for src/playtest.ts
//   pnpm pace --runs 2                         also play a second run after the winter reset
//   pnpm pace --json                           machine-readable summary
//   pnpm pace --write-baseline                 accept the current pacing as the new baseline
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import * as C from '../src/core.ts';
import type { DatasetId } from '../src/core.ts';
import { runBot, summary, milestoneName, clock, type BotRun, type PaceSummary } from './bot.ts';

const BASELINE = new URL('../test/pace-baseline.json', import.meta.url);

const { values: opt } = parseArgs({
  options: {
    set: { type: 'string', multiple: true, default: [] },
    snap: { type: 'boolean', default: false },
    runs: { type: 'string', default: '1' },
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

const runs: BotRun[] = [];
let s = C.fresh();
for (let i = 0; i < Number(opt.runs); i++) {
  if (i > 0) {
    if (!s.winter) break;
    s = C.winter(s)!;
  }
  const r = runBot(C, s);
  runs.push(r);
  s = r.state;
}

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
  console.log(`\nRun ${i + 1}${first ? '' : ' (after the winter reset, holding Insight)'}`);
  console.log(`  ${'Milestone'.padEnd(28)}${'Time'.padStart(6)}  ${first && baseline ? 'vs baseline' : ''}`);
  for (const [k, t] of Object.entries(r.marks)) {
    console.log(`  ${milestoneName(k).padEnd(28)}${clock(t).padStart(6)}  ${first && baseline ? delta(k, t) : ''}`);
  }
  if (first && baseline) {
    for (const k of Object.keys(baseline.milestones)) {
      if (!(k in r.marks)) console.log(`  ${milestoneName(k).padEnd(28)}${'—'.padStart(6)}  missing (was ${clock(baseline.milestones[k])})`);
    }
  }
  const probes = Object.entries(r.probes).map(([k, n]) => `${C.DS[k as DatasetId].name} ${n}`).join(', ') || 'none';
  console.log(`  Probes: ${probes}`);
  console.log(`  End: ${r.levels.cell} photocells, ${r.levels.gain} amplifiers, ${r.levels.patch} patch panels; ` +
    `earned ${r.life.toExponential(2)}; Insight +${r.insightGain}${r.winter ? '' : ' (no winter within the hour)'}`);
});

if (opt.snap) {
  // Jump to presets: photocell, amplifier and patch panel levels the bot had at each stage
  const r = runs[0]!, lv = (o: BotRun['levels']) => `[${o.cell},${o.gain},${o.patch}]`;
  const at = {
    or: r.snap.p_or, nand: r.snap.p_nand, cloud: r.snap.p_cloud, gap: r.snap.p_gap, drift: r.snap.p_drift,
    hebb: r.snap.hebb, ptron: r.snap.ptron, noisy: r.snap.noisy, demo: r.snap.xor, winter: r.levels,
  };
  const body = Object.entries(at).filter(([, v]) => v).map(([k, v]) => `${k}:${lv(v!)}`).join(',');
  console.log(`\nJump to presets for src/playtest.ts:\nexport const SNAP={${body}};`);
}
