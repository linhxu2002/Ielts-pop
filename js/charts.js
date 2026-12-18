import { esc } from './util.js';
const COL = ['#FF8FAB', '#8CC8FF', '#7FDDBF', '#FFD966', '#C3A6FF', '#FFB88C'];
const W = 520, H = 300, L = 48, R = 14, T = 16, B = 52;

function legend(names) {
  return names.map((n, i) => `<g transform="translate(${L + i * 130},${H - 14})"><rect width="12" height="12" rx="3" fill="${COL[i % 6]}"/><text x="17" y="11" font-size="12" fill="#4A3F55">${esc(n)}</text></g>`).join('');
}
function axis(max, unit) {
  const step = niceStep(max); let s = '';
  for (let v = 0; v <= max + 1e-9; v += step) {
    const y = T + (H - T - B) * (1 - v / max);
    s += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" stroke="#F0E3D2"/><text x="${L - 6}" y="${y + 4}" font-size="11" text-anchor="end" fill="#8C8299">${v}</text>`;
  }
  return s + (unit ? `<text x="4" y="12" font-size="11" fill="#8C8299">${esc(unit)}</text>` : '');
}
const niceStep = m => { const r = m / 5, p = 10 ** Math.floor(Math.log10(r)), f = r / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };
const topOf = m => Math.ceil(m / niceStep(m)) * niceStep(m);

export function renderVisual(v) {
  if (!v) return '';
  const title = `<div class="center"><b>${esc(v.title || '')}</b></div>`;
  if (v.type === 'process') return title + `<div class="steps">${v.steps.map(s => `<div>${esc(s)}</div>`).join('')}</div>`;
  if (v.type === 'pie') {
    const tot = v.values.reduce((a, b) => a + b, 0); let a0 = -Math.PI / 2, s = '';
    v.values.forEach((val, i) => {
      const a1 = a0 + val / tot * 2 * Math.PI, big = a1 - a0 > Math.PI ? 1 : 0, cx = 150, cy = 150, r = 110;
      s += `<path d="M${cx} ${cy} L${cx + r * Math.cos(a0)} ${cy + r * Math.sin(a0)} A${r} ${r} 0 ${big} 1 ${cx + r * Math.cos(a1)} ${cy + r * Math.sin(a1)} Z" fill="${COL[i % 6]}" stroke="#fff" stroke-width="3"/>`;
      const m = (a0 + a1) / 2; s += `<text x="${cx + r * .62 * Math.cos(m)}" y="${cy + r * .62 * Math.sin(m) + 4}" font-size="13" font-weight="800" text-anchor="middle" fill="#4A3F55">${val}${esc(v.unit || '')}</text>`;
      s += `<g transform="translate(300,${90 + i * 28})"><rect width="14" height="14" rx="4" fill="${COL[i % 6]}"/><text x="22" y="12" font-size="14" fill="#4A3F55">${esc(v.labels[i])}</text></g>`;
      a0 = a1;
    });
    return title + `<svg class="chart" viewBox="0 0 ${W} 300" role="img" aria-label="${esc(v.title)}">${s}</svg>`;
  }
  const max = topOf(Math.max(...v.series.flatMap(s => s.values))), n = v.categories.length, pw = W - L - R, ph = H - T - B;
  let s = axis(max, v.unit);
  v.categories.forEach((c, i) => { const x = v.type === 'line' ? L + pw * (n === 1 ? .5 : i / (n - 1)) : L + pw * (i + .5) / n; s += `<text x="${x}" y="${H - B + 18}" font-size="12" text-anchor="middle" fill="#4A3F55">${esc(c)}</text>`; });
  if (v.type === 'line') {
    v.series.forEach((se, k) => {
      const pts = se.values.map((val, i) => [L + pw * (n === 1 ? .5 : i / (n - 1)), T + ph * (1 - val / max)]);
      s += `<polyline fill="none" stroke="${COL[k % 6]}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" points="${pts.map(p => p.join(',')).join(' ')}"/>` + pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="5" fill="#fff" stroke="${COL[k % 6]}" stroke-width="3"/>`).join('');
    });
  } else {
    const gw = pw / n * .8, bw = gw / v.series.length;
    v.series.forEach((se, k) => se.values.forEach((val, i) => {
      const h = ph * val / max, x = L + pw * (i + .5) / n - gw / 2 + k * bw;
      s += `<rect x="${x}" y="${T + ph - h}" width="${bw - 3}" height="${h}" rx="5" fill="${COL[k % 6]}"/><text x="${x + (bw - 3) / 2}" y="${T + ph - h - 4}" font-size="10" text-anchor="middle" fill="#4A3F55">${val}</text>`;
    }));
  }
  return title + `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(v.title)}">${s}${legend(v.series.map(x => x.name))}</svg>`;
}
