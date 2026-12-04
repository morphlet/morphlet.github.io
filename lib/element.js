import { SPRING, GOO, SIZE, stepSpring, isAtRest, frame, gooMatrix } from './core.js';

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs = {}) => {
  const el = document.createElementNS(NS, tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  return el;
};
const set = (el, attrs) => { for (const k in attrs) el.setAttribute(k, attrs[k]); };
const list = (s) => (s ? s.split(',').map((t) => t.trim()) : []);
let uid = 0;

// Lets the module be imported during server rendering.
const Base = globalThis.HTMLElement ?? class {};

export class MorphletTabs extends Base {
  static observedAttributes = ['labels', 'value', 'badges', 'panels', 'stiffness', 'damping', 'blur', 'gain', 'offset', 'debug'];

  #id = `morphlet-${++uid}`;
  #spring = { x: 0, v: 0 };
  #target = 0;
  #widths = [];
  #frame = null;
  #raf = 0;
  #last = 0;
  #ui = null;

  get labels() { return list(this.getAttribute('labels')); }
  set labels(v) { this.setAttribute('labels', Array.isArray(v) ? v.join(',') : v); }

  /** Selected index. Setting it pours to the new tab and does not fire `change`. */
  get value() { return this.#target; }
  set value(v) { this.setAttribute('value', v); }

  /** Playback rate; 0.2 is a fifth of real time. */
  get speed() { return this.#num('speed', 1); }
  set speed(v) { this.setAttribute('speed', v); }

  /** The last drawn frame, as returned by `frame()` in core. */
  get frame() { return this.#frame; }

  connectedCallback() {
    if (!this.#ui) {
      this.addEventListener('click', this.#onClick);
      this.addEventListener('keydown', this.#onKey);
    }
    this.#build();
    // Web fonts change label widths, so measure again once they are in.
    document.fonts?.ready.then(() => { if (this.isConnected) { this.#measure(); this.#draw(); } });
  }

  disconnectedCallback() {
    cancelAnimationFrame(this.#raf);
    this.#raf = 0;
    this.#jump();
  }

  attributeChangedCallback(name, old, now) {
    if (!this.#ui || old === now) return;
    if (name === 'labels' || name === 'badges' || name === 'panels') return this.#build();
    if (name === 'value') return this.#select(this.#index(now));
    this.#tune();
    this.#draw();
  }

  #num(name, fallback) {
    const raw = this.getAttribute(name);
    const n = raw === null || raw.trim() === '' ? NaN : Number(raw);
    return Number.isFinite(n) ? n : fallback;
  }

  #index(v) {
    const n = Math.trunc(Number(v));
    return Math.min(Math.max(0, Number.isFinite(n) ? n : 0), Math.max(0, this.labels.length - 1));
  }

  #build() {
    const focused = this.contains(document.activeElement);
    const labels = this.labels, badges = list(this.getAttribute('badges'));
    this.setAttribute('role', 'tablist');

    const root = svg('svg', { class: 'morphlet-svg', 'aria-hidden': 'true', height: SIZE.bar });
    const filter = svg('filter', { id: `${this.#id}-goo`, x: '-20%', y: '-60%', width: '140%', height: '220%', 'color-interpolation-filters': 'sRGB' });
    const blur = svg('feGaussianBlur'), matrix = svg('feColorMatrix');
    filter.append(blur, matrix);
    const dots = labels.map(() => svg('circle', { class: 'morphlet-dot', cy: SIZE.bar / 2, r: SIZE.dot }));
    const goo = svg('g', { class: 'morphlet-goo' });
    const from = svg('rect'), to = svg('rect'), strand = svg('path', { class: 'morphlet-strand' });
    goo.append(from, to, strand);
    root.append(filter, ...dots, goo);

    const tabs = labels.map((text, i) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.id = `${this.#id}-tab-${i}`;
      el.className = 'morphlet-tab';
      el.setAttribute('role', 'tab');
      const label = document.createElement('span');
      label.className = 'morphlet-label';
      label.textContent = text;
      el.append(label);
      const badge = badges[i] && badges[i] !== '0' ? badges[i] : '';
      el.setAttribute('aria-label', badge ? `${text}, ${badge}` : text);
      if (badge) {
        const mark = document.createElement('span');
        mark.className = 'morphlet-badge';
        el.append(mark);
      }
      return { el, label };
    });

    this.replaceChildren(root, ...tabs.map((t) => t.el));
    this.#ui = { root, filter, blur, matrix, dots, goo, from, to, strand, tabs };
    this.#target = this.#index(this.getAttribute('value'));
    this.#jump();
    this.#measure();
    this.#tune();
    this.#sync();
    this.#draw();
    if (focused) tabs[this.#target]?.el.focus();
  }

  #measure() {
    const first = this.#ui.tabs[0]?.label;
    if (!first) { this.#widths = []; return; }
    const s = getComputedStyle(first);
    const pen = document.createElement('canvas').getContext('2d');
    pen.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    this.#widths = this.labels.map((t) => Math.ceil(pen.measureText(t).width) + SIZE.pad);
  }

  #tune() {
    const { goo, blur, matrix } = this.#ui;
    blur.setAttribute('stdDeviation', Math.max(0, this.#num('blur', GOO.blur)));
    matrix.setAttribute('values', gooMatrix(this.#num('gain', GOO.gain), this.#num('offset', GOO.offset)));
    if (this.hasAttribute('debug')) goo.removeAttribute('filter');
    else goo.setAttribute('filter', `url(#${this.#id}-goo)`);
  }

  #sync() {
    const panels = list(this.getAttribute('panels'));
    this.#ui.tabs.forEach(({ el }, i) => {
      const on = i === this.#target;
      el.setAttribute('aria-selected', String(on));
      el.tabIndex = on ? 0 : -1;
      const panel = panels[i] && document.getElementById(panels[i]);
      if (!panel) return;
      el.setAttribute('aria-controls', panel.id);
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', el.id);
      panel.hidden = !on;
    });
  }

  #jump() { this.#spring = { x: this.#target, v: 0 }; }

  #select(i) {
    if (i === this.#target) return;
    this.#target = i;
    this.#sync();
    if (!this.isConnected || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      cancelAnimationFrame(this.#raf);
      this.#raf = 0;
      this.#jump();
      this.#draw();
    } else if (!this.#raf) {
      this.#last = performance.now();
      this.#raf = requestAnimationFrame(this.#tick);
    }
  }

  #tick = (now) => {
    const dt = Math.min(Math.max((now - this.#last) / 1000, 0), 1 / 30) * this.speed;
    this.#last = now;
    stepSpring(this.#spring, this.#target, dt, {
      stiffness: this.#num('stiffness', SPRING.stiffness),
      damping: this.#num('damping', SPRING.damping),
    });
    const done = isAtRest(this.#spring, this.#target);
    if (done) this.#jump();
    this.#raf = done ? 0 : requestAnimationFrame(this.#tick);
    this.#draw();
  };

  #draw() {
    if (!this.#ui) return;
    const ui = this.#ui, fr = (this.#frame = frame(this.#widths, this.#spring.x));
    this.style.width = `${fr.width}px`;
    set(ui.root, { width: fr.width, viewBox: `0 0 ${fr.width} ${SIZE.bar}` });
    set(ui.from, fr.from);
    set(ui.to, fr.to);
    set(ui.strand, fr.strand);
    fr.tabs.forEach((t, i) => {
      set(ui.dots[i], { cx: t.center, opacity: t.dotOpacity });
      ui.tabs[i].el.style.width = `${t.slot}px`;
      ui.tabs[i].label.style.opacity = t.labelOpacity;
      ui.tabs[i].label.style.transform = `scale(${t.labelScale})`;
    });
    this.dispatchEvent(new CustomEvent('morphlet-frame', { detail: fr }));
  }

  #pick(i) {
    if (i === this.#target) return;
    this.value = i;
    this.dispatchEvent(new CustomEvent('change', { bubbles: true, detail: { index: i, label: this.labels[i] } }));
  }

  #onClick = (e) => {
    const i = this.#ui.tabs.findIndex((t) => t.el.contains(e.target));
    if (i >= 0) this.#pick(i);
  };

  #onKey = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const n = this.labels.length, i = this.#target;
    const next = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    this.#pick(next);
    this.#ui.tabs[this.#target]?.el.focus();
  };
}

if (globalThis.customElements && !customElements.get('morphlet-tabs')) {
  customElements.define('morphlet-tabs', MorphletTabs);
}
