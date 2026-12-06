/* Gradient page: canvas drawing, pointer input, panel rendering, the frame loop and saving.
   All game rules live in core.ts. */
import * as C from './core.ts';
import type { DatasetId, PerkId, State, UpgradeId, Vec2, Weights } from './core.ts';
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
  ptron: '1958. Rosenblatt’s perceptron updates only when it is wrong, and is guaranteed to find a dividing line if one exists. Act 1 begins.',
  noisy: 'Real data overlaps. No line here is mistake-free, and every mistake costs.',
  xor: 'The Navy demonstration. Rosenblatt’s perceptron is asked to learn XOR in front of the people who pay for it. There is nothing to do but watch.',
  beat1: 'The line swings from corner to corner. Every correction breaks something that was right a moment ago.',
  beat2: 'The newspapers that said this machine would one day walk, talk and see now ask why it cannot learn four corners.',
  beat3: '1969. Minsky and Papert’s book Perceptrons proves it: no single-layer network can compute XOR. Funding committees read it closely.',
  wall: 'Signal is gone, and confidence with it. The AI Winter is coming. Enter it now, or go back to earlier datasets and earn more first: Insight depends on everything you earned this run.',
  winter: 'The lab closes for the winter. The machines are gone; what you learned stays.',
  jump: '',
  hidden: 'A hidden layer. XOR is solvable now, if anyone can work out how to train it.',
};

let S: State;
const rnd = C.rng((Date.now() % 100000) + 7);
let speed = 1;
/** render keys: the panel and the dataset chips re-render only when these change */
let sig = '', psig = '';
let last = performance.now();
let flash: { i: number; t: number }[] = [];

const BEST_HINT = (mg: ReturnType<typeof C.margin>): string =>
  !mg ? 'Solved.' : mg.ratio > 0.97 ? 'Solved, with the widest possible margin.' : 'Solved. Centre the line in the gap to widen the margin.';
const say = (k: string, extra?: string): void => {
  S.log.unshift((extra ? extra + ' ' : '') + MSG[k]);
  S.log.length = Math.min(S.log.length, 30);
  renderLog();
};
const fmt = (n: number): string => {
  if (n < 1000) return n < 10 && n % 1 ? n.toFixed(1) : String(Math.floor(n));
  const u = ['K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx'];
  let i = -1;
  while (n >= 1000 && i < u.length - 1) { n /= 1000; i++; }
  return (n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : Math.floor(n)) + u[i]!;
};

const SAVE_KEY = 'gradient-proto-v5';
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

/* line handles: a centre handle that moves the line and a rotate handle on one side of it */
let hc: Vec2 | null = null, rk = 1;
let grab: { mode: 'move' | 'rot'; off: Vec2 } | null = null;
const unitW = (w: Weights) => {
  const m = Math.hypot(w[0], w[1]) || 1;
  return { n: [w[0] / m, w[1] / m] as Vec2, b: w[2] / m, m };
};
const clampB = (v: number, l = 0.95): number => Math.max(-l, Math.min(l, v));
/** keeps the centre handle on the line and inside the plot; returns the rotate handle's position */
function syncHandle(): { hc: Vec2; rp: Vec2; dir: Vec2 } {
  const { n, b } = unitW(S.w), base = hc ?? [0, 0];
  const d = n[0] * base[0] + n[1] * base[1] + b;
  let p: Vec2 = [base[0] - d * n[0], base[1] - d * n[1]];
  if (Math.abs(p[0]) > 0.95 || Math.abs(p[1]) > 0.95) p = [-b * n[0], -b * n[1]];
  const h: Vec2 = (hc = [clampB(p[0]), clampB(p[1])]);
  const dir: Vec2 = [n[1], -n[0]], L = 0.42, r = (k: number): Vec2 => [h[0] + k * L * dir[0], h[1] + k * L * dir[1]];
  if (!grab || grab.mode !== 'rot') {
    const q = r(rk);
    if (Math.abs(q[0]) > 1 || Math.abs(q[1]) > 1) rk = -rk;
  }
  return { hc: h, rp: r(rk), dir };
}

function draw(): void {
  if (!W) return;
  const g = geo(), R = col('--red'), Bl = col('--blue'), I = col('--ink'), Y = col('--yel'), Ln = col('--line'), M = col('--mute'), Sc = col('--scr');
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cx.clearRect(0, 0, W, H);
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
  const pos = cut(S.w), neg = cut(negate(S.w));
  fill(pos.poly, R);
  fill(neg.poly, Bl);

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
  const hid = C.hiddenMode(S), seen = S.seen[S.ds] ?? {};
  C.DATA[S.ds].forEach((p, i) => {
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
    if (C.out(S.w, p) !== p.t) {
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

  // the line
  const [e0, e1] = pos.ends;
  if (e0 && e1) {
    const [a, b] = toPx(e0[0], e0[1], g), [c, d] = toPx(e1[0], e1[1], g);
    cx.beginPath();
    cx.moveTo(a, b);
    cx.lineTo(c, d);
    cx.strokeStyle = I;
    cx.lineWidth = 3;
    cx.stroke();
  }

  // handles, while you are the learning rule
  if (C.rule(S) === 0) {
    const { hc: h, rp } = syncHandle(), [hx, hy] = toPx(h[0], h[1], g), [rx, ry] = toPx(rp[0], rp[1], g);
    cx.beginPath();
    cx.arc(rx, ry, grab?.mode === 'rot' ? 11 : 9, 0, 7);
    cx.fillStyle = Sc;
    cx.fill();
    cx.strokeStyle = Y;
    cx.lineWidth = 4;
    cx.stroke();
    cx.beginPath();
    cx.arc(hx, hy, grab?.mode === 'move' ? 14 : 12, 0, 7);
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
  }
}

/* input on the plot: grab the centre handle or the line to move it, the small handle to turn it, a grey point to probe it */
type Hit = { mode: 'move' | 'rot' } | { mode: 'probe'; i: number };
const ptr = (ev: PointerEvent): Vec2 => {
  const r = cv.getBoundingClientRect();
  return [ev.clientX - r.left, ev.clientY - r.top];
};
function hit(px: number, py: number): Hit | null {
  const g = geo();
  if (C.rule(S) === 0 && !S.scene) {
    const { hc: h, rp } = syncHandle(), [hx, hy] = toPx(h[0], h[1], g), [rx, ry] = toPx(rp[0], rp[1], g);
    if (Math.hypot(rx - px, ry - py) < 22) return { mode: 'rot' };
    if (Math.hypot(hx - px, hy - py) < 24) return { mode: 'move' };
    const { n, b } = unitW(S.w), [x, y] = toData(px, py, g);
    if (Math.abs(x) <= 1 && Math.abs(y) <= 1 && Math.abs(n[0] * x + n[1] * y + b) * g.sc < 14) return { mode: 'move' };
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
    else {
      S.log.unshift(`Not enough signal to probe: a probe costs ${C.probeCost(S)}.`);
      renderLog();
    }
    return;
  }
  const [x, y] = toData(px, py, geo()), { hc: c } = syncHandle();
  grab = { mode: h.mode, off: [c[0] - x, c[1] - y] };
  cv.setPointerCapture(ev.pointerId);
});
cv.addEventListener('pointermove', ev => {
  const [px, py] = ptr(ev);
  if (!grab) {
    const h = hit(px, py);
    cv.style.cursor = h ? (h.mode === 'probe' ? 'help' : h.mode === 'rot' ? 'alias' : 'grab') : 'default';
    return;
  }
  const [x, y] = toData(px, py, geo()), { n, m } = unitW(S.w);
  if (grab.mode === 'move') {
    const h: Vec2 = (hc = [clampB(x + grab.off[0]), clampB(y + grab.off[1])]);
    S.w = [n[0] * m, n[1] * m, -(n[0] * h[0] + n[1] * h[1]) * m];
  } else {
    const h = hc ?? syncHandle().hc;
    const v = [x - h[0], y - h[1]] as const, l = Math.hypot(v[0], v[1]);
    if (l < 0.04) return;
    const d = [(rk * v[0]) / l, (rk * v[1]) / l] as const, nn = [-d[1], d[0]] as const;
    S.w = [nn[0] * m, nn[1] * m, -(nn[0] * h[0] + nn[1] * h[1]) * m];
  }
});
const endDrag = () => { grab = null; };
cv.addEventListener('pointerup', endDrag);
cv.addEventListener('pointercancel', endDrag);
cv.addEventListener('lostpointercapture', endDrag);

/* panel rendering */
function renderUps(): void {
  const ups = C.UP.filter(u => C.visible(S, u));
  $('ups').innerHTML = ups.map(u => {
    const c = C.cost(S, u), ok = S.signal >= c, lv = u.once ? '' : ` <span class="lv">${S.lv[u.id]}</span>`;
    return `<button class="up${u.once ? ' key' : ''}" data-u="${u.id}" aria-disabled="${!ok || !!S.scene}"><b>${u.name}${lv}</b><small>${u.desc}</small><span class="c">${c ? fmt(c) : 'Free'}</span></button>`;
  }).join('') + (S.scene ? '<p class="lockmsg">Everything is frozen while the Navy watches.</p>' : '');
  document.querySelector('main')!.classList.toggle('locked', !!S.scene);
  const showIns = S.winter || S.insight > 0 || S.run > 1;
  $('ins').hidden = !showIns;
  if (showIns) {
    const g = C.insightGain(S), nxt = (g + 1) ** 2 * C.K.INS_DIV;
    $('insl').textContent = `${S.insight} held · each unspent point adds ${C.K.INS_BONUS * 100}% signal (now +${Math.round(S.insight * C.K.INS_BONUS * 100)}%). Spending it buys permanent automation instead.` +
      (S.winter ? ` Earned this run: ${fmt(S.life)}. The next Insight point comes at ${fmt(nxt)}.` : '');
    const wb = $<HTMLButtonElement>('winter');
    wb.disabled = !S.winter;
    wb.textContent = S.winter ? `Enter the AI Winter · +${g} Insight` : `The winter comes after the Navy demonstration`;
    $('perks').innerHTML = C.PERK.filter(p => !S.perk[p.id] && (!p.req || p.req(S)))
      .map(p => `<button class="up key" data-p="${p.id}" aria-disabled="${S.insight < p.cost}"><b>${p.name}</b><small>${p.desc}</small><span class="c">${p.cost} Insight</span></button>`)
      .join('');
  }
}
const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };
function renderLog(): void {
  $('log').innerHTML = S.log.slice(0, 12).map(t => `<li>${t.replace(/[&<>]/g, c => ESC[c]!)}</li>`).join('');
}
function renderDs(): void {
  const L = C.avail(S);
  $('dss').innerHTML = L.length > 1
    ? L.map(d => `<button class="chip" data-d="${d}" aria-pressed="${S.ds === d}">${C.DS[d].name} ×${C.DS[d].val}${S.solved[d] ? ' ✓' : ''}</button>`).join('')
    : '';
}
function frame(): void {
  const r = C.rule(S), hid = C.hiddenMode(S), rv = hid ? C.revealed(S) : null, a = rv ? rv.acc : C.accuracy(S);
  $('sig').textContent = fmt(S.signal);
  const ps = C.rate(S) * (a - C.K.LOSS * (1 - a)) * C.value(S), rt = $('rate');
  rt.textContent = `${ps < 0 ? '−' : ''}${fmt(Math.abs(ps))} per second from photocells`;
  rt.classList.toggle('neg', ps < 0);
  const wn = $('warn'), sc = S.scene;
  $<HTMLButtonElement>('fire').disabled = !!sc;
  $('sig').classList.toggle('drain', !!sc);
  if (sc) {
    wn.hidden = false;
    wn.classList.add('scene');
    wn.textContent = `Navy demonstration · public confidence falling · ${Math.ceil(C.K.SCENE - sc.t)} s`;
  } else {
    wn.classList.remove('scene');
    wn.textContent = 'Below break-even (60%): every sample now costs signal.';
    wn.hidden = !(a < C.K.EVEN) || (!!rv && rv.n < 6);
  }
  $('acc').textContent = rv && !rv.n ? '?' : Math.round(a * 100) + '%';
  $('accbar').style.width = a * 100 + '%';
  const cap = $('cap'), D = C.DS[S.ds], lad = C.LADDER.includes(S.ds), mg = C.margin(S);
  if (S.ds === 'xor') {
    cap.style.display = 'block';
    cap.style.left = 'calc(75% - 2px)';
    cap.style.background = 'var(--red)';
  } else cap.style.display = 'none';
  $('acclab').textContent = rv ? `Accuracy on the ${rv.n} labels you have seen`
    : S.ds === 'xor' ? 'Accuracy · a line tops out at 75%'
    : mg && mg.ratio > 0 ? `Accuracy · margin ${Math.round(mg.ratio * 100)}% of best, ×${mg.mult.toFixed(2)}`
    : lad ? 'Accuracy · 100% unlocks the margin bonus'
    : 'Accuracy · 60% breaks even';
  $('brief').textContent = D.brief;
  $('you').hidden = r !== 0;
  $('goal').textContent = lad
    ? S.solved[S.ds]
      ? BEST_HINT(mg)
      : `Solve: fire ${D.need} correct samples in a row yourself.${hid ? ` Grey points are unlabelled: Fire reveals a random one, or click one to probe it for ${C.probeCost(S)} signal.` : ''}`
    : '';
  const showStk = lad && !S.solved[S.ds];
  $('stkw').hidden = !showStk;
  if (showStk && D.need) {
    const k = Math.min(S.streak, D.need);
    $('stk').textContent = `${k} / ${D.need}`;
    $('stkbar').style.width = (k / D.need) * 100 + '%';
  }
  $('era').textContent = C.act(S) ? 'Act 1 · The perceptron, 1958' : 'Act 0 · Threshold logic, 1943';
  $('runl').textContent = `Run ${S.run} · prototype of Acts 0–1`;
  $('dsname').textContent = S.scene ? 'XOR · Navy demonstration' : D.name;
  $('flip').hidden = r !== 0;
  $('reset').hidden = r !== 0;
  $('t1').textContent = 'w₁ ' + S.w[0].toFixed(2);
  $('t2').textContent = 'w₂ ' + S.w[1].toFixed(2);
  $('tb').textContent = 'bias ' + S.w[2].toFixed(2);
  const cw = (v: number) => Math.max(1.5, Math.min(10, Math.abs(v) * 6));
  for (const [id, i] of [['c1', 0], ['c2', 1]] as const) {
    const l = $(id);
    l.setAttribute('stroke-width', String(cw(S.w[i])));
    l.setAttribute('stroke', S.w[i] >= 0 ? 'var(--red)' : 'var(--blue)');
  }
  const lp = C.DATA[S.ds][S.last];
  $('lamp').setAttribute('fill', lp ? (C.out(S.w, lp) > 0 ? 'var(--red)' : 'var(--blue)') : 'var(--line)');
  const ns = C.UP.map(u => (C.visible(S, u) ? u.id + (S.signal >= C.cost(S, u)) + (u.once ? '' : S.lv[u.id]) : '')).join() +
    S.insight + S.winter + JSON.stringify(S.perk) + S.run + !!S.scene + (S.winter ? C.insightGain(S) : '');
  if (ns !== sig) { sig = ns; renderUps(); }
  const ds = S.ds + JSON.stringify(S.has) + JSON.stringify(S.solved) + !!S.scene;
  if (ds !== psig) { psig = ds; renderDs(); }
  draw();
}

/* loop */
const awayNote = (sec: number, g: number) =>
  `Away ${Math.round(sec / 60)} min: photocells earned ${fmt(g)} signal (no learning while away).`;
function loop(now: number): void {
  let real = (now - last) / 1000;
  last = now;
  if (real > 3) {
    const g = C.offline(S, Math.min(real, 8 * 3600));
    if (g > 0) {
      S.log.unshift(awayNote(real, g));
      renderLog();
    }
    real = 0;
  }
  const dt = Math.min(real, 0.25) * speed, before = S.last, cur = S.ds;
  for (const k of C.tick(S, dt, rnd)) {
    if (k !== 'solved') { say(k); continue; }
    say(cur);
    psig = sig = '';
  }
  if (S.last !== before && C.rate(S) < 12) flash.push({ i: S.last, t: now });
  frame();
  requestAnimationFrame(loop);
}

/* input */
const closestData = (e: Event, attr: string): string | undefined =>
  (e.target as Element).closest<HTMLElement>(`[data-${attr}]`)?.dataset[attr];
$('fire').addEventListener('click', () => {
  if (S.scene) return;
  const cur = S.ds;
  C.fire(S, 1, rnd, true);
  flash.push({ i: S.last, t: performance.now() });
  if (C.checkSolve(S)) {
    say(cur);
    psig = sig = '';
  }
});
document.addEventListener('keydown', e => {
  if (e.code === 'Space' && e.target === document.body) {
    e.preventDefault();
    $('fire').click();
  }
});
$('flip').addEventListener('click', () => { S.w = negate(S.w); });
$('reset').addEventListener('click', () => { S.w = [1, 0.3, 0]; });
$('ups').addEventListener('click', e => {
  const id = closestData(e, 'u') as UpgradeId | undefined;
  if (id && C.buy(S, id)) {
    if (MSG[id]) say(id);
    psig = '';
  }
});
$('perks').addEventListener('click', e => {
  const id = closestData(e, 'p') as PerkId | undefined;
  if (!id || !C.buyPerk(S, id)) return;
  sig = '';
  if (id === 'hidden') {
    say('hidden');
    $('endstats').textContent = `Run ${S.run} · ${fmt(S.total)} signal earned across all runs`;
    $('end').hidden = false;
    S.ended = true;
  }
});
$('winter').addEventListener('click', () => {
  const g = C.insightGain(S), k = C.winter(S);
  if (!k) return;
  const log = S.log;
  S = k;
  S.log = log;
  say('winter', `+${g} Insight.`);
  say('start');
  sig = psig = '';
});
$('dss').addEventListener('click', e => {
  const d = closestData(e, 'd') as DatasetId | undefined;
  if (d) {
    C.choose(S, d);
    psig = '';
  }
});
$('endok').addEventListener('click', () => { $('end').hidden = true; });
const speeds = document.querySelectorAll<HTMLElement>('[data-sp]');
speeds.forEach(b => b.addEventListener('click', () => {
  speed = Number(b.dataset.sp);
  speeds.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
}));
$('wipe').addEventListener('click', () => {
  store.del();
  S = C.fresh();
  say('start');
  sig = psig = '';
});
/* playtest jumps: the states are built in playtest.ts */
const jumpSel = $<HTMLSelectElement>('jump');
jumpSel.addEventListener('change', () => {
  if (jumpSel.value) {
    S = jumpState(jumpSel.value as Stage, S);
    hc = null;
    sig = psig = '';
    say('jump', `Playtest jump: ${jumpSel.selectedOptions[0]!.textContent}.`);
  }
  jumpSel.value = '';
});
$('addsig').addEventListener('click', () => { S.signal = Math.max(S.signal * 10, 1000); sig = ''; });
$('addins').addEventListener('click', () => { S.insight += 5; sig = ''; });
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
  S = isSave(d) && d.v === 5 ? Object.assign(C.fresh(), d) : C.fresh();
  if (!S.log.length) say('start');
  renderLog();
  if (S.saved) {
    const sec = Math.min((Date.now() - S.saved) / 1000, 8 * 3600);
    if (sec > 30) {
      const g = C.offline(S, sec);
      if (g > 0) {
        S.log.unshift(awayNote(sec, g));
        renderLog();
      }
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
  set state(v) { S = v; hc = null; sig = psig = ''; },
};
window.claude?.hot?.snapshot?.(() => S);
if (window.claude?.hot?.ready) window.claude.hot.ready(start);
else start(window.claude?.hot?.data ?? {});
