// Price tuner for the spring's compounding economy: bisects each one-time price, in order, until the
// learner bot buys it at a target minute of Act 2 (counted from the spring's Jump to stage). Prices
// compound, so tune in timeline order and re-tune everything after a change.
//
//   pnpm tune '[["p_moons",9],["t_obd",12.5]]'                    targets: id, minute
//   pnpm tune '[["data1",10.5],["data2",23]]' '{"ws":[100,10]}'   data1/data2: the first data level's
//                                                                  price and the second's rate; then
//                                                                  fixed overrides, id: [base, rate]
// Paste the printed prices into src/core.ts, then `pnpm pace --write-baseline`.
import * as C from '../src/core.ts';
import { jumpState } from '../src/playtest.ts';
import { runBot, clock } from './bot.ts';
// target minute of Act 2 (from XOR learned) for each one-time purchase, in order
const TARGET: [string, number][] = JSON.parse(process.argv[2]!);
const extra = process.argv[3] ? JSON.parse(process.argv[3]) as Record<string, [number, number?]> : {};
const up = (id: string) => C.UP.find(u => u.id === id)!;
for (const [id, [b, r]] of Object.entries(extra)) { up(id).base = b; if (r) (up(id) as { rate: number }).rate = r; }
// targets may be one-time ids, or data1 / data2: the first data level's price and the second's rate
const setP = (id: string, v: number) => { if (id === 'data1') up('data').base = v; else if (id === 'data2') (up('data') as { rate: number }).rate = v; else up(id).base = v; };
const getP = (id: string) => (id === 'data1' ? up('data').base : id === 'data2' ? (up('data') as { rate: number }).rate : up(id).base);
for (const [id] of TARGET) setP(id, 1e300);
const time = (id: string): number => {
  const s = jumpState('spring', { log: [], run: 1 }), t0 = s.t;
  const r = runBot(C, s);
  return r.marks[id] === undefined ? Infinity : (r.marks[id]! - t0) / 60;
};
for (const [id, target] of TARGET) {
  let lo = 0, hi = 40; // log10 price
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    setP(id, 10 ** (id === 'data2' ? mid / 5 : mid));
    if (time(id) > target) hi = mid; else lo = mid;
  }
  setP(id, Number((10 ** (id === 'data2' ? lo / 5 : lo)).toPrecision(2)));
  console.log(`${id} ${getP(id).toExponential(1)} at ${time(id).toFixed(2)} min (target ${target})`);
}
console.log(JSON.stringify(Object.fromEntries(TARGET.map(([id]) => [id, getP(id)]))));
