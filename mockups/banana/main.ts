// The page for the mockup: draws the state and turns clicks into core actions. All rules are in core.ts.
//
// Layout rule: nothing moves under the pointer. Panels are built once from the specs below and appended
// below the ones already open; a row or button that has appeared keeps its space when it has nothing to
// show (visibility, not display); rows and buttons only ever grow (a "ratchet" on their measured size);
// and the shop keeps an emptied slot until the pointer leaves it. Only an act's end, a scene, rebuilds
// the page.
import * as C from './core.ts';
import * as A from './autoplay.ts';
import type { State, Cost, Stage } from './core.ts';

const KEY = 'banana-mockup-v2';
const OFFLINE_MAX = 8 * 3600;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };

interface Saved { s: State; at: number }

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Saved;
      if (saved.s?.v === 2) {
        saved.s.used ??= 0; // added after the first v2 saves: same shape otherwise, so no new save version
        catchUp(saved.s, (Date.now() - saved.at) / 1000);
        return saved.s;
      }
    }
  } catch { /* a broken save starts over */ }
  return C.fresh((Math.random() * 2 ** 31) | 0);
}
function save(): void {
  try { localStorage.setItem(KEY, JSON.stringify({ s, at: Date.now() } satisfies Saved)); } catch { /* private mode */ }
}

/** Time away runs through the same rules, in one-second steps, with the inventory refrigerated. */
function catchUp(s: State, secs: number): void {
  const t = Math.min(OFFLINE_MAX, Math.max(0, secs));
  if (t < 5 || s.ended) return;
  const before = { counted: s.counted, money: s.money };
  for (let left = t; left > 0; left -= 1) C.step(s, Math.min(1, left), true);
  const got = s.counted - before.counted;
  const earned = s.money - before.money;
  C.say(s, `While you were away (${dur(t)}): ${n(got)} bananas counted${earned > 0 ? `, ${C.dollars(earned)} earned` : ''}. The bananas kept cool.`);
}

/** The speedrun clock: h:mm:ss. */
function clock(secs: number): string {
  const t = Math.floor(secs);
  return `${Math.floor(t / 3600)}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}
function dur(secs: number): string {
  if (secs < 60) return `${Math.round(secs)} s`;
  if (secs < 3600) return `${Math.round(secs / 60)} min`;
  return `${(secs / 3600).toFixed(1)} h`;
}
/** A count for a panel: digits, then words for the big ones, then scientific. */
function n(x: number): string { return x < 1e33 ? C.short(Math.max(0, x)) : C.sci(x); }
const pct = (x: number) => `${Math.round(x * 100)}%`;
const plural = (k: number, one: string, many = `${one}s`) => `${n(k)} ${Math.floor(k) === 1 ? one : many}`;

let s = load();
let speed = 1;
let jumping = false;

// ---------- panels ----------

type Get<T> = (s: State) => T;
interface Btn { label: Get<string>; on: (s: State) => unknown; ok?: Get<boolean>; show?: Get<boolean> }
interface Row { text?: Get<string>; html?: Get<string>; cls?: string; buttons?: Btn[]; show?: Get<boolean>; lead?: boolean } // lead: buttons first, on the same line
interface Panel { id: string; title: string | Get<string>; acts: [number, number]; show: Get<boolean>; rows: Row[] }

const btn = (label: string | Get<string>, on: (s: State) => unknown, ok?: Get<boolean>, show?: Get<boolean>): Btn =>
  ({ label: typeof label === 'string' ? () => label : label, on, ok, show });

function ripeHtml(s: State): string {
  const h = C.onHand(s);
  return C.STAGES.filter(st => st === 'green' || s.seen[st] === true)
    .map((st: Stage) => `<span class="${st}">${n(h[st])} <b>${st}</b></span>`).join('');
}
function cropLine(s: State): string {
  const sh = C.shares(s).sort((a, b) => b[1] - a[1]).slice(0, 4);
  return sh.map(([v, k]) => `${v.name} ${pct(k)}`).join(', ') + '.';
}
function knownName(s: State, i: number): string {
  const k = C.knownVarieties(s);
  return k.length ? k[((i % k.length) + k.length) % k.length].name : '—';
}
function scale(size: number): string {
  const m = size * C.T.bananaKg;
  if (m > 1e-6) return 'smaller than a grain of sand';
  if (m > 1e-15) return 'the size of a cell';
  if (m > 1e-24) return 'the size of a molecule';
  if (m > 1e-27) return 'the size of an atom';
  if (m > 1e-40) return 'the size of a nucleus';
  return 'smaller than anything with a name';
}

/** Why "On hand" is empty, when it is: the player otherwise sees only zeros. */
function handEmpty(s: State): string {
  if (s.act > 3) return '';
  const h = C.onHand(s);
  if (h.green + h.yellow + h.spotted + h.brown >= 1) return '';
  if (C.uncounted(s) >= 1) return `Nothing counted on hand: ${n(C.uncounted(s))} picked bananas are waiting to be counted. Only counted bananas can be sold.`;
  if (s.act === 1) {
    if (C.fruiting(s) >= 1) return 'Nothing on hand: the bananas are on the plant, waiting to be picked.';
    const next = Math.min(...s.plants.filter(p => p.grow > 0).map(p => p.grow));
    return isFinite(next) ? `Nothing on hand: the plants are still growing. The next bunch is ready in ${dur(next)}.` : 'Nothing on hand.';
  }
  if (s.onPlant >= 1) return `Nothing on hand: ${n(s.onPlant)} bananas are on the plants, waiting to be picked.`;
  return `Nothing on hand: the plants are still growing. They give about ${rate(C.growRate(s))} bananas a second as they finish.`;
}

/** How the plantation gets more plants: pups spread into free land only while they are all let grow. */
function pupLine(s: State): string {
  const room = C.capacity(s) - C.plantCount(s);
  if (room < 1) return 'The land is full. Buy and clear more jungle for more plants.';
  if (s.policy === 'one') return `${n(room)} places are free, but each plant keeps only one pup, so nothing spreads into them. Let all pups grow to fill them.`;
  return `Pups are spreading into the ${n(room)} free places, about ${rate(C.plantCount(s) / C.T.pupEvery)} new plants a second.`;
}

// ---------- the daybook: flows a second, measured from the running totals over game time ----------

type Flow = 'picked' | 'counted' | 'sold' | 'used' | 'rotted' | 'made';
const FLOWS: Flow[] = ['picked', 'counted', 'sold', 'used', 'rotted', 'made'];
const flows: Record<Flow, number> = { picked: 0, counted: 0, sold: 0, used: 0, rotted: 0, made: 0 };
let flowFrom: { t: number; key: string; v: Record<Flow, number> } | null = null;
const totals = (s: State): Record<Flow, number> =>
  ({ picked: s.picked, counted: s.counted, sold: s.sold, used: s.used, rotted: s.rotted, made: s.counted + s.pile });
/** Smoothed over about five game seconds. An act change or a challenge resets it: the totals jump there. */
function sampleFlows(): void {
  const key = `${s.act}/${s.challenge ?? ''}/${s.ng}`;
  const now = totals(s);
  if (!flowFrom || flowFrom.key !== key || s.t < flowFrom.t) {
    flowFrom = { t: s.t, key, v: now };
    for (const f of FLOWS) flows[f] = 0;
    return;
  }
  const dt = s.t - flowFrom.t;
  if (dt < 1) return;
  const k = Math.min(1, dt / 5);
  for (const f of FLOWS) flows[f] += (Math.max(0, now[f] - flowFrom.v[f]) / dt - flows[f]) * k;
  flowFrom = { t: s.t, key, v: now };
}
/** A daybook line: the rate now and the total so far. */
function line(what: string, perSecond: number, total: number): string { return `${what}: ${rate(perSecond)} a second, ${n(total)} in all.`; }
function rate(x: number): string { return x < 10 ? (Math.round(x * 10) / 10).toString() : n(x); }
/** The step that holds the rest back, in the order bananas move. */
/** In Act 2, the cheaper way to pick more, a banana a second for a banana a second. */
function pickHint(s: State): string {
  const price = (id: string) => C.UPGRADES.find(u => u.id === id)!.cost(s).money ?? Infinity;
  const ways = [
    { id: 'picker', what: 'ten pickers', rate: 10 * C.T.pickerRate },
    { id: 'crew', what: 'a monkey crew', rate: 10 * C.T.crewRate * (1 - C.T.crewEats) },
  ].filter(w => C.UPGRADES.find(u => u.id === w.id)!.visible(s));
  if (ways.length === 0) return '';
  const [best] = ways.sort((a, b) => price(a.id) / a.rate - price(b.id) / b.rate);
  return ` The cheapest way to pick more: ${best.what}, ${n(best.rate)} a second for ${C.dollars(price(best.id))}.`;
}

function slowest(s: State): string {
  if (s.act >= 4) return flows.counted < flows.made * 0.9 ? 'Counting is falling behind what is made.' : 'Counting keeps up with what is made.';
  const waiting = s.act === 1 ? C.fruiting(s) > 30 : flows.picked < C.growRate(s) * 0.9; // Act 1 has no plantation rate
  if (waiting) return `Picking is the slowest step: fruit waits on the plants.${s.act === 2 ? pickHint(s) : ''}`;
  if (flows.counted < flows.picked * 0.9) return 'Counting is the slowest step: picked bananas wait to be counted.';
  if (flows.sold + flows.used < flows.counted * 0.9) return 'Selling is the slowest step: counted bananas wait to be sold.';
  return 'Every step keeps up with the plants.';
}

const PANELS: Panel[] = [
  { id: 'hand', title: 'On hand', acts: [1, 3], show: s => s.picked > 0, rows: [
    { html: ripeHtml, cls: 'ripe' },
    { show: s => handEmpty(s) !== '', cls: 'mute', text: handEmpty },
    { show: s => s.coldCap > 0, text: s => s.won.ripeonly || s.seen.ms_ripen ? `Ripening rooms: ${n(s.cold)} of ${n(s.coldCap)} green bananas. They run on a schedule.` : `Ripening rooms: ${n(s.cold)} of ${n(s.coldCap)} green bananas${s.gassing > 0 ? ', gassing…' : '.'}`,
      buttons: [btn('Store green bananas', C.store, s => s.cold < s.coldCap && C.onHand(s).green >= 1, s => !s.won.ripeonly && !s.seen.ms_ripen),
        btn('Gas them', C.gas, s => s.cold >= 1 && s.gassing <= 0, s => !s.won.ripeonly && !s.seen.ms_ripen)] },
  ] },
  { id: 'stall', title: s => s.act >= 2 ? 'The market' : 'The stall', acts: [1, 3], show: s => s.seen.yellow === true, rows: [
    { text: s => `Money: ${C.dollars(s.money)}` },
    { text: s => `Price: ${s.price}¢ a banana${s.bought['r-autoprice'] ? ', set by the autopilot' : ''}`,
      buttons: [btn('−', s => C.setPrice(s, s.price - 1), s => !s.bought['r-autoprice']), btn('+', s => C.setPrice(s, s.price + 1), s => !s.bought['r-autoprice'])] },
    { cls: 'mute', text: s => {
      const d = C.demand(s);
      const full = s.price <= C.fullPrice(s) ? ' They can’t eat more at a lower price.' : '';
      const cyc = s.act >= 2 ? ` Demand is ${C.demandRising(s) ? 'rising ↑' : 'falling ↓'}.` : '';
      return `Buyers take about ${d < 10 ? d.toFixed(1) : n(d)} yellow bananas a second at this price.${full}${cyc}`;
    } },
    { show: s => s.packers > 0, cls: 'mute', text: s => `${plural(s.packers, 'packer')} sort ${n(s.packers * C.T.packerRate)} bananas a second. The rest go in mixed crates, for 30% less.` },
  ] },
  { id: 'flows', title: 'The daybook', acts: [1, 6], show: s => s.bought.daybook !== undefined, rows: [
    { show: s => s.act <= 3, text: s => {
      const h = C.onHand(s);
      const on = s.act === 1 ? C.fruiting(s) : s.onPlant;
      return `Right now: ${n(on)} on the plants, ${n(C.uncounted(s))} picked but not counted, ${n(h.green + h.yellow + h.spotted + h.brown)} counted on hand.`;
    } },
    { show: s => s.act >= 4, text: s => `Right now: ${n(s.stock)} counted in the stockpile, ${n(s.pile)} not yet counted.` },
    { show: s => s.act >= 2 && s.act <= 3, text: s => `Growing: ${rate(C.growRate(s))} bananas a second.` },
    { show: s => s.act <= 3, text: s => line('Picked', flows.picked, s.picked) },
    { text: s => line('Counted', flows.counted, s.counted) },
    { show: s => s.act <= 3, text: s => line(s.act === 3 ? 'Sold or shipped' : 'Sold', flows.sold, s.sold) },
    { show: s => s.act <= 3 && (s.ovens.length > 0 || Object.keys(s.factories).length > 0), text: s => line(s.act === 3 ? 'Made into bread and products' : 'Baked', flows.used, s.used) },
    { show: s => s.act <= 3, text: s => line('Rotted', flows.rotted, s.rotted) },
    { show: s => s.act >= 4, text: () => `Made: ${rate(flows.made)} a second.` },
    { cls: 'mute', text: slowest },
  ] },
  { id: 'plants', title: 'Plants', acts: [1, 1], show: s => s.seen.cut === true || s.plants.length > 1 || C.spent(s) > 0, rows: [
    { text: s => {
      const growing = s.plants.filter(p => p.grow > 0).length;
      const fr = s.plants.filter(p => p.grow <= 0 && p.bunch >= 1).length;
      return `${plural(s.plants.length, 'plant')} in ${plural(s.slots, 'spot')}: ${fr} fruiting (${n(C.fruiting(s))} bananas), ${growing} growing, ${C.spent(s)} spent.`;
    } },
    { cls: 'mute', text: s => s.bought.letgrow
      ? `${plural(s.pups, 'pup')} waiting for a spot. ${s.policy === 'one' ? 'Each plant keeps one strong pup.' : 'All pups are growing; the ones that replace plants are ordinary.'}`
      : 'Each plant keeps one strong pup.' },
    { buttons: [btn(s => s.bought.teach ? 'The monkeys cut spent plants' : 'Cut down spent plants', C.cut, s => C.spent(s) > 0 && !s.bought.teach)] },
    { show: s => s.bought.letgrow !== undefined, text: () => 'Pups:',
      buttons: [btn('Keep one', s => C.setPolicy(s, 'one'), s => s.policy !== 'one'), btn('Let them all grow', s => C.setPolicy(s, 'all'), s => s.policy !== 'all')] },
  ] },
  { id: 'kitchen', title: 'Kitchen', acts: [1, 2], show: s => s.peels >= 1 || s.ovens.length > 0, rows: [
    { text: s => s.ovens.length ? `${plural(s.ovens.length, 'oven')}, ${s.ovens.filter(o => o > 0).length} baking. ${C.T.breadIn} brown bananas make a loaf.` : 'No oven yet.',
      buttons: [btn('Bake', C.bake, s => s.ovens.some(o => o <= 0) && C.onHand(s).brown >= C.T.breadIn, s => s.ovens.length > 0 && !s.bought.breadmachine)] },
    { text: s => `${n(s.peels)} peels, ${n(s.compost)} compost. A plant that starts on compost grows a quarter faster.`,
      buttons: [btn('Compost the peels', C.compost, s => s.peels >= C.T.peelsPerCompost && s.challenge !== 'peelfloor', s => !s.bought.heap && !s.won.peelfloor)] },
  ] },
  { id: 'monkeys', title: 'Monkeys', acts: [1, 4], show: s => s.favours > 0 || s.monkeys > 0, rows: [
    { text: s => `${plural(s.monkeys, 'monkey')} picking for you. ${plural(s.favours, 'favour')} owed.${s.won.monkeybiz ? ' New monkeys are shooed and befriended without you.' : ''}` },
    { show: s => s.crew > 0, text: s => `A crew of ${n(s.crew)} trained monkeys picks ${n(s.crew * C.T.crewRate)} a second, and eats a tenth.` },
    { show: s => s.typewriters > 0, text: s => `${plural(s.typewriters, 'monkey')} at typewriters. Now and then one types a paper.` },
  ] },
  { id: 'counting', title: 'Counting', acts: [2, 4], show: () => true, rows: [
    { text: s => `${C.COUNTING[s.counting].name}: ${n(C.countRate(s))} a second${s.counting === 7 ? ', and a share of the pile at once' : ''}.` },
    { show: s => s.clerks > 0 && s.counting < 6, text: s => `${plural(s.clerks, 'clerk')}: ${s.clerks - s.books} counting, ${s.books} on the books (costs ${pct(C.costCut(s))} lower).${s.won.nocount ? ' They sort themselves out.' : ''}`,
      buttons: [btn('More counting', s => C.setBooks(s, s.books - 1), s => s.books > 0 && !s.won.nocount), btn('More books', s => C.setBooks(s, s.books + 1), s => s.books < s.clerks && !s.won.nocount)] },
    { show: s => s.counting === 7, text: s => `Precision ${s.precision} of 4: ± ${(C.sampleError(s) * 100).toFixed(2)}%. Buyers discount an estimate by five times its error.`,
      buttons: [btn('Rougher, faster', s => C.setPrecision(s, s.precision - 1), s => s.precision > 0), btn('Finer, slower', s => C.setPrecision(s, s.precision + 1), s => s.precision < 4)] },
  ] },
  { id: 'plantation', title: 'The plantation', acts: [2, 3], show: () => true, rows: [
    { text: s => `${plural(s.ha, 'hectare')} cleared${s.jungle >= 1 ? `, ${plural(s.jungle, 'hectare')} of jungle` : ''}. Room for ${n(C.capacity(s))} plants.` },
    { text: s => `${n(C.plantCount(s))} plants: ${n(s.g)} growing, ${n(s.f)} fruiting, ${n(s.x)} spent. ${n(s.onPlant)} bananas on the plants.` },
    { show: s => s.act === 2, cls: 'mute', text: s => `Picking ${n(C.pickRate(s))} a second; the plants could give ${n(C.growRate(s))}.` },
    { show: s => s.act === 2, text: pupLine, buttons: [btn(`Cut down ${C.T.cutPerClick} spent plants`, C.cut, s => C.spent(s) > 0),
      btn('Keep one pup', s => C.setPolicy(s, 'one'), s => s.policy !== 'one' && s.bought.letgrow !== undefined), btn('Let all pups grow', s => C.setPolicy(s, 'all'), s => s.policy !== 'all' && s.bought.letgrow !== undefined)] },
    { show: s => s.ha >= 1, text: s => `${n(s.density)} plants a hectare${C.crowding(s) < 0.999 ? `; crowding costs ${pct(1 - C.crowding(s))} of the fruit` : ''}.`,
      buttons: [btn('Fewer', s => C.setDensity(s, s.density - 100), s => s.density > 1000), btn('More', s => C.setDensity(s, s.density + 100), s => s.density < C.T.haPlants)] },
    { show: s => s.ha >= 1, text: s => `Soil ${pct(s.soil)}. ${pct(s.fallow)} of the land lies fallow.`,
      buttons: [btn('Less fallow', s => C.setFallow(s, s.fallow - 0.05), s => s.fallow > 0), btn('More fallow', s => C.setFallow(s, s.fallow + 0.05), s => s.fallow < 0.5)] },
    { show: s => s.ha >= 1, cls: 'mute', text: s => s.bought.potashdeal ? 'Potash arrives by contract.' : s.potassium > 0 ? `Potassium for ${n(s.potassium)} more bunches.` : 'No potassium: bunches come half size.' },
    { show: s => s.seen.drought === true || s.seen.storm === true, cls: 'mute', text: s =>
      `${s.drought > 0 ? 'Drought. ' : ''}${n(Math.min(s.irrigated, s.ha))} of ${n(s.ha)} hectares irrigated. ${s.bought.weather ? 'The weather is under control.' : s.insured ? 'Insured against hurricanes.' : 'Not insured against hurricanes.'}` },
    { show: s => s.act === 2 && s.peels > C.T.hazardPer, cls: 'mute', text: s => `${n(s.peels)} loose peels on the ground: picking is ${pct(1 - C.hazard(s))} slower.` },
  ] },
  { id: 'varieties', title: 'Varieties', acts: [2, 4], show: s => s.act >= 2, rows: [
    { text: cropLine },
    { cls: 'mute', text: s => `Diversity ${pct(C.diversity(s))}. ${plural(C.library(s), 'variety', 'varieties')} growing: ${C.library(s)}% more fruit.` },
    { text: s => `${plural(s.seeds, 'seed')} held: ${pct(C.seedResist(s))} disease resistance.` },
    { show: s => s.lab > 0, text: s => `Lab: ${n(s.plantlets)} of ${n(s.lab)} ${C.variety(s, s.labVar).name} plantlets.`,
      buttons: [btn('Culture another variety', C.cycleLab, s => C.knownVarieties(s).length > 1), btn('Plant them out', C.plantOut, s => s.plantlets >= 2)] },
    { show: s => s.bought.breeding !== undefined, text: s => `Cross ${knownName(s, s.breedA)} with ${knownName(s, s.breedB)} for 5 seeds.`,
      buttons: [btn('Mother', s => { s.breedA++; }), btn('Father', s => { s.breedB++; }), btn('Breed', C.breed, s => s.seeds >= 5)] },
    { show: s => s.filter > 0, cls: 'mute', text: s => `The breeding filter keeps only children with more than ${s.filter.toFixed(2)}× fruit. ${C.seedReserve(s) > 0 ? ` It leaves ${plural(C.seedReserve(s), 'seed')} for your next edit.` : ''}` },
  ] },
  { id: 'blight', title: 'The blight', acts: [2, 2], show: s => s.blight > 0, rows: [
    { text: s => `${n(Math.max(0, s.blight))} Gros Michel infected; ${n(s.crop.gros ?? 0)} left.${s.won.onevariety ? ' Quarantine slows it.' : ''}`,
      buttons: [btn('Burn the infected plants', C.burn, s => s.blight >= 1)] },
  ] },
  { id: 'challenges', title: 'Challenges', acts: [2, 3], show: s => s.bought.challenges !== undefined, rows: [
    { text: s => s.challenge ? `${C.CHALLENGES.find(c => c.id === s.challenge)!.name}: ${pct(C.challengeProgress(s))} of the way to ${n(C.T.challengeGoal)} bananas.` : 'Each run starts from one hectare. The main game waits.',
      buttons: [btn('Give up', s => C.leaveChallenge(s, false), undefined, s => s.challenge !== null)] },
    ...C.CHALLENGES.map((c): Row => ({ cls: 'mute', lead: true, text: s => `${c.name}: ${s.won[c.id] ? c.reward : c.rule}`,
      buttons: [btn(s => s.won[c.id] ? 'Won' : 'Start', s => C.enterChallenge(s, c.id), s => !s.won[c.id] && !s.challenge)] })),
  ] },
  { id: 'shipping', title: 'Shipping', acts: [3, 3], show: () => true, rows: [
    ...C.CITIES.map((c, i): Row => ({ show: s => s.routes[i] >= 0, text: s => `${c.name}: ${plural(s.routes[i], 'ship')}, ${s.voyages.filter(v => v.city === i).length} convoys at sea. Market ${pct(1 - s.sat[i])} hungry.` })),
    { text: s => `Shipped ${n(s.shipped)}. Banana index ${C.bananaIndex(s).toFixed(2)}.${s.seen.ms_routes ? ' Ships sail themselves.' : ''}`,
      buttons: [btn('Send the ships', C.dispatch, s => s.routes.some(r => r > 0), s => !s.seen.ms_routes)] },
    { show: s => s.rival > 0.01, cls: 'mute', text: s => `Big Apple has ${pct(s.rival)} of your markets.` },
  ] },
  { id: 'products', title: 'Products', acts: [3, 3], show: s => Object.keys(s.factories).length > 0, rows: [
    { text: s => C.PRODUCTS.filter(p => s.factories[p.id]).map(p => `${p.name} ×${s.factories[p.id]}`).join(', ') + '.' },
    { show: s => s.bought.kitchen !== undefined, text: s => `Test kitchen: ${C.PRODUCTS[s.mixA].name.toLowerCase()} with ${C.PRODUCTS[s.mixB].name.toLowerCase()}.`,
      buttons: [btn('First', s => { s.mixA = (s.mixA + 1) % C.PRODUCTS.length; }), btn('Second', s => { s.mixB = (s.mixB + 1) % C.PRODUCTS.length; }),
        btn(s => `Try it (${C.dollars(C.recipeCost(s))})`, C.tryRecipe, s => s.money >= C.recipeCost(s))] },
    { show: s => s.found.length > 0, cls: 'mute', text: s => `Discovered: ${s.found.join(', ')}.` },
  ] },
  { id: 'desk', title: 'The company', acts: [3, 3], show: s => s.bought.futures !== undefined || s.bought.fundopen !== undefined || s.bought.sculpture !== undefined, rows: [
    { show: s => s.bought.futures !== undefined, text: s => s.future ? `Futures: ${n(s.future.n)} bananas due in ${Math.ceil(s.future.left)} s.` : 'Futures: none open.',
      buttons: [btn('Sell a minute’s bananas forward', C.sellFuture, s => !s.future)] },
    { show: s => s.bought.fundopen !== undefined, text: s => `Fund: ${C.dollars(s.fund)} at ${['low', 'medium', 'high'][s.risk]} risk.`,
      buttons: [btn('Deposit half', C.deposit, s => s.money > 0), btn('Withdraw', C.withdraw, s => s.fund > 0), btn('Change risk', s => C.setRisk(s, s.risk + 1))] },
    { show: s => s.bought.sculpture !== undefined, cls: 'mute', text: s => `Tourists pay about ${C.dollars(0.2 * s.ha ** 0.9 * 60)} a minute to see the sculpture.` },
  ] },
  { id: 'research', title: 'Research', acts: [3, 6], show: s => s.flyCap > 0 || s.act >= 5, rows: [
    { text: s => `${n(s.research)} research, ${n(C.researchRate(s))} a second.` },
    { show: s => s.flyCap > 0 && s.act <= 4, cls: 'mute', text: s => `${n(s.colony)} fruit flies in cages for ${n(s.flyCap)}.${s.act <= 3 && !s.won.flyseason ? ' They eat brown bananas.' : ''}` },
  ] },
  { id: 'planet', title: 'Banana planet', acts: [4, 4], show: () => true, rows: [
    { text: s => `Stockpile: ${C.kgText(C.kg(s))}, ${n(s.stock)} bananas. ${n(s.pile)} not yet counted.` },
    { html: s => { const done = 1 - s.matter.reduce((a, m) => a + m, 0) / C.MATTER.reduce((a, m) => a + m.kg, 0); return `<span class="planet"><i style="width:${(done * 100).toFixed(2)}%"></i></span>`; } },
    { text: s => { const i = s.matter.findIndex(m => m > 0); return i < 0 ? 'There is nothing left to convert.' : `Converting the ${C.MATTER[i].name.toLowerCase()}: ${C.kgText(s.matter[i])} left.`; } },
    { show: s => s.fabs > 0, text: s => {
      const lim = C.fabOutput(s) > C.energyLimit(s) ? ' Short of energy.' : s.seen.kshort && s.kstock < 1 ? ' Short of potassium.' : '';
      return `${plural(s.fabs, 'fabricator')}, up to ${C.kgText(C.fabOutput(s))} a second.${lim}`;
    } },
    { show: s => s.fabs > 0, cls: 'mute', text: s => `Potassium ${C.kgText(s.kstock)}. Energy ${n(s.energy)}, ${n(C.energyRate(s))} a second from the stockpile’s decay heat.` },
    { show: s => s.land.some(h => h > 0), cls: 'mute', text: s => `${n(s.land.reduce((a, h) => a + h, 0))} hectares terraformed. The plantations give ${n(C.growRate(s))} bananas a second.` },
    { cls: 'mute', text: s => `Radiation: ${n(s.dose)} sieverts, from potassium-40.` },
    { show: s => s.edits.size !== undefined, text: s => `Banana size ×${s.size.toFixed(2)}. Count ${n(s.counted)}; mass ${C.kgText(s.counted * C.bananaKg(s))}.`,
      buttons: [btn('Smaller', s => C.setSize(s, s.size / 2), s => s.size > 0.25), btn('Bigger', s => C.setSize(s, s.size * 2), s => s.size < 20)] },
    { show: s => s.bought.weather !== undefined, buttons: [btn(s => s.storm > 0 ? 'The storm is harvesting the ocean farms' : 'Steer a hurricane onto the ocean farms', C.steer, s => s.storm <= -240)] },
  ] },
  { id: 'genetics', title: 'Genetics', acts: [4, 4], show: s => s.bought.genetics !== undefined, rows:
    C.EDITS.map((e): Row => ({ cls: 'mute', text: s => `${e.name}: ${e.desc}${(s.edits[e.id] ?? 0) ? ` (${s.edits[e.id]}${e.max > 1 ? ` of ${e.max}` : ''})` : ''}`,
      buttons: [btn(s => { const c = C.editCost(s, e.id); return (s.edits[e.id] ?? 0) >= e.max ? 'Done' : `Edit: ${n(c.research)} research, ${c.seeds} seeds`; },
        s => C.edit(s, e.id), s => { const c = C.editCost(s, e.id); return (s.edits[e.id] ?? 0) < e.max && s.research >= c.research && s.seeds >= c.seeds; })] })) },
  { id: 'cosmos', title: 'The cosmos', acts: [5, 5], show: () => true, rows: [
    { text: s => `${plural(s.systems, 'star system')} seeded; the farthest ${n(s.R)} light-years away.` },
    { cls: 'mute', text: s => `Out there, ${n(s.cosmicYears)} years pass for every second here.` },
    { show: s => s.bought.catapult !== undefined, text: s => `${plural(s.pods.length, 'pod')} in flight at ${pct(C.podSpeed(s))} of light speed. ${pct(C.climateOk(s))} of worlds suit ${C.bestVariety(s).name}.`,
      buttons: [btn(s => `Launch a seed pod (${n(C.launchCost(s))} energy)`, C.launch, s => s.energy >= C.launchCost(s), s => !s.won.sector1)] },
    { show: s => s.systems >= 1, cls: 'mute', text: s => `${plural(Math.floor(s.rings), 'orbital ring')}, ${plural(s.dyson, 'Dyson peel')}. Energy ${n(s.energy)}, ${n(C.energyRate(s))} a second.` },
    { show: s => s.systems >= 10, text: s => `${plural(s.stars, 'banana star')}, ${plural(s.holes, 'black hole')}.`,
      buttons: [btn('Ignite a star', C.ignite, s => s.stars < Math.min(1000, s.systems)), btn('Collapse one', C.collapse, s => s.stars >= 1)] },
    { cls: 'mute', text: s => `The bananas weigh ${C.kgText(s.counted * C.bananaKg(s))}.` },
  ] },
  { id: 'splitting', title: 'Splitting', acts: [6, 6], show: () => true, rows: [
    { text: s => `${plural(s.splits, 'split')}. Each banana is ${scale(s.size)}.` },
    { cls: 'mute', text: s => `Energy ${n(s.energy)}, ${n(C.energyRate(s))} a second. The next split takes ${n(C.splitCost(s))}.` },
    { text: s => { const b = C.nextBarrier(s); return !b ? 'Nothing stands between the bananas and the Planck length.' : C.blocked(s) ? `The bananas are as small as ${b.name}. Splitting further needs research.` : `The next wall is ${b.name}, at split ${b.at}.`; } },
    { buttons: [btn('Split every banana in two', C.split, s => s.energy >= C.splitCost(s) && !C.blocked(s) && s.counted + s.pile < C.T.planckCount),
      btn('Start the final count', C.startFinal, s => s.finalT < 0, s => s.counted >= C.T.planckCount * 0.999)] },
  ] },
];

interface Live { spec: Panel; sec: HTMLElement; h2: HTMLElement; rows: { spec: Row; p: HTMLElement; text: HTMLElement; btns: { spec: Btn; b: HTMLButtonElement; seen: boolean }[]; seen: boolean }[] }
const live = new Map<string, Live>();

function build(spec: Panel): Live {
  const sec = el('section');
  sec.id = `panel-${spec.id}`;
  const h2 = el('h2');
  sec.append(h2);
  const rows = spec.rows.map(r => {
    const p = el('p', r.cls);
    p.dataset.ratchet = '';
    const text = el('span');
    if (r.buttons?.length && (r.text || r.html) && !r.lead) text.className = 'rowtext'; // buttons go on the line below, so changing text never slides them
    p.append(text);
    const btns = (r.buttons ?? []).map(bs => {
      const b = el('button');
      b.type = 'button';
      b.dataset.ratchet = 'w';
      b.onclick = () => { bs.on(s); draw(); };
      p.append(' ', b);
      return { spec: bs, b, seen: false };
    });
    if (r.lead) p.append(text); // moves the text after the buttons
    sec.append(p);
    return { spec: r, p, text, btns, seen: false };
  });
  $('panels').append(sec);
  return { spec, sec, h2, rows };
}

// While the pointer is on a button in the game column, a line or button that unlocks above it waits to appear,
// since it would push the button away. Reveals below it go ahead. They appear once the pointer moves off.
let hovered: HTMLElement | null = null;
$('main').addEventListener('pointerover', e => { hovered = (e.target as Element).closest('button'); });
$('main').addEventListener('pointerleave', () => { hovered = null; });
/** True if `e` comes before the button under the pointer, so revealing it would move that button. */
function wouldPush(e: HTMLElement, under: HTMLElement | null): boolean {
  return under !== null && (e.compareDocumentPosition(under) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

function drawPanels(): void {
  // a button that has gone, or been hidden, holds nothing (no event fires if the mouse stays still)
  const under = hovered && hovered.isConnected && hovered.offsetParent !== null && !hovered.classList.contains('gone') ? hovered : null;
  for (const spec of PANELS) {
    const on = s.act >= spec.acts[0] && s.act <= spec.acts[1] && !s.ended;
    let lp = live.get(spec.id);
    if (!on) { if (lp) { lp.sec.remove(); live.delete(spec.id); } continue; }
    if (!lp) { if (!spec.show(s)) continue; lp = build(spec); live.set(spec.id, lp); }
    setText(lp.h2, typeof spec.title === 'string' ? spec.title : spec.title(s));
    for (const r of lp.rows) {
      const show = r.spec.show ? r.spec.show(s) : true;
      if (show && !r.seen && wouldPush(r.p, under)) continue; // a new line would push the button under the pointer: wait
      if (show) r.seen = true;
      r.p.hidden = !r.seen;           // not yet unlocked: no space
      r.p.classList.toggle('gone', !show); // unlocked, nothing to say now: keep the space
      if (!show) continue;
      if (r.spec.html) { const h = r.spec.html(s); if (r.text.innerHTML !== h) r.text.innerHTML = h; }
      else if (r.spec.text) setText(r.text, r.spec.text(s));
      for (const bt of r.btns) {
        const vis = bt.spec.show ? bt.spec.show(s) : true;
        if (vis && !bt.seen && wouldPush(bt.b, under)) continue;
        if (vis) bt.seen = true;
        bt.b.hidden = !bt.seen;
        bt.b.classList.toggle('gone', !vis);
        setText(bt.b, bt.spec.label(s));
        bt.b.disabled = !vis || (bt.spec.ok ? !bt.spec.ok(s) : false);
      }
    }
  }
}

function setText(e: HTMLElement, t: string): void { if (e.textContent !== t) e.textContent = t; }

/** Lines and buttons only grow: once measured at a size, they keep at least that size. */
function ratchet(): void {
  for (const e of document.querySelectorAll<HTMLElement>('[data-ratchet]')) {
    if (e.hidden || e.offsetParent === null) continue;
    if (e.dataset.ratchet === 'w') {
      const w = Math.ceil(e.getBoundingClientRect().width);
      if (w > (Number(e.dataset.w) || 0)) { e.dataset.w = String(w); e.style.minWidth = `${w}px`; }
    } else {
      const h = Math.ceil(e.getBoundingClientRect().height);
      if (h > (Number(e.dataset.h) || 0)) { e.dataset.h = String(h); e.style.minHeight = `${h}px`; }
    }
  }
}
function resetRatchets(): void {
  for (const e of document.querySelectorAll<HTMLElement>('[data-ratchet]')) { e.style.minWidth = ''; e.style.minHeight = ''; delete e.dataset.w; delete e.dataset.h; }
}

// ---------- the shop: one button per upgrade, appended when it first becomes available ----------

const upButtons = new Map<string, HTMLButtonElement>();
let overShop = false;
$('shop').addEventListener('pointerenter', () => { overShop = true; });
$('shop').addEventListener('pointerleave', () => { overShop = false; });

function costText(c: Cost): string {
  const parts: string[] = [];
  if (c.money !== undefined) parts.push(C.dollars(c.money));
  if (c.favours) parts.push(`${c.favours} monkey favour${c.favours === 1 ? '' : 's'}`);
  if (c.seeds) parts.push(`${n(c.seeds)} seeds`);
  if (c.research) parts.push(`${n(c.research)} research`);
  if (c.kg) parts.push(C.kgText(c.kg) + ' of banana');
  if (c.energy) parts.push(`${n(c.energy)} energy`);
  return parts.join(', ');
}
function waitText(c: Cost): string {
  const w = C.wallet(s);
  let t = 0;
  if (c.money !== undefined && c.money > w.money) t = Math.max(t, s.income > 0.01 ? (c.money - w.money) / s.income : Infinity);
  if (c.research && c.research > w.research) { const r = C.researchRate(s); t = Math.max(t, r > 0 ? (c.research - w.research) / r : Infinity); }
  if (c.energy && c.energy > w.energy) { const r = C.energyRate(s); t = Math.max(t, r > 0 ? (c.energy - w.energy) / r : Infinity); }
  return t > 0 && isFinite(t) ? ` · about ${dur(t)}` : '';
}

function drawShop(): void {
  const box = $('ups');
  let any = false;
  for (const u of C.UPGRADES) {
    const on = C.available(s, u);
    let b = upButtons.get(u.id);
    if (!on) {
      if (b) { b.classList.add('bought'); b.disabled = true; }
      continue;
    }
    any = true;
    if (!b) {
      b = el('button');
      b.type = 'button';
      b.dataset.ratchet = '';
      b.onclick = () => { C.buy(s, u.id); draw(); };
      box.append(b);
      upButtons.set(u.id, b);
    }
    b.classList.remove('bought');
    const c = u.cost(s);
    const lvl = s.bought[u.id] ?? 0;
    const label = `${u.name}${u.max && lvl ? ` (${n(lvl)})` : ''} — ${costText(c)}`;
    const ok = C.affordable(s, u);
    const html = `${label}<small>${u.desc}${ok ? '' : waitText(c)}</small>`;
    if (b.innerHTML !== html) b.innerHTML = html;
    b.disabled = !ok;
  }
  // close the gaps only while the pointer is elsewhere, so nothing slides under it
  if (!overShop) for (const [id, b] of upButtons) if (b.classList.contains('bought')) { b.remove(); upButtons.delete(id); }
  $('shop').hidden = !any && upButtons.size === 0;
}

// ---------- input ----------

$('pick').onclick = () => { C.pick(s); draw(); };
$('monkey').onclick = () => { C.shoo(s); draw(); };

for (const b of document.querySelectorAll<HTMLButtonElement>('[data-speed]'))
  b.onclick = () => { speed = Number(b.dataset.speed); draw(); };
$('cash').onclick = () => {
  // ten times what you have of each currency in play, or a start
  if (s.act <= 3) s.money = Math.max(s.money * 10, 1e6); // in cents: at least $10,000
  if (s.act >= 3) s.research = Math.max(s.research * 10, 1e4);
  if (s.act >= 4) s.stock = Math.max(s.stock * 10, 1e15);
  if (s.act === 5) s.energy = Math.max(s.energy * 10, C.energyRate(s) * 600);
  if (s.act === 6) s.energy = C.energyRate(s) * 300; // space holds five minutes of energy at most
  s.seeds += 50;
  draw();
};
$('favour').onclick = () => { s.favours++; draw(); };
$('skip').onclick = () => { for (let i = 0; i < 300 * 4; i++) C.step(s, 0.25); draw(); };
$('away').onclick = () => { catchUp(s, OFFLINE_MAX); draw(); };
$('reset').onclick = () => {
  if (!confirm('Start over from one banana plant?')) return;
  restart(C.fresh((Math.random() * 2 ** 31) | 0));
};
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-jump]'))
  b.onclick = () => jumpTo(Number(b.dataset.jump));

function restart(next: State): void {
  s = next;
  for (const lp of live.values()) lp.sec.remove();
  live.clear();
  for (const b of upButtons.values()) b.remove();
  upButtons.clear();
  lastAct = -1;
  lastSaid = -1;
  flowFrom = null;
  save();
  draw();
}

/** Jump to an act: the autoplay bot plays a fresh game up to it, in slices so the page stays alive. */
async function jumpTo(act: number): Promise<void> {
  if (jumping) return;
  if (!confirm(`Replace this game with a bot's game played up to Act ${act}?`)) return;
  jumping = true;
  const next = C.fresh((Math.random() * 2 ** 31) | 0);
  const b = A.bot(4, true);
  while (next.act < act && !next.ended) {
    A.play(next, b, 900, x => x.act >= act);
    setText($('jumping'), `playing… ${dur(next.t)}, act ${next.act}`);
    await new Promise(r => setTimeout(r, 0));
  }
  setText($('jumping'), '');
  jumping = false;
  restart(next);
}

// ---------- theme: follows the system unless the player picks one ----------

const THEME_KEY = 'banana-mockup-theme';
type Theme = 'auto' | 'light' | 'dark';
function setTheme(t: Theme): void {
  if (t === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
  try { localStorage.setItem(THEME_KEY, t); } catch { /* private mode: the choice lasts this visit */ }
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-theme-choice]'))
    b.setAttribute('aria-pressed', String(b.dataset.themeChoice === t));
}
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-theme-choice]'))
  b.onclick = () => setTheme(b.dataset.themeChoice as Theme);
setTheme(((): Theme => {
  try { const t = localStorage.getItem(THEME_KEY); if (t === 'light' || t === 'dark') return t; } catch { /* ignore */ }
  return 'auto';
})());

// ---------- the ending ----------

let endShown = false;
let mutation: C.MutationId = null;
function drawEnd(): void {
  const end = $('end');
  if (!s.ended) { end.hidden = true; endShown = false; return; }
  for (const id of ['head', 'behind', 'actions', 'panels', 'shop']) $(id).hidden = true;
  end.hidden = false;
  if (endShown) return;
  endShown = true;
  end.innerHTML = '';
  const one = el('p'); one.textContent = 'One banana.';
  const two = el('p');
  const go = el('button', 'pick'); go.type = 'button'; go.textContent = 'Two banana.';
  go.onclick = () => { for (const id of ['head', 'behind', 'actions', 'panels', 'shop']) $(id).hidden = false; restart(C.twoBanana(s, mutation)); };
  two.append(go);
  two.classList.add('gone');
  const credits = el('p', 'mute');
  credits.textContent = `You counted ${C.words(C.T.planckCount)} bananas in ${dur(s.t)}.`;
  const muts = el('p', 'mute');
  muts.append('Next time: ');
  const choices: [C.MutationId, string][] = [[null, 'the same rules'], ...C.MUTATIONS.map(m => [m.id, m.rule] as [C.MutationId, string])];
  for (const [id, rule] of choices) {
    const b = el('button'); b.type = 'button'; b.textContent = id ? C.MUTATIONS.find(m => m.id === id)!.name : 'Same rules'; b.title = rule;
    b.setAttribute('aria-pressed', String(id === mutation));
    b.onclick = () => { mutation = id; for (const x of muts.querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === b)); };
    muts.append(b, ' ');
  }
  end.append(one, two, credits, muts);
  setTimeout(() => two.classList.remove('gone'), 2000);
}

// ---------- drawing ----------

let lastSaid = -1;
let lastAct = -1;
function draw(): void {
  if (s.act !== lastAct) { lastAct = s.act; resetRatchets(); }
  const head = $('head');
  setText(head, C.headline(s));
  head.classList.toggle('final', s.finalT >= 0);
  setText($('behind'), C.behindLine(s) || ' ');

  const pk = $<HTMLButtonElement>('pick');
  setText(pk, s.act >= 3 ? 'The company picks for you' : s.bought.bunch ? 'Cut a bunch' : s.bought.hand ? 'Pick a hand' : 'Pick a banana');
  pk.disabled = s.act >= 3 || C.fruiting(s) === 0;
  $('actions').hidden = s.act >= 4;
  const mk = $<HTMLButtonElement>('monkey');
  mk.classList.toggle('gone', !(s.monkey > 0));
  mk.disabled = !(s.monkey > 0);

  sampleFlows();
  drawPanels();
  drawShop();
  drawEnd();

  if (s.said !== lastSaid) {
    lastSaid = s.said;
    $('log').innerHTML = s.log.slice(-6).map(l => `<p>${l.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p>`).join('');
  }
  setText($('speed'), speed === 1 ? '' : `running at ×${speed}`);
  setText($('clock'), `Game time ${dur(s.t)}, act ${s.act}.`);
  const run = $('run');
  run.hidden = s.ng === 0;
  if (s.ng > 0) setText(run, `Run ${s.ng + 1}${s.mutation ? `, ${C.MUTATIONS.find(m => m.id === s.mutation)!.name.toLowerCase()}` : ''}: ${clock(s.t)}`);
}

// ---------- the loop ----------

let last = performance.now();
let sinceSave = 0;
function frame(now: number): void {
  const real = Math.min(1, (now - last) / 1000);
  last = now;
  if (!jumping) {
    let left = real * speed;
    const dt = Math.max(A.dtFor(s) * (s.act === 1 && speed <= 10 ? 1 : 2), left / 400); // at high speed, coarser steps
    while (left > 1e-9) { const d = Math.min(dt, left); C.step(s, d); left -= d; }
  }
  sinceSave += real;
  if (sinceSave > 5) { sinceSave = 0; save(); }
  draw();
  ratchet();
  requestAnimationFrame(frame);
}
addEventListener('beforeunload', save);
draw();
requestAnimationFrame(frame);
