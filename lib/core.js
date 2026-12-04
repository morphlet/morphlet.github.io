/**
 * Morphlet core: geometry and physics. No DOM, no dependencies.
 * Units are CSS pixels, seconds and tab indices.
 */

export const SPRING = Object.freeze({ stiffness: 150, damping: 21 });
export const GOO = Object.freeze({ blur: 4, gain: 24, offset: -11.5 });
export const SIZE = Object.freeze({ bar: 40, slot: 26, pill: 24, pad: 22, inset: 18, dot: 3.5 });

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Advance a spring `{ x, v }` in place towards `to`. Four sub-steps, dt capped at 1/30 s. */
export function stepSpring(s, to, dt, { stiffness = SPRING.stiffness, damping = SPRING.damping } = {}) {
  const h = clamp(dt, 0, 1 / 30) / 4;
  for (let i = 0; i < 4; i++) {
    s.v += (stiffness * (to - s.x) - damping * s.v) * h;
    s.x += s.v * h;
  }
  return s;
}

export const isAtRest = (s, to) => Math.abs(to - s.x) < 0.002 && Math.abs(s.v) < 0.02;

export const dampingRatio = (stiffness, damping) => damping / (2 * Math.sqrt(stiffness));

/** Unit step response as `[time, x, v]` samples. */
export function simulate(stiffness, damping, duration = 1.2, rate = 240) {
  const s = { x: 0, v: 0 }, h = 1 / rate, out = [];
  for (let i = 0; i <= Math.round(duration * rate); i++) {
    out.push([i * h, s.x, s.v]);
    s.v += (stiffness * (1 - s.x) - damping * s.v) * h;
    s.x += s.v * h;
  }
  return out;
}

/** How selected tab `i` is when the indicator is at `x`: 1 on it, 0 a full tab away. */
export const weight = (i, x) => Math.max(0, 1 - Math.abs(i - x));

/** Pour curves at progress `f` from 0 to 1. */
export const pour = (f) => ({
  head: 1 - (1 - Math.min(1, f * 1.8)) ** 2,
  tail: Math.max(0, (f - 0.45) / 0.55) ** 2,
  pinch: Math.sin(Math.PI * f),
});

/** Pill rectangle for box `{ x, y, w, h }` (centre and size) filled to `n` from 0 to 1. */
export function blob(b, n) {
  const height = n > 0.02 ? b.h * Math.min(1, n * 1.5) : 0;
  const width = n > 0.02 ? Math.max(height, b.w * n) : 0;
  return { x: b.x - width / 2, y: b.y - height / 2, width, height, rx: height / 2 };
}

/** Strand measurements between boxes `A` and `B`, in a frame whose x axis runs A to B. */
export function strandParts(A, B, f) {
  const dx = B.x - A.x, dy = B.y - A.y, length = Math.hypot(dx, dy), k = A.h / 24;
  const { head, tail, pinch } = pour(f);
  return {
    length,
    head: length * head,
    tail: length * tail,
    end: (k * (18 - 7 * pinch)) / 2,
    waist: (k * (14 - 5 * pinch)) / 2,
    angle: (Math.atan2(dy, dx) * 180) / Math.PI,
  };
}

/** SVG path and transform for the strand. Empty strings when there is nothing to draw. */
export function strand(A, B, f) {
  if (f < 0.01 || f > 0.99) return { d: '', transform: '' };
  const { head: z, tail: a, end: t, waist: n, angle } = strandParts(A, B, f), m = (a + z) / 2;
  return {
    d: `M${a} ${-t}Q${m} ${-n} ${z} ${-t}A${t} ${t} 0 0 1 ${z} ${t}Q${m} ${n} ${a} ${t}A${t} ${t} 0 0 1 ${a} ${-t}Z`,
    transform: `translate(${A.x} ${A.y}) rotate(${angle})`,
  };
}

/**
 * Everything needed to draw one frame.
 * `widths` are pill widths (label width + SIZE.pad); `x` is the indicator position.
 */
export function frame(widths, x, { y = SIZE.bar / 2, origin = 0 } = {}) {
  const n = widths.length;
  x = clamp(x, 0, Math.max(0, n - 1));
  let width = 0;
  const tabs = widths.map((pw, i) => {
    const w = weight(i, x), slot = SIZE.slot + (pw - SIZE.inset) * w, start = origin + width;
    width += slot;
    return {
      weight: w, slot, start, center: start + slot / 2,
      dotOpacity: 1 - Math.min(1, w * 4),
      labelOpacity: clamp(w * 2.5 - 1.5, 0, 1),
      labelScale: 0.6 + 0.4 * w,
    };
  });
  const box = (i) => ({ x: tabs[i].center, y, w: widths[i], h: SIZE.pill });
  const none = { x: 0, y, width: 0, height: 0, rx: 0 };
  const a = clamp(Math.floor(x), 0, Math.max(0, n - 2));
  const f = n ? x - a : 0;
  return {
    x, width, tabs, index: a, f,
    from: n ? blob(box(a), 1 - f) : none,
    to: n > 1 ? blob(box(a + 1), f) : none,
    strand: n > 1 ? strand(box(a), box(a + 1), f) : { d: '', transform: '' },
  };
}

/** `values` for an feColorMatrix that passes RGB and maps alpha to gain * alpha + offset. */
export const gooMatrix = (gain = GOO.gain, offset = GOO.offset) =>
  `1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 ${gain} ${offset}`;

/** The blurred alpha at which the threshold starts to let a pixel through. */
export const edgeAlpha = (gain = GOO.gain, offset = GOO.offset) => -offset / gain;
