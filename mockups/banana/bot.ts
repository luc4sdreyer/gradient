// Plays the mockup the way an attentive player might, and prints when each milestone lands.
// Usage: node mockups/banana/bot.ts [--clicks 4] [--seed 1] [--hours 12] [--quiet] [--no-challenges]
import { parseArgs } from 'node:util';
import * as C from './core.ts';
import * as A from './autoplay.ts';

const { values } = parseArgs({
  options: {
    clicks: { type: 'string', default: '4' },
    seed: { type: 'string', default: '1' },
    hours: { type: 'string', default: '12' },
    quiet: { type: 'boolean', default: false },
    'no-challenges': { type: 'boolean', default: false },
    trace: { type: 'string', default: '0' }, // minutes between status lines; 0 = none
  },
});
const s = C.fresh(Number(values.seed));
const b = A.bot(Number(values.clicks), !values['no-challenges']);
const endT = Number(values.hours) * 3600;
const events: [number, string][] = [];
const acts: [number, number][] = [];
let heard = s.said;
let act = 0;
const traceEvery = Number(values.trace) * 60;
let nextTrace = 0;
const bought = new Set<string>();
const hms = (t: number) => `${Math.floor(t / 3600)}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

while (s.t < endT && !s.ended) {
  const dt = A.dtFor(s);
  C.step(s, dt);
  A.tick(s, b);
  if (s.act !== act) { act = s.act; acts.push([act, s.t]); events.push([s.t, `== Act ${act} (count ${C.sci(s.counted)}) ==`]); }
  if (s.said > heard) {
    for (const line of s.log.slice(-Math.min(s.log.length, s.said - heard))) if (!/made off|nothing worth|crate|×\d+\)$/.test(line)) events.push([s.t, `"${line}"`]);
    heard = s.said;
  }
  if (traceEvery && s.t >= nextTrace) { nextTrace = s.t + traceEvery; events.push([s.t, status()]); }
  for (const id of Object.keys(s.bought)) if (!bought.has(id)) { bought.add(id); events.push([s.t, `first ${C.UP[id]?.name ?? id}`]); }
}

function status(): string {
  const f = (n: number) => C.sci(n);
  if (s.act <= 3) {
    const h = C.onHand(s);
    return `· ${C.dollars(s.money)} +${C.dollars(s.income * 60)}/min ha ${s.ha.toFixed(0)} plants ${f(C.plantCount(s))} g${f(s.g)} f${f(s.f)} x${f(s.x)} on${f(s.onPlant)} grow ${f(C.growRate(s))}/s pick ${f(C.pickRate(s))}/s count ${f(C.countRate(s))}/s unc ${f(C.uncounted(s))} demand ${f(C.demand(s))} @${s.price}¢ stock y${f(h.yellow)} g${f(h.green)} b${f(h.brown)} soil ${s.soil.toFixed(2)} K ${f(s.potassium)} res ${f(s.research)}`;
  }
  return `· kg ${f(C.kg(s))} pile ${f(s.pile)} fabs ${f(s.fabs)} E ${f(s.energy)} K ${f(s.kstock)} research ${f(s.research)} matter ${s.matter.map(m => f(m)).join('/')} systems ${f(s.systems)} R ${f(s.R)} splits ${s.splits}`;
}
if (!values.quiet) for (const [t, what] of events) console.log(hms(t).padStart(8), what);
console.log('');
console.log(`ended at ${hms(s.t)}${s.ended ? ' (the end)' : ' (time limit)'}; act ${s.act}, count ${C.sci(s.counted)}`);
for (const [a, t] of acts) console.log(`  act ${a} from ${hms(t)}`);
const never = C.UPGRADES.filter(u => !bought.has(u.id)).map(u => u.id);
console.log(`never bought (${never.length}): ${never.join(' ')}`);
console.log(`challenges won: ${Object.keys(s.won).filter(k => C.CHALLENGES.some(c => c.id === k)).join(' ') || 'none'}`);
