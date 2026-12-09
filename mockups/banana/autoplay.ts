// A player for the mockup: the pacing bot runs it, and the page's "Jump to act" runs it to build a
// believable save. Pure, like core.ts: it only calls core actions, as a player would.
import * as C from './core.ts';
import type { State, Upgrade } from './core.ts';

export interface Bot {
  clicks: number;          // picks a second while picking is worth it
  challenges: boolean;     // play the challenge runs
  nextClick: number;
  nextThink: number;
  nextPrice: number;
  chSince: number;
  pairs: [number, number][];
  fundAt: number;
}
export function bot(clicks = 4, challenges = true): Bot {
  return { clicks, challenges, nextClick: 0, nextThink: 0, nextPrice: 0, chSince: 0, pairs: [], fundAt: 0 };
}

/** The step the bot plays at: fine while single bananas matter, coarse later. */
export function dtFor(s: State): number { return s.act === 1 ? 0.05 : s.act <= 3 ? 0.1 : 0.5; }

/** Plays until `until(s)` or `seconds` of game time pass. */
export function play(s: State, b: Bot, seconds: number, until: (s: State) => boolean = () => false): void {
  const end = s.t + seconds;
  while (s.t < end && !s.ended && !until(s)) {
    const dt = dtFor(s);
    C.step(s, dt);
    tick(s, b);
  }
}

export function tick(s: State, b: Bot): void {
  if (s.t >= b.nextClick) {
    b.nextClick = s.t + 1 / b.clicks;
    if (s.act <= 2 && C.fruiting(s) > 0 && (s.monkeys < 3 || C.uncounted(s) < C.countRate(s) * 5)) C.pick(s);
  }
  if (s.t < b.nextThink) return;
  b.nextThink = s.t + (s.act >= 4 ? 2 : 0.5);
  if (s.act <= 3) chores(s, b);
  if (s.act === 3) company(s, b);
  if (s.act === 4) planet(s);
  if (s.act === 5) cosmos(s);
  if (s.act === 6) end(s);
  shop(s);
}

function chores(s: State, b: Bot): void {
  if (s.monkey > 0) C.shoo(s);
  if (s.act <= 2) C.cut(s);
  C.bake(s);
  C.compost(s);
  if (s.bought.letgrow) {
    if (s.act === 1) C.setPolicy(s, s.plants.length + s.pups < s.slots || (s.bought.slot ?? 0) < C.T.houseSlots - 1 ? 'all' : 'one');
    else C.setPolicy(s, C.plantCount(s) < C.capacity(s) * 0.98 ? 'all' : 'one');
  }
  if (s.t >= b.nextPrice && !s.bought['r-autoprice']) {
    b.nextPrice = s.t + 10;
    const h = C.onHand(s);
    const stock = h.yellow + h.spotted + h.green;
    const want = Math.max(60, C.demand(s) * 20);
    if (stock > want) C.setPrice(s, Math.max(C.fullPrice(s), s.price * 0.9));
    else if (stock < want / 4 && s.price < 60) C.setPrice(s, s.price * 1.1 + 1);
  }
  if (s.act < 2) return;
  // ripening rooms: store on the way down, gas near the top
  if (s.coldCap > 0) {
    if (!C.demandRising(s) && C.demandCycle(s) < 1) C.store(s);
    if (C.demandRising(s) && C.demandCycle(s) > 1.3) C.gas(s);
  }
  // clerks: count when counting is behind, keep the books when it isn't
  if (s.clerks > 0 && !s.won.nocount) C.setBooks(s, C.uncounted(s) > C.countRate(s) * 10 ? 0 : s.clerks);
  // fallow when the soil is tired
  if (s.soil < 0.8 && s.fallow < 0.2) C.setFallow(s, s.fallow + 0.05);
  if (s.soil > 0.97 && s.fallow > 0) C.setFallow(s, s.fallow - 0.05);
  // the lab: grow the variety the plantation is short of, and plant it out when the lab is full
  if (s.lab > 0) {
    const want = s.act === 2 ? (s.seen.var_lady ? 'lady' : 'gros') : bestYield(s);
    if (s.labVar !== want && C.varietyKnown(s, want)) { let i = 0; while (s.labVar !== want && i++ < 50) C.cycleLab(s); }
    const share = (s.crop[s.labVar] ?? 0) / Math.max(1, C.plantCount(s));
    if (s.plantlets >= s.lab && (s.act === 3 || share < 0.3)) C.plantOut(s);
  }
  if (s.blight > 50) C.burn(s);
  // challenges: one after another, abandon any that drags
  if (b.challenges && s.bought.challenges && s.act === 2) {
    if (!s.challenge) {
      const next = C.CHALLENGES.find(c => !s.won[c.id]);
      if (next && C.enterChallenge(s, next.id)) b.chSince = s.t;
    } else if (s.t - b.chSince > 900) C.leaveChallenge(s, false);
  }
}

function bestYield(s: State): string {
  return [...C.knownVarieties(s)].sort((a, b) => b.yield * b.price - a.yield * a.price)[0]?.id ?? 'cav';
}

function company(s: State, b: Bot): void {
  C.dispatch(s);
  if (s.bought.futures && !s.future) {
    const h = C.onHand(s);
    if (h.green + h.yellow > s.income / Math.max(1, s.price) * 200) C.sellFuture(s);
  }
  if (s.bought.fundopen) {
    if (s.fund === 0 && s.money > 1e9 && s.t > b.fundAt) { C.setRisk(s, 1); C.deposit(s); b.fundAt = s.t + 300; }
    else if (s.fund > 0 && s.t > b.fundAt) { C.withdraw(s); b.fundAt = s.t + 300; }
  }
  if (s.bought.kitchen && s.money > C.recipeCost(s) * 20) {
    if (!b.pairs.length) for (let i = 0; i < C.PRODUCTS.length; i++) for (let j = i + 1; j < C.PRODUCTS.length; j++) b.pairs.push([i, j]);
    const k = b.pairs.findIndex(([i, j]) => s.factories[C.PRODUCTS[i].id] && s.factories[C.PRODUCTS[j].id]);
    if (k >= 0) { [s.mixA, s.mixB] = b.pairs[k]; b.pairs.splice(k, 1); C.tryRecipe(s); }
  }
  if (s.bought.breeding && s.seeds >= 5) {
    const known = C.knownVarieties(s);
    const order = [...known.keys()].sort((x, y) => known[y].yield * known[y].price - known[x].yield * known[x].price);
    s.breedA = order[0]; s.breedB = order[1] ?? order[0];
    C.breed(s);
  }
}

function planet(s: State): void {
  if (s.bought.genetics) {
    for (const e of ['size', 'yield', 'lowk', ...C.TRAITS]) C.edit(s, e);
    if (s.edits.size && s.size > 0.5) C.setSize(s, 0.5); // smaller bananas: more of them to count
  }
  if (s.counting === 7) C.setPrecision(s, C.uncounted(s) > s.stock ? Math.max(0, s.precision - 1) : Math.min(2, s.precision + 1));
  if (s.bought.weather) C.steer(s);
}

function cosmos(s: State): void {
  if (s.bought.catapult) for (let i = 0; i < 5 && s.pods.length < 30; i++) if (!C.launch(s)) break;
  if (s.systems >= 10) C.ignite(s);
  if (s.stars > 3 && s.holes < s.stars / 4) C.collapse(s);
}

function end(s: State): void {
  for (let i = 0; i < 20; i++) if (!C.split(s)) break;
  C.startFinal(s);
}

// Buy what helps now, cheapest first. Repeatables that only matter when they bind wait until they do.
function shop(s: State): void {
  for (let guard = 0; guard < 50; guard++) {
    const options = C.UPGRADES.filter(u => C.available(s, u) && worth(s, u));
    if (!options.length) return;
    const rank = (u: Upgrade) => share(s, u) / urgency(s, u) * (u.max === undefined ? 0.3 : 1); // one-time things first
    // save for the cheapest thing that grows the game; meanwhile buy only small things
    const keys = options.filter(u => key(s, u) && reachable(s, u)).sort((a, b) => rank(a) - rank(b));
    const target = keys[0];
    if (target && C.affordable(s, target)) { if (!C.buy(s, target.id)) return; continue; }
    const small = options.filter(u => !key(s, u) && C.affordable(s, u) && (!target || rank(u) < 0.1 * rank(target)))
      .sort((a, b) => rank(a) - rank(b));
    if (!small.length || !C.buy(s, small[0].id)) return;
  }
}
const CHORES = new Set(['picker', 'crew', 'packer', 'cutter', 'clerk', 'ads', 'sign', 'potash', 'oven', 'heap', 'campaign',
  'typewriter', 'flyroom', 'coldroom', 'ship', 'befriend', 'teach', 'trap', 'hand', 'bunch', 'toes']);
function key(s: State, u: Upgrade): boolean {
  if (!CHORES.has(u.id)) return true;
  switch (u.id) { // a chore becomes key when it's the bottleneck
    case 'picker': case 'crew': return bottleneck(s) === 'pick';
    case 'cutter': return s.x > C.plantCount(s) * 0.2;
    case 'packer': return s.packers * C.T.packerRate < C.demand(s) * 0.8;
    case 'clerk': return s.act > 1 && bottleneck(s) === 'count';
    case 'ship': return C.onHand(s).green > s.shipCap * 20;
    case 'campaign': return s.rival > 0.2;
  }
  return false;
}
/** Worth saving for: affordable within about ten minutes at the current income. */
function reachable(s: State, u: Upgrade): boolean {
  const c = u.cost(s);
  if (c.money !== undefined) { const t = C.secondsToAfford(s, u); return t !== null && t < 600; }
  return share(s, u) < 3;
}
/** Counting first when it binds: the uncounted pile is the game's signal. */
function urgency(s: State, u: Upgrade): number {
  const counting = ['tally', 'abacus', 'calculator', 'punch', 'computer', 'r-computer', 'sampling'].includes(u.id);
  if (!counting) return 1;
  const pile = C.uncounted(s), r = C.countRate(s);
  return pile > r * 60 ? 1000 : pile > r * 10 ? 20 : 1;
}
/** How much of the wallet an upgrade takes, in its dearest currency. */
function share(s: State, u: Upgrade): number {
  const c = u.cost(s);
  const w = C.wallet(s);
  return Math.max(...(Object.keys(c) as (keyof typeof c)[]).map(k => (c[k] ?? 0) / Math.max(1e-9, w[k])));
}
/** Which flow limits the plantation: growing, picking, counting or selling. Buy for that one. */
export function bottleneck(s: State): 'grow' | 'pick' | 'count' | 'sell' {
  const flows = { grow: C.growRate(s), pick: C.pickRate(s), count: C.countRate(s), sell: C.demand(s) * 2 };
  if (s.act === 3) flows.sell = Infinity; // ships and factories take the rest
  let best: keyof typeof flows = 'grow';
  for (const k of Object.keys(flows) as (keyof typeof flows)[]) if (flows[k] < flows[best]) best = k;
  return best;
}
function worth(s: State, u: Upgrade): boolean {
  const neck = s.act >= 2 && s.act <= 3 ? bottleneck(s) : null;
  switch (u.id) {
    case 'picker': case 'crew': return neck === 'pick';
    case 'hectare': case 'clear': return neck === 'grow' && (u.id === 'clear' || s.jungle < 2);
    case 'wholesale': case 'ads': return neck === 'sell';
    case 'packer': return s.packers * C.T.packerRate < C.demand(s);
    case 'sign': return s.act === 1 || neck === 'sell';
    case 'clerk': return s.act === 1 ? C.uncounted(s) > C.countRate(s) * 10 || s.clerks < 10 : neck === 'count';
    case 'cutter': return s.x > C.plantCount(s) * 0.05;
    case 'potash': return s.potassium < C.plantCount(s);
    case 'campaign': return s.rival > 0.2;
    case 'ship': return C.onHand(s).green > s.shipCap * 5;
    case 'typewriter': return share(s, u) < 0.2;
    case 'fab': return C.fabOutput(s) < C.energyLimit(s) * 1.5 && share(s, u) < 0.2;
    case 'heat': return C.fabOutput(s) > C.energyLimit(s) && share(s, u) < 0.2;
    case 'splitter': case 'vacuum': return true;
    default: return s.act >= 4 ? share(s, u) < 0.2 : key(s, u) || share(s, u) < 0.5; // from Act 4 the stockpile is also the engine: keep most of it
  }
}

// ---------- the pacing record ----------

/** What a whole bot game looked like: when each act began, each upgrade was first bought and each
 *  challenge was won, in whole seconds of game time. The golden pacing test compares it with a baseline. */
export interface Pace {
  acts: Record<string, number>;
  end: number | null;
  challenges: Record<string, number>;
  firstBuy: Record<string, number>;
  never: string[];
}
export function pace(seed = 1, clicks = 4, hours = 16): Pace {
  const s = C.fresh(seed);
  const b = bot(clicks, true);
  const p: Pace = { acts: { 1: 0 }, end: null, challenges: {}, firstBuy: {}, never: [] };
  const end = hours * 3600;
  while (s.t < end && !s.ended) {
    C.step(s, dtFor(s));
    tick(s, b);
    const at = Math.round(s.t);
    if (!s.challenge && !(s.act in p.acts)) p.acts[s.act] = at;
    // purchases inside a challenge are undone when it ends
    if (!s.challenge) for (const id of Object.keys(s.bought)) if (!(id in p.firstBuy)) p.firstBuy[id] = at;
    for (const c of C.CHALLENGES) if (s.won[c.id] && !(c.id in p.challenges)) p.challenges[c.id] = at;
  }
  if (s.ended) p.end = Math.round(s.t);
  p.never = C.UPGRADES.filter(u => !(u.id in p.firstBuy)).map(u => u.id);
  return p;
}
