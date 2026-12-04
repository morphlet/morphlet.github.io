export const THEMES = [
  { name: 'Graphite', pill: '#ffffff', label: '#111214', dot: '#8e8e93', bg: '#111214', ink: '#e8edf2' },
  { name: 'Cobalt', pill: '#2f6bff', label: '#ffffff', dot: '#8e8e93', bg: '#0b0e16', ink: '#e8edf2' },
  { name: 'Ember', pill: '#ff7a1a', label: '#1a0c02', dot: '#8e8e93', bg: '#130e0b', ink: '#e8edf2' },
  { name: 'Mint', pill: '#2bd9a0', label: '#03241a', dot: '#8e8e93', bg: '#0a1310', ink: '#e8edf2' },
  { name: 'Iris', pill: '#6e4bff', label: '#ffffff', dot: '#8e8e93', bg: '#0f0c18', ink: '#e8edf2' },
  { name: 'Paper', pill: '#111214', label: '#ffffff', dot: '#8e8e93', bg: '#f2f2ef', ink: '#1c1c1e', light: true },
];

export function applyTheme(el, t) {
  const vars = {
    '--morphlet-pill': t.pill, '--morphlet-label': t.label, '--morphlet-dot': t.dot,
    '--t-bg': t.bg, '--t-ink': t.ink, '--t-ring': t.light ? 'rgb(0 0 0 / .06)' : 'rgb(255 255 255 / .08)',
  };
  for (const k in vars) el.style.setProperty(k, vars[k]);
}

export async function copyText(button, text) {
  const was = button.textContent;
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = 'Copied';
  } catch {
    button.textContent = 'Press ⌘C or Ctrl+C';
  }
  setTimeout(() => { button.textContent = was; }, 1600);
}
