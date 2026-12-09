// One Banana Two Banana: a mockup of the whole game (docs/one-banana-two-banana-design.md).
// Every rule is here and the module is pure (no DOM, timers or Date.now), so the page, the bot and any
// test run the same game. Time is in game seconds; money is in cents.
//
// The model changes with scale, as the game does:
//   Act 1      single plants, each with its own bunch; bananas kept in age buckets (ripeness)
//   Acts 2–3   a plantation in aggregate (growing, fruiting and spent plants by variety); still buckets
//   Acts 4–6   one stockpile, counted and uncounted, no ripeness; prices in kilograms of banana

// ---------- tuning ----------

export const T = {
  bunch: 135,            // bananas on a plant's one bunch (9 hands of 15)
  growTime: 60,          // seconds for a pup to fruit
  pupEvery: 20,          // seconds between pups, per plant, when the pups are let grow
  followerSize: 1.5,     // keep one pup: its bunch is bigger…
  followerSpeed: 0.7,    // …and it fruits sooner
  pupQueueMax: 10,
  ripe: { yellow: 30, spotted: 120, brown: 300, rot: 600 },
  sellWeight: { green: 0.4, yellow: 1, spotted: 0.6, brown: 0 },
  basePrice: 25,         // cents; demand is quoted at this price
  baseDemand: 1.5,       // yellow-equivalent bananas a second at the base price
  elasticity: 1.5,
  marketingMult: 1.4,
  appetite: 3,           // the most the town will buy a second at any price, before signs
  fliesAt: 50,
  fliesEat: 0.01,
  breadIn: 3,
  breadTime: 60,
  breadPrice: 200,
  peelsPerCompost: 10,
  compostSpeed: 0.75,
  monkeyEvery: [60, 120] as const,
  monkeyStays: 10,
  monkeySteals: 15,
  monkeyPicks: 1,
  favoursPerMonkey: 2,
  monkeysMax: 5,
  houseSlots: 10,
  slotCost: 600,
  slotGrowth: 1.75,
  offlineRipening: 0.1,

  // Act 2
  haPlants: 2000,        // the most plants a hectare holds
  optimum: 1800,         // plants a hectare before crowding costs yield
  crowding: 0.0005,      // yield lost per plant over the optimum, per hectare
  pickerRate: 10,
  crewRate: 8,
  crewEats: 0.1,
  cutterRate: 2,         // spent plants a second, per cutter
  cutPerClick: 20,       // spent plants one click of Cut clears, from Act 2
  packerRate: 20,
  unsorted: 0.7,         // price of a mixed crate
  labCycle: 120,
  labGrowth: 4,
  droughtEvery: [240, 480] as const,
  droughtLasts: 300,
  stormEvery: [480, 900] as const,
  stormFirst: 900,
  stormTakes: 0.3,
  gasTime: 20,
  cycle: 240,            // seconds in a demand cycle
  bookkeeping: 0.01,     // cost cut per clerk on the books
  bookMax: 0.3,
  hazardPer: 1000,       // loose peels per 1% of picking lost
  blightAt: 3e7,         // counted bananas when the fungus arrives
  blightSpread: 3 / 60,  // plants infected a second, per infected plant
  blightLasts: 360,
  seedEvery: 60,         // seconds a hectare of jungle takes to drop a seed
  challengeGoal: 1e5,    // bananas counted in a challenge run

  // Act 3
  voyageRipen: 0.2,
  satRecover: 0.01,
  rivalGrowth: 0.0003,
  rivalMax: 0.6,
  flyGrowth: 0.02,
  paperChance: 0.002,
  standardAt: 1e15,      // counted bananas when banks start taking bananas

  // Act 4
  bananaKg: 0.12,
  kPerKg: 0.0033,        // kilograms of potassium in a kilogram of banana
  recycleShare: 0.3,     // share of a spent banana's potassium that peel recycling returns
  heatPerKg: 1e-6,       // energy a second from a kilogram of stockpile (potassium-40)
  fabEnergy: 1.4e-4,       // energy a kilogram of matter takes to convert
  dosePer: 1e-7,         // sieverts a banana (0.1 µSv)

  // Act 5
  c: 1,                  // light-years a cosmic year
  systemBananas: 1.7e31, // bananas in a converted star system, at size 1
  horizon: 1.6e10,       // light-years: no count from beyond
  systemGrowth: 0.005,   // the share of seeded systems that seed another each second, on suitable worlds
  convTime: 300,         // seconds to convert a seeded system

  // Act 6
  planckCount: 1e185,
  finalTime: 60,
};

// Counting technology. `cap` is the most the player can have counted in all, `rate` bananas a second.
export const COUNTING = [
  { name: 'Fingers', cap: 10, rate: 1, format: 'words' },
  { name: 'Toes', cap: 20, rate: 2, format: 'words' },
  { name: 'Tally marks', cap: Infinity, rate: 5, format: 'digits' },
  { name: 'Abacus', cap: Infinity, rate: 50, format: 'separators' },
  { name: 'Mechanical calculator', cap: Infinity, rate: 1e4, format: 'separators' },
  { name: 'Punch cards', cap: Infinity, rate: 1e6, format: 'short' },
  { name: 'Computer', cap: Infinity, rate: 1e9, format: 'sci' },
  { name: 'Sampling', cap: Infinity, rate: 1e9, format: 'sample' },
  { name: 'Counting probes', cap: Infinity, rate: 1e9, format: 'probes' },
] as const;
export const CLERK_RATE = 40;

export type Stage = 'green' | 'yellow' | 'spotted' | 'brown';
export const STAGES: Stage[] = ['green', 'yellow', 'spotted', 'brown'];

export interface Variety { id: string; name: string; yield: number; price: number; resist: number; ripen: number; traits: string[]; bred?: boolean }
export const CATALOG: Variety[] = [
  { id: 'gros', name: 'Gros Michel', yield: 1, price: 1.2, resist: 0, ripen: 1, traits: [] },
  { id: 'lady', name: 'Lady Finger', yield: 0.6, price: 1.6, resist: 0.5, ripen: 1, traits: [] },
  { id: 'dacca', name: 'Red Dacca', yield: 0.75, price: 1.4, resist: 0.5, ripen: 0.8, traits: [] },
  { id: 'cav', name: 'Cavendish', yield: 0.9, price: 1, resist: 0.8, ripen: 1, traits: [] },
  { id: 'java', name: 'Blue Java', yield: 0.8, price: 1.2, resist: 0.6, ripen: 1, traits: ['cold'] },
  { id: 'plantain', name: 'Plantain', yield: 1.3, price: 0.7, resist: 0.5, ripen: 0.7, traits: ['hot'] },
];

export const CHALLENGES = [
  { id: 'onevariety', name: 'One Variety', rule: 'Only Gros Michel, and the blight is always here.', reward: 'Automatic quarantine: the blight spreads half as fast.' },
  { id: 'handpicked', name: 'Hand-Picked', rule: 'No workers and no monkeys.', reward: 'Auto-pick: the pick button presses itself five times a second.' },
  { id: 'ripeonly', name: 'Ripe Only', rule: 'Bananas ripen ten times faster.', reward: 'Automatic ripening rooms.' },
  { id: 'nocount', name: 'No Counting', rule: 'The counter shows words only.', reward: 'Clerks assign themselves to counting or the books.' },
  { id: 'desert', name: 'Desert', rule: 'Half the water: unirrigated land is always in drought.', reward: 'Automatic irrigation: new land comes irrigated.' },
  { id: 'flyseason', name: 'Fly Season', rule: 'Fruit flies are always here and eat every kind of banana.', reward: 'The fly colony feeds itself.' },
  { id: 'monkeybiz', name: 'Monkey Business', rule: 'A monkey comes every thirty seconds.', reward: 'Monkeys are shooed and befriended automatically.' },
  { id: 'peelfloor', name: 'Peel Floor', rule: 'Peels can’t be composted.', reward: 'Peels compost themselves, however many there are.' },
] as const;
export type ChallengeId = typeof CHALLENGES[number]['id'];

export const CITIES = [
  { name: 'New Orleans', price: 1, cap: 2e5, voyage: 60, accept: 'spotted' as Stage, cost: 2e6 },
  { name: 'Liverpool', price: 1.3, cap: 1e6, voyage: 120, accept: 'spotted' as Stage, cost: 2e7 },
  { name: 'Hamburg', price: 1.4, cap: 5e6, voyage: 150, accept: 'yellow' as Stage, cost: 1.5e8 },
  { name: 'Tokyo', price: 2, cap: 3e7, voyage: 240, accept: 'yellow' as Stage, cost: 1.2e9 },
  { name: 'Mumbai', price: 0.8, cap: 2e8, voyage: 200, accept: 'brown' as Stage, cost: 8e9 },
  { name: 'São Paulo', price: 0.9, cap: 1e9, voyage: 100, accept: 'spotted' as Stage, cost: 6e10 },
];

export const PRODUCTS = [
  { id: 'bread', name: 'Banana bread', input: 'brown' as const, value: 1.5 },
  { id: 'chips', name: 'Banana chips', input: 'green' as const, value: 1.2 },
  { id: 'smoothie', name: 'Smoothies', input: 'yellow' as const, value: 1.3 },
  { id: 'ketchup', name: 'Banana ketchup', input: 'spotted' as const, value: 1.4 },
  { id: 'flour', name: 'Banana flour', input: 'green' as const, value: 1.1 },
  { id: 'beer', name: 'Banana beer', input: 'brown' as const, value: 2 },
  { id: 'fibre', name: 'Banana fibre', input: 'plants' as const, value: 20 },
  { id: 'leaves', name: 'Leaf plates', input: 'plants' as const, value: 10 },
];
export type ProductId = typeof PRODUCTS[number]['id'];
// pairs that make something new in the test kitchen
export const RECIPES: [ProductId, ProductId, string][] = [
  ['ketchup', 'chips', 'Banana fries'], ['bread', 'beer', 'Banana stout'], ['smoothie', 'flour', 'Banana pancakes'],
  ['fibre', 'leaves', 'Banana paper'], ['chips', 'flour', 'Banana crackers'], ['beer', 'smoothie', 'Banana daiquiri'],
  ['bread', 'ketchup', 'Banana sandwich'], ['leaves', 'bread', 'Steamed banana cake'], ['fibre', 'beer', 'Banana-fibre filter'],
  ['smoothie', 'ketchup', 'Sweet-and-sour sauce'],
];

export const MATTER = [
  { id: 'crust', name: 'Crust', kg: 2.6e22, k: 0.02 },
  { id: 'ocean', name: 'Oceans', kg: 1.4e21, k: 0.0004 },
  { id: 'air', name: 'Air', kg: 5.1e18, k: 0 },
  { id: 'mantle', name: 'Mantle', kg: 4.0e24, k: 0.0002 },
  { id: 'core', name: 'Core', kg: 1.9e24, k: 0 },
];
export const LANDS = [
  { id: 'grass', name: 'Grassland', ha: 3.5e9, yield: 1, cost: 1 },
  { id: 'desert', name: 'Desert greenhouses', ha: 2.5e9, yield: 0.6, cost: 2 },
  { id: 'ocean', name: 'Floating ocean farms', ha: 3.6e10, yield: 0.8, cost: 3 },
  { id: 'ice', name: 'Heated domes on the ice', ha: 1.5e9, yield: 0.4, cost: 4 },
  { id: 'city', name: 'Vertical city farms', ha: 1e8, yield: 10, cost: 8 },
];
export const TRAITS = ['hot', 'cold', 'dry', 'gravity', 'vacuum'] as const;
export const BARRIERS = [
  { at: 40, name: 'cells', project: 'Split a banana cell' },
  { at: 120, name: 'molecules', project: 'Split a sugar molecule' },
  { at: 180, name: 'atoms', project: 'Split a potassium atom' },
  { at: 250, name: 'nuclei', project: 'Split a nucleus' },
  { at: 330, name: 'quarks', project: 'Split a quark' },
];
export const MUTATIONS = [
  { id: 'backwards', name: 'Backwards', rule: 'Bananas ripen backwards: brown first, green last.' },
  { id: 'brownonly', name: 'Brown only', rule: 'Buyers pay only for brown bananas.' },
  { id: 'gravity', name: 'Heavy', rule: 'Gravity is stronger: bunches are smaller and launches cost more.' },
] as const;
export type MutationId = typeof MUTATIONS[number]['id'] | null;

// ---------- state ----------

export interface Bucket { age: number; counted: number; uncounted: number }
export interface Plant { grow: number; bunch: number; size: number; pup: number }
export type Policy = 'one' | 'all';
export interface Voyage { city: number; n: number; age: number; left: number }
export interface Pod { left: number; ok: boolean }

export interface State {
  v: 2;
  t: number;
  seed: number;
  act: number;               // 1–6
  money: number;             // cents, Acts 1–3
  income: number;            // cents a second, smoothed, for time-to-afford
  buckets: Bucket[];         // youngest first (Acts 1–3)
  counted: number;           // all bananas ever counted: the number in the headline
  picked: number;
  sold: number;
  rotted: number;
  used: number;              // bananas baked into bread or made into products
  counting: number;          // index into COUNTING
  clerks: number;
  books: number;             // clerks on the books instead of counting
  plants: Plant[];           // Act 1 only
  pups: number;
  slots: number;
  policy: Policy;
  price: number;
  marketing: number;         // signs
  ads: number;               // Act 2 marketing: mascot, stickers…
  wholesale: number;
  peels: number;
  compost: number;
  ovens: number[];
  flies: boolean;
  monkey: number;
  nextMonkey: number;
  favours: number;
  monkeys: number;
  mk: number;
  bought: Record<string, number>;
  seen: Record<string, boolean>;
  log: string[];
  said: number;
  done: boolean;             // Act 1's end

  // Act 2: the plantation, in aggregate
  ha: number;                // cleared hectares (yield-weighted after terraforming)
  jungle: number;            // owned, uncleared
  varieties: Variety[];      // known varieties, bred ones included
  crop: Record<string, number>; // plants by variety
  g: number; f: number; x: number; onPlant: number; // growing, fruiting, spent plants; bananas on plants
  cutTotal: number;          // cut plants waiting for the fibre and leaf factories
  density: number;           // plants a hectare the pups fill to
  pickers: number; cutters: number; packers: number; crew: number;
  lab: number;               // lab capacity in plantlets; 0 = no lab
  plantlets: number;
  labVar: string;
  labT: number;
  potassium: number;
  irrigated: number;
  drought: number;
  nextDrought: number;
  soil: number;
  fallow: number;            // share of land left fallow
  cold: number;              // bananas in the ripening rooms
  coldCap: number;
  gassing: number;
  insured: boolean;
  nextStorm: number;
  seeds: number;
  seedT: number;
  blight: number;            // infected plants; -1 = not yet, -2 = over
  blightT: number;
  challenge: ChallengeId | null;
  chStart: number;
  stash: string | null;      // the main game, while a challenge runs
  won: Record<string, boolean>; // challenge rewards and automation milestones

  // Act 3: the company
  act3At: number;
  routes: number[];          // ships on each city's route; -1 = no route
  voyages: Voyage[];
  sat: number[];
  factories: Record<string, number>;
  found: string[];
  mixA: number; mixB: number;
  future: { n: number; price: number; left: number } | null;
  fund: number;
  risk: number;              // 0 low, 1 medium, 2 high
  colony: number;
  flyCap: number;
  typewriters: number;
  research: number;
  rival: number;
  shipped: number;
  breedA: number; breedB: number;
  bredCount: number;
  shipCap: number;

  // Acts 4–6: the stockpile
  stock: number;             // counted bananas on hand (spendable, by mass)
  pile: number;              // uncounted
  size: number;              // banana size, × an ordinary banana
  matter: number[];          // kg left, by MATTER
  land: number[];            // hectares converted, by LANDS
  fabs: number;
  fabRate: number;           // kg a second each
  kstock: number;            // potassium, kg
  energy: number;
  edits: Record<string, number>;
  filter: number;            // breeding filter: keep children with yield above this; 0 = off
  filterT: number;           // seconds to the filter's next cross
  precision: number;         // sampling: 0 fast and rough … 4 slow and exact
  storm: number;             // seconds a steered storm keeps harvesting; below 0, seconds until the next can be steered
  dose: number;              // sieverts

  // Act 5
  cosmicYears: number;       // years out there a game second
  R: number;                 // light-years reached
  systems: number;           // seeded
  conv: number;              // systems converted (fractional)
  pods: Pod[];
  rings: number;
  dyson: number;
  stars: number;
  holes: number;
  probes: number;
  produced: number;          // bananas made beyond Earth
  history: number[];         // `produced` every 10 s, for light-speed counting
  histT: number;
  countable: number;
  stallT: number;            // seconds the count has stood still at the horizon

  // Act 6
  splits: number;
  barrier: number;           // barriers passed
  splitters: number;
  splitT: number;
  eBase: number;             // energy a second when Act 5 or 6 began: their prices are set from it
  rBase: number;             // research a second, likewise
  vacuum: number;
  finalT: number;            // seconds into the final count; -1 = not started
  ended: boolean;

  // New Game+
  ng: number;
  mutation: MutationId;
}

export function fresh(seed = 1, ng = 0, mutation: MutationId = null, keep: Variety[] = []): State {
  const two = ng > 0;
  const plant = (): Plant => ({ grow: 0, bunch: T.bunch * (mutation === 'gravity' ? 0.8 : 1), size: 1, pup: 0 });
  return {
    v: 2, t: 0, seed, act: 1, money: 0, income: 0, buckets: [], counted: 0, picked: 0, sold: 0, rotted: 0, used: 0,
    counting: two ? 1 : 0, clerks: 0, books: 0,
    plants: two ? [plant(), plant()] : [plant()],
    pups: 0, slots: two ? 2 : 1, policy: 'one',
    price: T.basePrice, marketing: 0, ads: 0, wholesale: 0, peels: 0, compost: 0, ovens: [], flies: false,
    monkey: 0, nextMonkey: 0, favours: 0, monkeys: 0, mk: 0,
    bought: {}, seen: {}, log: [two ? 'You have two banana plants.' : 'You have a banana plant.'], said: 1, done: false,
    ha: 0, jungle: 0, varieties: [...CATALOG.map(v => ({ ...v, traits: [...v.traits] })), ...keep], crop: { gros: 0 },
    g: 0, f: 0, x: 0, onPlant: 0, cutTotal: 0, density: T.optimum,
    pickers: 0, cutters: 0, packers: 0, crew: 0, lab: 0, plantlets: 0, labVar: 'gros', labT: 0,
    potassium: 0, irrigated: 0, drought: 0, nextDrought: 0, soil: 1, fallow: 0, cold: 0, coldCap: 0, gassing: 0,
    insured: false, nextStorm: 0, seeds: 0, seedT: 0, blight: -1, blightT: 0,
    challenge: null, chStart: 0, stash: null, won: {},
    act3At: 0, routes: CITIES.map(() => -1), voyages: [], sat: CITIES.map(() => 0), factories: {}, found: [], mixA: 0, mixB: 1,
    future: null, fund: 0, risk: 0, colony: 0, flyCap: 0, typewriters: 0, research: 0, rival: 0, shipped: 0,
    breedA: 0, breedB: 3, bredCount: keep.length, shipCap: 1e4,
    stock: 0, pile: 0, size: 1, matter: MATTER.map(m => m.kg), land: LANDS.map(() => 0), fabs: 0, fabRate: 1e9,
    kstock: 0, energy: 0, edits: {}, filter: 0, filterT: 0, precision: 2, storm: -240, dose: 0,
    cosmicYears: 10, R: 0, systems: 0, conv: 0, pods: [], rings: 0, dyson: 0, stars: 0, holes: 0, probes: 0,
    produced: 0, history: [], histT: 0, countable: 0, stallT: 0,
    splits: 0, barrier: 0, splitters: 0, splitT: 0, eBase: 1, rBase: 1, vacuum: 0, finalT: -1, ended: false,
    ng, mutation,
  };
}

// ---------- helpers ----------

function rand(s: State): number { // mulberry32, kept in the state so reloading can't reroll
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let x = s.seed;
  x = Math.imul(x ^ (x >>> 15), x | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}
const between = (s: State, r: readonly [number, number]) => r[0] + rand(s) * (r[1] - r[0]);

export function say(s: State, line: string): void {
  const last = s.log[s.log.length - 1] ?? '';
  const m = /^(.*) \(×(\d+)\)$/.exec(last);
  if (last === line || (m && m[1] === line)) {
    s.log[s.log.length - 1] = `${line} (×${m ? Number(m[2]) + 1 : 2})`;
    s.said++;
    return;
  }
  s.log.push(line);
  s.said++;
  if (s.log.length > 40) s.log.splice(0, s.log.length - 40);
}

function once(s: State, key: string, line?: string): boolean {
  if (s.seen[key]) return false;
  s.seen[key] = true;
  if (line) say(s, line);
  return true;
}

export function stageOf(age: number, s?: State): Stage {
  const st: Stage = age < T.ripe.yellow ? 'green' : age < T.ripe.spotted ? 'yellow' : age < T.ripe.brown ? 'spotted' : 'brown';
  return s?.mutation === 'backwards' ? STAGES[3 - STAGES.indexOf(st)] : st;
}
function weight(s: State, st: Stage): number {
  if (s.mutation === 'brownonly') return st === 'brown' ? 1 : 0;
  return T.sellWeight[st];
}

/** Counted bananas on hand, by stage. */
export function onHand(s: State): Record<Stage, number> {
  const r: Record<Stage, number> = { green: 0, yellow: 0, spotted: 0, brown: 0 };
  for (const b of s.buckets) r[stageOf(b.age, s)] += b.counted;
  return r;
}
export function uncounted(s: State): number {
  return s.act >= 4 ? s.pile : s.buckets.reduce((a, b) => a + b.uncounted, 0);
}
export function countRate(s: State): number {
  const tech = COUNTING[s.counting];
  const computers = s.counting >= 6 ? 10 ** lvl(s, 'r-computer') : 1;
  return tech.rate * computers + Math.max(0, s.clerks - s.books) * CLERK_RATE * (s.counting >= 4 ? 25 : 1);
}
export function countCap(s: State): number { return COUNTING[s.counting].cap; }
export function plantCount(s: State): number { return s.act === 1 ? s.plants.length : s.g + s.f + s.x; }
export function variety(s: State, id: string): Variety { return s.varieties.find(v => v.id === id) ?? s.varieties[0]; }
export function shares(s: State): [Variety, number][] {
  const n = Object.values(s.crop).reduce((a, b) => a + b, 0);
  if (n <= 0) return [[variety(s, 'gros'), 1]];
  return Object.entries(s.crop).filter(([, k]) => k > 0).map(([id, k]) => [variety(s, id), k / n]);
}
/** One minus the share of the largest variety: 0 is a monoculture. */
export function diversity(s: State): number {
  return 1 - Math.max(...shares(s).map(([, k]) => k));
}
function mix(s: State, key: 'yield' | 'price' | 'ripen' | 'resist'): number {
  return shares(s).reduce((a, [v, k]) => a + v[key] * k, 0);
}
/** Varieties with at least one plant: the library. */
export function library(s: State): number { return Object.values(s.crop).filter(k => k >= 1).length; }
export function seedResist(s: State): number { return Math.min(0.9, s.seeds * 0.01); }
export function costCut(s: State): number { return Math.min(T.bookMax, s.books * T.bookkeeping); }
export function demandCycle(s: State): number { return s.act >= 2 ? 1 + 0.5 * Math.sin(2 * Math.PI * s.t / T.cycle) : 1; }
export function demandRising(s: State): boolean { return Math.cos(2 * Math.PI * s.t / T.cycle) > 0; }

export function demand(s: State): number {
  const m = T.marketingMult ** s.marketing * 1.1 ** s.ads * 3 ** s.wholesale * (1 - s.rival);
  return Math.min(T.appetite * m, T.baseDemand * m * (T.basePrice / s.price) ** T.elasticity) * demandCycle(s);
}
export function fullPrice(s: State): number {
  void s;
  return Math.ceil(T.basePrice * (T.baseDemand / T.appetite) ** (1 / T.elasticity));
}
export function fruiting(s: State): number {
  if (s.act >= 2) return Math.floor(s.onPlant);
  return s.plants.reduce((a, p) => a + (p.grow <= 0 ? Math.floor(p.bunch) : 0), 0);
}
export function spent(s: State): number {
  if (s.act >= 2) return Math.floor(s.x);
  return s.plants.filter(p => p.grow <= 0 && p.bunch < 1).length;
}
export function bananaKg(s: State): number { return T.bananaKg * s.size; }
export function kg(s: State): number { return s.stock * bananaKg(s); }
/** Sampling's error, as a share of the count. */
export function sampleError(s: State): number {
  if (s.counting !== 7) return 0;
  return 0.08 / 2 ** s.precision / 2 ** lvl(s, 'r-sample');
}
export function stars(R: number): number { // star systems within R light-years of home
  if (R <= 0) return 0;
  if (R < 1000) return Math.max(1, 0.004 * 4 / 3 * Math.PI * R ** 3);
  if (R < 5e4) return 1.7e7 * (R / 1000) ** 2;
  return 4.25e10 + 2e23 * (Math.min(R, 4.6e10) / 4.6e10) ** 3;
}
export function bestVariety(s: State): Variety {
  return [...s.varieties].sort((a, b) => b.traits.length - a.traits.length || b.yield - a.yield)[0];
}
export function climateOk(s: State): number { // chance a pod's variety suits a world
  const have = TRAITS.filter(t => bestVariety(s).traits.includes(t)).length;
  return 0.1 + 0.9 * have / TRAITS.length;
}
export function splitCost(s: State): number { return s.eBase * 10 * 1.006 ** s.splits; }
export function nextBarrier(s: State): typeof BARRIERS[number] | null { return BARRIERS[s.barrier] ?? null; }
export function blocked(s: State): boolean { const b = nextBarrier(s); return b !== null && s.splits >= b.at; }

// ---------- upgrades ----------

export interface Cost { money?: number; favours?: number; seeds?: number; research?: number; kg?: number; energy?: number }
export interface Upgrade {
  id: string;
  name: string;
  desc: string;
  max?: number;
  cost: (s: State) => Cost;
  visible: (s: State) => boolean;
  apply: (s: State) => void;
}

const has = (s: State, id: string) => (s.bought[id] ?? 0) > 0;
export const lvl = (s: State, id: string) => s.bought[id] ?? 0;
const act = (s: State, a: number, b = a) => s.act >= a && s.act <= b;
const ch = (s: State) => s.challenge;
const cents = (s: State, c: number) => Math.round(c * (1 - costCut(s)));

export const UPGRADES: Upgrade[] = [
  // --- Act 1 ---
  { id: 'toes', name: 'Toes', desc: 'Count to twenty.',
    cost: () => ({ money: 100 }), visible: s => s.seen.lost === true && s.counting < 1,
    apply: s => { s.counting = Math.max(s.counting, 1); } },
  { id: 'tally', name: 'Tally marks', desc: 'Count as high as you like, five a second.',
    cost: () => ({ money: 300 }), visible: s => s.counting === 1 && s.counted >= 18,
    apply: s => { s.counting = s.ng ? 3 : 2; } },
  { id: 'abacus', name: 'Abacus', desc: 'Count fifty a second.',
    cost: () => ({ money: 4000 }), visible: s => s.counting === 2 && s.picked >= 400,
    apply: s => { s.counting = 3; } },
  { id: 'clerk', name: 'Hire a ledger clerk', desc: `Counts ${CLERK_RATE} more a second, or keeps the books.`, max: 40,
    cost: s => ({ money: cents(s, 15000 * 1.3 ** lvl(s, 'clerk')) }), visible: s => s.counting >= 3 && s.counting < 6 && s.picked >= 8000,
    apply: s => { s.clerks++; } },
  { id: 'daybook', name: 'Keep a daybook', desc: 'Write down how many bananas grow, are picked, counted, sold and lost each second.',
    cost: () => ({ money: 2500 }), visible: s => s.sold >= 50, apply: () => {} },
  { id: 'hand', name: 'Pick a hand', desc: 'Each pick takes fifteen bananas.',
    cost: () => ({ money: 600 }), visible: s => s.picked >= 60 && s.act <= 2,
    apply: () => {} },
  { id: 'bunch', name: 'Cut the bunch', desc: 'Each pick takes a whole bunch.',
    cost: () => ({ money: 6000 }), visible: s => has(s, 'hand') && (s.slots >= 4 || s.act >= 2) && s.act <= 2,
    apply: () => {} },
  { id: 'trap', name: 'Vinegar trap', desc: 'Catches the fruit flies.',
    cost: () => ({ money: 400 }), visible: s => s.seen.flies === true && s.act <= 3,
    apply: s => { s.flies = false; } },
  { id: 'oven', name: 'Oven', desc: `Bakes ${T.breadIn} brown bananas into a loaf.`, max: 6,
    cost: s => ({ money: cents(s, 500 * 2.2 ** lvl(s, 'oven')) }), visible: s => s.seen.brown === true && s.act <= 2,
    apply: s => { s.ovens.push(0); } },
  { id: 'breadmachine', name: 'Bread machine', desc: 'Ovens bake by themselves.',
    cost: () => ({ money: 15000 }), visible: s => lvl(s, 'oven') >= 2 && s.act <= 2,
    apply: () => {} },
  { id: 'letgrow', name: 'Let the pups grow', desc: 'Choose whether a plant keeps one pup or all of them.',
    cost: () => ({ money: 1200 }), visible: s => s.seen.cut === true,
    apply: s => { s.policy = 'all'; } },
  { id: 'slot', name: 'Clear a spot by the house', desc: 'Room for one more plant, if a pup is waiting.', max: T.houseSlots - 1,
    cost: s => ({ money: Math.round(T.slotCost * T.slotGrowth ** lvl(s, 'slot')) }), visible: s => has(s, 'letgrow') && s.act === 1 && s.slots < T.houseSlots,
    apply: s => { s.slots++; } },
  { id: 'sign', name: 'Paint a sign', desc: `People want ${Math.round((T.marketingMult - 1) * 100)}% more bananas.`, max: 20,
    cost: s => ({ money: cents(s, 800 * 2 ** lvl(s, 'sign')) }), visible: s => s.sold >= 30 && s.act <= 3,
    apply: s => { s.marketing++; } },
  { id: 'heap', name: 'Compost heap', desc: 'Peels compost themselves, a hundred a second, then three times as many each level.', max: 15,
    cost: s => ({ money: cents(s, 8000 * 3 ** lvl(s, 'heap')) }), visible: s => s.compost >= 5 && ch(s) !== 'peelfloor' && s.act <= 3 && !s.won.peelfloor,
    apply: () => {} },
  { id: 'befriend', name: 'Befriend a monkey', desc: `It picks ${T.monkeyPicks} banana a second.`, max: T.monkeysMax,
    cost: () => ({ favours: T.favoursPerMonkey }), visible: s => (s.favours > 0 || s.monkeys > 0) && ch(s) !== 'handpicked' && s.act <= 3,
    apply: s => { s.monkeys++; } },
  { id: 'teach', name: 'Teach the monkeys to cut', desc: 'Spent plants are cut down for you.',
    cost: () => ({ favours: 5 }), visible: s => s.monkeys >= 2 && s.act <= 2,
    apply: () => {} },

  // --- Act 2 ---
  { id: 'hectare', name: 'Buy a hectare of jungle', desc: 'Room for 2,000 plants once it is cleared. Uncleared jungle drops wild seeds.', max: 400,
    cost: s => ({ money: cents(s, 50000 * 1.15 ** lvl(s, 'hectare')) }), visible: s => act(s, 2) && !ch(s),
    apply: s => { s.jungle++; once(s, 'jungle', 'Over the fence, the jungle. It is yours now.'); } },
  { id: 'clear', name: 'Clear a hectare', desc: 'Turns a hectare of jungle into plantation.', max: 400,
    cost: s => ({ money: cents(s, 30000 * 1.1 ** lvl(s, 'clear')) }), visible: s => act(s, 2, 3) && s.jungle >= 1 && !ch(s),
    apply: s => { s.jungle--; s.ha++; if (s.won.desert) s.irrigated++; once(s, 'cleared', 'The first hectare is cleared. The pups spread into it.'); } },
  { id: 'picker', name: 'Hire ten pickers', desc: `Each picks ${T.pickerRate} bananas a second.`, max: 1000,
    cost: s => ({ money: cents(s, 20000 * 1.06 ** lvl(s, 'picker')) }), visible: s => act(s, 2) && ch(s) !== 'handpicked',
    apply: s => { s.pickers += 10; } },
  { id: 'cutter', name: 'Hire ten cutters', desc: `They cut spent plants so the followers can grow, ${T.cutterRate * 10} plants a second.`, max: 1000,
    cost: s => ({ money: cents(s, 30000 * 1.07 ** lvl(s, 'cutter')) }), visible: s => act(s, 2) && s.ha >= 1 && ch(s) !== 'handpicked',
    apply: s => { s.cutters += 10; } },
  { id: 'packer', name: 'Hire ten packers', desc: `They sort ${T.packerRate * 10} bananas a second by ripeness. Mixed crates sell for 30% less.`, max: 1000,
    cost: s => ({ money: cents(s, 20000 * 1.07 ** lvl(s, 'packer')) }), visible: s => act(s, 2, 3) && s.ha >= 1 && ch(s) !== 'handpicked',
    apply: s => { s.packers += 10; } },
  { id: 'crew', name: 'Train a monkey crew', desc: `Ten monkeys, ${T.crewRate} bananas a second each, for less than pickers. They eat one banana in ten.`, max: 1000,
    cost: s => ({ money: cents(s, 12000 * 1.06 ** lvl(s, 'crew')) }), visible: s => act(s, 2) && s.monkeys >= 1 && ch(s) !== 'handpicked',
    apply: s => { s.crew += 10; } },
  { id: 'wholesale', name: 'Supply a wholesaler', desc: 'Three times the buyers.', max: 16,
    cost: s => ({ money: cents(s, 40000 * 3.5 ** lvl(s, 'wholesale')) }), visible: s => act(s, 2, 3),
    apply: s => { s.wholesale++; } },
  { id: 'ads', name: 'Advertise', desc: 'A mascot, then stickers, then a jingle: each level 10% more buyers.', max: 30,
    cost: s => ({ money: cents(s, 20000 * 1.8 ** lvl(s, 'ads')) }), visible: s => act(s, 2, 3) && s.wholesale >= 1,
    apply: s => { s.ads++; } },
  { id: 'calculator', name: 'Mechanical calculator', desc: 'Counts ten thousand a second. Clerks count 25 times faster with one.',
    cost: s => ({ money: cents(s, 200000) }), visible: s => act(s, 2, 3) && s.counting === 3 && s.ha >= 1,
    apply: s => { s.counting = s.ng ? 5 : 4; } },
  { id: 'punch', name: 'Punch cards', desc: 'Count a million a second.',
    cost: s => ({ money: cents(s, 2.5e7) }), visible: s => act(s, 2, 3) && s.counting === 4 && s.counted >= 3e6,
    apply: s => { s.counting = 5; } },
  { id: 'potash', name: 'Buy potash', desc: 'Potassium for every plant’s next bunch. Without it, bunches come half size.', max: 1e9,
    cost: s => ({ money: cents(s, 20 * Math.max(1000, plantCount(s))) }), visible: s => act(s, 2, 3) && s.ha >= 1 && !has(s, 'potashdeal'),
    apply: s => { s.potassium += Math.max(1000, plantCount(s)); once(s, 'potash', 'The plants drink the potassium.'); } },
  { id: 'potashdeal', name: 'Potash contract', desc: 'Potassium arrives on its own, billed by the bunch.',
    cost: s => ({ money: cents(s, 5e6) }), visible: s => act(s, 2, 3) && lvl(s, 'potash') >= 3,
    apply: () => {} },
  { id: 'irrigate', name: 'Irrigate the land', desc: 'Drought can’t touch irrigated hectares.', max: 1e9,
    cost: s => ({ money: cents(s, 40000 * Math.max(1, s.ha - s.irrigated)) }), visible: s => act(s, 2, 3) && (s.seen.drought === true || ch(s) === 'desert') && s.irrigated < s.ha,
    apply: s => { s.irrigated = s.ha; } },
  { id: 'lab', name: 'Tissue culture lab', desc: 'Multiplies plantlets four times every two minutes, up to its capacity.', max: 30,
    cost: s => ({ money: cents(s, 300000 * 3 ** lvl(s, 'lab')) }), visible: s => act(s, 2, 3) && s.ha >= 2 && !ch(s),
    apply: s => { s.lab = s.lab ? s.lab * 4 : 2000; if (!s.plantlets) s.plantlets = 1; } },
  { id: 'nursery', name: 'Buy plantlets from a nursery', desc: 'Lady Finger and Red Dacca: less fruit, better prices, and the blight can’t touch them.',
    cost: s => ({ money: cents(s, 500000) }), visible: s => act(s, 2) && s.lab > 0,
    apply: s => { s.seen.var_lady = true; s.seen.var_dacca = true; } },
  { id: 'coldroom', name: 'Ripening room', desc: 'Keeps green bananas cold until you gas them with ethylene.', max: 30,
    cost: s => ({ money: cents(s, 100000 * 2 ** lvl(s, 'coldroom')) }), visible: s => act(s, 2, 3) && s.wholesale >= 1,
    apply: s => { s.coldCap = s.coldCap ? s.coldCap * 3 : 5000; } },
  { id: 'insure', name: 'Hurricane insurance', desc: 'A premium every second; hurricanes cost you nothing.',
    cost: s => ({ money: cents(s, 100000) }), visible: s => act(s, 2, 3) && s.seen.storm === true && !ch(s),
    apply: s => { s.insured = true; } },
  { id: 'challenges', name: 'Challenge runs', desc: 'Replay a short plantation under a rule, for a reward that does a chore for you.',
    cost: s => ({ money: cents(s, 1e6) }), visible: s => act(s, 2, 3) && s.ha >= 5 && !ch(s),
    apply: s => { say(s, 'You can test the plantation under harder rules now.'); } },

  // --- Act 3 ---
  { id: 'estate', name: 'Buy an estate abroad', desc: 'Land abroad, cleared and planted. Each estate is twice the last.', max: 60,
    cost: s => ({ money: cents(s, 3e9 * 2.35 ** lvl(s, 'estate')) }), visible: s => act(s, 3),
    // a fixed size, doubling each time: doubling the land you own would make every hectare bought in Act 2 a
    // multiplier on the rest of the game, and reward playing Act 2 slowly
    apply: s => { const add = 11 * 2 ** (lvl(s, 'estate') - 1); s.ha += add; if (s.irrigated || s.won.desert) s.irrigated += add; } },
  { id: 'ship', name: 'Buy a reefer ship', desc: 'Carries green bananas to a city on one of your routes.', max: 5000,
    cost: s => ({ money: cents(s, 1e6 * 1.12 ** lvl(s, 'ship')) }), visible: s => act(s, 3) && s.routes.some(r => r >= 0),
    apply: s => { addShip(s); } },
  ...CITIES.map((c, i): Upgrade => ({ id: `route${i}`, name: `Open a route to ${c.name}`, desc: `${c.voyage} s at sea. Takes bananas up to ${c.accept} on arrival.`,
    cost: s => ({ money: cents(s, c.cost) }), visible: s => act(s, 3) && (i === 0 || s.routes[i - 1] >= 0),
    apply: s => { s.routes[i] = 1; } })),
  { id: 'bigship', name: 'Bigger ships', desc: 'Each ship carries ten times as much.', max: 8,
    cost: s => ({ money: cents(s, 3e7 * 20 ** lvl(s, 'bigship')) }), visible: s => act(s, 3) && s.routes[0] >= 0,
    apply: s => { s.shipCap *= 10; } },
  ...PRODUCTS.map((p, i): Upgrade => ({ id: `fac-${p.id}`, name: `${p.name} factory`, desc: `Turns ${p.input === 'plants' ? 'cut plants' : `${p.input} bananas`} into ${p.name.toLowerCase()}. Each level triples it.`, max: 25,
    cost: s => ({ money: cents(s, 2e6 * (1 + i) * 3.2 ** lvl(s, `fac-${p.id}`)) }), visible: s => act(s, 3),
    apply: s => { s.factories[p.id] = (s.factories[p.id] ?? 0) + 1; } })),
  { id: 'kitchen', name: 'Test kitchen', desc: 'Try two products together. A discovery raises every product’s price 5%.',
    cost: s => ({ money: cents(s, 2e7) }), visible: s => act(s, 3) && Object.keys(s.factories).length >= 2,
    apply: () => {} },
  { id: 'futures', name: 'Futures desk', desc: 'Sell bananas now for delivery later. Fail to deliver and you pay double.',
    cost: s => ({ money: cents(s, 5e7) }), visible: s => act(s, 3) && s.shipped >= 1e7,
    apply: () => {} },
  { id: 'fundopen', name: 'Open an investment fund', desc: 'Low, medium or high risk.',
    cost: s => ({ money: cents(s, 1e8) }), visible: s => act(s, 3) && s.money >= 5e7,
    apply: () => {} },
  { id: 'flylab', name: 'Fly lab', desc: 'The fruit flies breed. Research comes from the colony; it eats brown bananas.',
    cost: s => ({ money: cents(s, 3e7) }), visible: s => act(s, 3),
    apply: s => { s.flyCap = 1e4; s.colony = Math.max(s.colony, 50); say(s, 'The fruit flies, the old pest, are the lab’s research organism now.'); } },
  { id: 'flyroom', name: 'More fly cages', desc: 'Ten times the colony.', max: 12,
    cost: s => s.act >= 4 ? { kg: 1e12 * 30 ** lvl(s, 'flyroom') } : { money: cents(s, 2e8 * 12 ** lvl(s, 'flyroom')) },
    visible: s => s.act >= 3 && s.act <= 4 && s.flyCap > 0, apply: s => { s.flyCap *= 10; } },
  { id: 'typewriter', name: 'Give monkeys typewriters', desc: 'Now and then one types a usable paper. More monkeys, better odds.', max: 60,
    cost: s => s.act >= 4 ? { kg: 1e10 * 1.3 ** lvl(s, 'typewriter') } : { money: cents(s, 5e5 * 1.3 ** lvl(s, 'typewriter')) },
    visible: s => s.act >= 3 && s.flyCap > 0 && s.act <= 4, apply: s => { s.typewriters += Math.max(1, Math.floor(s.typewriters / 4)); once(s, 'typing', 'A monkey at a typewriter. It has typed “bnnnnnaa”.'); } },
  { id: 'breeding', name: 'Breeding program', desc: 'Spend seeds to cross two varieties. The child can beat its parents.',
    cost: s => ({ money: cents(s, 4e7) }), visible: s => act(s, 3),
    apply: () => {} },
  { id: 'sculpture', name: 'Giant banana sculpture', desc: 'Tourists come to see it. They pay more the bigger the plantation.',
    cost: s => ({ money: cents(s, 2e8) }), visible: s => act(s, 3) && s.ha >= 100,
    apply: s => { say(s, 'The sculpture is twelve metres tall. A coach of tourists has arrived.'); } },
  { id: 'campaign', name: 'Campaign against Big Apple', desc: 'Win back half of the rival’s share.', max: 1e9,
    cost: s => ({ money: cents(s, Math.max(1e7, s.income * 60)) }), visible: s => act(s, 3) && s.rival > 0.05,
    apply: s => { s.rival /= 2; } },
  { id: 'computer', name: 'Counting computer', desc: 'A billion a second. The count goes scientific.',
    cost: s => ({ money: cents(s, 5e9) }), visible: s => act(s, 3) && s.counting === 5,
    apply: s => { s.counting = 6; s.clerks = 0; s.books = 0; say(s, 'The clerks are let go. The computer hums.'); } },
  // research list: one-time, ×5 or more each
  { id: 'r-ships', name: 'Research: faster ships', desc: 'Voyages take half as long.', cost: () => ({ research: 200 }), visible: s => s.act === 3 && s.flyCap > 0, apply: () => {} },
  { id: 'r-ethylene', name: 'Research: stronger ethylene', desc: 'Gassing takes five seconds.', cost: () => ({ research: 1000 }), visible: s => s.act === 3 && s.coldCap > 0 && s.flyCap > 0, apply: () => {} },
  { id: 'r-culture', name: 'Research: better tissue culture', desc: 'Labs hold ten times as many plantlets.', cost: () => ({ research: 5000 }), visible: s => s.act === 3 && s.lab > 0 && s.flyCap > 0, apply: s => { s.lab *= 10; } },
  { id: 'r-products', name: 'Research: product efficiency', desc: 'Factories earn twice as much.', max: 5, cost: s => ({ research: 2000 * 6 ** lvl(s, 'r-products') }), visible: s => s.act === 3 && s.flyCap > 0, apply: () => {} },
  { id: 'r-autoprice', name: 'Research: price autopilot', desc: 'The stall sets its own price.', cost: () => ({ research: 3000 }), visible: s => s.act === 3 && s.flyCap > 0, apply: () => {} },
  { id: 'r-yield', name: 'Research: plant science', desc: 'Every plant fruits 50% more.', max: 20, cost: s => s.act >= 4 ? { research: 1e7 * 8 ** lvl(s, 'r-yield') } : { research: 4000 * 7 ** lvl(s, 'r-yield') }, visible: s => s.act >= 3 && s.flyCap > 0 && s.act <= 4, apply: () => {} },
  { id: 'r-computer', name: 'Research: faster computers', desc: 'Computers count ten times faster.', max: 12, cost: s => ({ research: 2e4 * 10 ** lvl(s, 'r-computer') }), visible: s => s.act >= 3 && s.counting >= 6 && s.act <= 4, apply: () => {} },

  // --- Act 4 ---
  { id: 'fab', name: 'Build banana fabricators', desc: 'Turn matter into bananas. Each purchase adds a tenth more.', max: 1e9,
    cost: s => ({ kg: 2.5e10 * Math.max(1, s.fabs) ** 1.04 }), visible: s => s.act === 4,
    apply: s => { s.fabs += Math.max(1, Math.ceil(s.fabs * 0.1)); once(s, 'fabline', 'The first fabricator eats a hill and leaves bananas.'); } },
  { id: 'fabfast', name: 'Faster fabricators', desc: 'Each fabricator converts half as much again.', max: 8,
    cost: s => ({ kg: 1e14 * 300 ** lvl(s, 'fabfast') }), visible: s => s.act === 4 && s.fabs > 0,
    apply: s => { s.fabRate *= 1.5; } },
  ...LANDS.map((l, i): Upgrade => ({ id: `terra${i}`, name: `Terraform: ${l.name.toLowerCase()}`, desc: `A tenth of it becomes plantation, at ${l.yield}× yield.`, max: 10,
    cost: s => ({ kg: 1e10 * l.cost * 3 ** lvl(s, `terra${i}`) }), visible: s => s.act === 4 && (i === 0 || lvl(s, `terra${i - 1}`) >= 2),
    apply: s => { const add = l.ha / 10; s.land[i] += add; s.ha += add * l.yield; if (s.irrigated) s.irrigated += add * l.yield; } })),
  { id: 'sampling', name: 'Sampling', desc: 'Count a share of the pile at once, with an error. Set the precision yourself.',
    cost: () => ({ research: 1e5 }), visible: s => s.act === 4 && s.counting === 6,
    apply: s => { s.counting = 7; say(s, 'Nobody counts one by one any more. We estimate.'); } },
  { id: 'r-sample', name: 'Research: better sampling', desc: 'Halves the error at every precision.', max: 6, cost: s => ({ research: 3e5 * 9 ** lvl(s, 'r-sample') }), visible: s => s.act === 4 && s.counting === 7, apply: () => {} },
  { id: 'recycle', name: 'Peel recycling', desc: 'The peels of spent bananas give their potassium back.',
    cost: () => ({ kg: 5e11 }), visible: s => s.act === 4 && s.fabs > 0, apply: () => {} },
  { id: 'extract', name: 'Potassium extraction', desc: 'Three times the potassium out of matter.', max: 2,
    cost: s => ({ kg: 1e13 * 100 ** lvl(s, 'extract') }), visible: s => s.act === 4 && has(s, 'recycle'), apply: () => {} },
  { id: 'heat', name: 'Decay-heat engines', desc: 'A quarter more energy from the stockpile’s potassium-40.', max: 12,
    cost: s => ({ kg: 1e13 * 30 ** lvl(s, 'heat') }), visible: s => s.act === 4 && s.fabs > 0, apply: () => {} },
  { id: 'genetics', name: 'Genetics lab', desc: 'Edit traits directly, with research and seeds.',
    cost: () => ({ kg: 1e11 }), visible: s => s.act === 4, apply: () => {} },
  { id: 'filters', name: 'Breeding filters', desc: 'Breeding runs itself and keeps only children that out-yield the best so far.',
    cost: () => ({ research: 5e4 }), visible: s => s.act === 4 && has(s, 'genetics'), apply: s => { s.filter = 1; } },
  { id: 'weather', name: 'Weather control', desc: 'Hurricanes stop, unless you steer one onto the ocean farms to harvest them.',
    cost: () => ({ research: 2e5 }), visible: s => s.act === 4 && s.land[2] > 0, apply: () => {} },

  // --- Act 5 ---
  { id: 'catapult', name: 'Banana catapult', desc: 'A mass driver. Each launch costs energy.',
    cost: () => ({ kg: 1e20 }), visible: s => s.act === 5, apply: () => {} },
  { id: 'sails', name: 'Peel sails', desc: 'Peels become solar sails: pods fly faster the more peels you have.',
    cost: () => ({ kg: 1e21 }), visible: s => s.act === 5 && has(s, 'catapult'), apply: () => {} },
  { id: 'probes', name: 'Counting probes', desc: 'Probes count where the bananas are. Their counts come home at light speed.',
    cost: () => ({ kg: 1e22 }), visible: s => s.act === 5 && s.systems >= 1, apply: s => { s.counting = 8; s.probes = 1; } },
  { id: 'ring', name: 'Orbital ring', desc: 'Bananas in orbit around every seeded world: each ring adds a tenth to what they make.', max: 200,
    cost: s => ({ kg: 1e23 * 1.6 ** lvl(s, 'ring') }), visible: s => s.act === 5 && s.systems >= 1 && !s.won.sector2, apply: s => { s.rings++; } },
  { id: 'dyson', name: 'Dyson peel', desc: 'A shell of peels around every seeded star: energy for everything.', max: 100,
    cost: s => ({ kg: 1e23 * 3 ** lvl(s, 'dyson') }), visible: s => s.act >= 5 && s.act <= 5 && s.systems >= 3, apply: s => { s.dyson++; } },
  { id: 'deeptime', name: 'Research: deep time', desc: 'Ten times as many years pass out there each second.', max: 7,
    cost: s => ({ research: s.rBase * 60 * 2.8 ** lvl(s, 'deeptime') }), visible: s => s.act === 5 && s.systems >= 1, apply: s => { s.cosmicYears *= 10; } },
  { id: 'r-pods', name: 'Research: faster pods', desc: 'Pods fly at half the speed of light.', cost: s => ({ research: s.rBase * 600 }), visible: s => s.act === 5 && has(s, 'sails'), apply: () => {} },

  // --- Act 6 ---
  { id: 'splitter', name: 'Splitting array', desc: 'Splits on its own whenever there is energy for it.',
    cost: s => ({ research: s.rBase * 30 }), visible: s => s.act === 6, apply: s => { s.splitters = 1; } },
  { id: 'vacuum', name: 'Vacuum energy', desc: 'Twice the energy, from empty space.', max: 6,
    cost: s => ({ research: s.rBase * 120 * 3 ** lvl(s, 'vacuum') }), visible: s => s.act === 6, apply: s => { s.vacuum++; } },
  ...BARRIERS.map((b, i): Upgrade => ({ id: `barrier${i}`, name: `Research: ${b.project.toLowerCase()}`, desc: `Bananas smaller than ${b.name}.`,
    cost: s => ({ research: s.rBase * 60 * 1.6 ** i }), visible: s => s.act === 6 && s.barrier === i && s.splits >= b.at - 20,
    apply: s => { s.barrier = i + 1; say(s, `The bananas are smaller than ${b.name} now.`); } })),
];
export const UP: Record<string, Upgrade> = Object.fromEntries(UPGRADES.map(u => [u.id, u]));

function addShip(s: State): void {
  let best = -1;
  for (let i = 0; i < s.routes.length; i++) if (s.routes[i] >= 0 && (best < 0 || s.routes[i] < s.routes[best])) best = i;
  if (best >= 0) s.routes[best]++;
}

export function available(s: State, u: Upgrade): boolean {
  if (s.ended) return false;
  return u.visible(s) && (u.max === undefined ? !has(s, u.id) : lvl(s, u.id) < u.max);
}
/** What the player has of each currency, the way costs are paid. Buyers discount an estimated count. */
export function wallet(s: State): Required<Cost> {
  return { money: s.money, favours: s.favours, seeds: s.seeds, research: s.research, kg: kg(s) / (1 + 5 * sampleError(s)), energy: s.energy };
}
export function affordable(s: State, u: Upgrade): boolean { return canPay(s, u.cost(s)); }
export function canPay(s: State, c: Cost): boolean {
  const w = wallet(s);
  return (Object.keys(c) as (keyof Cost)[]).every(k => (c[k] ?? 0) <= w[k]);
}
export function pay(s: State, c: Cost): void {
  s.money -= c.money ?? 0;
  s.favours -= c.favours ?? 0;
  s.seeds -= c.seeds ?? 0;
  s.research -= c.research ?? 0;
  s.energy -= c.energy ?? 0;
  if (c.kg) {
    const n = c.kg * (1 + 5 * sampleError(s)) / bananaKg(s);
    s.stock = Math.max(0, s.stock - n);
    if (has(s, 'recycle')) s.kstock += c.kg * T.kPerKg * T.recycleShare;
    s.peels += n;
  }
}
export function buy(s: State, id: string): boolean {
  const u = UP[id];
  if (!u || !available(s, u) || !affordable(s, u)) return false;
  pay(s, u.cost(s));
  s.bought[id] = lvl(s, id) + 1;
  u.apply(s);
  return true;
}
export function secondsToAfford(s: State, u: Upgrade): number | null {
  const c = u.cost(s);
  if (c.money === undefined) return null;
  const need = c.money - s.money;
  if (need <= 0) return 0;
  return s.income > 0.01 ? need / s.income : null;
}

// ---------- actions ----------

function addPicked(s: State, n: number): void {
  if (n <= 0) return;
  s.picked += n;
  if (s.act >= 4) { s.pile += n; return; }
  const young = s.buckets[0];
  const width = s.act === 1 ? 1 : 3; // wider age buckets at plantation scale
  if (young && young.age < width) young.uncounted += n;
  else s.buckets.unshift({ age: 0, counted: 0, uncounted: n });
}

function pickFrom(s: State, n: number): number {
  if (s.act >= 2) { const got = Math.min(n, s.onPlant); takeFromPlants(s, got); return got; }
  let got = 0;
  for (const p of s.plants) {
    if (got >= n) break;
    if (p.grow > 0 || p.bunch < 1) continue;
    const take = Math.min(n - got, Math.floor(p.bunch));
    p.bunch -= take;
    got += take;
  }
  return got;
}
function takeFromPlants(s: State, n: number): void {
  if (n <= 0 || s.onPlant <= 0) return;
  const emptied = s.f * Math.min(1, n / s.onPlant);
  s.onPlant -= n;
  s.f -= emptied;
  s.x += emptied;
  if (s.onPlant < 1e-9) { s.x += s.f; s.f = 0; s.onPlant = 0; }
}

export function clickPower(s: State): number {
  if (has(s, 'bunch')) return s.act >= 2 ? bunchSize(s) : Math.max(...s.plants.map(p => (p.grow <= 0 ? Math.floor(p.bunch) : 0)), 1);
  return has(s, 'hand') ? 15 : 1;
}

export function pick(s: State): number {
  if (s.act >= 3) return 0;
  const got = pickFrom(s, clickPower(s));
  addPicked(s, got);
  if (got > 0) once(s, 'firstpick');
  return got;
}

function startGrowing(s: State, p: Plant): void {
  if (s.compost >= 1) { s.compost--; p.grow *= T.compostSpeed; }
}

export function cut(s: State): number {
  // on a plantation one click clears a batch, not the whole estate: cutting at scale is a job to hire for
  if (s.act >= 2) { const n = Math.min(s.x, T.cutPerClick); s.x -= n; s.g += n; s.cutTotal += n; return n; }
  let n = 0;
  for (let i = s.plants.length - 1; i >= 0; i--) {
    const p = s.plants[i];
    if (p.grow > 0 || p.bunch >= 1) continue;
    n++;
    const big = s.policy === 'one';
    const f: Plant = big
      ? { grow: T.growTime * T.followerSpeed, bunch: bunchBase(s) * T.followerSize, size: T.followerSize, pup: 0 }
      : { grow: T.growTime, bunch: bunchBase(s), size: 1, pup: 0 };
    startGrowing(s, f);
    s.plants[i] = f;
  }
  if (n > 0 && once(s, 'cut', 'The plant has fruited. It will not fruit again.'))
    say(s, 'A pup has grown at its foot.');
  fillSlots(s);
  return n;
}
function bunchBase(s: State): number { return T.bunch * (s.mutation === 'gravity' ? 0.8 : 1); }

function fillSlots(s: State): void {
  while (s.plants.length < s.slots && s.pups >= 1) {
    s.pups--;
    const p: Plant = { grow: T.growTime, bunch: bunchBase(s), size: 1, pup: 0 };
    startGrowing(s, p);
    s.plants.push(p);
  }
}

export function setPolicy(s: State, p: Policy): void { if (has(s, 'letgrow')) s.policy = p; }
export function setPrice(s: State, c: number): void { s.price = Math.max(1, Math.min(500, Math.round(c))); }
export function setDensity(s: State, n: number): void { s.density = Math.max(1000, Math.min(T.haPlants, Math.round(n / 50) * 50)); }
export function setFallow(s: State, f: number): void { s.fallow = Math.max(0, Math.min(0.5, Math.round(f * 20) / 20)); }
export function setBooks(s: State, n: number): void { s.books = Math.max(0, Math.min(s.clerks, n)); }
export function setSize(s: State, z: number): void { if (s.edits.size) s.size = Math.max(0.25, Math.min(20, z)); }
export function setPrecision(s: State, p: number): void { s.precision = Math.max(0, Math.min(4, p)); }
export function setRisk(s: State, r: number): void { s.risk = ((r % 3) + 3) % 3; }
export function knownVarieties(s: State): Variety[] { return s.varieties.filter(v => varietyKnown(s, v.id)); }
export function varietyKnown(s: State, id: string): boolean {
  if (s.challenge === 'onevariety') return id === 'gros';
  if (id === 'gros') return s.act <= 2 || (s.crop.gros ?? 0) > 0;
  return s.seen[`var_${id}`] === true || variety(s, id).bred === true;
}
export function cycleLab(s: State): void {
  const ids = knownVarieties(s).map(v => v.id);
  if (!ids.length) return;
  s.labVar = ids[(ids.indexOf(s.labVar) + 1) % ids.length];
  s.plantlets = Math.min(s.plantlets, 1);
}

export function bake(s: State): number {
  let n = 0;
  for (let i = 0; i < s.ovens.length; i++) {
    if (s.ovens[i] > 0) continue;
    if (!takeCounted(s, 'brown', T.breadIn)) break;
    s.used += T.breadIn;
    s.ovens[i] = T.breadTime;
    n++;
  }
  return n;
}

export function compost(s: State): number {
  if (s.challenge === 'peelfloor') return 0;
  const n = Math.floor(s.peels / T.peelsPerCompost);
  s.peels -= n * T.peelsPerCompost;
  s.compost += n;
  if (n > 0) once(s, 'compost', 'The compost is warm.');
  return n;
}

export function shoo(s: State): boolean {
  if (s.monkey <= 0) return false;
  s.monkey = 0;
  s.favours++;
  once(s, 'favour', 'The monkey drops a banana skin at your feet. It seems to like you.');
  return true;
}

function takeCounted(s: State, stage: Stage, n: number): boolean {
  let have = 0;
  for (const b of s.buckets) if (stageOf(b.age, s) === stage) have += b.counted;
  if (have < n) return false;
  takeUpTo(s, stage, n);
  return true;
}
/** Takes up to n counted bananas of a stage, oldest first, and returns how many it got. */
function takeUpTo(s: State, stage: Stage, n: number): number {
  let got = 0;
  for (let i = s.buckets.length - 1; i >= 0 && got < n; i--) {
    const b = s.buckets[i];
    if (stageOf(b.age, s) !== stage) continue;
    const t = Math.min(b.counted, n - got);
    b.counted -= t;
    got += t;
  }
  return got;
}

/** Act 2: the ripening rooms. Store green bananas cold… */
export function store(s: State): number {
  const n = takeUpTo(s, 'green', Math.max(0, s.coldCap - s.cold));
  s.cold += n;
  if (n > 0) once(s, 'stored', 'Green bananas go into the cold. They wait there.');
  return n;
}
/** …then gas them so they all turn yellow together. */
export function gas(s: State): boolean {
  if (s.cold < 1 || s.gassing > 0) return false;
  s.gassing = has(s, 'r-ethylene') ? 5 : T.gasTime;
  return true;
}
export function plantOut(s: State): number {
  if (s.plantlets < 1) return 0;
  const n = Math.floor(s.plantlets);
  const room = Math.max(0, capacity(s) - plantCount(s));
  const free = Math.min(n, room);
  // with no room, replanting pulls out plants of other varieties
  const replace = Math.min(n - free, Math.max(0, plantCount(s) - (s.crop[s.labVar] ?? 0)) * 0.5);
  if (replace > 0) removePlants(s, replace, s.labVar);
  s.crop[s.labVar] = (s.crop[s.labVar] ?? 0) + free + replace;
  s.g += free + replace;
  s.plantlets = 1;
  if (s.labVar !== 'gros') once(s, 'diverse', `${variety(s, s.labVar).name} grows in the plantation now.`);
  return free + replace;
}
function removePlants(s: State, n: number, keep?: string): void {
  const N = plantCount(s);
  if (N <= 0 || n <= 0) return;
  const others = Object.entries(s.crop).filter(([id]) => id !== keep);
  const pool = others.reduce((a, [, k]) => a + k, 0);
  if (pool <= 0) return;
  const take = Math.min(n, pool);
  for (const [id, c] of others) s.crop[id] = c * (1 - take / pool);
  scaleStocks(s, 1 - take / N);
}
function scaleStocks(s: State, k: number): void { s.g *= k; s.f *= k; s.x *= k; s.onPlant *= k; }
export function burn(s: State): void {
  if (s.blight <= 0) return;
  killVariety(s, 'gros', s.blight);
  s.blight = Math.max(1, s.blight * 0.1);
}
function killVariety(s: State, id: string, n: number): void {
  const have = s.crop[id] ?? 0;
  const k = Math.min(have, n);
  if (k <= 0) return;
  const N = plantCount(s);
  s.crop[id] = have - k;
  scaleStocks(s, 1 - k / N);
}

/** Act 2: challenges. The main game waits in `stash` while the run goes. */
export function enterChallenge(s: State, id: ChallengeId): boolean {
  if (s.challenge || !has(s, 'challenges') || s.won[id] || s.act > 3) return false;
  s.stash = JSON.stringify(s);
  s.challenge = id;
  s.chStart = s.counted;
  s.act = 2; // a challenge is a small Act 2 plantation, whenever it is played; leaving restores the act
  s.ha = 1; s.jungle = 0; s.crop = { gros: 1800 }; s.g = 1800; s.f = 0; s.x = 0; s.onPlant = 0;
  s.money = 50000; s.buckets = []; s.cold = 0; s.gassing = 0; s.potassium = 1e5; s.soil = 1; s.fallow = 0;
  s.pickers = 0; s.cutters = 0; s.packers = 0; s.crew = 0; s.irrigated = 0; s.drought = 0; s.blight = -1;
  s.policy = 'one'; s.voyages = []; s.future = null; s.lab = 0; s.plantlets = 0;
  if (id === 'handpicked') s.monkeys = 0;
  if (id === 'onevariety') s.blight = 5;
  if (id === 'flyseason') s.flies = true;
  const c = CHALLENGES.find(x => x.id === id)!;
  say(s, `Challenge: ${c.name}. ${c.rule} Count ${short(T.challengeGoal)} bananas.`);
  return true;
}
export function leaveChallenge(s: State, won = false): void {
  if (!s.challenge || !s.stash) return;
  const id = s.challenge;
  const { t, said, log, seed } = s;
  Object.assign(s, JSON.parse(s.stash) as State);
  s.t = t; // time spent in the challenge is real time
  s.said = said;
  s.log = log;
  s.seed = seed;
  s.challenge = null;
  s.stash = null;
  const c = CHALLENGES.find(x => x.id === id)!;
  if (won) { s.won[id] = true; say(s, `Challenge complete: ${c.name}. ${c.reward}`); }
  else say(s, `You left the ${c.name} challenge.`);
}
export function challengeProgress(s: State): number { return s.challenge ? Math.min(1, (s.counted - s.chStart) / T.challengeGoal) : 0; }

/** Act 3: load idle ships with green bananas and send them out. */
export function dispatch(s: State): number {
  let sent = 0;
  for (let i = 0; i < CITIES.length; i++) {
    const ships = s.routes[i];
    if (ships <= 0) continue;
    // ships sail in up to ten convoys a route, each the size of its share of the fleet
    const convoys = Math.min(ships, 10);
    const per = s.shipCap * ships / convoys;
    const busy = s.voyages.filter(v => v.city === i).length;
    for (let k = busy; k < convoys; k++) {
      let n = takeUpTo(s, 'green', per);
      if (n <= 0) n = takeUpTo(s, 'yellow', per);
      if (n <= 0) break;
      const voyage = CITIES[i].voyage * (has(s, 'r-ships') ? 0.5 : 1);
      s.voyages.push({ city: i, n, age: 0, left: voyage });
      sent += n;
    }
  }
  if (sent > 0) once(s, 'sailed', 'The first reefer ship sails. The bananas are green and cold.');
  return sent;
}
export function tryRecipe(s: State): string | null {
  if (!has(s, 'kitchen') || s.money < recipeCost(s)) return null;
  s.money -= recipeCost(s);
  const a = PRODUCTS[s.mixA].id, b = PRODUCTS[s.mixB].id;
  const r = RECIPES.find(([x, y]) => (x === a && y === b) || (x === b && y === a));
  if (!r || !(s.factories[a] && s.factories[b])) { say(s, 'The test kitchen made nothing worth selling.'); return null; }
  if (s.found.includes(r[2])) { say(s, `${r[2]} again.`); return null; }
  s.found.push(r[2]);
  say(s, `Discovered: ${r[2]}. Every product sells for 5% more.`);
  return r[2];
}
export function recipeCost(s: State): number { return Math.max(1e6, s.income * 10); }
export function productBonus(s: State): number { return 1.05 ** s.found.length * 2 ** lvl(s, 'r-products'); }
export function sellFuture(s: State): boolean {
  if (!has(s, 'futures') || s.future) return false;
  const n = Math.round(Math.max(1e5, s.income / Math.max(1, s.price) * 60));
  const price = s.price * 1.3;
  s.future = { n, price, left: 120 };
  s.money += n * price;
  say(s, `Futures sold: ${short(n)} bananas to deliver in two minutes.`);
  return true;
}
export function deposit(s: State): void { if (has(s, 'fundopen')) { s.fund += s.money * 0.5; s.money *= 0.5; } }
export function withdraw(s: State): void { s.money += s.fund; s.fund = 0; }
export function breed(s: State): Variety | null {
  if (!has(s, 'breeding') || s.seeds < 5) return null;
  const known = knownVarieties(s);
  const a = known[s.breedA % known.length], b = known[s.breedB % known.length];
  if (!a || !b || a === b) return null;
  s.seeds -= 5;
  const child = makeChild(s, a, b);
  s.varieties.push(child);
  say(s, `A new banana: ${child.name} (yield ${child.yield.toFixed(2)}, price ${child.price.toFixed(2)}, resistance ${Math.round(child.resist * 100)}%).`);
  return child;
}
function makeChild(s: State, a: Variety, b: Variety): Variety {
  const roll = (x: number, y: number) => { const lo = Math.min(x, y), hi = Math.max(x, y); return lo + (hi - lo + 0.1) * (rand(s) * 1.5 - 0.25); };
  const traits = [...new Set([...a.traits, ...b.traits])].filter(() => rand(s) < 0.85);
  s.bredCount++;
  return {
    id: `bred${s.bredCount}`, name: childName(s), bred: true, traits,
    yield: Math.max(0.2, roll(a.yield, b.yield)), price: Math.max(0.3, roll(a.price, b.price)),
    resist: Math.min(0.95, Math.max(0, roll(a.resist, b.resist))), ripen: Math.max(0.5, roll(a.ripen, b.ripen)),
  };
}
function childName(s: State): string {
  const a = ['Golden', 'Lucky', 'Long', 'Sweet', 'Red', 'Blue', 'Tiny', 'Giant', 'Silver', 'Morning', 'Star', 'Velvet'];
  const b = ['Finger', 'Moon', 'Crescent', 'Smile', 'Hand', 'Boat', 'Comet', 'Prince', 'Lady', 'Duke'];
  return `${a[Math.floor(rand(s) * a.length)]} ${b[Math.floor(rand(s) * b.length)]}`;
}

/** Act 4: genetic edits. Each costs research and seeds; they stack. */
export const EDITS = [
  { id: 'yield', name: 'More fruit', desc: 'Every plant fruits twice as much.', max: 30 },
  { id: 'size', name: 'Size genes', desc: 'Unlocks the banana size control.', max: 1 },
  { id: 'lowk', name: 'Less potassium', desc: 'Bananas need a fifth less potassium.', max: 5 },
  ...TRAITS.map(t => ({ id: t, name: `Tolerate ${t === 'gravity' ? 'high gravity' : t === 'vacuum' ? 'vacuum' : `${t} worlds`}`, desc: 'A trait for seed pods.', max: 1 })),
];
export function editCost(s: State, id: string): { research: number; seeds: number } {
  const n = s.edits[id] ?? 0;
  return { research: 2e4 * 4 ** n * ((TRAITS as readonly string[]).includes(id) ? 50 : 1), seeds: 5 + 5 * n };
}
/** Seeds the breeding filter leaves alone: what the cheapest edit not yet made would cost. */
export function seedReserve(s: State): number {
  const open = EDITS.filter(e => (s.edits[e.id] ?? 0) < e.max).map(e => editCost(s, e.id).seeds);
  return open.length ? Math.min(...open) : 0;
}
export function edit(s: State, id: string): boolean {
  const e = EDITS.find(x => x.id === id);
  if (!e || !has(s, 'genetics') || (s.edits[id] ?? 0) >= e.max) return false;
  const c = editCost(s, id);
  if (s.research < c.research || s.seeds < c.seeds) return false;
  s.research -= c.research;
  s.seeds -= c.seeds;
  s.edits[id] = (s.edits[id] ?? 0) + 1;
  if ((TRAITS as readonly string[]).includes(id)) for (const v of s.varieties) if (!v.traits.includes(id)) v.traits.push(id);
  if (id === 'size') say(s, 'The bananas can be any size now. Musa ingens, the giant banana, is the model.');
  else once(s, 'edited', 'The first edited banana. It looks like a banana.');
  return true;
}
export function steer(s: State): boolean {
  if (!has(s, 'weather') || s.storm > -240 || s.land[2] <= 0) return false; // a minute of storm, then four to recover
  s.storm = 60;
  say(s, 'A hurricane is steered over the ocean farms. It strips them in a minute.');
  return true;
}

/** Act 5. */
export function podSpeed(s: State): number { // fraction of light speed
  if (has(s, 'r-pods')) return 0.5;
  return has(s, 'sails') ? Math.min(0.1, 0.002 * Math.log10(10 + s.peels)) : 0.01;
}
export function launchCost(s: State): number { return s.eBase * 10 * (s.mutation === 'gravity' ? 3 : 1) * (1 + s.systems) ** 0.5; }
export function launch(s: State): boolean {
  if (!has(s, 'catapult') || s.energy < launchCost(s)) return false;
  s.energy -= launchCost(s);
  const d = Math.max(4.2, s.R + 5); // light-years to the next unseeded star
  s.pods.push({ left: d / (podSpeed(s) * T.c) / s.cosmicYears, ok: rand(s) < climateOk(s) });
  once(s, 'pod', 'A seed pod leaves the solar system on a peel sail.');
  return true;
}
export function ignite(s: State): boolean {
  if (s.act < 5 || s.systems < 10 || s.stars >= Math.min(1000, s.systems)) return false;
  s.stars++;
  once(s, 'star', 'Enough banana in one place ignites. A banana star shines.');
  return true;
}
export function collapse(s: State): boolean {
  if (s.stars < 1) return false;
  s.stars--;
  s.holes++;
  s.counted *= 0.99;
  s.stock *= 0.99;
  once(s, 'hole', 'A banana star collapses. The black hole eats the bananas near it, and glows.');
  return true;
}

/** Act 6. */
export function split(s: State): boolean {
  if (s.act !== 6 || blocked(s) || s.energy < splitCost(s) || s.counted + s.pile >= T.planckCount) return false;
  s.energy -= splitCost(s);
  s.splits++;
  // every banana becomes two; the new halves must be counted
  s.pile = Math.min(T.planckCount - s.counted, s.pile * 2 + s.counted);
  s.size /= 2;
  if (s.splits === 1) say(s, 'Every banana in the universe is cut in two.');
  return true;
}
export function startFinal(s: State): boolean {
  if (s.act !== 6 || s.finalT >= 0 || s.counted < T.planckCount * 0.999) return false;
  s.finalT = 0;
  say(s, 'The final count begins, from the outermost bananas inward.');
  return true;
}

/** New Game+: Two Banana. */
export function twoBanana(s: State, mutation: MutationId): State {
  const keep = s.varieties.filter(v => v.bred).slice(-12);
  const n = fresh(s.seed ^ 0x5bd1e995, s.ng + 1, mutation, keep);
  if (keep.length) n.log.push(`The seed bank kept ${keep.length} bred variet${keep.length === 1 ? 'y' : 'ies'}.`);
  if (mutation) n.log.push(`This time: ${MUTATIONS.find(m => m.id === mutation)!.rule}`);
  n.said = n.log.length;
  return n;
}

// ---------- rates ----------

export function capacity(s: State): number { return s.act === 1 ? s.slots : T.houseSlots + s.ha * s.density * (1 - s.fallow); }
export function crowding(s: State): number {
  if (s.ha <= 0) return 1;
  const per = (plantCount(s) - T.houseSlots) / (s.ha * (1 - s.fallow));
  return Math.max(0.2, 1 - T.crowding * Math.max(0, per - T.optimum));
}
export function droughtMult(s: State): number {
  if (s.ha <= 0) return 1;
  const dry = s.drought > 0 || s.challenge === 'desert' ? 1 - Math.min(1, s.irrigated / s.ha) : 0;
  return 1 - 0.5 * dry;
}
export function hazard(s: State): number { return s.act >= 2 ? Math.max(0.5, 1 - 0.01 * s.peels / T.hazardPer) : 1; }
export function bunchSize(s: State): number {
  const one = s.policy === 'one' ? T.followerSize : 1;
  const k = s.potassium > 0 || has(s, 'potashdeal') || s.act >= 4 ? 1 : 0.5;
  return bunchBase(s) * one * mix(s, 'yield') * crowding(s) * s.soil * droughtMult(s) * k
    * (1 + 0.01 * library(s)) * 1.5 ** lvl(s, 'r-yield') * 2 ** (s.edits.yield ?? 0);
}
export function growTime(s: State): number {
  return T.growTime * (s.policy === 'one' ? T.followerSpeed : 1) * (s.compost >= 1 ? T.compostSpeed : 1);
}
export function pickRate(s: State): number {
  if (s.act >= 3) return Infinity; // the company staffs its estates
  if (s.challenge === 'handpicked') return 0;
  return (s.pickers * T.pickerRate + s.crew * T.crewRate) * hazard(s);
}
/** Bananas a second the farm grows when picking keeps up. */
export function growRate(s: State): number { return s.act >= 2 ? (plantCount(s) / growTime(s)) * bunchSize(s) : 0; }
export function fabOutput(s: State): number { return s.fabs * s.fabRate; }
/** Kilograms a second the fabricators could convert if energy were the only limit. */
export function energyLimit(s: State): number { return energyRate(s) / T.fabEnergy; }
export function energyRate(s: State): number {
  if (s.act === 6) return s.eBase * 2 ** s.vacuum; // the universe's energy is fixed now; only empty space adds to it
  const heat = kg(s) * T.heatPerKg * 1.25 ** lvl(s, 'heat');
  const dy = s.dyson * Math.log10(1 + s.systems) * s.eBase * 0.05;
  const st = s.stars * s.eBase * 0.05 * (1 + s.holes);
  return (heat + dy + st) * 2 ** s.vacuum;
}
export function researchRate(s: State): number {
  const flies = s.colony * 0.01;
  const monkeys = s.typewriters * T.paperChance * Math.log10(10 + s.typewriters) * 50;
  const cosmos = s.act >= 5 ? s.systems ** 0.5 * 1e3 : 0;
  return flies + monkeys + cosmos;
}
export function bananaIndex(s: State): number {
  const supply = s.income / T.basePrice; // bananas a second you sell
  return Math.min(1, (1e6 / Math.max(1e6, supply)) ** 0.1);
}

// ---------- the clock ----------

/** Advance the game by dt seconds. `away` is true for offline time: ripening slows and no events happen. */
export function step(s: State, dt: number, away = false): void {
  if (s.ended) return;
  s.t += dt;
  const moneyBefore = s.money;
  if (s.act === 1) stepPlants(s, dt);
  else if (s.act <= 4) stepFarm(s, dt);
  if (s.act <= 3) { stepInventory(s, dt, away); stepKitchen(s, dt); stepMonkey(s, dt, away); }
  if (s.act === 2 || s.act === 3) stepPlantation(s, dt, away);
  if (s.act === 3) stepCompany(s, dt);
  if (s.act >= 3) stepResearch(s, dt);
  if (s.act === 4) stepPlanet(s, dt);
  if (s.act === 5) stepCosmos(s, dt);
  if (s.act === 6) stepEnd(s, dt);
  stepStory(s);
  const earned = Math.max(0, s.money - moneyBefore) / dt;
  const k = Math.min(1, dt / 30);
  s.income += (earned - s.income) * k;
}

function stepPlants(s: State, dt: number): void {
  for (const p of s.plants) {
    if (p.grow > 0) {
      p.grow -= dt;
      if (p.grow <= 0) { p.grow = 0; once(s, 'fruit', 'A new bunch hangs heavy.'); }
    }
    if (s.policy === 'all') {
      p.pup += dt;
      while (p.pup >= T.pupEvery) { p.pup -= T.pupEvery; if (s.pups < T.pupQueueMax) s.pups++; }
    }
  }
  fillSlots(s);
  if (spent(s) > 0) once(s, 'bare', 'The bunch is gone. The plant stands there, spent.');
  if (s.monkeys > 0) {
    s.mk += s.monkeys * T.monkeyPicks * dt;
    const whole = Math.floor(s.mk);
    s.mk -= whole;
    addPicked(s, pickFrom(s, whole));
  }
  if (has(s, 'teach')) cut(s);
}

/** Acts 2–4: the plantation as a flow of plants: growing → fruiting → spent → (cut) → growing. */
function stepFarm(s: State, dt: number): void {
  const G = growTime(s);
  const done = Math.min(s.g, s.g * dt / G);
  s.g -= done;
  s.f += done;
  if (s.compost >= 1) s.compost = Math.max(0, s.compost - done);
  const bunch = bunchSize(s);
  if (s.act <= 3 && !has(s, 'potashdeal')) s.potassium = Math.max(0, s.potassium - done);
  else if (s.act <= 3) s.money -= done * 2; // the contract bills by the bunch
  s.onPlant += done * bunch * (s.storm > 0 ? 1 + 4 * s.land[2] * 0.8 / Math.max(1, s.ha) : 1); // a steered storm strips the ocean farms
  // picking
  const rate = pickRate(s);
  const got = rate === Infinity ? s.onPlant : Math.min(s.onPlant, rate * dt);
  takeFromPlants(s, got);
  const crewShare = s.act === 2 && rate > 0 ? s.crew * T.crewRate * hazard(s) / rate : 0;
  const eaten = got * T.crewEats * crewShare;
  const monkeyPicked = s.act === 2 ? Math.min(s.onPlant, s.monkeys * T.monkeyPicks * dt) : 0;
  takeFromPlants(s, monkeyPicked);
  let auto = 0;
  if (s.won.handpicked && s.act === 2) { auto = Math.min(s.onPlant, 5 * clickPower(s) * dt); takeFromPlants(s, auto); }
  addPicked(s, got - eaten + monkeyPicked + auto);
  // cutting: cutters, taught monkeys, or (from Act 3) the company
  const cutRate = s.act >= 3 ? Infinity : s.cutters * T.cutterRate + (has(s, 'teach') ? s.monkeys * 0.2 : 0);
  const c = Math.min(s.x, cutRate * dt);
  s.x -= c;
  s.g += c;
  s.cutTotal += c;
  // pups fill the free land, as clones of their mothers
  if (s.policy === 'all') {
    const room = capacity(s) - plantCount(s);
    if (room > 0) {
      const add = Math.min(room, plantCount(s) * dt / T.pupEvery);
      for (const [v, k] of shares(s)) s.crop[v.id] = (s.crop[v.id] ?? 0) + add * k;
      s.g += add;
    }
  }
}

function stepInventory(s: State, dt: number, away: boolean): void {
  const r = (away ? T.offlineRipening : 1) * (s.challenge === 'ripeonly' ? 10 : 1) * (s.act >= 2 ? mix(s, 'ripen') : 1);
  for (const b of s.buckets) b.age += dt * r;
  while (s.buckets.length && s.buckets[s.buckets.length - 1].age >= T.ripe.rot) {
    const b = s.buckets.pop()!;
    s.rotted += b.counted + b.uncounted;
    s.peels += (b.counted + b.uncounted) * 0.2;
    once(s, 'rot', 'A banana has rotted.');
  }
  for (const b of s.buckets) {
    const st = stageOf(b.age, s);
    if (st === 'yellow') once(s, 'yellow', 'A banana has turned yellow. Someone might buy it.');
    if (st === 'brown') once(s, 'brown', 'A banana has turned brown. Nobody will buy it now.');
  }
  // cold rooms and ethylene
  if (s.gassing > 0) {
    s.gassing -= dt;
    if (s.gassing <= 0) {
      s.gassing = 0;
      s.buckets.push({ age: T.ripe.yellow, counted: s.cold, uncounted: 0 });
      s.buckets.sort((a, b) => a.age - b.age);
      s.cold = 0;
      once(s, 'gassed', 'The ripening room opens: every banana in it is yellow at once.');
    }
  }
  if ((s.won.ripeonly || s.seen.ms_ripen) && s.coldCap > 0) { // automatic schedules: store on the way down, gas near the top
    if (!demandRising(s) && demandCycle(s) < 1) store(s);
    if (demandRising(s) && demandCycle(s) > 1.3) gas(s);
  }

  // counting: the freshest uncounted bananas first (they're the ones worth selling), up to the technology's ceiling
  let can = Math.min(countRate(s) * dt, countCap(s) - s.counted);
  for (let i = 0; i < s.buckets.length && can > 0; i++) {
    const b = s.buckets[i];
    const n = Math.min(b.uncounted, can);
    b.uncounted -= n;
    b.counted += n;
    s.counted += n;
    can -= n;
  }
  if (s.counted >= countCap(s) && uncounted(s) >= 1 && s.counting === 0)
    once(s, 'lost', 'You have run out of fingers.');
  if (s.won.nocount && s.clerks > 0) { // clerks go where they're needed
    const behind = uncounted(s) > countRate(s) * 5;
    setBooks(s, behind ? s.books - 1 : s.books + 1);
  }

  // selling: yellow first, then spotted, then green; brown never
  if (s.seen.yellow) {
    if (has(s, 'r-autoprice')) autoPrice(s);
    let cap = demand(s) * dt;
    let sort = s.packers * T.packerRate * dt;
    const vp = s.act >= 2 ? mix(s, 'price') : 1;
    const order: Stage[] = s.mutation === 'brownonly' ? ['brown'] : ['yellow', 'spotted', 'green'];
    for (const st of order) {
      const w = weight(s, st);
      for (let i = s.buckets.length - 1; i >= 0 && cap > 1e-9; i--) {
        const b = s.buckets[i];
        if (stageOf(b.age, s) !== st || b.counted <= 0) continue;
        const n = Math.min(b.counted, cap * w);
        b.counted -= n;
        cap -= n / w;
        s.sold += n;
        s.peels += n;
        const sorted = s.act >= 2 ? Math.min(n, sort) : n;
        sort -= sorted;
        s.money += (sorted + (n - sorted) * T.unsorted) * s.price * vp;
      }
    }
  }

  // flies
  let brown = 0;
  for (const b of s.buckets) if (stageOf(b.age, s) === 'brown') brown += b.counted + b.uncounted;
  const fly = s.challenge === 'flyseason';
  if (!has(s, 'trap') && brown > T.fliesAt) { s.flies = true; once(s, 'flies', 'Fruit flies have found the brown bananas.'); }
  if (s.flies || fly) for (const b of s.buckets) if (fly || stageOf(b.age, s) === 'brown') {
    b.counted *= 1 - T.fliesEat * dt;
    b.uncounted *= 1 - T.fliesEat * dt;
  }
  s.buckets = s.buckets.filter(b => b.counted + b.uncounted > 1e-6);
  while (s.buckets.length > 300) { // keep the queue short: merge the two youngest
    const [a, b] = s.buckets.splice(0, 2);
    s.buckets.unshift({ age: (a.age + b.age) / 2, counted: a.counted + b.counted, uncounted: a.uncounted + b.uncounted });
  }
}
function autoPrice(s: State): void {
  const h = onHand(s);
  const stock = h.yellow + h.spotted + h.green;
  const target = demand(s) * 20;
  if (stock > target * 1.5) setPrice(s, Math.max(fullPrice(s), s.price - 1));
  else if (stock < target * 0.5) setPrice(s, s.price + 1);
}

function stepKitchen(s: State, dt: number): void {
  for (let i = 0; i < s.ovens.length; i++) {
    if (s.ovens[i] <= 0) continue;
    s.ovens[i] = Math.max(0, s.ovens[i] - dt);
    if (s.ovens[i] === 0) { s.money += T.breadPrice; s.peels += T.breadIn; once(s, 'bread', 'The banana bread sells before it cools.'); }
  }
  if (has(s, 'breadmachine')) bake(s);
  if (s.challenge === 'peelfloor') return;
  if (s.won.peelfloor) compost(s);
  else if (has(s, 'heap')) {
    const room = 100 * 3 ** (lvl(s, 'heap') - 1) * dt * T.peelsPerCompost;
    const n = Math.floor(Math.min(s.peels, room) / T.peelsPerCompost);
    s.peels -= n * T.peelsPerCompost;
    s.compost += n;
  }
}

function stepMonkey(s: State, dt: number, away: boolean): void {
  if (away || !s.seen.yellow) return;
  if (s.won.monkeybiz) {
    if (s.monkey > 0) shoo(s);
    if (s.favours >= T.favoursPerMonkey) buy(s, 'befriend');
  }
  if (s.monkey > 0) {
    s.monkey -= dt;
    if (s.monkey <= 0) {
      s.monkey = 0;
      const want = T.monkeySteals * (s.act >= 2 ? 100 : 1);
      let left = want;
      for (const st of ['yellow', 'spotted', 'green'] as const) left -= takeUpTo(s, st, left);
      if (left < want) say(s, s.act >= 2 ? 'A troop of monkeys made off with a crate of bananas.' : 'The monkey made off with a hand of bananas.');
      else say(s, 'The monkey found nothing worth taking and left.');
    }
  } else {
    const every = s.challenge === 'monkeybiz' ? [30, 30] as const : T.monkeyEvery;
    if (s.nextMonkey <= 0) s.nextMonkey = between(s, every);
    s.nextMonkey -= dt;
    if (s.nextMonkey <= 0) { s.monkey = T.monkeyStays; s.nextMonkey = 0; once(s, 'monkey', 'A monkey is eyeing the bananas.'); }
  }
}

function stepPlantation(s: State, dt: number, away: boolean): void {
  // jungle seeds
  if (s.jungle > 0) {
    s.seedT += dt * s.jungle;
    while (s.seedT >= T.seedEvery) { s.seedT -= T.seedEvery; s.seeds++; once(s, 'seed', 'A wild banana from the jungle edge. It is full of hard black seeds.'); }
  }
  // soil: monoculture wears it out; fallow land and a mix of varieties bring it back
  if (s.ha > 0) {
    const top = 1 - diversity(s);
    s.soil += (-0.03 / growTime(s) * top * top * s.soil + 0.05 * s.fallow * (1 - s.soil) + 0.002 * (1 - s.soil)) * dt;
    s.soil = Math.max(0.3, Math.min(1, s.soil));
    if (s.soil < 0.9) once(s, 'soil', 'The soil is tired. Every harvest of the same plant takes the same things out of it.');
  }
  // tissue culture
  if (s.lab > 0) {
    s.labT += dt;
    while (s.labT >= T.labCycle) { s.labT -= T.labCycle; s.plantlets = Math.min(s.lab, s.plantlets * T.labGrowth); }
    if (s.seen.ms_replant && s.plantlets >= s.lab) plantOut(s);
  }
  // droughts and hurricanes: random, never while away, never in a challenge (Desert's drought is in the rules)
  if (!away && s.ha >= 1 && !s.challenge) {
    if (s.nextDrought <= 0) s.nextDrought = between(s, T.droughtEvery);
    s.nextDrought -= dt;
    if (s.drought > 0) s.drought = Math.max(0, s.drought - dt);
    if (s.nextDrought <= 0 && s.drought <= 0) {
      s.drought = T.droughtLasts;
      s.nextDrought = 0;
      s.seen.drought = true;
      say(s, s.irrigated >= s.ha ? 'A drought. The irrigated land doesn’t notice.' : 'A drought. Unirrigated plants give half their fruit.');
    }
    if (!has(s, 'weather')) {
      if (s.nextStorm <= 0) s.nextStorm = s.seen.storm ? between(s, T.stormEvery) : T.stormFirst;
      s.nextStorm -= dt;
      if (s.nextStorm <= 0) {
        s.nextStorm = 0;
        s.seen.storm = true;
        if (s.insured) say(s, 'A hurricane flattens a third of the plantation. The insurance replants it.');
        else { removeAll(s, T.stormTakes); say(s, 'A hurricane flattens a third of the plantation.'); }
      }
    }
  }
  if (s.insured && !s.challenge) s.money -= plantCount(s) * 0.004 * dt;
  // the blight, foretold
  if (s.act === 2 && s.blight === -1 && !s.challenge) {
    if (s.counted >= T.blightAt * 0.4) once(s, 'rumour1', 'Planters downriver talk of a fungus that kills banana plants. Nobody you know has seen it.');
    if (s.counted >= T.blightAt * 0.7) once(s, 'rumour2', 'A plantation two valleys over has burned its fields. The fungus lives in the soil, they say, and only Gros Michel dies of it.');
    if (s.counted >= T.blightAt * 0.9) once(s, 'rumour3', 'Your foreman found yellow leaves on the far hectare. He pulled the plants and said nothing more about it.');
  }
  // the blight
  if (s.act === 2 && s.blight === -1 && s.counted >= T.blightAt && !s.challenge) {
    s.blight = 10;
    s.blightT = 0;
    say(s, 'A fungus in the soil. The Gros Michel leaves are yellowing from the edges.');
  }
  if (s.blight > 0) {
    s.blightT += dt;
    const gros = s.crop.gros ?? 0;
    const res = Math.max(variety(s, 'gros').resist, seedResist(s) * 0.5);
    const quarantine = s.won.onevariety ? 0.5 : 1;
    const healthy = gros > 0 ? Math.max(0, gros - s.blight) / gros : 0;
    s.blight = Math.min(gros, s.blight + s.blight * T.blightSpread * (1 - res) * quarantine * healthy * dt);
    const die = Math.min(s.blight, s.blight * dt / 60);
    killVariety(s, 'gros', die);
    s.blight = Math.max(s.challenge === 'onevariety' ? 5 : 0, s.blight - die);
    if (s.challenge !== 'onevariety' && ((s.crop.gros ?? 0) < 1 || s.blightT >= T.blightLasts)) endBlight(s);
  }
  // challenge goal
  if (s.challenge && s.counted - s.chStart >= T.challengeGoal) leaveChallenge(s, true);
}
function removeAll(s: State, share: number): void {
  for (const id of Object.keys(s.crop)) s.crop[id] *= 1 - share;
  scaleStocks(s, 1 - share);
}
function endBlight(s: State): void {
  killVariety(s, 'gros', s.crop.gros ?? 0);
  delete s.crop.gros;
  s.blight = -2;
  for (const id of ['cav', 'java', 'plantain', 'lady', 'dacca']) s.seen[`var_${id}`] = true;
  s.seeds += 25;
  // the company replants the empty land with Cavendish
  s.labVar = 'cav';
  const seedlings = Math.max(10, (capacity(s) - plantCount(s)) * 0.05);
  s.crop.cav = (s.crop.cav ?? 0) + seedlings;
  s.g += seedlings;
  s.policy = 'all';
  say(s, 'The last Gros Michel is gone. Cavendish, Blue Java and Plantain survive the fungus. The jungle gave you seeds.');
  startAct(s, 3);
}

function stepCompany(s: State, dt: number): void {
  // voyages
  const ripen = T.voyageRipen * mix(s, 'ripen');
  for (const v of s.voyages) { v.left -= dt; v.age += dt * ripen; }
  const arrived = s.voyages.filter(v => v.left <= 0);
  if (arrived.length) s.voyages = s.voyages.filter(v => v.left > 0);
  for (const v of arrived) {
    const c = CITIES[v.city];
    const st = stageOf(v.age, s);
    const ok = STAGES.indexOf(st) <= STAGES.indexOf(c.accept);
    const w = ok ? Math.max(0.3, weight(s, st)) : 0.1;
    s.money += v.n * T.basePrice * c.price * w * (1 - s.sat[v.city]) * (1 - s.rival) * bananaIndex(s) * mix(s, 'price');
    s.sat[v.city] = Math.min(0.9, s.sat[v.city] + v.n / c.cap / 50);
    s.shipped += v.n;
    s.sold += v.n;
    s.peels += v.n * 0.1;
    if (!ok) once(s, 'overripe', `A ship reached ${c.name} with brown bananas. They went for juice.`);
  }
  for (let i = 0; i < s.sat.length; i++) s.sat[i] = Math.max(0, s.sat[i] - T.satRecover * dt);
  if (s.seen.ms_routes) dispatch(s);
  // factories
  const eff = productBonus(s);
  for (const p of PRODUCTS) {
    const L = s.factories[p.id] ?? 0;
    if (!L) continue;
    const rate = 2000 * 3 ** (L - 1) * dt;
    let n: number;
    if (p.input === 'plants') { n = Math.min(s.cutTotal, rate / 100); s.cutTotal -= n; n *= 100; }
    else { n = takeUpTo(s, p.input, rate); s.peels += n; s.used += n; }
    s.money += n * T.basePrice * p.value * eff * bananaIndex(s) * 0.5;
  }
  // futures
  if (s.future) {
    s.future.left -= dt;
    if (s.future.left <= 0) {
      const f = s.future;
      s.future = null;
      let got = 0;
      for (const st of ['yellow', 'green', 'spotted'] as const) got += takeUpTo(s, st, f.n - got);
      if (got >= f.n - 1) say(s, 'The futures are delivered.');
      else { s.money -= (f.n - got) * f.price * 2; say(s, 'The futures fell short. You pay double for the missing bananas.'); }
    }
  }
  // the fund
  if (s.fund > 0) {
    const [mean, sd] = [[0.001, 0.001], [0.005, 0.01], [0.015, 0.05]][s.risk];
    s.fund *= 1 + (mean + sd * (rand(s) * 2 - 1) * Math.sqrt(3)) * dt / 60;
  }
  // the rival
  if (s.t - s.act3At > 600) {
    s.rival = Math.min(T.rivalMax, s.rival + T.rivalGrowth * dt);
    if (s.rival > 0.02) once(s, 'rival', 'Big Apple has come to your markets. Shoppers are buying apples.');
  }
  // tourism
  if (has(s, 'sculpture')) s.money += 0.2 * s.ha ** 0.9 * dt;
  // company milestones, by bananas shipped
  if (s.shipped >= 1e8) once(s, 'ms_replant', 'Milestone: 100 million bananas shipped. The labs plant out on their own now.');
  if (s.shipped >= 1e9) once(s, 'ms_ripen', 'Milestone: a billion shipped. The ripening rooms follow a schedule.');
  if (s.shipped >= 1e10) once(s, 'ms_routes', 'Milestone: ten billion shipped. Ships sail themselves.');
  if (s.counted >= 2.1e9) once(s, 'moon', 'Laid end to end, your bananas would reach the Moon.');
  if (s.counted >= 8.3e11) once(s, 'sun', 'Laid end to end, your bananas would reach the Sun.');
}

function stepResearch(s: State, dt: number): void {
  if (s.flyCap > 0) {
    let fed = 1;
    if (s.act <= 3 && !s.won.flyseason) {
      const need = s.colony * 0.001 * dt;
      fed = need > 0 ? takeUpTo(s, 'brown', need) / need : 1;
    }
    const grow = T.flyGrowth * s.colony * (1 - s.colony / s.flyCap) * dt;
    s.colony = Math.max(10, s.colony + (fed >= 0.5 ? grow : -0.01 * s.colony * dt));
  }
  s.research += researchRate(s) * dt;
}

function stepPlanet(s: State, dt: number): void {
  // counting: exact (computers) or sampled (a share of the pile at once, with an error)
  const exact = countRate(s) * dt;
  const share = s.counting >= 7 ? Math.min(1, 0.3 / 4 ** s.precision * 2 ** lvl(s, 'r-sample') * dt) : 0;
  const n = Math.min(s.pile, Math.max(exact, s.pile * share));
  s.pile -= n;
  s.stock += n;
  s.counted += n;
  // fabricators: matter → bananas, limited by potassium and energy
  const mi = s.matter.findIndex(m => m > 0);
  if (mi >= 0 && s.fabs > 0) {
    const m = MATTER[mi];
    const fab = Math.min(fabOutput(s) * dt, s.energy / T.fabEnergy, s.matter[mi]);
    const kNeed = T.kPerKg * 0.8 ** (s.edits.lowk ?? 0);
    s.kstock += fab * m.k * 3 ** lvl(s, 'extract');
    const kgOut = Math.min(fab, s.kstock / kNeed);
    s.kstock -= kgOut * kNeed;
    s.matter[mi] -= fab;
    s.energy -= fab * T.fabEnergy;
    s.pile += kgOut / bananaKg(s);
    if (fab > 0 && kgOut < fab * 0.5) once(s, 'kshort', 'The fabricators are short of potassium. Matter has little of it; bananas need a lot.');
    if (s.matter[mi] <= 0) { s.matter[mi] = 0; say(s, `The ${m.name.toLowerCase()} is all bananas now.`); }
  }
  s.energy += energyRate(s) * dt;
  if (s.storm > -240) s.storm = Math.max(-240, s.storm - dt);
  // radiation
  s.dose = s.counted * T.dosePer;
  if (s.dose >= 1e8) once(s, 'geiger', 'A Geiger counter by the stockpile has started to click.');
  if (s.dose >= 1e10) once(s, 'regulators', 'Regulators have come to look at the stockpile. They brought their own lunch.');
  if (s.dose >= 1e14) once(s, 'glow', 'The stockpile glows faintly at night.');
  // breeding filters: cross the two best, keep the child only if it beats them. The filter is automation, so it
  // keeps back the seeds for the cheapest edit not yet made: it never starves a choice the player makes by hand
  if (s.filter > 0) s.filterT -= dt;
  if (s.filter > 0 && s.seeds >= 5 + seedReserve(s) && s.filterT <= 0) {
    s.filterT = 60;
    const best = [...knownVarieties(s)].sort((a, b) => b.yield - a.yield);
    s.seeds -= 5;
    const c = makeChild(s, best[0], best[1] ?? best[0]);
    if (c.yield > best[0].yield) {
      s.varieties.push(c);
      s.filter = c.yield;
      const all = plantCount(s);
      s.crop = { [c.id]: all }; // the new best is cloned across the planet
      say(s, `The filter kept ${c.name} (yield ${c.yield.toFixed(2)}). It is planted everywhere.`);
    }
  }
  // seeds: a seed vault drips them
  s.seedT += dt * Math.max(1, s.jungle) * 4;
  while (s.seedT >= T.seedEvery) { s.seedT -= T.seedEvery; s.seeds++; }
  // milestones
  const massKg = s.counted * bananaKg(s);
  if (massKg >= 1.4e21) once(s, 'oceans', 'Your bananas weigh as much as Earth’s oceans.');
  if (massKg >= 6e24) once(s, 'earth', 'Your bananas weigh as much as Earth.');
  if (s.matter.every(m => m <= 0) && s.pile < 1) earthIsBananas(s);
}
function earthIsBananas(s: State): void {
  say(s, 'The last rock on Earth is a banana. The planet is yellow, and its gravity is its own.');
  say(s, 'The planet is called Banana now.');
  startAct(s, 5);
}

function stepCosmos(s: State, dt: number): void {
  // pods in flight
  for (const p of s.pods) p.left -= dt;
  for (const p of s.pods) if (p.left <= 0) {
    if (p.ok) { s.systems++; s.R = Math.max(s.R, radiusFor(s.systems)); once(s, 'arrive', 'A pod has taken root around another star.'); }
    else once(s, 'podfail', 'A pod reached a world its banana couldn’t grow on.');
  }
  s.pods = s.pods.filter(p => p.left > 0);
  // after the first milestone, seeded worlds launch their own pods: growth, bounded by how far light has gone
  if (s.won.sector1 && s.systems > 0) {
    const reach = Math.min(4.6e10, s.R + podSpeed(s) * T.c * s.cosmicYears * dt);
    const maxN = stars(reach);
    s.systems = Math.min(maxN, s.systems * (1 + T.systemGrowth * climateOk(s) * (1 + 0.02 * s.rings) * dt));
    s.R = s.systems >= maxN * 0.999 ? reach : Math.max(s.R, radiusFor(s.systems));
  }
  // conversion
  s.conv += (s.systems - s.conv) * Math.min(1, dt / T.convTime);
  s.produced = Math.max(s.produced, s.conv * T.systemBananas / s.size * (1 + 0.1 * s.rings) * (1 + s.stars * 0.001));
  s.energy += energyRate(s) * dt;
  // sector automation milestones
  if (s.systems >= 20 && once(s, 'sector1', 'Milestone: 20 systems. Seeded worlds pick their own targets and launch their own pods.')) s.won.sector1 = true;
  if (s.systems >= 1e6 && once(s, 'sector2', 'Milestone: a million systems. Rings build themselves.')) s.won.sector2 = true;
  if (s.won.sector2) s.rings = Math.max(s.rings, Math.log10(s.systems) * 10);
  if (s.systems >= 1e9 && once(s, 'sector3', 'Milestone: a billion systems. Banana stars ignite themselves.')) s.won.sector3 = true;
  if (s.won.sector3) s.stars = Math.max(s.stars, Math.min(1000, s.systems / 1e6));
  // light-speed counting: probes report what was there R/c years ago
  s.histT += dt;
  if (s.histT >= 10) { s.histT = 0; s.history.push(s.produced); if (s.history.length > 4000) s.history.splice(0, 1000); }
  const lag = s.R / T.c / s.cosmicYears;
  const back = Math.min(s.history.length - 1, Math.floor(lag / 10));
  const seen = s.probes > 0 ? (s.history[s.history.length - 1 - Math.max(0, back)] ?? 0) : 0;
  const inside = s.R > T.horizon ? stars(T.horizon) / stars(s.R) : 1;
  s.countable = seen * inside;
  const before = s.counted;
  s.counted = Math.max(s.counted, Math.min(s.countable, s.counted + Math.max(1e30, s.countable * 0.2 * dt)));
  s.stock += s.counted - before;
  const mass = s.counted * bananaKg(s);
  if (mass >= 2e30) once(s, 'sunmass', 'Your bananas weigh as much as the Sun.');
  if (mass >= 1.2e42) once(s, 'galaxy', 'Your bananas weigh as much as the Milky Way.');
  if (mass >= 1.5e53) once(s, 'universe', 'Your bananas weigh as much as all the ordinary matter there is.');
  if (s.R >= T.horizon) {
    once(s, 'horizon1', 'The farthest bananas are past the horizon. Space carries them away faster than light.');
    const prev = s.history[s.history.length - 7] ?? 0; // a minute ago
    s.stallT = s.counted >= s.countable * 0.999 && seen <= prev * 1.001 ? s.stallT + dt : 0;
    if (s.stallT >= 30) horizonScene(s);
  }
}
function radiusFor(n: number): number { // roughly the inverse of stars()
  if (n < stars(1000)) return Math.cbrt(n / (0.004 * 4 / 3 * Math.PI));
  if (n < stars(5e4)) return 1000 * Math.sqrt(n / 1.7e7);
  return 4.6e10 * Math.cbrt(Math.max(0, n - 4.25e10) / 2e23);
}
function horizonScene(s: State): void {
  say(s, 'The count has stopped. Every banana we can still see is counted.');
  say(s, 'We can no longer count further. We will count smaller.');
  startAct(s, 6);
}

function stepEnd(s: State, dt: number): void {
  // the halves are counted by sampling, fast, inside the horizon
  const n = Math.min(s.pile, Math.max(s.pile * Math.min(1, 0.5 * dt), 1));
  s.pile -= n;
  s.counted = Math.min(T.planckCount, s.counted + n);
  s.stock = s.counted;
  s.energy = Math.min(s.energy + energyRate(s) * dt, energyRate(s) * 300); // five minutes of energy is all space will hold
  s.research += researchRate(s) * dt;
  if (s.splitters) while (split(s)) { /* the array splits as fast as the energy allows */ }
  if (blocked(s)) once(s, `wall${s.barrier}`, `The bananas are as small as ${nextBarrier(s)!.name}. Splitting further needs research.`);
  if (s.counted >= T.planckCount * 0.999) once(s, 'planck', 'Every banana is one Planck volume. There is no smaller banana.');
  if (s.finalT >= 0) {
    s.finalT += dt;
    if (s.finalT >= T.finalTime) { s.ended = true; say(s, 'One banana.'); say(s, 'Two banana.'); }
  }
}

function startAct(s: State, a: number): void {
  s.act = a;
  s.seen[`act${a}`] = true;
  if (a === 2) {
    // the house's plants join an aggregate plantation
    s.g = s.plants.filter(p => p.grow > 0).length + s.pups;
    s.f = s.plants.filter(p => p.grow <= 0 && p.bunch >= 1).length;
    s.x = s.plants.filter(p => p.grow <= 0 && p.bunch < 1).length;
    s.onPlant = s.plants.reduce((a, p) => a + (p.grow <= 0 ? p.bunch : 0), 0);
    s.crop = { gros: s.g + s.f + s.x };
    s.plants = [];
    s.pups = 0;
    say(s, 'Every plant you own is a Gros Michel, the finest banana there is. They are all the same plant.');
  }
  if (a === 3) { s.act3At = s.t; say(s, 'You are a company now.'); }
  if (a === 4) {
    // the Banana Standard: money is converted at the last price, and every price is in bananas
    let inv = 0;
    for (const b of s.buckets) { inv += b.counted; s.pile += b.uncounted; }
    s.buckets = [];
    s.stock = inv + (s.money + s.fund) / Math.max(1, s.price);
    s.money = 0; s.fund = 0; s.voyages = []; s.future = null; s.cold = 0; s.income = 0;
    say(s, 'Money is gone. Every price is in kilograms of banana.');
    say(s, 'The dollar is pegged to the banana.');
  }
  if (a === 5) {
    s.counted += s.pile; s.stock += s.pile; s.pile = 0;
    s.counting = Math.max(s.counting, 7);
    s.history = [];
    s.eBase = Math.max(1, energyRate(s));
    s.rBase = Math.max(1, researchRate(s));
    say(s, 'Out there, ten years pass for every second here.');
  }
  if (a === 6) {
    s.countable = s.counted;
    s.stock = s.counted;
    s.pods = [];
    s.act = 5; // the rates as they stood when the act began
    s.eBase = Math.max(1, energyRate(s));
    s.rBase = Math.max(1, researchRate(s));
    s.act = 6;
    s.energy = Math.min(s.energy, s.eBase * 10);
    s.counting = 7;
    s.precision = 4;
  }
}

function stepStory(s: State): void {
  if (s.act === 1 && !s.done && s.slots >= T.houseSlots && s.plants.length >= T.houseSlots) {
    s.done = true;
    say(s, 'There is no more room by the house.');
    startAct(s, 2);
  }
  if (s.act === 3 && s.counted >= T.standardAt && !s.challenge) {
    say(s, 'Your bananas outnumber the world’s money. Banks start to accept them.');
    startAct(s, 4);
  }
}

// ---------- the counter ----------

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const cap1 = (w: string) => w[0].toUpperCase() + w.slice(1);
const SHORT = ['', 'thousand', 'million', 'billion', 'trillion', 'quadrillion', 'quintillion', 'sextillion', 'septillion', 'octillion', 'nonillion'];

export function short(n: number): string {
  if (!isFinite(n)) return '∞';
  if (n < 1e6) return Math.floor(n).toLocaleString('en-US');
  const e = Math.floor(Math.log10(n) / 3);
  if (e < SHORT.length) return `${(n / 1000 ** e).toFixed(1)} ${SHORT[e]}`;
  return sci(n);
}
export function sci(n: number): string {
  if (!isFinite(n)) return '∞';
  if (n < 1e4) return String(Math.floor(n));
  const e = Math.floor(Math.log10(n));
  const m = n / 10 ** e;
  return m >= 9.995 ? `1.00e${e + 1}` : `${m.toFixed(2)}e${e}`;
}
function under1000(n: number): string {
  const h = Math.floor(n / 100), r = n % 100;
  const parts: string[] = [];
  if (h) parts.push(`${ONES[h]} hundred`);
  if (r) parts.push(r <= 20 ? ONES[r] : TENS[Math.floor(r / 10)] + (r % 10 ? `-${ONES[r % 10]}` : ''));
  return parts.join(' ');
}
const UNITS = ['', 'un', 'duo', 'tre', 'quattuor', 'quin', 'sex', 'septen', 'octo', 'novem'];
const DECS = ['', 'dec', 'vigint', 'trigint', 'quadragint', 'quinquagint', 'sexagint', 'septuagint', 'octogint', 'nonagint'];
/** The short-scale name of 1000^g: thousand, million, … sexagintillion (g = 61). */
export function illion(g: number): string {
  if (g < SHORT.length) return SHORT[g];
  const n = g - 1; // n-illion = 1000^(n+1)
  return UNITS[n % 10] + DECS[Math.floor(n / 10)] + 'illion';
}
/** A large number in words, to its three leading groups: "one hundred sexagintillion". */
export function words(n: number): string {
  if (n < 1) return 'zero';
  if (n < 1000) return under1000(Math.floor(n));
  const e = Math.floor(Math.log10(n) / 3);
  const groups: string[] = [];
  let rest = n / 1000 ** e;
  for (let g = e; g >= Math.max(0, e - 2); g--) {
    const v = Math.min(999, Math.floor(rest + 1e-9));
    rest = (rest - v) * 1000;
    if (v > 0) groups.push(g === 0 ? under1000(v) : `${under1000(v)} ${illion(g)}`);
  }
  return groups.join(', ');
}

/** The headline, as the player's counting technology lets them say it. */
export function headline(s: State): string {
  const n = Math.floor(s.counted);
  const plural = n === 1 ? '' : 's';
  if (s.ended) return 'Two banana.';
  if (s.finalT >= 0) {
    const p = Math.min(1, s.finalT / T.finalTime);
    return `${cap1(words(T.planckCount * (1 - (1 - p) ** 4)))} bananas.`;
  }
  if (s.challenge === 'nocount') return n > 20 ? 'Many bananas.' : n === 0 ? 'No bananas.' : `${cap1(ONES[n])} banana${plural}.`;
  const tech = COUNTING[s.counting];
  const behind = uncounted(s) >= 1;
  switch (tech.format) {
    case 'words':
      if (n >= tech.cap && behind) return `More than ${ONES[tech.cap]} bananas.`;
      if (n === 0) return behind ? 'Some bananas.' : 'No bananas.';
      return `${cap1(ONES[Math.min(20, n)])} banana${plural}.`;
    case 'digits': return `${n} banana${plural}.`;
    case 'separators': return `${n.toLocaleString('en-US')} banana${plural}.`;
    case 'short': return `${short(n)} bananas.`;
    case 'sci': return `${sci(n)} bananas.`;
    case 'sample': {
      const e = sampleError(s) * 100;
      return `About ${sci(n)} bananas, ± ${e < 1 ? e.toFixed(2) : e.toFixed(0)}%.`;
    }
    case 'probes': return `${sci(n)} bananas counted so far.`;
  }
  return `${n} bananas.`;
}

/** The line under the headline. Empty when there's nothing to say; the page keeps its space either way. */
export function behindLine(s: State): string {
  if (s.ended || s.finalT >= 0) return '';
  if (s.act === 5) return s.probes > 0 && s.R > 1 ? `The farthest probes report from ${short(s.R)} light-years away.` : '';
  if (s.act === 6) return s.pile >= 1 ? 'Counting the halves…' : '';
  const u = uncounted(s);
  if (u < 1) return '';
  if (COUNTING[s.counting].format === 'words' && s.counted >= countCap(s)) return '';
  if (u < countRate(s) * 3) return '';
  return u > countRate(s) * 60 ? '…and a mountain of uncounted bananas.' : '…and a pile of uncounted bananas.';
}

export function dollars(cents: number): string {
  const d = cents / 100;
  if (Math.abs(d) >= 1e9) return (d < 0 ? '−$' : '$') + short(Math.abs(d));
  return (d < 0 ? '−$' : '$') + (Math.floor(Math.abs(d) * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
export function kgText(k: number): string {
  if (k < 1e3) return `${Math.floor(k)} kg`;
  if (k < 1e6) return `${(k / 1e3).toFixed(1)} t`;
  return `${sci(k / 1e3)} t`;
}
