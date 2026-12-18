import { $, $$, esc, rich, wrapWords, fmt, toast, confetti, blip } from './util.js';
import { state, save, addXp, hasWord, logAct } from './store.js';
import { renderVisual } from './charts.js';
import { aiReady, ask, writingPrompt, writeStats, md, SYS } from './ai.js';

const CHECKS = {
  ac1: ['Có câu paraphrase lại đề bài', 'Có đoạn Overview nêu xu hướng/đặc điểm chính', 'Có số liệu cụ thể để so sánh (không chép hết)', 'Không đưa ý kiến cá nhân', 'Đủ 150 từ trở lên', 'Đã đọc lại và sửa lỗi'],
  gt1: ['Mở thư đúng (Dear Sir or Madam / Dear + tên)', 'Nêu mục đích ngay đoạn đầu', 'Đủ mọi ý đề yêu cầu', 'Giọng văn đúng (trang trọng / thân mật)', 'Kết thư đúng (Yours faithfully / sincerely)', 'Đủ 150 từ trở lên'],
  t2: ['Trả lời đủ mọi phần của câu hỏi', 'Có quan điểm rõ ràng xuyên suốt', 'Mỗi đoạn thân bài: 1 ý chính + giải thích + ví dụ', 'Có mở bài và kết luận', 'Dùng từ nối tự nhiên, câu đa dạng', 'Đủ 250 từ trở lên']
};
export const kindOf = (DATA, id) => ['ac1', 'gt1', 't2'].find(k => DATA.writing[k].some(t => t.id === id));

export function renderWriting(el, id, DATA) {
  const k = kindOf(DATA, id), t = k && DATA.writing[k].find(x => x.id === id);
  if (!t) { el.innerHTML = '<div class="card">Không tìm thấy đề 🙈</div>'; return; }
  const rec = state.writing[id] = state.writing[id] || { text: '', done: false, checks: [] };
  const min = t.task === 1 ? 150 : 250;
  let tmMin = t.task === 1 ? 20 : 40, left = tmMin * 60, tm = null, fb = false;
  const wc = s => (s.trim().match(/\S+/g) || []).length;

  el.innerHTML = `<div class="row"><h1 class="grow">✍️ ${esc(t.title)}</h1></div><div class="row"><span class="chip timer" id="tm">⏱ ${fmt(left)}</span><label class="small row" style="gap:6px">Thời gian <input id="tmMin" type="number" inputmode="numeric" min="1" max="180" value="${tmMin}" style="width:68px;border:2px solid var(--line);border-radius:12px;padding:6px 8px;background:#fff"> phút</label><button class="btn sm ghost" id="tmBtn">▶ Bắt đầu tính giờ</button></div>
  <div class="card tint-mint"><p data-ctx data-src="Writing ${esc(id)}">${wrapWords(esc(t.prompt), hasWord)}</p>${renderVisual(t.visual)}${t.image ? `<img class="chart" src="${esc(t.image)}" alt="${esc(t.desc || 'Biểu đồ')}">` : ''}<p class="small muted">${esc(t.instr)}</p></div>
  <div class="card"><textarea class="write" id="txt" placeholder="Viết bài của bạn ở đây… (tự lưu nháp)" spellcheck="true" autocapitalize="sentences">${esc(rec.text)}</textarea>
    <div class="row gap"><span class="wc" id="wc"></span><span class="grow"></span><button class="btn mint" id="done">✅ Xong, xem phản hồi</button></div></div>
  <div id="fb"></div>`;
  const txt = $('#txt', el);
  const upd = () => { const n = wc(txt.value), c = $('#wc'); c.textContent = `${n} từ / tối thiểu ${min}`; c.className = 'wc ' + (n >= min ? 'good' : 'low'); };
  txt.oninput = () => { rec.text = txt.value; save(); upd(); }; upd();
  $('#tmMin').onchange = e => { tmMin = Math.max(1, Math.min(180, Math.round(+e.target.value) || tmMin)); e.target.value = tmMin; if (!tm) { left = tmMin * 60; $('#tm').textContent = '⏱ ' + fmt(left); $('#tm').classList.remove('low'); } };
  $('#tmBtn').onclick = () => { if (tm) { clearInterval(tm); tm = null; $('#tmBtn').textContent = '▶ Tiếp tục'; $('#tmMin').disabled = false; } else { if (left <= 0) left = tmMin * 60; $('#tmMin').disabled = true; tm = setInterval(() => { left--; $('#tm').textContent = '⏱ ' + fmt(left); $('#tm').classList.toggle('low', left < Math.min(120, tmMin * 6)); if (left <= 0) { clearInterval(tm); tm = null; toast('⏰ Hết giờ rồi!'); blip(false, state.sound); } }, 1000); $('#tmBtn').textContent = 'Tạm dừng'; } };
  $('#done').onclick = () => {
    if (wc(txt.value) < 30 && !confirm('Bài còn rất ngắn. Vẫn xem phản hồi?')) return;
    clearInterval(tm); tm = null; showFeedback();
  };
  function showFeedback() {
    const text = txt.value, st = writeStats(text), first = !rec.done;
    if (first) { rec.done = true; save(); addXp(30); logAct('writing', { id, words: st.words }); confetti(30); blip(true, state.sound); }
    const stats = `<div class="card tint-sky"><h3>📊 Thống kê nhanh (tính ngay trên máy)</h3><div class="row"><span class="chip">${st.words} từ</span><span class="chip">${st.sents} câu</span><span class="chip">${st.paras} đoạn</span><span class="chip">TB ${st.avg} từ/câu</span><span class="chip">${st.uniq}% từ khác nhau</span></div>
      <p>${st.words < min ? `⚠️ Chưa đủ ${min} từ (thiếu ${min - st.words}). Thiếu từ bị trừ điểm.` : '✅ Đủ số từ yêu cầu.'}
      ${t.task === 2 && st.paras < 4 ? '<br>⚠️ Task 2 thường nên có 4–5 đoạn.' : ''}
      ${st.avg && st.avg < 12 ? '<br>💡 Câu hơi ngắn — thử nối ý bằng mệnh đề phụ (although, which…).' : ''}${st.avg > 30 ? '<br>💡 Câu hơi dài — dễ mất kiểm soát ngữ pháp.' : ''}</p>
      <p><b>Từ nối đã dùng:</b> ${st.links.length ? st.links.map(esc).join(', ') : '<span class="muted">chưa thấy từ nối nào</span>'}</p>
      ${st.rep.length ? `<p><b>Từ lặp nhiều:</b> ${st.rep.map(([w, n]) => `${esc(w)} (${n}×)`).join(', ')} — thử dùng từ đồng nghĩa.</p>` : ''}</div>`;
    const chk = `<div class="card"><h3>🧐 Tự chấm bằng checklist</h3>${CHECKS[k].map((c, i) => `<label class="check"><input type="checkbox" data-c="${i}" ${rec.checks.includes(i) ? 'checked' : ''}><span>${esc(c)}</span></label>`).join('')}<div id="chkMsg" class="small muted"></div></div>`;
    const ai = `<div class="card tint-lav"><h3>🤖 Nhờ AI chấm</h3>${aiReady() ? '<button class="btn lav" id="aiBtn">Chấm bài bằng AI</button>' : '<p class="small">Chưa có key AI — không sao! Bạn vẫn nhờ AI chấm miễn phí theo cách này:</p>'}
      <div class="row gap"><button class="btn ghost sm" id="cpBtn">📋 Copy bài + yêu cầu chấm</button><a class="btn ghost sm" target="_blank" rel="noopener" href="https://chatgpt.com/">Mở ChatGPT</a><a class="btn ghost sm" target="_blank" rel="noopener" href="https://gemini.google.com/">Mở Gemini</a></div>
      <p class="small muted">Dán nội dung vừa copy vào ChatGPT/Gemini bản miễn phí để nhận nhận xét. Muốn chấm ngay trong app? Thêm key miễn phí ở Cài đặt.</p><div id="aiOut" class="md"></div></div>`;
    const model = !(t.model || t.tips) ? '<div class="card tint-sky"><h3>ℹ️ Đề này chưa có bài mẫu</h3><p class="small">Đề do AI sinh nên chưa kèm bài mẫu. Hãy dùng thống kê, checklist ở trên, hoặc nhờ AI chấm để biết chỗ cần sửa.</p></div>' : `<div class="card"><h3>🏆 Bài mẫu</h3><details><summary class="btn ghost sm">Xem bài mẫu (viết xong hãy xem nhé!)</summary><div class="gap" data-ctx data-src="Writing ${esc(id)}">${wrapWords(rich(t.model), hasWord)}</div></details>
      <h3 class="gap">💡 Mẹo làm bài</h3><div data-ctx data-src="Writing ${esc(id)}">${wrapWords(rich(t.tips), hasWord)}</div><p class="small muted">Chạm vào từ bất kỳ để lưu vào sổ từ.</p></div>`;
    $('#fb').innerHTML = stats + chk + ai + model; $('#fb').scrollIntoView({ behavior: 'smooth' });
    const msg = () => { const n = rec.checks.length; $('#chkMsg').textContent = `${n}/${CHECKS[k].length} mục đạt` + (n === CHECKS[k].length ? ' — tuyệt vời! 🎉' : ''); };
    $$('[data-c]').forEach(c => c.onchange = () => { const i = +c.dataset.c; rec.checks = rec.checks.filter(x => x !== i); if (c.checked) rec.checks.push(i); save(); msg(); }); msg();
    const req = writingPrompt(t.task, t.prompt + (t.visual ? '\n[The task includes a chart/diagram: ' + t.visual.title + ']' : t.image ? '\n[The task includes a chart. Description of the chart: ' + (t.desc || '') + ']' : '') + '\n' + t.instr, text);
    $('#cpBtn').onclick = async () => { try { await navigator.clipboard.writeText(req); toast('Đã copy! Dán vào ChatGPT/Gemini nhé 📋'); } catch (e) { $('#aiOut').innerHTML = `<p>Không copy tự động được — hãy chép đoạn dưới:</p><textarea class="write" style="min-height:160px" readonly>${esc(req)}</textarea>`; } };
    if ($('#aiBtn')) $('#aiBtn').onclick = async () => { $('#aiBtn').disabled = true; $('#aiOut').textContent = '⏳ AI đang đọc bài của bạn…'; try { $('#aiOut').innerHTML = md(await ask(req, SYS)); addXp(5); } catch (e) { $('#aiOut').innerHTML = '<p>😿 ' + esc(e.message) + '</p>'; } $('#aiBtn').disabled = false; };
  }
  if (rec.done && rec.text) { /* returning: let the user re-open feedback */ $('#done').textContent = '👀 Xem lại phản hồi'; }
  return () => clearInterval(tm);
}
