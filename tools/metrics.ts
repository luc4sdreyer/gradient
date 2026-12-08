// Player metrics: runs the attentive bot and measures how each part of the game feels to play as
// an idle game (docs/act-2-design.md, "The idle engine"): how long the player waits between
// purchases, how fast income grows, how much each purchase moves it, and how much of the earning
// is automated.
//
//   pnpm metrics                        the table, one column per part
//   pnpm metrics --set "<js with C>"    try a change first, as with pnpm pace
//
// A wait is the time from one purchase to the next. The bot buys the moment it can afford
// something it wants, so its waits are the shortest a player would see.
import { parseArgs } from 'node:util';
import * as Core from '../src/core.ts';
import type { State, UpgradeId } from '../src/core.ts';
import { runBot, PROFILES } from './bot.ts';

const { values: opt } = parseArgs({ options: { set: { type: 'string', multiple: true, default: [] } } });
const C = Core;
for (const code of opt.set) eval(code);

/** the parts of the game, as the player meets them */
const PARTS = ['Act 0', 'Act 1 ch. 1', 'Act 1 ch. 2', 'Act 1 ch. 3', 'Winter', 'Spring'] as const;
type Part = (typeof PARTS)[number];
const partOf = (s: State): Part | null => {
  if (s.phase === 'spring') return s.thawed ? 'Spring' : null;
  if (s.phase === 'winter') return 'Winter';
  if (s.scene || s.wall) return null; // the demonstration: nothing to do but watch
  if (!s.has.ptron) return 'Act 0';
  return s.has.pr_open ? 'Act 1 ch. 3' : s.has.lms ? 'Act 1 ch. 2' : 'Act 1 ch. 1';
};
/** income so far in the part's currency: net signal in the lab, Insight earned after */
let insightEarned = 0;
const earned = (s: State): number => (s.phase === 'lab' ? s.life : insightEarned + s.insight);

interface Buy { t: number; id: UpgradeId; once: boolean; price: number; visible: number }
interface Sample { t: number; earned: number; auto: number }
const buys: Record<Part, Buy[]> = Object.fromEntries(PARTS.map(p => [p, []])) as never;
const samples: Record<Part, Sample[]> = Object.fromEntries(PARTS.map(p => [p, []])) as never;
const span: Record<Part, [number, number]> = {} as never;

let lastSample = -1;
const shim = {
  ...Core,
  buy(s: State, id: UpgradeId): boolean {
    const u = C.UP.find(x => x.id === id)!, part = partOf(s), price = C.cost(s, u);
    const vis = C.UP.filter(x => C.visible(s, x)).length;
    const before = s.insight, phase = s.phase;
    const ok = C.buy(s, id);
    if (ok && u.cur === 'insight') insightEarned += price;
    // backprop ends the winter and the spring's Insight starts from nothing: count what was held
    if (phase === 'winter' && s.phase === 'spring') insightEarned += before - price - s.insight;
    if (ok && part) buys[part].push({ t: s.t, id, once: !!u.once, price, visible: vis });
    return ok;
  },
  tick(s: State, dt: number, rnd: () => number) {
    const part = partOf(s);
    if (part) {
      (span[part] ??= [s.t, s.t])[1] = s.t;
      if (s.t - lastSample >= 1) {
        lastSample = s.t;
        // the share of samples fired without the player: photocells, the mainframe, students;
        // in the spring backprop and the producers do everything
        const auto = s.phase === 'spring' ? 1 : (C.rate(s) + C.hands(s)) / (C.rate(s) + C.hands(s) + PROFILES.attentive.cps);
        samples[part].push({ t: s.t, earned: earned(s), auto });
      }
    }
    return C.tick(s, dt, rnd);
  },
};
runBot(shim as typeof Core, C.fresh());

const q = (xs: number[], f: number): number => {
  const v = [...xs].sort((a, b) => a - b);
  return v.length ? v[Math.min(v.length - 1, Math.floor(f * (v.length - 1)))]! : NaN;
};
const clock = (t: number): string => {
  if (!isFinite(t)) return '—';
  if (t < 60) return `${t < 10 ? t.toFixed(1) : Math.round(t)} s`;
  const r = Math.round(t);
  return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`;
};
const big = (x: number): string => (!isFinite(x) ? '—' : x < 1e4 ? String(+x.toPrecision(3)) : x.toExponential(1).replace('e+', 'e'));
/** income a second over the window [t-w, t], from the samples */
const incomeAt = (ss: Sample[], t: number, w = 15): number => {
  const b = ss.filter(x => x.t <= t), a = b.filter(x => x.t >= t - w);
  if (a.length < 2) return NaN;
  return (a[a.length - 1]!.earned - a[0]!.earned) / (a[a.length - 1]!.t - a[0]!.t);
};
/** when the part first earns anything: the spring earns nothing until XOR is proved */
const firstIncome = (p: Part): number => {
  const ss = samples[p], i = ss.findIndex(x => x.earned > ss[0]!.earned);
  return i > 0 ? ss[i - 1]!.t : span[p][0];
};
const incomeAfter = (ss: Sample[], t: number, w = 15): number => {
  const a = ss.filter(x => x.t >= t && x.t <= t + w);
  if (a.length < 2) return NaN;
  return (a[a.length - 1]!.earned - a[0]!.earned) / (a[a.length - 1]!.t - a[0]!.t);
};

const rows: [string, (p: Part) => string][] = [];
const row = (name: string, f: (p: Part) => string) => rows.push([name, f]);
const gaps = (p: Part): number[] => {
  const b = buys[p], [t0, t1] = span[p];
  const ts = [t0, ...b.map(x => x.t), t1];
  return ts.slice(1).map((t, i) => t - ts[i]!);
};
const dur = (p: Part) => span[p][1] - span[p][0];

row('Length', p => clock(dur(p)));
row('Purchases', p => String(buys[p].length));
row('  of them one-time (gates)', p => String(buys[p].filter(b => b.once).length));
row('Purchases a minute', p => (buys[p].length / (dur(p) / 60)).toFixed(1));
row('Wait between purchases: mean', p => clock(dur(p) / (buys[p].length + 1)));
row('  median', p => clock(q(gaps(p), 0.5)));
row('  90th percentile', p => clock(q(gaps(p), 0.9)));
row('  longest', p => clock(q(gaps(p), 1)));
row('Time spent in waits over 30 s', p => `${Math.round((100 * gaps(p).filter(g => g > 30).reduce((a, g) => a + g, 0)) / dur(p))}%`);
row('Waits over 45 s', p => String(gaps(p).filter(g => g > 45).length));
row('  the first, starting at (game time)', p => {
  const b = buys[p], [t0, t1] = span[p], ts = [t0, ...b.map(x => x.t), t1], i = ts.findIndex((t, j) => j > 0 && t - ts[j - 1]! > 45);
  return i > 0 ? clock(ts[i - 1]!).replace(' s', '') : '—';
});
row('Time spent in waits over 2 min', p => `${Math.round((100 * gaps(p).filter(g => g > 120).reduce((a, g) => a + g, 0)) / dur(p))}%`);
row('Wait between gates: median', p => {
  const t = [span[p][0], ...buys[p].filter(b => b.once).map(b => b.t)];
  return clock(q(t.slice(1).map((x, i) => x - t[i]!), 0.5));
});
row('  longest', p => {
  const t = [span[p][0], ...buys[p].filter(b => b.once).map(b => b.t), span[p][1]];
  return clock(q(t.slice(1).map((x, i) => x - t[i]!), 1));
});
row('Income a second at the start (once earning)', p => big(incomeAfter(samples[p], firstIncome(p), 30)));
row('Income a second at the end', p => big(incomeAt(samples[p], span[p][1], 30)));
row('Income growth: orders of magnitude', p => {
  const a = incomeAfter(samples[p], firstIncome(p), 30), b = incomeAt(samples[p], span[p][1], 30);
  return a > 0 && b > 0 ? Math.log10(b / a).toFixed(1) : '—';
});
row('  time to double income', p => {
  const a = incomeAfter(samples[p], firstIncome(p), 30), b = incomeAt(samples[p], span[p][1], 30);
  return a > 0 && b > a ? clock((span[p][1] - firstIncome(p)) / Math.log2(b / a)) : '—';
});
row('Prices paid: cheapest to dearest', p => {
  const pr = buys[p].map(b => b.price).filter(x => x > 0);
  return pr.length ? `${big(Math.min(...pr))} – ${big(Math.max(...pr))}` : '—';
});
// each purchase's effect on income: 15 s after against 15 s before, median over purchases at least
// 15 s from the next one (the effect of a burst is shared out among its purchases otherwise)
const lift = (p: Part, once: boolean): string => {
  const b = buys[p], r: number[] = [];
  b.forEach((x, i) => {
    if (x.once !== once) return;
    const prev = b[i - 1]?.t ?? -Infinity, next = b[i + 1]?.t ?? Infinity;
    if (x.t - prev < 15 || next - x.t < 15) return;
    const a = incomeAt(samples[p], x.t), c = incomeAfter(samples[p], x.t);
    if (a > 0 && c > 0) r.push(c / a);
  });
  return r.length ? `×${q(r, 0.5).toFixed(2)} (${r.length})` : '—';
};
row('Income after a purchase, repeatable', p => lift(p, false));
row('  one-time', p => lift(p, true));
row('Things on sale at a purchase: mean', p => (buys[p].reduce((a, b) => a + b.visible, 0) / Math.max(1, buys[p].length)).toFixed(1));
row('Samples fired without the player', p => `${Math.round(100 * samples[p].reduce((a, x) => a + x.auto, 0) / Math.max(1, samples[p].length))}%`);

const parts = PARTS.filter(p => span[p]);
const w0 = Math.max(...rows.map(r => r[0].length)) + 2, w = 17;
console.log(''.padEnd(w0) + parts.map(p => p.padStart(w)).join(''));
for (const [name, f] of rows) console.log(name.padEnd(w0) + parts.map(p => f(p).padStart(w)).join(''));
console.log('\nAct 1 is split at its chapters: Widrow–Hoff starts chapter 2, the first press upgrade chapter 3.');
console.log('Waits are measured by the attentive bot, which buys the moment it can: a lower bound for a player.');
