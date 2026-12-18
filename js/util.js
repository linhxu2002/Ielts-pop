export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// allow only <b>/<i> from trusted dataset markup; everything else is escaped
export const rich = s => esc(s).replace(/&lt;(\/?)(b|i)&gt;/g, '<$1$2>').replace(/\n/g, '<br>');
const WORD = /(<[^>]+>|&[#a-z0-9]+;)|([A-Za-z][A-Za-z'’-]*[A-Za-z]|[A-Za-z])/g;
// wrap English words in tappable spans (input must already be escaped/sanitised html)
export const wrapWords = (html, saved) => html.replace(WORD, (m, tag, word) => {
  if (tag) return tag;
  const k = word.toLowerCase().replace(/’/g, "'");
  return `<span class="w${saved && saved(k) ? ' sv' : ''}" data-w="${k}">${word}</span>`;
});
export const fmt = s => { s = Math.max(0, Math.round(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const norm = s => String(s ?? '').toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' %£$.\-\/:]/g, ' ').replace(/\s+/g, ' ').trim().replace(/[.\-]+$/g, '').trim();

// ---- grading ----
export const weight = it => it.kind === 'multi2' ? 2 : 1;
export function gradeItem(it, val) {
  if (it.kind === 'multi2') {
    const got = Array.isArray(val) ? val : [];
    const pts = got.filter(x => it.ans.includes(x)).length;
    return { pts, max: 2, ok: pts === 2 };
  }
  if (val == null || val === '') return { pts: 0, max: 1, ok: false };
  const v = norm(val);
  const ok = it.ans.some(a => norm(a) === v || (it.kind === 'gap' && stripArt(norm(a)) === stripArt(v)));
  return { pts: ok ? 1 : 0, max: 1, ok };
}
const stripArt = s => s.replace(/^(the|a|an) /, '');

// approximate raw-score -> band (out of 40). Official conversion varies slightly per test.
const TABLES = {
  listening: [[39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [26, 6.5], [23, 6], [18, 5.5], [16, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5]],
  ac: [[39, 9], [37, 8.5], [35, 8], [33, 7.5], [30, 7], [27, 6.5], [23, 6], [19, 5.5], [15, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5]],
  gt: [[40, 9], [39, 8.5], [37, 8], [36, 7.5], [34, 7], [32, 6.5], [30, 6], [27, 5.5], [23, 5], [19, 4.5], [15, 4], [12, 3.5], [9, 3], [6, 2.5]]
};
export function band(kind, raw) { for (const [m, b] of TABLES[kind]) if (raw >= m) return b; return 2; }

export function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2200);
}
export function confetti(n = 60) {
  const cols = ['#FF8FAB', '#FFD966', '#7FDDBF', '#8CC8FF', '#C3A6FF', '#FFB88C'];
  for (let i = 0; i < n; i++) {
    const c = document.createElement('i'); c.className = 'confetti';
    c.style.left = Math.random() * 100 + 'vw'; c.style.background = cols[i % cols.length];
    c.style.setProperty('--dx', (Math.random() * 200 - 100) + 'px'); c.style.animationDuration = 1.6 + Math.random() * 1.6 + 's';
    c.style.animationDelay = Math.random() * .4 + 's'; document.body.appendChild(c); setTimeout(() => c.remove(), 3800);
  }
}
let actx;
export function blip(ok = true, on = true) {
  if (!on) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const seq = ok ? [660, 880] : [300, 220];
    seq.forEach((f, i) => { const o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(actx.destination);
      const t = actx.currentTime + i * .11; g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .18); o.start(t); o.stop(t + .2); });
  } catch (e) { /* audio unavailable */ }
}

// ---- speech (text-to-speech) ----
let VOICES = [];
const loadV = () => { try { VOICES = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)); } catch (e) { VOICES = []; } };
try { loadV(); speechSynthesis.onvoiceschanged = loadV; } catch (e) { /* no TTS */ }
const FEM = /samantha|karen|moira|tessa|fiona|serena|kate|victoria|allison|ava|susan|female|zira|libby|sonia|hazel/i;
const MAL = /daniel|alex|oliver|arthur|fred|aaron|tom|james|male|david|mark|ryan|guy|george/i;
export function voiceFor(g, idx = 0) {
  const pool = VOICES.filter(v => (g === 'f' ? FEM : MAL).test(v.name));
  const gb = pool.filter(v => /GB/i.test(v.lang)); const p = gb.length ? gb : pool.length ? pool : VOICES;
  return p[idx % (p.length || 1)] || null;
}
export function say(text, { g = 'f', rate = .92, pitch = 1, idx = 0, onend } = {}) {
  try {
    const u = new SpeechSynthesisUtterance(text); const v = voiceFor(g, idx); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB';
    u.rate = rate; u.pitch = pitch; if (onend) { u.onend = onend; u.onerror = onend; } speechSynthesis.speak(u); return true;
  } catch (e) { return false; }
}
export const stopSay = () => { try { speechSynthesis.cancel(); } catch (e) { /* noop */ } };
