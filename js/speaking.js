import { $, $$, esc, rich, wrapWords, fmt, toast, confetti, blip, say, stopSay } from './util.js';
import { state, save, addXp, hasWord, logAct } from './store.js';
import { aiReady, ask, speakingPrompt, md, SYS } from './ai.js';

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const CHECK = ['Nói trôi chảy, ít ngập ngừng', 'Mở rộng ý: lý do + ví dụ', 'Dùng từ nối & từ vựng đa dạng', 'Ngữ pháp đúng, thì phù hợp', 'Phát âm rõ ràng, có nhấn nhá'];

export function renderSpeaking(el, id, DATA) {
  const set = DATA.speaking.find(s => s.id === id);
  if (!set) { el.innerHTML = '<div class="card">Không tìm thấy bộ đề 🙈</div>'; return; }
  const prog = state.writing['sp-' + id] = state.writing['sp-' + id] || { done: {} };
  let part = 'p1', prepSec = 60, talkSec = 120, qi = 0, stream = null, mr = null, chunks = [], url = '', recog = null, tmId = null, left = 0;
  const W = t => wrapWords(rich(t), hasWord);

  const cleanup = () => { clearInterval(tmId); stopSay(); try { recog && recog.stop(); } catch (e) { /* ok */ } try { mr && mr.state !== 'inactive' && mr.stop(); } catch (e) { /* ok */ } stream && stream.getTracks().forEach(t => t.stop()); url && URL.revokeObjectURL(url); };

  function draw() {
    cleanup(); url = ''; const p = set[part];
    const qs = part === 'p2' ? [p.card + ' — ' + p.bullets.join('; ') + '; ' + p.last] : p.qs;
    const q = qs[Math.min(qi, qs.length - 1)];
    el.innerHTML = `<h1>🎤 ${esc(set.title)}</h1>
    <div class="seg">${[['p1', 'Part 1'], ['p2', 'Part 2'], ['p3', 'Part 3']].map(([k, n]) => `<button data-p="${k}" class="${k === part ? 'on' : ''}">${n}${prog.done[k] ? ' ✓' : ''}</button>`).join('')}</div>
    <div class="card tint-sun gap"><div class="small muted">${esc(p.topic)}</div>
      ${part === 'p2' ? `<h2 data-ctx data-src="Speaking ${esc(id)}">${wrapWords(esc(p.card), hasWord)}</h2><p>You should say:</p><ul>${p.bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul><p>${esc(p.last)}</p>
        <div class="row"><label class="small row" style="gap:6px">Chuẩn bị <input id="prepS" type="number" inputmode="numeric" min="10" max="300" value="${prepSec}" style="width:68px;border:2px solid var(--line);border-radius:12px;padding:6px 8px;background:#fff"> giây</label><label class="small row" style="gap:6px">Nói <input id="talkS" type="number" inputmode="numeric" min="30" max="600" value="${talkSec}" style="width:68px;border:2px solid var(--line);border-radius:12px;padding:6px 8px;background:#fff"> giây</label></div>
        <div class="row gap"><button class="btn sky" id="prep">🧠 Bắt đầu chuẩn bị</button><span class="chip timer" id="tm">⏱ --:--</span></div>`
        : `<div class="row"><span class="qn">${qi + 1}</span><b class="grow" style="font-size:1.15rem" data-ctx data-src="Speaking ${esc(id)}">${wrapWords(esc(q), hasWord)}</b></div>
        <div class="row gap"><button class="btn ghost sm" id="hear">🔊 Nghe giám khảo hỏi</button><span class="grow"></span>${qi > 0 ? '<button class="btn ghost sm" id="pq">← Trước</button>' : ''}${qi < qs.length - 1 ? '<button class="btn sky sm" id="nq">Câu sau →</button>' : ''}</div>`}
    </div>
    <div class="card"><h3>🎙 Luyện nói</h3>
      <div class="row"><button class="btn" id="rec">🔴 Bắt đầu ghi âm</button>${SR ? '<button class="btn ghost" id="stt">📝 Chuyển giọng nói thành chữ</button>' : ''}${part === 'p2' ? `<span class="chip timer" id="tm2">⏱ ${fmt(talkSec)}</span>` : ''}<span id="recDot"></span></div>
      <div id="player" class="gap"></div>
      <label class="small"><b>Bản chữ (gõ/sửa tay hoặc dùng nút nhận dạng)</b><textarea class="write" id="tr" style="min-height:110px" placeholder="Nhập lại câu trả lời của bạn để nhận xét…"></textarea></label>
      <div class="row gap">${aiReady() ? '<button class="btn lav" id="aiBtn">🤖 Nhận xét bằng AI</button>' : ''}<button class="btn ghost sm" id="cp">📋 Copy để hỏi ChatGPT/Gemini</button></div><div id="aiOut" class="md gap"></div></div>
    <div class="card"><h3>✅ Tự đánh giá</h3>${CHECK.map((c, i) => `<label class="check"><input type="checkbox" data-c="${i}"><span>${esc(c)}</span></label>`).join('')}
      <button class="btn mint block gap" id="fin">${prog.done[part] ? '✓ Đã hoàn thành' : '🎉 Hoàn thành phần này (+20 XP)'}</button></div>
    <div class="card"><details><summary class="btn ghost sm">👀 Xem câu trả lời mẫu</summary><div class="gap">${part === 'p2' ? p.sample.map(s => `<p data-ctx data-src="Speaking ${esc(id)}">${W(s)}</p>`).join('') : p.sample.map(s => `<p data-ctx data-src="Speaking ${esc(id)}">${W(s)}</p>`).join('')}
      <h3>🔑 Từ & cụm hay</h3><p data-ctx data-src="Speaking ${esc(id)}">${W(p.words)}</p></div></details></div>`;
    wire(p, q);
  }
  function wire(p, q) {
    $$('[data-p]').forEach(b => b.onclick = () => { part = b.dataset.p; qi = 0; draw(); });
    if ($('#hear')) $('#hear').onclick = () => say(q, { g: 'f', rate: .9 });
    if ($('#nq')) $('#nq').onclick = () => { qi++; draw(); }; if ($('#pq')) $('#pq').onclick = () => { qi--; draw(); };
    const countdown = (sec, node, done) => { clearInterval(tmId); left = sec; node.textContent = '⏱ ' + fmt(left); tmId = setInterval(() => { left--; node.textContent = '⏱ ' + fmt(left); node.classList.toggle('low', left <= 10); if (left <= 0) { clearInterval(tmId); blip(false, state.sound); toast('⏰ Hết giờ!'); done && done(); } }, 1000); };
    if ($('#prepS')) { $('#prepS').onchange = e => { prepSec = Math.max(10, Math.min(300, Math.round(+e.target.value) || 60)); e.target.value = prepSec; }; $('#talkS').onchange = e => { talkSec = Math.max(30, Math.min(600, Math.round(+e.target.value) || 120)); e.target.value = talkSec; $('#tm2').textContent = '⏱ ' + fmt(talkSec); }; }
    if ($('#prep')) $('#prep').onclick = () => countdown(prepSec,  $('#tm'), () => toast('Đến lúc nói rồi! Bấm ghi âm 🎙'));
    // recording
    $('#rec').onclick = async () => {
      if (mr && mr.state === 'recording') { mr.stop(); return; }
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { toast('Cần mở app bằng HTTPS (vd GitHub Pages) để dùng mic'); return; }
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { toast('Chưa được cấp quyền micro 🎙'); return; }
      const mime = ['audio/mp4', 'audio/webm', 'audio/ogg'].find(m => MediaRecorder.isTypeSupported(m));
      mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined); chunks = [];
      mr.ondataavailable = e => e.data.size && chunks.push(e.data);
      mr.onstop = () => { stream.getTracks().forEach(t => t.stop()); clearInterval(tmId); url && URL.revokeObjectURL(url); url = URL.createObjectURL(new Blob(chunks, { type: mr.mimeType })); $('#player').innerHTML = `<audio controls src="${url}" style="width:100%"></audio><div class="small muted">Nghe lại để tự nhận xét: có ngập ngừng không? Phát âm đã rõ chưa?</div>`; $('#rec').textContent = '🔴 Ghi âm lại'; $('#recDot').innerHTML = ''; };
      mr.start(); $('#rec').textContent = '⏹ Dừng ghi âm'; $('#recDot').innerHTML = '<span class="rec"></span> đang ghi…';
      if (part === 'p2') countdown(talkSec, $('#tm2'));
    };
    if ($('#stt')) $('#stt').onclick = () => {
      if (recog) { recog.stop(); return; }
      recog = new SR(); recog.lang = 'en-GB'; recog.continuous = true; recog.interimResults = false;
      recog.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) $('#tr').value += (($('#tr').value ? ' ' : '') + e.results[i][0].transcript.trim()); };
      recog.onend = () => { recog = null; if ($('#stt')) $('#stt').textContent = '📝 Chuyển giọng nói thành chữ'; }; recog.onerror = () => toast('Không nhận dạng được (cần bật Dictation/Siri và kết nối mạng)');
      try { recog.start(); $('#stt').textContent = '⏹ Dừng nhận dạng'; } catch (e) { recog = null; }
    };
    const req = () => speakingPrompt(q, $('#tr').value);
    $('#cp').onclick = async () => { if (!$('#tr').value.trim()) { toast('Hãy nhập bản chữ câu trả lời trước'); return; } try { await navigator.clipboard.writeText(req()); toast('Đã copy! Dán vào ChatGPT/Gemini 📋'); } catch (e) { $('#aiOut').innerHTML = `<textarea class="write" style="min-height:140px" readonly>${esc(req())}</textarea>`; } };
    if ($('#aiBtn')) $('#aiBtn').onclick = async () => { if (!$('#tr').value.trim()) { toast('Hãy nhập bản chữ câu trả lời trước'); return; } $('#aiBtn').disabled = true; $('#aiOut').textContent = '⏳ AI đang nghe…'; try { $('#aiOut').innerHTML = md(await ask(req(), SYS)); addXp(5); } catch (e) { $('#aiOut').innerHTML = '<p>😿 ' + esc(e.message) + '</p>'; } $('#aiBtn').disabled = false; };
    $('#fin').onclick = () => { if (prog.done[part]) return; prog.done[part] = true; save(); addXp(20); logAct('speaking', { id, part }); confetti(30); blip(true, state.sound); $('#fin').textContent = '✓ Đã hoàn thành'; };
  }
  draw();
  return cleanup;
}
