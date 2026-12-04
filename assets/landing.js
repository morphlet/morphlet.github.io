import * as M from '../lib/core.js';
import { THEMES, applyTheme, copyText } from './themes.js';

const $ = (id) => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const set = (el, attrs) => { for (const k in attrs) el.setAttribute(k, attrs[k]); return el; };
const add = (parent, tag, attrs, text) => {
  const el = set(document.createElementNS(NS, tag), attrs);
  if (text !== undefined) el.textContent = text;
  parent.append(el);
  return el;
};
const text = (id, s) => { const el = $(id); if (el.textContent !== s) el.textContent = s; };
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FONT = '700 11px -apple-system, BlinkMacSystemFont, Inter, system-ui, sans-serif';
const LABELS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six'];

const st = { t: 0, k: 150, c: 21, gain: 24, offset: -11.5, blur: 4, auto: !still, raw: false, slow: false, scrub: still ? 0.5 : null, fps: 60 };
const spring = { x: 1, v: 0 };
let target = 1, next = 1.9, last = 0;

const pen = document.createElement('canvas').getContext('2d');
let W = [];
const measure = () => { pen.font = FONT; W = LABELS.map((t) => Math.ceil(pen.measureText(t).width) + M.SIZE.pad); };
measure();
document.fonts?.ready.then(() => { measure(); drawHero(); });

/* shapes shared by the hero and fig. 1: every group holds rect, rect, path */
function drawShapes(svg, { from, to, strand }) {
  for (const g of svg.querySelectorAll('.goo, .raw')) {
    const [a, b, p] = g.children;
    set(a, from); set(b, to); set(p, strand);
  }
}

/* hero */
const VB = 240;
const dots = LABELS.map(() => add($('hero-dots'), 'circle', { cy: 30, r: M.SIZE.dot }));
const names = LABELS.map((t) => {
  const el = add($('hero-labels'), 'text', { y: 33.9 }, t);
  el.style.cssText = `font:${FONT};transform-box:fill-box;transform-origin:center`;
  return el;
});
const buttons = LABELS.map((t, i) => {
  const b = document.createElement('button');
  set(b, { role: 'tab', type: 'button', 'aria-label': t });
  b.onclick = () => go(i);
  $('hero-tabs').append(b);
  return b;
});
$('hero-tabs').onkeydown = (e) => {
  const n = LABELS.length;
  const i = { ArrowRight: (target + 1) % n, ArrowLeft: (target + n - 1) % n, Home: 0, End: n - 1 }[e.key];
  if (i === undefined) return;
  e.preventDefault();
  go(i);
  buttons[i].focus();
};
function pick(i) {
  target = i;
  if (still) { spring.x = i; spring.v = 0; }
  buttons.forEach((b, n) => { b.setAttribute('aria-selected', n === i); b.tabIndex = n === i ? 0 : -1; });
}
function go(i) { pick(i); next = st.t + 3.5; if (still) drawHero(); }

const tele = Object.fromEntries(['TELEMETRY', 'position x', 'velocity v', 'target', 'pour f', 'bar width'].map((k) => {
  const row = document.createElement('span'), a = document.createElement('span'), b = document.createElement('span');
  row.className = 'kv'; a.textContent = k; row.append(a, b); $('tele').append(row);
  return [k, b];
}));

function drawHero() {
  const rest = M.frame(W, spring.x).width, origin = (VB - rest) / 2;
  const fr = M.frame(W, spring.x, { y: 30, origin });
  drawShapes($('hero'), fr);
  $('hero').querySelector('.raw').setAttribute('opacity', st.raw ? 1 : 0);
  fr.tabs.forEach((t, i) => {
    set(dots[i], { cx: t.center, opacity: t.dotOpacity });
    set(names[i], { x: t.center, opacity: t.labelOpacity });
    names[i].style.transform = `scale(${t.labelScale})`;
    buttons[i].style.left = `${(t.start / VB) * 100}%`;
    buttons[i].style.width = `${(t.slot / VB) * 100}%`;
  });
  const n = fr.tabs[Math.round(fr.x)], r = n.start + n.slot;
  set($('axis'), { x1: origin, x2: origin + fr.width });
  set($('dim'), { x1: n.start, x2: r });
  set($('dim-l'), { x1: n.start, x2: n.start });
  set($('dim-r'), { x1: r, x2: r });
  $('dim-t').setAttribute('x', n.center);
  text('dim-t', `slot ${n.slot.toFixed(1)} px`);
  tele.TELEMETRY.textContent = still ? 'paused' : `${st.fps} fps`;
  tele['position x'].textContent = fr.x.toFixed(3);
  tele['velocity v'].textContent = spring.v.toFixed(3);
  tele.target.textContent = `${target} · ${LABELS[target]}`;
  tele['pour f'].textContent = fr.f.toFixed(3);
  tele['bar width'].textContent = `${fr.width.toFixed(1)} px`;
}

/* fig. 1 */
const A = { x: 30, y: 22, w: 34, h: 16 }, B = { x: 110, y: 22, w: 30, h: 16 };
function pourProgress() {
  if (st.scrub !== null) return st.scrub;
  const u = Math.min(1, Math.max(0, ((st.t % 4.4) / 4.4) * 2.4 - 0.2)), e = 0.5 - 0.5 * Math.cos(Math.PI * u);
  return st.t % 8.8 < 4.4 ? e : 1 - e;
}
function drawPour(f) {
  const from = M.blob(A, 1 - f), to = M.blob(B, f), on = f >= 0.01 && f <= 0.99, p = M.strandParts(A, B, f);
  drawShapes($('f1'), { from, to, strand: M.strand(A, B, f) });
  for (const k of ['head', 'tail']) set($(`f1-${k}`), { transform: `translate(${A.x + p[k]} 0)`, opacity: on ? 1 : 0 });
  text('f1-a', `A pill · w ${from.width.toFixed(1)}`);
  text('f1-b', `B pill · w ${to.width.toFixed(1)}`);
  text('f1-w', `waist · ${on ? `${(p.waist * 2).toFixed(2)} px` : 'none'}`);
  if (st.scrub === null) $('scrub').value = f;
  text('scrub-out', f.toFixed(3));
}

/* fig. 2 */
const DUR = 1.2, RATE = 240, YMIN = -0.1, YMAX = 1.8;
const px = (t) => 44 + (t / DUR) * 546, py = (v) => 236 - ((v - YMIN) / (YMAX - YMIN)) * 216;
let sim = [], ppx, ppy;
for (const v of [0, 0.5, 1, 1.5]) {
  add($('f2-grid'), 'line', { x1: 44, x2: 590, y1: py(v), y2: py(v), stroke: v === 1 ? 'rgb(255 159 10 / .5)' : 'rgb(100 170 255 / .18)', 'stroke-dasharray': v === 1 ? '4 4' : 'none' });
  add($('f2-grid'), 'text', { x: 36, y: py(v) + 4, 'text-anchor': 'end', fill: '#8e8e93' }, v.toFixed(1));
}
for (const t of [0, 0.3, 0.6, 0.9, 1.2]) add($('f2-grid'), 'text', { x: px(t), y: 252, 'text-anchor': t === 1.2 ? 'end' : 'middle', fill: '#8e8e93' }, `${t.toFixed(1)}s`);

function plotSpring() {
  sim = M.simulate(st.k, st.c, DUR, RATE);
  const peak = sim.reduce((p, d) => (d[1] > p[1] ? d : p)), over = Math.max(0, (peak[1] - 1) * 100);
  const lastOut = sim.findLastIndex((d) => Math.abs(1 - d[1]) > 0.02);
  const settled = lastOut < sim.length - 1, ts = settled ? sim[lastOut + 1][0] : DUR;
  const vel = sim.map((d) => d[2]), lo = Math.min(0, ...vel), hi = Math.max(...vel);
  ppx = (x) => 20 + ((x - YMIN) / (YMAX - YMIN)) * 212;
  ppy = (v) => 162 - ((v - lo) / (hi - lo || 1)) * 154;
  $('f2-line').setAttribute('points', sim.map((d) => `${px(d[0]).toFixed(1)},${py(d[1]).toFixed(1)}`).join(' '));
  set($('f2-peak'), { x1: px(peak[0]), x2: px(peak[0]), y1: py(peak[1]), y2: py(1) });
  set($('f2-peak-t'), { x: Math.min(px(peak[0]) + 8, 420), y: py(peak[1]) - 8 });
  text('f2-peak-t', over > 0.05 ? `overshoot ${over.toFixed(1)}%` : 'no overshoot');
  set($('f2-settle'), { x1: px(ts), x2: px(ts), opacity: settled ? 1 : 0 });
  set($('f2-settle-t'), { x: Math.min(px(ts) + 6, 370) });
  const note = settled ? `settles ±2% · ${Math.round(ts * 1000)} ms` : `not settled by ${DUR} s`;
  text('f2-settle-t', note);
  $('f2').setAttribute('aria-label', `Step response of the spring: overshoot ${over.toFixed(1)} percent, ${note}`);
  $('f2-phase').setAttribute('points', sim.map((d) => `${ppx(d[1]).toFixed(1)},${ppy(d[2]).toFixed(1)}`).join(' '));
  set($('f2-v0'), { y1: ppy(0), y2: ppy(0) });
  set($('f2-x1'), { x1: ppx(1), x2: ppx(1) });
  const z = M.dampingRatio(st.k, st.c);
  text('zeta', `${z.toFixed(2)} ${z < 0.995 ? 'under' : z > 1.005 ? 'over' : 'critical'}`);
}
function drawSpring() {
  const d = sim[Math.min(sim.length - 1, Math.round(Math.min(DUR, st.t % 2.2) * RATE))];
  set($('f2-dot'), { cx: px(d[0]), cy: py(d[1]) });
  set($('f2-pdot'), { cx: ppx(d[1]), cy: ppy(d[2]) });
}

/* fig. 3 */
const circles = [
  ['1 · drawn', 'none', 'Two circles, nothing special.'],
  ['2 · blurred', 'url(#f3-blur)', 'Each alpha field spreads. Where they overlap, they add.'],
  ['3 · thresholded', 'url(#f3-cut)', 'Above the edge becomes solid. The sum forms a neck.'],
].map(([title, filter, note]) => {
  const card = document.createElement('div'), cap = document.createElement('span'), p = document.createElement('p');
  card.className = 'panel stack tight'; cap.className = 'caption'; cap.textContent = title; p.textContent = note;
  const svg = set(document.createElementNS(NS, 'svg'), { viewBox: '0 0 120 90', width: '100%', 'aria-hidden': 'true' });
  const g = add(svg, 'g', { filter, fill: '#fff' });
  card.append(cap, svg, p);
  $('f3-panels').append(card);
  return [add(g, 'circle', { cy: 45, r: 14 }), add(g, 'circle', { cy: 45, r: 10 })];
});
function plotThreshold() {
  for (const el of document.querySelectorAll('#f3-blur feGaussianBlur, #f3-cut feGaussianBlur')) el.setAttribute('stdDeviation', st.blur);
  document.querySelector('#f3-cut feColorMatrix').setAttribute('values', M.gooMatrix(st.gain, st.offset));
  const edge = M.edgeAlpha(st.gain, st.offset), ex = 30 + Math.min(1, Math.max(0, edge)) * 200;
  $('f3-curve').setAttribute('points', Array.from({ length: 101 }, (_, i) => {
    const a = i / 100;
    return `${30 + a * 200},${(170 - Math.min(1, Math.max(0, st.gain * a + st.offset)) * 160).toFixed(1)}`;
  }).join(' '));
  set($('f3-edge'), { x1: ex, x2: ex });
  $('f3-edge-t').setAttribute('x', Math.min(ex + 5, 150));
  text('f3-edge-t', edge > 1 ? 'nothing survives' : `edge α = ${edge.toFixed(2)}`);
  $('f3').setAttribute('aria-label', `Alpha transfer: output is ${st.gain} times alpha plus ${st.offset}, clipped; edge at alpha ${edge.toFixed(2)}`);
}
function drawThreshold() {
  const d = 22 + 16 * (0.5 + 0.5 * Math.sin(st.t * 1.1));
  for (const [a, b] of circles) { a.setAttribute('cx', 60 - d / 2); b.setAttribute('cx', 60 + d / 2); }
}

/* fig. 4 */
const f4 = $('f4'), gx = (f) => 40 + f * 466, gy = (v) => 264 - v * 230;
add(f4, 'rect', { x: 40, y: 14, width: 466, height: 250, fill: 'none', stroke: 'rgb(100 170 255 / .25)' });
for (const [f, label, anchor] of [[0, 'f = 0', 'start'], [0.45, '.45', 'middle'], [1 / 1.8, '.56', 'middle'], [1, '1', 'end']]) {
  if (f > 0 && f < 1) add(f4, 'line', { x1: gx(f), x2: gx(f), y1: 14, y2: 264, stroke: 'rgb(232 237 242 / .15)', 'stroke-dasharray': '3 3' });
  add(f4, 'text', { x: gx(f), y: 284, 'text-anchor': anchor, fill: '#8e8e93' }, label);
}
const HUES = { head: '#64d2ff', tail: '#ff9f0a', pinch: '#bf9cff' };
for (const k in HUES) add(f4, 'polyline', { fill: 'none', stroke: HUES[k], 'stroke-width': 2.4, points: Array.from({ length: 101 }, (_, i) => `${gx(i / 100).toFixed(1)},${gy(M.pour(i / 100)[k]).toFixed(1)}`).join(' ') });
const cursor = add(f4, 'line', { y1: 14, y2: 264, stroke: '#fff', 'stroke-width': 1.2 });
const marks = Object.fromEntries(Object.keys(HUES).map((k) => [k, add(f4, 'circle', { r: 5, fill: HUES[k] })]));
function drawCurves(f) {
  const p = M.pour(f);
  set(cursor, { x1: gx(f), x2: gx(f) });
  for (const k in marks) set(marks[k], { cx: gx(f), cy: gy(p[k]) });
}

/* fig. 5: anatomy and spec */
const make = (tag, cls, txt) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (txt !== undefined) el.textContent = txt;
  return el;
};
function drawAnatomy() {
  const widths = W.slice(0, 3), mid = M.SIZE.bar / 2;
  // One scale for every cell, so the six moments compare directly.
  const vb = Math.max(M.frame(widths, 0).width, M.frame(widths, 1).width) + 12;
  $('cells').replaceChildren(...[0, 0.2, 0.4, 0.6, 0.8, 1].map((f) => {
    const w = M.frame(widths, f).width, fr = M.frame(widths, f, { origin: (vb - w) / 2 });
    const col = make('figure'), parts = M.strandParts({ x: 0, y: 0, w: 0, h: M.SIZE.pill }, { x: 1, y: 0, w: 0, h: M.SIZE.pill }, f);
    col.append(make('figcaption', '', `f = ${f}`));
    for (const kind of ['seen', 'drawn']) {
      const cell = make('div', `cell ${kind}`);
      const svg = set(document.createElementNS(NS, 'svg'), { viewBox: `0 -8 ${vb} 56`, width: '100%', role: 'img', 'aria-label': `${kind === 'seen' ? 'What you see' : 'What is drawn'} at f = ${f}` });
      for (const t of fr.tabs) add(svg, 'circle', { cx: t.center, cy: mid, r: M.SIZE.dot, opacity: t.dotOpacity, fill: '#8e8e93' });
      const g = add(svg, 'g', kind === 'seen' ? { filter: 'url(#goo)', fill: '#fff', opacity: 0.94 } : { class: 'drawn-shapes' });
      add(g, 'rect', fr.from); add(g, 'rect', fr.to); add(g, 'path', fr.strand);
      if (kind === 'seen') fr.tabs.slice(0, 2).forEach((t, i) => {
        add(svg, 'text', { x: t.center, y: 23.9, 'text-anchor': 'middle', opacity: t.labelOpacity, fill: '#1c1c1e' }, LABELS[i]).style.font = FONT;
      });
      cell.append(make('span', 'caption', kind), svg);
      col.append(cell);
    }
    col.append(make('span', 'caption dims', `A ${(f < 1 ? fr.from.width : 0).toFixed(1)} · B ${(f < 1 ? fr.to : fr.from).width.toFixed(1)} · waist ${fr.strand.d ? (parts.waist * 2).toFixed(1) : '0'}`));
    return col;
  }));
}
drawAnatomy();
document.fonts?.ready.then(drawAnatomy);

const { SIZE, SPRING, GOO } = M;
for (const [title, rows] of [
  ['Geometry', [
    ['Bar height · resting slot', `${SIZE.bar} px · ${SIZE.slot} px`],
    ['Pill', `h ${SIZE.pill} · w = label + ${SIZE.pad}`],
    ['Selected slot', `${SIZE.slot} + (pill − ${SIZE.inset}) · w`],
    ['Dot', `r ${SIZE.dot} · #8E8E93`]]],
  ['Spring', [
    ['Stiffness · damping', `k ${SPRING.stiffness} · c ${SPRING.damping}`],
    ['Damping ratio', `ζ = c / 2√k ≈ ${M.dampingRatio(SPRING.stiffness, SPRING.damping).toFixed(2)}`],
    ['Integration', '4 sub-steps · dt ≤ 1/30 s'],
    ['Rest when', '|Δx| < .002 and |v| < .02']]],
  ['Goo filter', [
    ['Blur', `stdDeviation ${GOO.blur}`],
    ['Threshold', `α′ = ${GOO.gain}·α − ${-GOO.offset}`],
    ['Edge at', `α ≈ ${M.edgeAlpha().toFixed(2)}`],
    ['Colour', 'RGB passes through']]],
  ['Pour curves (f: 0 → 1)', [
    ['Head reaches B', '1 − (1 − min(1, 1.8f))²'],
    ['Tail leaves A', 'max(0, (f − .45)/.55)²'],
    ['Waist pinch', 'sin(πf)'],
    ['Label · dot opacity', '2.5w − 1.5 · 1 − 4w']]],
]) {
  const card = make('div', 'spec panel'), dl = make('dl');
  for (const [k, v] of rows) dl.append(make('dt', '', k), make('dd', '', v));
  card.append(make('h3', '', title), dl);
  $('specs').append(card);
}

/* fig. 6: colour */
for (const t of THEMES) {
  const card = document.createElement('div'), bar = document.createElement('div'), head = document.createElement('div');
  const name = document.createElement('h3'), hex = document.createElement('small'), tabs = document.createElement('morphlet-tabs');
  card.className = 'theme'; head.className = 'kv'; name.textContent = t.name; hex.textContent = t.pill.toUpperCase();
  set(tabs, { labels: LABELS.join(','), value: 0, 'aria-label': `${t.name} theme` });
  applyTheme(card, t);
  head.append(name, hex); bar.append(tabs); card.append(head, bar);
  $('themes').append(card);
}
const themed = [...document.querySelectorAll('.theme morphlet-tabs')];
let wave = 0, waveHeld = 0, onScreen = false;
$('themes').addEventListener('change', () => { waveHeld = Date.now() + 6000; });
new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; }).observe($('themes'));
if (!still) setInterval(() => {
  if (!onScreen || document.hidden || Date.now() < waveHeld || $('themes').contains(document.activeElement)) return;
  wave = (wave + 1) % LABELS.length;
  themed.forEach((el, i) => setTimeout(() => { if (Date.now() >= waveHeld) el.value = wave; }, i * 120));
}, 2200);

/* controls */
const toggle = (id, fn) => { $(id).onclick = () => { st[id] = !st[id]; $(id).setAttribute('aria-pressed', st[id]); fn?.(); drawHero(); }; };
toggle('auto', () => { next = st.t + 0.6; });
toggle('raw');
toggle('slow');
if (still) { $('auto').hidden = $('slow').hidden = true; }
const range = (id, after) => { $(id).oninput = (e) => { st[id] = +e.target.value; text(`${id}-out`, e.target.value); after(); }; };
for (const id of ['k', 'c']) range(id, () => { plotSpring(); drawSpring(); });
for (const id of ['gain', 'offset', 'blur']) range(id, plotThreshold);
const syncResume = () => text('resume', st.scrub === null ? 'Pause' : 'Play');
$('scrub').oninput = (e) => { st.scrub = +e.target.value; syncResume(); drawPour(st.scrub); drawCurves(st.scrub); };
$('resume').onclick = () => { st.scrub = st.scrub === null ? pourProgress() : null; syncResume(); };
if (still) $('resume').hidden = true;
$('copy').onclick = () => copyText($('copy'), $('snippet').textContent);

function render() {
  const f = pourProgress();
  drawHero(); drawPour(f); drawSpring(); drawThreshold(); drawCurves(f);
}
function tick(now) {
  const dt = Math.min(Math.max((now - (last || now)) / 1000, 0), 1 / 30), sdt = dt * (st.slow ? 0.2 : 1);
  if (last && now > last) st.fps = Math.round(st.fps * 0.9 + (1000 / (now - last)) * 0.1);
  last = now;
  M.stepSpring(spring, target, sdt, { stiffness: st.k, damping: st.c });
  st.t += sdt;
  if (st.auto && st.t >= next && !$('hero-tabs').contains(document.activeElement)) { pick((target + 1) % LABELS.length); next = st.t + 1.9; }
  render();
  requestAnimationFrame(tick);
}
pick(1);
plotSpring();
plotThreshold();
if (still) { $('scrub').value = st.scrub; render(); } else requestAnimationFrame(tick);
