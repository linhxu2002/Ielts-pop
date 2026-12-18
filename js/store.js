// Local persistence: progress, vocab (Leitner spaced repetition), XP, streak. Everything stays in this browser.
const KEY = 'ielts-pop-v1';
const DAY = 86400000;
const DEF = () => ({ name: '', goal: 30, sound: true, xp: 0, streak: 0, lastDay: '', days: {},
  vocab: {}, results: {}, drafts: {}, writing: {}, log: [], vday: {}, vgoal: 10, lastDeck: '', kinds: {}, time: {}, longest: 0, badges: {}, maxCombo: 0, reviewed: 0, instant: false, ai: { provider: 'none', key: '', model: '', base: '' } });

let S;
try { S = Object.assign(DEF(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = DEF(); }
S.ai = Object.assign(DEF().ai, S.ai || {});
export const state = S;
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage full/private mode */ } }

export const today = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

export function touchStreak() {
  const t = today();
  if (S.lastDay === t) return;
  S.streak = S.lastDay === today(Date.now() - DAY) ? S.streak + 1 : 1;
  S.lastDay = t; S.longest = Math.max(S.longest || 0, S.streak);
}
// streak shown to the user: still alive if you studied today or yesterday
export const currentStreak = () => (S.lastDay === today() || S.lastDay === today(Date.now() - DAY)) ? S.streak : 0;
export const studiedToday = () => S.lastDay === today();
export function logAct(type, info = {}) { S.log.push(Object.assign({ t: Date.now(), type }, info)); if (S.log.length > 400) S.log.splice(0, S.log.length - 400); save(); }
export function recordKinds(list) { list.forEach(({ kind, ok }) => { const k = S.kinds[kind] = S.kinds[kind] || { r: 0, t: 0 }; k.t++; if (ok) k.r++; }); save(); }
export function addTime(sec) { S.time[today()] = (S.time[today()] || 0) + sec; }
export function noteCombo(n) { if (n > (S.maxCombo || 0)) { S.maxCombo = n; save(); } }
export function addXp(n) {
  if (!n) return;
  touchStreak();
  S.xp += n; S.days[today()] = (S.days[today()] || 0) + n; save();
  document.dispatchEvent(new CustomEvent('xp'));
}
export const todayXp = () => S.days[today()] || 0;
export const level = () => { const l = Math.floor(Math.sqrt(S.xp / 40)) + 1; const lo = 40 * (l - 1) ** 2, hi = 40 * l ** 2; return { l, pct: Math.round((S.xp - lo) / (hi - lo) * 100) }; };

// ---- vocab ----
const BOX_DAYS = [0, 1, 2, 4, 8, 16, 32];
export const vocabList = () => Object.values(S.vocab).sort((a, b) => b.added - a.added);
export const hasWord = w => !!S.vocab[w.toLowerCase()];
export function saveWord(o) {
  const k = o.w.toLowerCase().trim(); if (!k) return;
  const old = S.vocab[k];
  S.vocab[k] = Object.assign({ w: k, meaning: '', def: '', ph: '', ex: '', src: '', added: Date.now(), box: 0, due: Date.now(), seen: 0, right: 0 }, old, o, { w: k });
  if (!old) { addXp(5); logAct('word', { w: k }); } else save();
}
export function delWord(w) { delete S.vocab[w.toLowerCase()]; save(); }
// ---- MochiMochi-style levels: 0 new .. 5 mastered; reviews come at the "golden time" ----
export const LV_DELAY = [0, 4 * 3600e3, DAY, 3 * DAY, 7 * DAY, 21 * DAY];
export const isLearned = v => !!(v.learned || v.seen > 0);
export const learnedWords = () => vocabList().filter(isLearned);
export const unlearnedWords = () => vocabList().filter(v => !isLearned(v));
export const dueWords = () => learnedWords().filter(v => v.due <= Date.now()).sort((a, b) => a.due - b.due);
export function setLevel(k, lvl, delayMs) { const v = S.vocab[k]; if (!v) return; v.box = Math.max(0, Math.min(5, lvl)); v.due = Date.now() + (delayMs ?? LV_DELAY[v.box]); v.seen = (v.seen || 0) + 1; v.learned = true; save(); }
export function bumpV(kind, n = 1) { const d = S.vday[today()] = S.vday[today()] || { learn: 0, review: 0 }; d[kind] += n; save(); }
export const vToday = () => S.vday[today()] || { learn: 0, review: 0 };
export function grade(w, good) {
  const v = S.vocab[w]; if (!v) return;
  v.seen++; S.reviewed = (S.reviewed || 0) + 1;
  if (good) { v.right++; v.box = Math.min(v.box + 1, BOX_DAYS.length - 1); v.due = Date.now() + BOX_DAYS[v.box] * DAY; }
  else { v.box = 0; v.due = Date.now(); }
  addXp(good ? 2 : 1);
}

// ---- results ----
export function saveResult(id, r) {
  const arr = S.results[id] = S.results[id] || [];
  arr.push(Object.assign({ t: Date.now() }, r)); if (arr.length > 20) arr.shift(); save();
}
export const best = id => (S.results[id] || []).reduce((m, r) => Math.max(m, r.score ?? -1), -1);

export function exportData() { return JSON.stringify(S); }
export function importData(txt) {
  const o = JSON.parse(txt); if (typeof o !== 'object' || !o) throw new Error('bad file');
  Object.keys(S).forEach(k => delete S[k]); Object.assign(S, DEF(), o); save();
}
export function reset() { Object.keys(S).forEach(k => delete S[k]); Object.assign(S, DEF()); save(); }
