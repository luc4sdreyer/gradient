// Pacing report for the banana mockup: plays a whole game with the bot and compares the act times,
// challenge wins and first purchases with the saved baseline (mockups/banana/pace-baseline.json).
//
//   pnpm pace:banana                            report, with what moved since the baseline
//   pnpm pace:banana --set "C.T.blightAt=4e7"   try a change (JS run with the core as C; repeatable)
//   pnpm pace:banana --all                      also list every first purchase
//   pnpm pace:banana --json                     the summary as JSON
//   pnpm pace:banana --write-baseline           accept the current pacing as the new baseline
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import * as C from './core.ts';
import { pace, type Pace } from './autoplay.ts';

export const BASELINE = new URL('./pace-baseline.json', import.meta.url);
/** The games the baseline records: an attentive player, and one who clicks once a second. */
export const RUNS = { attentive: { seed: 1, clicks: 4 }, slow: { seed: 1, clicks: 1 } } as const;

export function measure(): Record<keyof typeof RUNS, Pace> {
  return { attentive: pace(RUNS.attentive.seed, RUNS.attentive.clicks), slow: pace(RUNS.slow.seed, RUNS.slow.clicks) };
}

const hms = (t: number | null | undefined) => t === null || t === undefined ? '—' :
  `${Math.floor(t / 3600)}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
/** How a time moved since the baseline; nothing when there is no baseline to compare with. */
const delta = (now: number | null | undefined, was: number | null | undefined, base: boolean) => {
  if (!base || now === was) return '';
  if (was === undefined) return '  (new)';
  if (now === null || now === undefined || was === null || was === undefined) return `  (was ${hms(was)})`;
  const d = now - was;
  return `  (${d > 0 ? '+' : '−'}${hms(Math.abs(d))})`;
};

if (import.meta.main) {
  const { values: opt } = parseArgs({
    options: {
      set: { type: 'string', multiple: true, default: [] },
      all: { type: 'boolean', default: false },
      json: { type: 'boolean', default: false },
      'write-baseline': { type: 'boolean', default: false },
    },
  });
  // overrides run with the core in scope as C, e.g. C.T.challengeGoal = 2e5
  void C;
  for (const code of opt.set) eval(code);
  if (opt['write-baseline'] && opt.set.length) {
    console.error('Refusing to write a baseline with --set overrides: put the values in mockups/banana/core.ts first.');
    process.exit(1);
  }
  let base: Record<string, Pace> | null = null;
  try { base = JSON.parse(readFileSync(BASELINE, 'utf8')); } catch { /* no baseline yet */ }
  const now = measure();
  if (opt.json) console.log(JSON.stringify(now, null, 2));
  else for (const [name, p] of Object.entries(now)) {
    const b = base?.[name];
    const { seed, clicks } = RUNS[name as keyof typeof RUNS];
    console.log(`${name} (seed ${seed}, ${clicks} click${clicks === 1 ? '' : 's'} a second)`);
    for (const a of ['2', '3', '4', '5', '6']) console.log(`  act ${a}      ${hms(p.acts[a]).padStart(8)}${delta(p.acts[a], b?.acts[a], !!b)}`);
    console.log(`  the end    ${hms(p.end).padStart(8)}${delta(p.end, b?.end, !!b)}`);
    const won = C.CHALLENGES.filter(c => c.id in p.challenges);
    console.log(`  challenges ${won.length} of ${C.CHALLENGES.length}${won.length ? `, the last at ${hms(Math.max(...won.map(c => p.challenges[c.id])))}` : ''}`);
    console.log(`  never bought: ${p.never.join(' ') || 'nothing'}`);
    if (b) {
      const moved = Object.keys(p.firstBuy).filter(id => Math.abs(p.firstBuy[id] - (b.firstBuy[id] ?? -1e9)) >= 60);
      const lost = Object.keys(b.firstBuy).filter(id => !(id in p.firstBuy));
      if (moved.length) console.log(`  first purchases that moved a minute or more: ${moved.length}`);
      for (const id of opt.all ? Object.keys(p.firstBuy) : moved.slice(0, 12)) console.log(`    ${C.UP[id].name.padEnd(34)} ${hms(p.firstBuy[id]).padStart(8)}${delta(p.firstBuy[id], b.firstBuy[id], true)}`);
      if (lost.length) console.log(`  no longer bought: ${lost.join(' ')}`);
    } else if (opt.all) for (const id of Object.keys(p.firstBuy)) console.log(`    ${C.UP[id].name.padEnd(34)} ${hms(p.firstBuy[id]).padStart(8)}`);
    console.log('');
  }
  if (opt['write-baseline']) {
    writeFileSync(BASELINE, JSON.stringify(now, null, 2) + '\n');
    console.error(`Wrote ${BASELINE.pathname}`); // stderr, so --json output stays valid JSON
  } else if (!base) console.error('No baseline yet: run with --write-baseline to save one.');
}
