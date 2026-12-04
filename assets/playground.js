import { SPRING, GOO, dampingRatio } from '../lib/core.js';
import { THEMES, applyTheme, copyText } from './themes.js';

const $ = (id) => document.getElementById(id);
const tabs = $('tabs'), stage = $('stage');
const DEFAULTS = { ...SPRING, ...GOO };
const LABELS = 'One,Two,Three,Four,Five,Six';
let theme = THEMES[0], timer = 0;

const KEYS = Object.keys(DEFAULTS);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function fit() {
  // Leave room for the bar to widen when a longer label is selected.
  const fr = tabs.frame;
  if (!fr) return;
  const scale = Math.min(3, (stage.clientWidth - 32) / (fr.width + 30));
  tabs.style.transform = `scale(${scale})`;
  stage.dataset.scale = scale.toFixed(1);
}

function readout() {
  const fr = tabs.frame, L = tabs.labels;
  if (!fr) return;
  const z = dampingRatio(+$('stiffness').value, +$('damping').value);
  const size = (r) => `w ${r.width.toFixed(1).padStart(5)}  h ${r.height.toFixed(1).padStart(4)}`;
  $('pos').textContent = `x = ${fr.x.toFixed(3)} · shown at ${stage.dataset.scale ?? 1}×`;
  $('readout').textContent = [
    `pair     ${L[fr.index] ?? ''} → ${L[fr.index + 1] ?? 'none'}`, `f        ${fr.f.toFixed(3)}`,
    `from     ${size(fr.from)}`, `to       ${size(fr.to)}`, `strand   ${fr.strand.d ? 'on' : 'off'}`,
    `ζ        ${z.toFixed(2)}  (${z < 0.995 ? 'under-damped' : z > 1.005 ? 'over-damped' : 'critical'})`,
  ].join('\n');
}

function snippet() {
  const attrs = KEYS.filter((k) => tabs.hasAttribute(k)).map((k) => ` ${k}="${tabs.getAttribute(k)}"`).join('');
  const style = theme === THEMES[0] ? '' : `<style>\n  morphlet-tabs {\n    --morphlet-pill: ${theme.pill};\n    --morphlet-label: ${theme.label};\n    --morphlet-dot: ${theme.dot};\n  }\n</style>\n\n`;
  $('snippet').textContent = `${style}<morphlet-tabs aria-label="Panels" labels="${esc(tabs.getAttribute('labels'))}" value="${tabs.value}"${attrs}></morphlet-tabs>`;
}

function setKey(k, v) {
  $(k).value = v;
  $(`${k}-out`).textContent = v;
  if (+v === DEFAULTS[k]) tabs.removeAttribute(k); else tabs.setAttribute(k, v);
}
function setTheme(t) {
  theme = t;
  applyTheme(stage, t);
  [...$('swatches').children].forEach((b, i) => b.setAttribute('aria-pressed', THEMES[i] === t));
}
function setAuto(on) {
  clearInterval(timer);
  $('auto').setAttribute('aria-pressed', on);
  if (on) timer = setInterval(() => { if (!document.hidden) { tabs.value = (tabs.value + 1) % tabs.labels.length; snippet(); } }, 1900);
}
const pressed = (id) => $(id).getAttribute('aria-pressed') === 'true';
function setSlow(on) { $('slow').setAttribute('aria-pressed', on); tabs.speed = on ? 0.2 : 1; }
function setRaw(on) { $('raw').setAttribute('aria-pressed', on); tabs.toggleAttribute('debug', on); }
function setLabels(s) {
  const clean = s.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 10);
  if (clean.length) { tabs.labels = clean; fit(); }
}

for (const k of KEYS) $(k).oninput = (e) => { setKey(k, e.target.value); readout(); snippet(); };
for (const t of THEMES) {
  const b = document.createElement('button');
  b.className = 'swatch';
  b.style.setProperty('--c', t.pill);
  b.setAttribute('aria-label', t.name);
  b.title = t.name;
  b.onclick = () => { setTheme(t); snippet(); };
  $('swatches').append(b);
}
$('labels').oninput = (e) => { setLabels(e.target.value); readout(); snippet(); };
$('slow').onclick = () => setSlow(!pressed('slow'));
$('raw').onclick = () => setRaw(!pressed('raw'));
$('auto').onclick = () => setAuto(!pressed('auto'));
$('reset').onclick = () => {
  for (const k of KEYS) setKey(k, DEFAULTS[k]);
  $('labels').value = LABELS;
  setLabels(LABELS); setTheme(THEMES[0]); setSlow(false); setRaw(false); setAuto(false);
  readout(); snippet();
};
$('copy').onclick = () => copyText($('copy'), $('snippet').textContent);
tabs.addEventListener('morphlet-frame', readout);
tabs.addEventListener('change', snippet);
new ResizeObserver(() => { fit(); readout(); }).observe(stage);
setTheme(THEMES[0]);
fit(); readout(); snippet();
