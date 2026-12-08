/* Gradient page: canvas drawing, pointer input, panel rendering, the frame loop and saving.
   All game rules live in core.ts. */
import * as C from './core.ts';
import type { DatasetId, Net, SpringId, State, UpgradeId, Vec2, Weights } from './core.ts';
import { jumpState, type Stage } from './playtest.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

const MSG: Record<string, string> = {
  start: '1943. McCulloch and Pitts model a neuron as a weighted sum against a threshold. This one has two inputs and cannot learn. You are its learning rule. Correct answers earn signal; mistakes cost 1.5 times as much.',
  and: 'AND solved. A neuron can be a logic gate. The OR problem is for sale.',
  or: 'OR solved. Same unit, different line, different gate. NAND is for sale.',
  nand: 'NAND solved. Any logic circuit can be built from NAND gates alone, so in principle this unit is a computer. Cloud is for sale.',
  cloud: 'Cloud solved: no mistakes across the whole streak. Narrow gap is for sale.',
  gap: 'Narrow gap solved. That took a steady hand. Drift is for sale.',
  drift: 'Drift solved. Keeping up by hand is a full-time job, and the Hebbian rule is now for sale.',
  hebb: '1949. Donald Hebb: connections that fire together grow stronger. The weights now move after every sample, and they overrule your hand.',
  x_colossus: '1944. At Bletchley Park, Colossus reads teleprinter tape by photocell, five thousand characters a second. Your photocells borrow the trick.',
  x_eniac: '1946. ENIAC: eighteen thousand vacuum tubes in a room in Philadelphia, and a machine that computes rather than counts.',
  x_trans: '1947. At Bell Labs, Bardeen, Brattain and Shockley make a switch with no glass and no warm-up: the transistor.',
  x_shannon: '1948. Claude Shannon measures information in bits, and shows how much of a signal survives the noise.',
  x_wiener: '1948. Norbert Wiener names a field: cybernetics, control and communication in the animal and the machine.',
  x_turing: '1950. Alan Turing asks whether machines can think, and proposes the imitation game as a test.',
  x_704: 'The perceptron first runs as a program on the Weather Bureau’s IBM 704. In a demonstration it learns left from right after fifty tries.',
  x_onr: 'The Office of Naval Research signs a contract. The perceptron project at Cornell is the Navy’s now.',
  x_7090: '1959. IBM’s 7090: the 709 rebuilt with transistors, about six times as fast.',
  x_memistor: '1960. Widrow’s memistor holds a weight as copper plated onto a pencil lead, set by current. Adaptive circuits in hardware.',
  x_madaline: '1962. MADALINE: many ADALINEs wired together, voting on the answer.',
  ptron: '1958. Rosenblatt’s perceptron updates only when it is wrong, and is guaranteed to find a dividing line if one exists. Act 1 begins.',
  noisy: 'Real data overlaps. No line here is mistake-free, and every mistake costs.',
  lms: '1960. At Stanford, Bernard Widrow and Ted Hoff build ADALINE. Its rule learns from how wrong the weighted sum was, not only whether the answer was: least mean squares. Set the learning rate yourself.',
  hydro: 'Hydrophone contacts: what a listening post hears, and the contacts move. The line has to keep up with them.',
  radar: 'Radar clutter: stray echoes far from where they belong. The perceptron chases every one of them.',
  xor: 'The final review. Rosenblatt’s perceptron is asked to learn XOR in front of the people who pay for it. There is nothing to do but watch.',
  pr_open: 'Lab open day. Visitors watch the machine tell left from right.',
  pr_conf: 'Press conference. The Navy unveils “the embryo of an electronic computer”.',
  pr_journal: 'Psychological Review prints the theory. Few reporters read it.',
  pr_wire: 'Wire services run the story in every state.',
  pr_nyt: 'The New York Times: it will “walk, talk, see, write, reproduce itself and be conscious of its existence”.',
  pr_popsci: 'Popular science feature: cutaway drawings of the electronic brain.',
  pr_book: '1962. Principles of Neurodynamics sets out everything perceptrons will do.',
  pr_congress: 'Congressional briefing. Budgets follow the headlines, and the final review is set: XOR.',
  b_swing: 'The line swings from corner to corner. Every correction breaks something that was right a moment ago.',
  b_papers: 'The newspapers that said this machine would one day walk, talk and see now ask why it cannot learn four corners.',
  b_pr_open: 'The visitors from the open day are in the audience. The machine cannot tell these corners apart.',
  b_pr_conf: '“The embryo of an electronic computer” has been at it for a minute now, and is no closer.',
  b_pr_journal: 'Someone in the second row has read the journal article, and is taking notes.',
  b_pr_wire: 'The wire services that ran the story in every state send a photographer.',
  b_pr_nyt: 'The New York Times promised it would be conscious of its existence. It is not conscious of XOR.',
  b_pr_popsci: 'The cutaway drawings showed a brain. The line on the screen shows a machine guessing.',
  b_pr_book: 'Everything perceptrons will do, says the book. Not this.',
  b_pr_congress: 'The committee that set the budget is watching the line thrash.',
  b_minsky: '1969. Minsky and Papert’s book Perceptrons proves it: no single-layer network can compute XOR. Funding committees read it closely.',
  rv_open: 'The Office of Naval Research funds the lab, and it wants to see progress. A review is open.',
  rv_first: 'Review passed. The Navy pays, and the first reporters start to call: Hype.',
  rv_dial: 'Review passed on data no line can separate, with the dial set by hand. The perceptron could not have done it.',
  wall: 'Signal is gone, and confidence with it. Act 1 is over.',
  enter: '1973. The Lighthill report tells the British government that AI has not delivered, and the money goes. The lab closes and the machines are gone; what you learned stays. Minsky and Papert knew a second layer of units could compute XOR, and nobody knows how to train one. Rosenblatt’s Mark I had an answer of sorts: a layer of units wired at random and never trained. Only the output learns. A time-shared mainframe runs your network on half a sample a second for every unit you wire.',
  newsreel: 'Newsreel, 1970: “The machine that would one day walk, talk and see has been moved to a storage cupboard. It has not complained.”',
  w_xor: 'XOR, solved by lines nobody chose and an output that learned how much to trust each. That is a hidden layer. Nobody will fund it. Island is for sale.',
  w_island: 'The island, fenced in at random. Random units are cheap one at a time and expensive by the dozen. The L is for sale.',
  w_ell: 'The L, solved. Enough random lines can carve out any shape; the trouble is how many it takes. Stripes is for sale.',
  w_stripes: 'Stripes, solved by a crowd of lines that happen to lie nearly parallel. Two islands is for sale.',
  w_twin: 'Two islands, fenced in by dozens of lines nobody chose. That is as far as random wiring goes: the next step is to train them.',
  p_stripes: 'Stripes: four parallel boundaries. Random lines are almost never parallel, so it takes a crowd.',
  p_twin: 'Two islands: two closed regions, and the most valuable problem of the winter.',
  ug: 'The first undergraduate starts on the grunt work: firing samples all day, exactly as you would.',
  c_dram: '1970. Intel’s 1103 goes on sale, the first DRAM chip. Core memory’s days are numbered, and the mainframe runs five times as fast.',
  c_4004: '1971. The Intel 4004 puts a processor on a single chip. The mainframe runs five times as fast again.',
  c_altair: '1975. The Altair 8800 is on the cover of Popular Electronics: a computer kit for $439. The department buys several.',
  c_vax: '1977. DEC’s VAX-11/780: a million instructions a second, and the department has its own.',
  night: 'The night shift: the mainframe runs your jobs while the rest of the department sleeps.',
  w_ta: 'Terminals for the undergraduates. A hundred of them, all on the mainframe, all night.',
  r_hop: '1982. John Hopfield, a Caltech physicist, publishes a network that stores memories as the valleys of an energy. Physicists start reading about neural networks, and the field has visitors again.',
  r_boltz: '1985. Ackley, Hinton and Sejnowski’s Boltzmann machine learns with hidden units, slowly, by sampling. It works. The question is no longer whether a hidden layer can be trained, but how to do it fast.',
  p_island: 'The island: mostly sea, so even a poor network earns here. Fencing in the red takes many more units.',
  p_ell: 'The L: two arms of red around a blue corner.',
  r_linn: '1970. Seppo Linnainmaa’s master’s thesis describes reverse-mode differentiation: the gradient of any calculation, for about the cost of running it backwards. Nobody connects it to neural networks, but it says which units the output barely uses. Every few seconds the weakest is rewired, and kept only if that helps.',
  r_werbos: '1974. Paul Werbos’s PhD thesis proposes training networks by propagating errors backwards through them. Hardly anyone reads it, but a graduate student does: every line now drifts towards where it helps, and they fire samples all day.',
  r_rumel: '1986. Rumelhart, Hinton and Williams publish “Learning representations by back-propagating errors” in Nature. Smooth units replace the hard threshold, and every unit trains at once. Watch.',
  spring: 'From here on you never set a weight. You design the network: how many units, how many layers, how fast it learns, what it learns from. A result counts only on points it has never trained on, the hollow ones.',
  ws: 'A faster workstation on the desk. Backprop gets through more passes over the data every second.',
  p_rings: 'Rings: a red disc inside a blue ring. Each hidden unit is still a line, and lines alone cannot close a loop. Their combination can.',
  p_moons: 'Two moons, from a handful of measurements. Watch the gap between training and test accuracy.',
  data: 'More data collected: every problem’s training set doubles. Memorising gets harder, so generalising gets easier.',
  r_deep: 'A second hidden layer. Its units take the first layer’s lines as inputs and combine them into shapes.',
  p_spiral: 'The spiral, a favourite of the connectionist workshops: two arms wound round each other.',
  p_checker: 'The checkerboard: nine squares and a lot of corners to bend.',
  pv_xor: 'XOR proved on held-out points. The paper is out, and citations will trickle in for as long as anyone reads it. Rings is for sale.',
  pv_rings: 'Rings proved: enough lines, combined, bend into a loop. Two moons is for sale.',
  pv_moons: 'Two moons proved. More data, not a bigger network, closed the gap between training and test. The second hidden layer and the spiral are for sale.',
  pv_spiral: 'Spiral proved. A second layer of units builds shapes out of lines; depth does what width does slowly. The checkerboard is for sale.',
  pv_checker: 'Checkerboard proved. Networks trained by backprop can learn shapes nobody drew for them. Industry is starting to notice.',
  t_mom: '1986. The backprop paper itself suggests it: let each step keep some of the last one, like a ball rolling downhill. Long, shallow slopes go much faster. Turn the dial down if the loss starts to swing.',
  c_nips: '1987. The first Neural Information Processing Systems conference meets in Denver. Physicists, biologists and engineers in one room, citing each other.',
  t_stop: 'Early stopping: watch the held-out points, and stop training once they are right. Training longer only teaches the network the quirks of its training points.',
  t_obd: '1989. LeCun, Denker and Solla at Bell Labs prune a trained network by asking which weights it would miss least. Removing a unit now takes the one that matters least.',
  t_batch: 'Online updates: step after every few points instead of after a whole pass. On a big training set that is many more steps for the same work, and noisier ones. Turn the dial down.',
  c_jnl: '1989. MIT Press launches Neural Computation, a journal for exactly this kind of work.',
  gs: 'A graduate student joins the lab. Students write papers, and sweep the learning rate on each design you try: a short training run at every rate, and a report of the ones that look wrong. Short runs can mislead; the first three students each run longer sweeps.',
  alumni: 'Two hundred students on: the lab’s alumni run groups of their own, cite its papers and send it their best students. Every graduate student is now worth a hundred.',
  pd: 'A postdoc joins the lab, with a doctorate and a backlog of papers to write.',
  newsreel2: 'Newsreel, 1987: “The electronic brain is back, and this time it has a hidden layer. Its makers say it is not hiding anything.”',
  jump: '',
};

let S: State;
const rnd = C.rng((Date.now() % 100000) + 7);
let speed = 1;
/** render keys: the panel and the dataset chips re-render only when these change */
let sig = '', psig = '';
let last = performance.now();
let flash: { i: number; t: number }[] = [];
/** when the network diagram was last drawn */
let netT = 0;
const now = () => performance.now();

const BEST_HINT = (mg: ReturnType<typeof C.margin>): string =>
  !mg ? 'Solved.' : mg.ratio > 0.97 ? 'Solved, with the widest possible margin.' : 'Solved. Centre the line in the gap to widen the margin.';
const say = (k: string, extra?: string): void => {
  S.log.unshift((extra ? extra + ' ' : '') + MSG[k]);
  S.log.length = Math.min(S.log.length, 30);
  renderLog();
};
const note = (text: string): void => {
  S.log.unshift(text);
  renderLog();
};
/** the log message for a solved problem: winter problems have their own */
const solvedKey = (ds: DatasetId): string => (S.phase === 'lab' ? ds : `w_${ds}`);
const fmt = (n: number): string => {
  if (n < 1000) return n < 10 && n % 1 ? n.toFixed(1) : String(Math.floor(n));
  // past the named sizes, scientific notation: idle numbers keep growing
  if (n >= 1e36) return n.toExponential(2).replace('e+', 'e');
  const u = ['K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
  let i = -1;
  while (n >= 1000 && i < u.length - 1) { n /= 1000; i++; }
  return (n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : Math.floor(n)) + u[i]!;
};
const minutes = (sec: number) => `${Math.max(1, Math.round(sec / 60))} min`;

const SAVE_KEY = 'gradient-proto-v13';
const store = {
  get(): unknown {
    try { return JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null'); } catch { return null; }
  },
  set(v: State): boolean {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(v)); return true; } catch { return false; }
  },
  del(): void {
    try { localStorage.removeItem(SAVE_KEY); } catch {}
  },
};

/* colours resolved from CSS for the canvas */
const swatch = document.createElement('i');
swatch.style.display = 'none';
document.body.appendChild(swatch);
const col = (v: string): string => {
  swatch.style.color = `var(${v})`;
  return getComputedStyle(swatch).color;
};

const cv = $<HTMLCanvasElement>('cv'), cx = cv.getContext('2d')!, fig = $('fig');
let W = 0, H = 0, dpr = 1;
const size = (): void => {
  dpr = window.devicePixelRatio || 1;
  W = fig.clientWidth;
  H = fig.clientHeight;
  cv.width = W * dpr;
  cv.height = H * dpr;
};
new ResizeObserver(size).observe(fig);

interface Geo { sc: number; ox: number; oy: number }
const geo = (): Geo => ({ sc: Math.min(W, H) / 2 - 18, ox: W / 2, oy: H / 2 });
const toPx = (x: number, y: number, g: Geo): Vec2 => [g.ox + x * g.sc, g.oy - y * g.sc];
const toData = (px: number, py: number, g: Geo): Vec2 => [(px - g.ox) / g.sc, -(py - g.oy) / g.sc];

/** the plot's corners, and the part of it on the positive side of a line */
const B: Vec2[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
function cut(w: Weights): { poly: Vec2[]; ends: Vec2[] } {
  const f = (p: Vec2) => w[0] * p[0] + w[1] * p[1] + w[2], poly: Vec2[] = [], ends: Vec2[] = [];
  for (let i = 0; i < 4; i++) {
    const a = B[i]!, c = B[(i + 1) % 4]!, fa = f(a), fc = f(c);
    if (fa >= 0) poly.push(a);
    if (fa >= 0 !== fc >= 0) {
      const k = fa / (fa - fc), q: Vec2 = [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k];
      poly.push(q);
      ends.push(q);
    }
  }
  return { poly, ends };
}
const negate = (w: Weights): Weights => [-w[0], -w[1], -w[2]];

/* the lines on the plot: the single unit in the lab, the hidden units of a network after it */
const curNet = (): Net | null => C.net(S);
const units = (): Weights[] => curNet()?.h ?? [S.w];
const editable = (): boolean => !S.scene && S.phase === 'lab' && C.rule(S) === 0;
const spring = (): boolean => S.phase === 'spring';
function setLine(_i: number, w: Weights): void {
  S.w = w;
}
/* the winter: the unit last bought or rewired flashes in ink, fading over FRESH ms */
const FRESH = 1500;
let freshKey = '', freshT = -1e9;

/* line handles: per line, a centre handle that moves it and a rotate handle on one side of it */
let hcs: (Vec2 | null)[] = [], rks: number[] = [], sel = 0, handleKey = '';
let grab: { mode: 'move' | 'rot'; i: number; off: Vec2 } | null = null;
/** forget handle positions when the lines themselves change: new problem, new phase, jump, reset */
function resetHandles(): void {
  hcs = [];
  rks = [];
  sel = 0;
  grab = null;
}
const unitW = (w: Weights) => {
  const m = Math.hypot(w[0], w[1]) || 1;
  return { n: [w[0] / m, w[1] / m] as Vec2, b: w[2] / m, m };
};
const clampB = (v: number, l = 0.95): number => Math.max(-l, Math.min(l, v));
/** keeps line i's centre handle on the line and inside the plot; returns the rotate handle's position */
function syncHandle(i: number): { hc: Vec2; rp: Vec2; dir: Vec2 } {
  const { n, b } = unitW(units()[i]!), base = hcs[i] ?? [0, 0];
  const d = n[0] * base[0] + n[1] * base[1] + b;
  let p: Vec2 = [base[0] - d * n[0], base[1] - d * n[1]];
  if (Math.abs(p[0]) > 0.95 || Math.abs(p[1]) > 0.95) p = [-b * n[0], -b * n[1]];
  const h: Vec2 = (hcs[i] = [clampB(p[0]), clampB(p[1])]);
  const rk = (rks[i] ??= 1);
  const dir: Vec2 = [n[1], -n[0]], L = 0.42, r = (k: number): Vec2 => [h[0] + k * L * dir[0], h[1] + k * L * dir[1]];
  if (!grab || grab.mode !== 'rot' || grab.i !== i) {
    const q = r(rk);
    if (Math.abs(q[0]) > 1 || Math.abs(q[1]) > 1) rks[i] = -rk;
  }
  return { hc: h, rp: r(rks[i]!), dir };
}

/** shades the network's red and blue regions: one opaque pixel per cell on a small canvas,
    drawn scaled and smoothed at the lab's shading opacity, so the edges are soft and nothing overlaps */
const SHADE_N = 96, shade = document.createElement('canvas');
shade.width = shade.height = SHADE_N;
const sx = shade.getContext('2d')!;
function shadeNet(n: Net, g: Geo, red: string, blue: string): void {
  const step = 2 / SHADE_N;
  for (let r = 0; r < SHADE_N; r++) {
    const y = 1 - (r + 0.5) * step;
    for (let c = 0; c < SHADE_N; c++) {
      sx.fillStyle = C.netAt(n, -1 + (c + 0.5) * step, y) > 0 ? red : blue;
      sx.fillRect(c, r, 1, 1);
    }
  }
  const [x0, y0] = toPx(-1, 1, g), [x1, y1] = toPx(1, -1, g);
  cx.globalAlpha = 0.11;
  cx.imageSmoothingEnabled = true;
  cx.drawImage(shade, x0, y0, x1 - x0, y1 - y0);
  cx.globalAlpha = 1;
}

function draw(): void {
  if (!W) return;
  const g = geo(), R = col('--red'), Bl = col('--blue'), I = col('--ink'), Y = col('--yel'), Ln = col('--line'), M = col('--mute'), Sc = col('--scr');
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cx.clearRect(0, 0, W, H);
  const n = curNet();
  if (n) shadeNet(n, g, R, Bl);
  else {
    const fill = (poly: Vec2[], c: string) => {
      if (poly.length < 3) return;
      cx.beginPath();
      poly.forEach((p, i) => {
        const [a, b] = toPx(p[0], p[1], g);
        if (i) cx.lineTo(a, b);
        else cx.moveTo(a, b);
      });
      cx.closePath();
      cx.globalAlpha = 0.11;
      cx.fillStyle = c;
      cx.fill();
      cx.globalAlpha = 1;
    };
    fill(cut(S.w).poly, R);
    fill(cut(negate(S.w)).poly, Bl);
  }

  // grid
  cx.strokeStyle = Ln;
  cx.lineWidth = 1;
  for (const v of [-0.5, 0, 0.5]) {
    let [a, b] = toPx(v, -1, g), [c, d] = toPx(v, 1, g);
    cx.beginPath();
    cx.moveTo(a, b);
    cx.lineTo(c, d);
    [a, b] = toPx(-1, v, g);
    [c, d] = toPx(1, v, g);
    cx.moveTo(a, b);
    cx.lineTo(c, d);
    cx.stroke();
  }

  // samples: grey rings for hidden labels, red dots and blue squares, circled when wrong
  const now = performance.now();
  flash = flash.filter(f => now - f.t < 500);
  const hid = C.hiddenMode(S), seen = S.seen[S.ds] ?? {}, sp = spring() && C.isSpringId(S.ds);
  // the spring: training points filled, held-out test points hollow
  if (sp) {
    for (const p of C.TEST[S.ds as SpringId]) {
      const [a, b] = toPx(p.x, p.y, g);
      if (C.predict(S, p) !== p.t) {
        cx.beginPath();
        cx.arc(a, b, 9, 0, 7);
        cx.strokeStyle = I;
        cx.lineWidth = 1.5;
        cx.stroke();
      }
      cx.strokeStyle = p.t > 0 ? R : Bl;
      cx.lineWidth = 1.75;
      cx.beginPath();
      if (p.t > 0) cx.arc(a, b, 4.5, 0, 7);
      else cx.rect(a - 4, b - 4, 8, 8);
      cx.stroke();
    }
  }
  C.points(S).forEach((p, i) => {
    const [a, b] = toPx(p.x, p.y, g);
    if (!C.known(S, i)) {
      cx.beginPath();
      cx.arc(a, b, 4, 0, 7);
      cx.strokeStyle = M;
      cx.lineWidth = 1.5;
      cx.globalAlpha = 0.6;
      cx.stroke();
      cx.globalAlpha = 1;
      return;
    }
    const age = hid && S.ds === 'drift' ? (S.t - seen[i]!) / C.K.FADE : 0;
    cx.globalAlpha = 1 - 0.75 * Math.max(0, Math.min(1, age));
    if (C.predict(S, p) !== p.t) {
      cx.beginPath();
      cx.arc(a, b, 9, 0, 7);
      cx.strokeStyle = I;
      cx.lineWidth = 1.5;
      cx.stroke();
    }
    if (p.t > 0) {
      cx.beginPath();
      cx.arc(a, b, 4.5, 0, 7);
      cx.fillStyle = R;
      cx.fill();
    } else if (sp) {
      cx.fillStyle = Bl;
      cx.fillRect(a - 4, b - 4, 8, 8);
    } else {
      cx.strokeStyle = Bl;
      cx.lineWidth = 2;
      cx.strokeRect(a - 4, b - 4, 8, 8);
    }
    cx.globalAlpha = 1;
  });
  for (const f of flash) {
    const p = C.DATA[S.ds][f.i];
    if (!p) continue;
    const [a, b] = toPx(p.x, p.y, g), k = (now - f.t) / 500;
    cx.beginPath();
    cx.arc(a, b, 6 + k * 14, 0, 7);
    cx.strokeStyle = Y;
    cx.lineWidth = 3 * (1 - k);
    cx.stroke();
  }

  // the lines: the unit's line in the lab; each hidden unit's line after it, faint, with a tick on its
  // red side in the spring (in the winter the output decides which side each unit votes for)
  const fresh = n && !n.trained && n.last !== undefined ? Math.max(0, 1 - (now - freshT) / FRESH) : 0;
  units().forEach((w, i) => {
    const [e0, e1] = cut(w).ends;
    if (!e0 || !e1) return;
    const [a, b] = toPx(e0[0], e0[1], g), [c, d] = toPx(e1[0], e1[1], g);
    cx.beginPath();
    cx.moveTo(a, b);
    cx.lineTo(c, d);
    const hot = fresh > 0 && i === n!.last;
    cx.strokeStyle = !n ? I : hot ? I : M;
    cx.globalAlpha = hot ? 0.35 + 0.65 * fresh : n && !n.trained ? 0.55 : 1;
    cx.lineWidth = !n ? 3 : hot ? 1.5 + 1.5 * fresh : 1.5;
    cx.stroke();
    cx.globalAlpha = 1;
    if (n?.trained) {
      const { n: nn } = unitW(w), mx = (a + c) / 2, my = (b + d) / 2, L = 10;
      cx.beginPath();
      cx.moveTo(mx, my);
      cx.lineTo(mx + nn[0] * L, my - nn[1] * L);
      cx.strokeStyle = R;
      cx.lineWidth = 3;
      cx.stroke();
    }
  });

  // handles, while the lines are yours to move
  if (editable()) {
    units().forEach((_, i) => {
      const { hc: h, rp } = syncHandle(i), [hx, hy] = toPx(h[0], h[1], g), [rx, ry] = toPx(rp[0], rp[1], g);
      const held = grab?.i === i ? grab.mode : null;
      cx.beginPath();
      cx.arc(rx, ry, held === 'rot' ? 11 : 9, 0, 7);
      cx.fillStyle = Sc;
      cx.fill();
      cx.strokeStyle = Y;
      cx.lineWidth = 4;
      cx.stroke();
      cx.beginPath();
      cx.arc(hx, hy, held === 'move' ? 14 : 12, 0, 7);
      cx.fillStyle = Y;
      cx.fill();
      cx.strokeStyle = I;
      cx.lineWidth = 2.5;
      cx.stroke();
      cx.strokeStyle = I;
      cx.lineWidth = 2;
      cx.beginPath();
      cx.moveTo(hx - 5, hy);
      cx.lineTo(hx + 5, hy);
      cx.moveTo(hx, hy - 5);
      cx.lineTo(hx, hy + 5);
      cx.stroke();
    });
  }
}

/* input on the plot: grab a centre handle or a line to move it, a small handle to turn it, a grey point to probe it */
type Hit = { mode: 'move' | 'rot'; i: number } | { mode: 'probe'; i: number };
const ptr = (ev: PointerEvent): Vec2 => {
  const r = cv.getBoundingClientRect();
  return [ev.clientX - r.left, ev.clientY - r.top];
};
function hit(px: number, py: number): Hit | null {
  const g = geo();
  if (editable()) {
    const ls = units();
    // handles first, the last drawn (topmost) first
    for (let i = ls.length - 1; i >= 0; i--) {
      const { hc: h, rp } = syncHandle(i), [hx, hy] = toPx(h[0], h[1], g), [rx, ry] = toPx(rp[0], rp[1], g);
      if (Math.hypot(rx - px, ry - py) < 22) return { mode: 'rot', i };
      if (Math.hypot(hx - px, hy - py) < 24) return { mode: 'move', i };
    }
    const [x, y] = toData(px, py, g);
    if (Math.abs(x) <= 1 && Math.abs(y) <= 1) {
      let bi = -1, bd = 14;
      ls.forEach((w, i) => {
        const { n, b } = unitW(w), d = Math.abs(n[0] * x + n[1] * y + b) * g.sc;
        if (d < bd) { bd = d; bi = i; }
      });
      if (bi >= 0) return { mode: 'move', i: bi };
    }
  }
  if (C.hiddenMode(S)) {
    let bi = -1, bd = 14;
    C.DATA[S.ds].forEach((p, i) => {
      if (C.known(S, i)) return;
      const [a, b] = toPx(p.x, p.y, g), d = Math.hypot(a - px, b - py);
      if (d < bd) { bd = d; bi = i; }
    });
    if (bi >= 0) return { mode: 'probe', i: bi };
  }
  return null;
}
cv.addEventListener('pointerdown', ev => {
  const [px, py] = ptr(ev), h = hit(px, py);
  if (!h) return;
  ev.preventDefault();
  if (h.mode === 'probe') {
    if (C.probe(S, h.i)) flash.push({ i: h.i, t: performance.now() });
    else note(`Not enough signal to probe: a probe costs ${fmt(C.probeCost(S))}.`);
    return;
  }
  const [x, y] = toData(px, py, geo()), { hc: c } = syncHandle(h.i);
  grab = { mode: h.mode, i: h.i, off: [c[0] - x, c[1] - y] };
  sel = h.i;
  cv.setPointerCapture(ev.pointerId);
});
cv.addEventListener('pointermove', ev => {
  const [px, py] = ptr(ev);
  if (!grab) {
    const h = hit(px, py);
    cv.style.cursor = h ? (h.mode === 'probe' ? 'help' : h.mode === 'rot' ? 'alias' : 'grab') : 'default';
    return;
  }
  const w = units()[grab.i];
  if (!w) return;
  const [x, y] = toData(px, py, geo()), { n, m } = unitW(w);
  if (grab.mode === 'move') {
    const h: Vec2 = (hcs[grab.i] = [clampB(x + grab.off[0]), clampB(y + grab.off[1])]);
    setLine(grab.i, [n[0] * m, n[1] * m, -(n[0] * h[0] + n[1] * h[1]) * m]);
  } else {
    const h = hcs[grab.i] ?? syncHandle(grab.i).hc, rk = rks[grab.i] ?? 1;
    const v = [x - h[0], y - h[1]] as const, l = Math.hypot(v[0], v[1]);
    if (l < 0.04) return;
    const d = [(rk * v[0]) / l, (rk * v[1]) / l] as const, nn = [-d[1], d[0]] as const;
    setLine(grab.i, [nn[0] * m, nn[1] * m, -(nn[0] * h[0] + nn[1] * h[1]) * m]);
  }
});
const endDrag = () => { grab = null; };
cv.addEventListener('pointerup', endDrag);
cv.addEventListener('pointercancel', endDrag);
cv.addEventListener('lostpointercapture', endDrag);

/* chapter cards: the end of Act 1, backprop learning XOR, and the end of the spring */
type Card = 'act1' | 'thaw' | 'spring';
let card: Card | null = null;
function showCard(kind: Card): void {
  card = kind;
  const solved = C.LADDER.filter(k => S.solved[k]).length;
  if (kind === 'act1') {
    $('endh').textContent = 'Act 1 complete';
    $('endbody').innerHTML = '<p>The Navy demonstration is over, and so is the money. In 1969 Minsky and Papert’s Perceptrons showed what a single layer of units cannot do, and the funding went with it.</p><p>Next comes the winter: no machines, no signal, only what you can work out by hand.</p>';
    $('endstats').textContent = `${minutes(S.wallAt ?? S.t)} in the lab · ${solved} of ${C.LADDER.length} problems solved · ${S.reviews} of ${C.REVIEWS.length} Navy reviews passed · ${C.pressBought(S).length} press upgrades · ${fmt(S.total)} signal earned`;
    $('endok').textContent = 'Enter the AI Winter';
    $('endalt').textContent = 'Not yet';
    $('endalt').hidden = false;
  } else if (kind === 'thaw') {
    const n = C.net(S);
    $('endh').textContent = 'Backpropagation, 1986';
    $('endbody').innerHTML = `<p>The network found the XOR band by itself, in ${n?.epochs ?? 0} passes over the data. ${S.wunits.xor ? `XOR ended the winter with ${S.wunits.xor} random units; backprop needs ${n?.h.length ?? 2}, because it trains every one of them.` : 'Backprop trains every unit at once.'}</p><p>Act 2 starts here: you stop placing lines and start designing networks. Prove each one on points it has never seen.</p>`;
    $('endstats').textContent = `The winter: ${minutes(S.t - (S.winterAt ?? S.t))}`;
    $('endok').textContent = 'Start designing';
    $('endalt').hidden = true;
  } else {
    const lean = C.SPRING_LADDER.filter(k => (S.proved[k] ?? 99) <= C.SPRING[k].par).length;
    $('endh').textContent = 'The spring, 1986–1990';
    $('endbody').innerHTML = '<p>Five problems, each proved on points the network never saw. Backprop trains; you design. Industry is starting to call: the post office wants its zip codes read.</p><p>That chapter isn’t in this prototype yet. Keep playing to prove the problems with leaner networks: each unit saved pays.</p>';
    $('endstats').textContent = `The spring: ${minutes(S.t - (S.winterAt ?? S.t))} since the winter began · ${lean} of ${C.SPRING_LADDER.length} proved at par · ${fmt(C.citations(S))} Insight a second from citations`;
    $('endok').textContent = 'Keep playing';
    $('endalt').hidden = true;
  }
  $('end').hidden = false;
  $('endok').focus();
}
function closeCard(): void {
  card = null;
  $('end').hidden = true;
}
function enterWinter(): void {
  if (!C.enterWinter(S)) return;
  resetHandles();
  sig = psig = '';
  say('newsreel');
  say('enter');
}

/* panel rendering */
/** the open Navy review, and the Hype meter */
const pct = (a: number) => `${Math.round(a * 1000) / 10}%`;
const clockStr = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
function reviewText(i: number, target: number): string {
  const r = C.REVIEWS[i]!;
  return `Review ${i + 1} of ${C.REVIEWS.length}: hold ${pct(target)} on ${C.DS[r.ds].name}.`;
}
function renderReview(): void {
  const rv = S.review, lab = S.phase === 'lab';
  $('hypew').hidden = !(lab && (S.reviews > 0 || S.hype > 0));
  $('hype').textContent = fmt(S.hype);
  $('hypex').textContent = `×${C.hypeMult(S).toFixed(1)} signal${S.scene ? ' · falling' : ''}`;
  $('review').hidden = !rv || !lab || !!S.scene;
  if (!rv || $('review').hidden) return;
  const r = C.REVIEWS[rv.i]!, on = S.ds === r.ds;
  $('rvtext').textContent = reviewText(rv.i, rv.target);
  $('rvlab').textContent = on ? `Held at ${pct(rv.target)} or better` : `Paused: switch to ${C.DS[r.ds].name}`;
  $('rvheld').textContent = `${Math.floor(rv.held)} / ${Math.ceil(rv.need)} s`;
  $('rvbar').style.width = Math.min(100, (rv.held / rv.need) * 100) + '%';
  $('rvdue').textContent = `Due in ${clockStr(Math.max(0, r.time - rv.t))} · pays ${fmt(C.reviewPay(S, r))} and +${r.hype} Hype`;
  $('rvgo').hidden = on;
  $('rvgo').textContent = `Go to ${C.DS[r.ds].name}`;
}

/* the learning-rate dial: the slider is log10 of the rate; the error curve samples the rule's
   squared error every quarter second of game time */
const errs: number[] = [];
let errT = 0;
const etaFmt = (e: number) => (e >= 0.1 ? e.toFixed(2) : e >= 0.01 ? e.toFixed(3) : e.toPrecision(2));
function drawErr(): void {
  const c = $<HTMLCanvasElement>('errcv'), w = c.clientWidth, h = c.clientHeight;
  if (!w) return;
  if (c.width !== w * dpr) { c.width = w * dpr; c.height = h * dpr; }
  const g = c.getContext('2d')!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  /* log scales. Widrow–Hoff's squared error, 0.1 to 100: a settled rule sits low, a runaway one
     hits the top. Backprop's loss, 0.003 to 3, with a guide at a coin toss's loss (ln 2). */
  const [lo, hi, guide] = spring() ? [-2.5, 0.5, Math.LN2] : [-1, 2, 1];
  const y = (e: number) => h - 3 - ((Math.min(hi, Math.max(lo, Math.log10(Math.max(1e-9, e)))) - lo) / (hi - lo)) * (h - 6);
  g.strokeStyle = col('--line');
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(0, y(guide));
  g.lineTo(w, y(guide));
  g.stroke();
  g.strokeStyle = col('--ink');
  g.lineWidth = 2;
  g.beginPath();
  let pen = false;
  errs.forEach((e, i) => {
    const x = (i / 119) * w;
    if (!Number.isFinite(e)) pen = false;
    else if (pen) g.lineTo(x, y(e));
    else {
      g.moveTo(x, y(e));
      pen = true;
    }
  });
  g.stroke();
}

/** the network diagram in the panel: inputs, hidden layers, output; each connection red for a
    positive weight and blue for a negative one, thicker the larger it is */
function renderNet(n: Net): void {
  const layers = [2, n.h.length, ...(n.h2 ? [n.h2.length] : []), 1];
  const xs = layers.length === 3 ? [28, 160, 322] : [28, 120, 220, 322];
  const ys = (k: number) => {
    const gap = Math.min(30, 104 / k);
    return Array.from({ length: k }, (_, i) => 60 + (i - (k - 1) / 2) * gap);
  };
  const pos = layers.map((k, l) => ys(k).map(y => [xs[l]!, y] as const));
  const ws: number[][][] = [n.h.map(w => [w[0], w[1]]), ...(n.h2 ? [n.h2.map(w => w.slice(0, -1))] : []), [n.o.slice(0, -1)]];
  let lines = '';
  ws.forEach((W, l) => W.forEach((row, j) => row.forEach((v, i) => {
    const [x1, y1] = pos[l]![i]!, [x2, y2] = pos[l + 1]![j]!;
    lines += `<line x1="${x1}" y1="${y1.toFixed(1)}" x2="${x2}" y2="${y2.toFixed(1)}" stroke="var(--${v >= 0 ? 'red' : 'blue'})" stroke-width="${Math.max(0.5, Math.min(5, Math.abs(v) * 1.2)).toFixed(2)}" stroke-opacity=".7"/>`;
  })));
  let dots = '';
  pos.forEach((col, l) => {
    const r = l === 0 || l === pos.length - 1 ? 14 : Math.max(3, Math.min(10, 40 / col.length));
    for (const [x, y] of col) dots += `<circle cx="${x}" cy="${y.toFixed(1)}" r="${r}" fill="var(--scr)" stroke="var(--ink)" stroke-width="2"/>`;
  });
  const lab = `<text x="28" y="${(pos[0]![0]![1] + 5).toFixed(1)}" text-anchor="middle">x₁</text><text x="28" y="${(pos[0]![1]![1] + 5).toFixed(1)}" text-anchor="middle">x₂</text>`;
  $('netsvg').innerHTML = lines + dots + lab;
}

/** the postdoc card's line on who is ready to graduate */
function gradNote(): string {
  const n = C.graduates(S), w = C.nextGraduate(S);
  const ready = `${n} ${n === 1 ? 'student is' : 'students are'} ready to graduate`;
  return w === null ? `${ready}.` : `${ready}; the next in ${Math.ceil(w)} s.`;
}
function renderUps(): void {
  const ups = C.UP.filter(u => C.visible(S, u));
  $('ups').innerHTML = ups.map(u => {
    const c = C.cost(S, u), ok = C.funds(S, u) >= c, lv = u.once ? '' : ` <span class="lv">${C.level(S, u)}</span>`;
    const price = !c ? 'Free' : u.cur === 'insight' ? `${fmt(c)} Insight` : u.cur === 'grads' ? `${c} student${c > 1 ? 's' : ''}` : fmt(c);
    return `<button class="up${u.once ? ' key' : ''}" data-u="${u.id}" aria-disabled="${!ok || !!S.scene}"><b>${u.name}${lv}</b><small>${u.desc}${u.cur === 'grads' ? ` ${gradNote()}` : ''}</small><span class="c">${price}</span></button>`;
  }).join('') +
    (S.scene ? '<p class="lockmsg">Everything is frozen while the Navy watches.</p>'
      : spring() && !ups.length ? '<p class="lockmsg">Nothing to buy yet: prove a problem to publish it.</p>' : '');
  document.querySelector('main')!.classList.toggle('locked', !!S.scene);
  $('ins').hidden = !(S.wall && S.phase === 'lab');
}
const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };
function renderLog(): void {
  $('log').innerHTML = S.log.slice(0, 12).map(t => `<li>${t.replace(/[&<>]/g, c => ESC[c]!)}</li>`).join('');
}
const dsName = (d: DatasetId) => C.DS[d].name;
function renderDs(): void {
  // shown when there is a choice, or a way back to where you earn from a review's dataset
  const L = C.chips(S), lab = S.phase === 'lab';
  // labelled like the Rule and Output groups: datasets in the lab, problems in the winter and spring
  $('dss').innerHTML = L.length > 1 || (L.length && !L.includes(S.ds))
    ? `<span>${lab ? 'Dataset' : 'Problem'}</span>` + L.map(d => `<button class="chip" data-d="${d}" aria-pressed="${S.ds === d}">${dsName(d)}${lab ? ` ×${C.DS[d].val}` : ''}${C.done(S, d) ? ' ✓' : ''}</button>`).join('')
    : '';
}
const HINT = {
  lab: 'You are the learning rule. Drag the big handle or the line to move it, and the small handle to turn it. Red dots belong in the red zone, blue squares in the blue; circled points are wrong. Correct samples earn signal, mistakes cost 1.5 times as much, and photocells fire blind.',
  winter: 'Nobody can train a hidden layer, so it is wired at random: each faint line is a unit nobody chose, and only the output learns, by Widrow–Hoff, how much to trust each. Buy random units until the network can do the problem. Correct samples earn Insight and mistakes cost 1.5 times as much; the mainframe fires blind, half a sample a second for every unit you have wired.',
  spring: 'Backprop trains the network; you design it. Each faint line is a first-layer unit, and the shaded region is the whole network’s answer. Filled points are for training, hollow ones for testing.',
};
const pct0 = (a: number) => `${Math.round(a * 100)}%`;
/** the spring's goal line: what proving takes, and what the current design would pay */
function springGoal(d: SpringId, n: Net): string {
  const P = C.SPRING[d], u = C.units(n), was = S.proved[d], x = (k: number) => `×${(C.K.PROOF_X * C.elegance(d, k)).toFixed(2)}`;
  if (!S.thawed) return 'Backprop is learning XOR.';
  if (was === undefined) return `Prove it: hold ${pct0(P.target)} on the test points for ${C.K.ROUNDS} checks in a row. With ${u} unit${u === 1 ? '' : 's'} (par ${P.par}), the proof multiplies citations ${x(u)}.`;
  if (u < was) return `Proved with ${was} units: citations ${x(was)}. Prove it with ${u} for ${x(u)}.`;
  return `Proved with ${was} unit${was === 1 ? '' : 's'}: citations ${x(was)}.${was > P.par ? ' A leaner network multiplies more.' : ' At par.'}`;
}
function frame(): void {
  const r = C.rule(S), hid = C.hiddenMode(S), rv = hid ? C.revealed(S) : null, a = rv ? rv.acc : C.accuracy(S);
  const lab = S.phase === 'lab', n = curNet(), sc = S.scene;
  document.documentElement.dataset.phase = S.phase;

  // the money: signal in the lab, Insight after
  $('siglab').textContent = lab ? 'Signal' : 'Insight';
  $('sig').textContent = fmt(lab ? S.signal : S.insight);
  const rt = $('rate');
  if (lab || S.phase === 'winter') {
    // samples fired blind: photocells in the lab, the mainframe (and Werbos's student) in the winter
    const ps = (C.rate(S) + C.hands(S)) * (a - C.K.LOSS * (1 - a)) * C.value(S);
    const ug = S.lv.ug, from = lab ? 'photocells' : `the mainframe${S.has.r_werbos ? ', a graduate student' : ''}${ug ? ` and ${ug} undergraduate${ug === 1 ? '' : 's'}` : ''}`;
    rt.textContent = `${ps < 0 ? '−' : ''}${fmt(Math.abs(ps))} per second from ${from}`;
    rt.classList.toggle('neg', ps < 0);
  } else {
    const ct = C.citations(S);
    rt.textContent = ct ? `${fmt(ct)} per second from citations` : 'Earned by proving problems';
    rt.classList.remove('neg');
  }

  const wn = $('warn');
  const fb = $<HTMLButtonElement>('fire');
  fb.disabled = !!sc;
  // in the spring the Fire button becomes the Train switch
  const fk = spring() ? (S.train ? 'pause' : 'train') : 'fire';
  if (fb.dataset.k !== fk) {
    fb.dataset.k = fk;
    fb.innerHTML = fk === 'pause' ? 'Pause<small>training</small>' : fk === 'train' ? 'Train<small>backprop</small>' : 'Fire<small>one sample</small>';
    fb.setAttribute('aria-pressed', String(fk === 'pause'));
  }
  $('sig').classList.toggle('drain', !!sc);
  if (sc) {
    wn.hidden = false;
    wn.classList.add('scene');
    wn.textContent = `Navy demonstration · public confidence falling · ${Math.ceil(sc.len - sc.t)} s`;
  } else {
    wn.classList.remove('scene');
    wn.textContent = `Below break-even (60%): every sample now costs ${lab ? 'signal' : 'Insight'}.`;
    wn.hidden = !(a < C.K.EVEN) || (!!rv && rv.n < 6) || S.phase === 'spring';
  }
  $('acc').textContent = rv && !rv.n ? '?' : Math.round(a * 100) + '%';
  $('accbar').style.width = a * 100 + '%';
  const cap = $('cap'), D = C.DS[S.ds], need = C.streakNeed(S), mg = C.margin(S);
  const lad = lab ? C.LADDER.includes(S.ds) : S.phase === 'winter';
  if (S.ds === 'xor' && lab) {
    cap.style.display = 'block';
    cap.style.left = 'calc(75% - 2px)';
    cap.style.background = 'var(--red)';
  } else cap.style.display = 'none';
  $('acclab').textContent = rv ? `Accuracy on the ${rv.n} labels you have seen`
    : S.phase === 'winter' ? 'Accuracy · random units, weighed by the output'
    : S.phase === 'spring' ? `Training accuracy · ${n?.epochs ?? 0} passes over ${C.points(S).length} points${n && C.holding(S, n) ? ' · stopped early' : ''}`
    : r === 3 ? `Accuracy · Widrow–Hoff, learning rate ${etaFmt(S.eta)}`
    : S.ds === 'xor' ? 'Accuracy · a line tops out at 75%'
    : mg && mg.ratio > 0 ? `Accuracy · margin ${Math.round(mg.ratio * 100)}% of best, ×${mg.mult.toFixed(2)}`
    : lad ? 'Accuracy · 100% unlocks the margin bonus'
    : 'Accuracy · 60% breaks even';
  $('you').textContent = lab ? (r === 0 ? HINT.lab : '') : HINT[S.phase];
  $('brief').textContent = S.phase === 'winter' && C.isWinterId(S.ds) ? C.WINTER[S.ds].brief : spring() ? (C.isSpringId(S.ds) ? C.SPRING[S.ds].brief : '') : D.brief;
  $('goal').textContent = spring() ? (n && C.isSpringId(S.ds) ? springGoal(S.ds, n) : '')
    : !lad ? ''
    : S.solved[S.ds] ? (lab ? BEST_HINT(mg) : 'Solved.')
    : S.phase === 'winter' ? `Solve: build a streak of ${need} with your own Fire: each correct sample adds one, each mistake takes one off.`
    : `Solve: fire ${need} correct samples in a row yourself.${hid ? ` Grey points are unlabelled: Fire reveals a random one, or click one to probe it for ${fmt(C.probeCost(S))} signal.` : ''}`;
  // the spring: test accuracy against the target, and the proof's checks in a row
  const sp = spring() && C.isSpringId(S.ds);
  $('testw').hidden = !sp;
  if (sp) {
    const te = C.testAccuracy(S), tg = C.SPRING[S.ds as SpringId].target;
    $('testacc').textContent = pct0(te);
    $('testbar').style.width = te * 100 + '%';
    $('tcap').style.left = `calc(${tg * 100}% - 1px)`;
    $('testlab').textContent = `Test accuracy · the hollow points · target ${pct0(tg)}`;
  }
  const proving = sp && C.provable(S) && S.thawed;
  const showStk = (!!need && !S.solved[S.ds]) || proving;
  $('stkw').hidden = !showStk;
  if (showStk) {
    const k = proving ? n?.rounds ?? 0 : Math.min(S.streak, need), of = proving ? C.K.ROUNDS : need;
    $('stklab').textContent = proving ? `Proof · test checks in a row, every ${C.K.EVAL} s` : 'Your streak';
    $('stk').textContent = `${k} / ${of}`;
    $('stkbar').style.width = (k / of) * 100 + '%';
  }
  $('era').textContent = S.phase === 'winter' ? 'The AI Winter · 1969–1986'
    : S.phase === 'spring' ? 'Act 2 · The spring, 1986–1990'
    : C.act(S) ? 'Act 1 · The perceptron, 1958' : 'Act 0 · Threshold logic, 1943';
  $('dsname').textContent = S.scene ? 'XOR · Navy demonstration'
    : n?.h2 ? `${D.name} · ${n.h.length} + ${n.h2.length} hidden units`
    : n ? `${D.name} · ${n.h.length} ${n.trained ? 'hidden' : 'random'} unit${n.h.length === 1 ? '' : 's'}` : D.name;
  const ed = editable() && r === 0;
  $('flip').hidden = !ed;
  $('reset').hidden = !ed;
  const two = lab && !!S.has.lms && !sc;
  $('rules').hidden = !two;
  if (two) document.querySelectorAll<HTMLElement>('[data-r]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.r === 'lms') === S.lms)));
  // the design controls, in the spring
  $('design').hidden = !sp;
  if (sp && n) {
    $('l1n').textContent = String(n.h.length);
    $('l2w').hidden = !S.has.r_deep;
    $('l2n').textContent = String(n.h2?.length ?? 0);
  }
  // the learning-rate dial: Widrow–Hoff's in Act 1, backprop's in the spring
  $('dial').hidden = !((two && S.lms) || sp);
  if (!$('dial').hidden) {
    const sl = $<HTMLInputElement>('eta'), k = spring() ? 'lr' : 'eta';
    if (sl.dataset.k !== k) {
      sl.dataset.k = k;
      [sl.min, sl.max] = spring() ? [String(Math.log10(C.K.LR_MIN)), String(Math.log10(C.K.LR_MAX))] : ['-3.5', '0.48'];
      $('errlab').textContent = spring() ? 'Training loss, last 30 s · too high and it thrashes, too low and it crawls' : 'Squared error, last 30 s · too high and it swings, too low and it crawls';
      errs.length = 0;
    }
    const v = spring() ? (n ? C.lrOf(n) : C.K.LR) : S.eta;
    $('etav').textContent = etaFmt(v);
    // the graduate students' advice: the band of rates they have not ruled out, on the slider's scale
    const students = spring() && S.lv.gs > 0 && !!n;
    $('lrhint').hidden = !students;
    if (students && n) {
      const h = C.lrHint(n), lo = Math.log10(C.K.LR_MIN), span = Math.log10(C.K.LR_MAX) - lo;
      const at = (r: number) => ((Math.log10(r) - lo) / span) * 100;
      $('lrband').style.left = h ? at(h.lo) + '%' : '0';
      $('lrband').style.width = h ? at(h.hi) - at(h.lo) + '%' : '0';
      const who = S.lv.gs === 1 ? 'Your graduate student' : `Your ${S.lv.gs} graduate students`;
      $('lrhtxt').textContent = h ? `${who}: not below ${etaFmt(h.lo)}, not above ${etaFmt(h.hi)}. Best in their sweep: ${etaFmt(h.best)}.`
        : `${who} ${S.lv.gs === 1 ? 'is' : 'are'} sweeping the learning rate on this design: ${n.swept?.length ?? 0} of ${C.SWEEP_LRS.length} rates tried.`;
    }
    if (document.activeElement !== sl) sl.value = String(Math.log10(v));
    drawErr();
  }
  renderReview();

  // the panel shows the whole network after the lab, else the threshold unit with the line you last touched
  // SVG elements have no hidden property, only the attribute
  $('netsvg').toggleAttribute('hidden', !n);
  $('unitsvg').toggleAttribute('hidden', !!n);
  if (n && now() - netT > 150) {
    netT = now();
    renderNet(n);
  }
  // a winter unit just bought or rewired flashes on the plot
  const fresh = n && !n.trained ? `${S.ds}:${n.edits ?? 0}` : '';
  if (fresh !== freshKey) {
    if (freshKey.split(':')[0] === S.ds && n?.edits) freshT = performance.now();
    freshKey = fresh;
  }
  const w = units()[Math.min(sel, units().length - 1)] ?? S.w;
  $('t1').textContent = 'w₁ ' + w[0].toFixed(2);
  $('t2').textContent = 'w₂ ' + w[1].toFixed(2);
  $('tb').textContent = 'bias ' + w[2].toFixed(2);
  const cw = (v: number) => Math.max(1.5, Math.min(10, Math.abs(v) * 6));
  for (const [id, i] of [['c1', 0], ['c2', 1]] as const) {
    const l = $(id);
    l.setAttribute('stroke-width', String(cw(w[i])));
    l.setAttribute('stroke', w[i] >= 0 ? 'var(--red)' : 'var(--blue)');
  }
  const lp = C.DATA[S.ds][S.last];
  $('lamp').setAttribute('fill', lp ? (C.predict(S, lp) > 0 ? 'var(--red)' : 'var(--blue)') : 'var(--line)');

  const ns = C.UP.map(u => (C.visible(S, u) ? u.id + (C.funds(S, u) >= C.cost(S, u)) + (u.once ? '' : C.level(S, u)) : '')).join() + S.ds + S.phase + !!S.scene + S.wall + Math.floor(S.hype) + (C.UP.some(u => u.cur === 'grads' && C.visible(S, u)) ? gradNote() : '');
  if (ns !== sig) { sig = ns; renderUps(); }
  const ds = S.ds + S.phase + JSON.stringify(S.has) + JSON.stringify(S.solved) + JSON.stringify(S.proved) + !!S.scene;
  if (ds !== psig) { psig = ds; renderDs(); }
  const hk = S.ds + S.phase;
  if (hk !== handleKey) { handleKey = hk; resetHandles(); }
  draw();
}

/* loop */
const awayNote = (sec: number, g: number) => spring()
  ? `Away ${Math.round(sec / 60)} min: citations earned ${fmt(g)} Insight (no training while away).`
  : S.phase === 'winter' ? `Away ${Math.round(sec / 60)} min: the mainframe earned ${fmt(g)} Insight (no rewiring while away).`
  : `Away ${Math.round(sec / 60)} min: photocells earned ${fmt(g)} signal (no learning while away).`;
function loop(now: number): void {
  let real = (now - last) / 1000;
  last = now;
  if (real > 3) {
    const g = C.offline(S, Math.min(real, 8 * 3600));
    if (g > 0) note(awayNote(real, g));
    real = 0;
  }
  const dt = Math.min(real, 0.25) * speed, before = S.last, cur = S.ds, rv = S.review;
  errT += dt;
  while (errT >= 0.25) {
    errT -= 0.25;
    errs.push(spring() ? (curNet()?.loss ?? NaN) : S.err);
    if (errs.length > 120) errs.shift();
  }
  for (const k of C.tick(S, dt, rnd)) {
    if (k.startsWith('beat:')) say('b_' + k.slice(5));
    else if (k === 'opened') {
      if (S.reviews === 0) say('rv_open');
      note(`${reviewText(S.review!.i, S.review!.target)} You have ${clockStr(C.REVIEWS[S.review!.i]!.time)}.`);
    } else if (k === 'passed') {
      const i = rv?.i ?? S.reviews - 1;
      note(`Review ${i + 1} passed: the Navy pays and Hype rises to ${fmt(S.hype)}.`);
      if (i === 0) say('rv_first');
      if (i === 4) say('rv_dial');
      psig = sig = '';
    } else if (k === 'missed') note(`Review ${(S.review?.i ?? 0) + 1} missed the deadline. Hype falls to ${fmt(S.hype)}; the Navy will look again.`);
    else if (k === 'solved') {
      say(solvedKey(cur));
      psig = sig = '';
    } else if (k === 'wall') {
      say('wall');
      showCard('act1');
    } else if (k === 'thaw') {
      note(`Backprop learned XOR in ${S.nets.xor?.epochs ?? 0} passes over the data, with ${S.nets.xor?.h.length ?? 2} units it trained itself.${S.wunits.xor ? ` The winter used ${S.wunits.xor} random ones.` : ''}`);
      say('newsreel2');
      say('spring');
      showCard('thaw');
    } else if (k === 'proved') {
      const u = S.proved[cur as SpringId]!;
      say('pv_' + cur, `${C.DS[cur].name} proved with ${u} unit${u === 1 ? '' : 's'}: citations ×${(C.K.PROOF_X * C.elegance(cur as SpringId, u)).toFixed(2)}.`);
      psig = sig = '';
      if (cur === 'checker') showCard('spring');
    } else if (k === 'leaner') note(`${C.DS[cur].name} proved again with ${S.proved[cur as SpringId]} units: citations ×${(C.K.PROOF_X * C.elegance(cur as SpringId, S.proved[cur as SpringId]!)).toFixed(2)} from it now.`);
  }
  if (S.last !== before && C.rate(S) < 12) flash.push({ i: S.last, t: now });
  frame();
  requestAnimationFrame(loop);
}

/* input */
const closestData = (e: Event, attr: string): string | undefined =>
  (e.target as Element).closest<HTMLElement>(`[data-${attr}]`)?.dataset[attr];
$('fire').addEventListener('click', () => {
  if (spring()) return C.setTrain(S, !S.train);
  if (S.scene) return;
  const cur = S.ds;
  C.fire(S, 1, rnd, true);
  flash.push({ i: S.last, t: performance.now() });
  if (C.checkSolve(S)) {
    say(solvedKey(cur));
    psig = sig = '';
  }
});
document.addEventListener('keydown', e => {
  if (e.code === 'Space' && e.target === document.body && !card) {
    e.preventDefault();
    $('fire').click();
  }
  if (e.key === 'Escape' && card === 'act1') closeCard();
});
$('flip').addEventListener('click', () => {
  if (S.phase === 'lab') S.w = negate(S.w);
});
$('reset').addEventListener('click', () => {
  if (S.phase === 'lab') S.w = [1, 0.3, 0];
  resetHandles();
});
$('rules').addEventListener('click', e => {
  const r = closestData(e, 'r');
  if (r) C.setRule(S, r === 'lms');
});
$('eta').addEventListener('input', e => {
  const v = 10 ** Number((e.target as HTMLInputElement).value);
  if (spring()) C.setLr(S, v);
  else C.setEta(S, v);
});
$('design').addEventListener('click', e => {
  const b = (e.target as Element).closest<HTMLElement>('[data-step]'), n = curNet();
  if (b && n) {
    const l = b.dataset.l === '2' ? 2 : 1;
    C.setUnits(S, l, (l === 1 ? n.h.length : n.h2?.length ?? 0) + Number(b.dataset.step));
  }
});
$('neww').addEventListener('click', () => C.newWeights(S));

$('rvgo').addEventListener('click', () => {
  if (S.review) C.choose(S, C.REVIEWS[S.review.i]!.ds);
  psig = '';
});
$('ups').addEventListener('click', e => {
  const id = closestData(e, 'u') as UpgradeId | undefined;
  if (id && C.buy(S, id)) {
    // a repeatable speaks once, on its first level: students are hired by the dozen
    if (MSG[id] && !(id in S.lv && S.lv[id as keyof State['lv']] > 1)) say(id);
    psig = '';
  }
});
$('winter').addEventListener('click', enterWinter);
$('endok').addEventListener('click', () => {
  const was = card;
  closeCard();
  if (was === 'act1') enterWinter();
});
$('endalt').addEventListener('click', closeCard);
$('dss').addEventListener('click', e => {
  const d = closestData(e, 'd') as DatasetId | undefined;
  if (d) {
    C.choose(S, d);
    psig = '';
  }
});
const speeds = document.querySelectorAll<HTMLElement>('[data-sp]');
speeds.forEach(b => b.addEventListener('click', () => {
  speed = Number(b.dataset.sp);
  speeds.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
}));
$('wipe').addEventListener('click', () => {
  store.del();
  S = C.fresh();
  closeCard();
  resetHandles();
  say('start');
  sig = psig = '';
});
/* playtest jumps: the states are built in playtest.ts */
const jumpSel = $<HTMLSelectElement>('jump');
jumpSel.addEventListener('change', () => {
  if (jumpSel.value) {
    S = jumpState(jumpSel.value as Stage, S);
    closeCard();
    resetHandles();
    sig = psig = '';
    say('jump', `Playtest jump: ${jumpSel.selectedOptions[0]!.textContent}.`);
  }
  jumpSel.value = '';
});
$('addsig').addEventListener('click', () => { S.signal = Math.max(S.signal * 10, 1000); sig = ''; });
$('addins').addEventListener('click', () => { S.insight = Math.max(S.insight * 10, 100); sig = ''; });
$('addhype').addEventListener('click', () => { if (S.phase === 'lab' && !S.scene) S.hype += 5; sig = ''; });
const save = () => {
  S.saved = Date.now();
  if (store.set(S)) $('saved').textContent = 'Saved in this browser';
};
setInterval(save, 5000);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

const isSave = (d: unknown): d is Partial<State> & { v: number } =>
  typeof d === 'object' && d !== null && typeof (d as { v?: unknown }).v === 'number' && (d as { v: number }).v !== 0;
function start(data: unknown): void {
  const d = isSave(data) ? data : store.get();
  S = isSave(d) && d.v === 13 ? Object.assign(C.fresh(), d) : C.fresh();
  if (!S.log.length) say('start');
  renderLog();
  if (S.saved) {
    const sec = Math.min((Date.now() - S.saved) / 1000, 8 * 3600);
    if (sec > 30) {
      const g = C.offline(S, sec);
      if (g > 0) note(awayNote(sec, g));
    }
  }
  size();
  requestAnimationFrame(t => {
    last = t;
    loop(t);
  });
}

/* playtest and test handle: the rules and the live state, for DevTools and the Playwright checks */
window.gradient = {
  core: C,
  get state() { return S; },
  set state(v) { S = v; resetHandles(); sig = psig = ''; },
};
window.claude?.hot?.snapshot?.(() => S);
if (window.claude?.hot?.ready) window.claude.hot.ready(start);
else start(window.claude?.hot?.data ?? {});
