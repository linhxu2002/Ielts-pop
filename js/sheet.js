// Bottom sheet shown when tapping an English word: dictionary + free translation + save to vocab notebook.
import { $, esc, toast, say } from './util.js';
import { state, hasWord, saveWord, delWord } from './store.js';
import { lookup, translate } from './ai.js';

export function closeSheet() { $('#sheetRoot').innerHTML = ''; }
const sentenceOf = (el, w) => {
  const box = el.closest('[data-ctx]') || el.parentElement; const t = (box?.textContent || '').replace(/\s+/g, ' ').trim();
  const ss = (t.match(/[^.!?]+[.!?]*\s*/g) || [t]).map(x => x.trim()); const re = new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i');
  return (ss.find(s => re.test(s)) || '').slice(0, 300);
};
export async function openWord(el) {
  const w = el.dataset.w, old = state.vocab[w], src = el.closest('[data-src]')?.dataset.src || '';
  const root = $('#sheetRoot'); const ex0 = old?.ex || sentenceOf(el, w);
  root.innerHTML = `<div class="scrim"></div><div class="sheet" role="dialog" aria-label="Từ vựng">
    <div class="row"><span class="wd">${esc(w)}</span><button class="btn sm ghost" id="shSay" aria-label="Nghe phát âm">🔊</button><span class="ph" id="shPh">${esc(old?.ph || '')}</span><span class="grow"></span><button class="btn sm ghost" id="shX" aria-label="Đóng">✕</button></div>
    <div class="small muted" id="shDef">${esc(old?.def || 'Đang tra từ điển…')}</div>
    <label class="small"><b>Nghĩa tiếng Việt</b><input id="shMean" value="${esc(old?.meaning || '')}" placeholder="Đang dịch… (hoặc tự nhập)" autocapitalize="off"></label>
    <label class="small"><b>Câu ví dụ</b><textarea id="shEx" rows="2">${esc(ex0)}</textarea></label>
    <div class="row"><button class="btn mint grow" id="shSave">${old ? '💾 Cập nhật' : '⭐ Lưu vào sổ từ'}</button>
    <a class="btn ghost sm" target="_blank" rel="noopener" href="https://translate.google.com/?sl=en&tl=vi&text=${encodeURIComponent(w)}">Google Dịch</a>
    ${old ? '<button class="btn ghost sm" id="shDel">🗑</button>' : ''}</div></div>`;
  const alive = () => document.body.contains($('#shMean'));
  $('.scrim', root).onclick = $('#shX').onclick = closeSheet;
  $('#shSay').onclick = () => say(w, { g: 'f', rate: .85 });
  say(w, { g: 'f', rate: .85 });
  $('#shSave').onclick = () => {
    saveWord({ w, meaning: $('#shMean').value.trim(), def: $('#shDef').dataset.def || old?.def || '', ph: $('#shPh').textContent, ex: $('#shEx').value.trim(), src });
    document.querySelectorAll(`.w[data-w="${CSS.escape(w)}"]`).forEach(n => n.classList.add('sv')); toast('Đã lưu "' + w + '" ✨'); closeSheet();
  };
  if ($('#shDel')) $('#shDel').onclick = () => { delWord(w); document.querySelectorAll(`.w[data-w="${CSS.escape(w)}"]`).forEach(n => n.classList.remove('sv')); toast('Đã xoá'); closeSheet(); };
  // async enrichment
  const cands = [...new Set([w, w.replace(/ies$/, 'y'), w.replace(/(es|s)$/, ''), w.replace(/(ed|ing|ly)$/, '')])];
  let info = null; for (const c of cands) { info = await lookup(c); if (info || !alive()) break; }
  if (!alive()) return;
  if (info) { const d = (info.pos ? `(${info.pos}) ` : '') + info.def; $('#shDef').textContent = d; $('#shDef').dataset.def = d; if (!old?.ph) $('#shPh').textContent = info.ph; }
  else $('#shDef').textContent = hasWord(w) ? (old.def || '') : 'Không tra được định nghĩa (có thể đang offline). Bạn vẫn lưu từ được.';
  if (!$('#shMean').value) { const t = await translate(w); if (alive() && t && !$('#shMean').value) $('#shMean').value = t; else if (alive() && !t) $('#shMean').placeholder = 'Tự nhập nghĩa nhé'; }
}
