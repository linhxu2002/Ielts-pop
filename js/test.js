// Reading & Listening test runner with auto-grading and per-question explanations.
import { $, $$, esc, rich, wrapWords, fmt, toast, confetti, blip, say, stopSay, gradeItem, band, weight, pick, norm } from './util.js';
import { state, save, addXp, hasWord, saveResult, logAct, recordKinds, noteCombo } from './store.js';
import { mascot } from './mascot.js';
import { aiReady, ask, explainPrompt, translate, md } from './ai.js';

const saved = k => hasWord(k);
const W = t => wrapWords(esc(t), saved);

const SENT = /[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g;
const STOPW = new Set('that this with from have were been they their there which what when where would could should about into than then them these those also very more most much some such only over after before because while does your will can for and the are was not but its our'.split(' '));
const wordsOf = t => (t.toLowerCase().match(/[a-z0-9'-]+/g) || []).filter(w => w.length > 3 && !STOPW.has(w));
const clip = (t, n = 230) => t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + '…' : t;
// best-effort location of the answer in the passage/script (used when the source has no written explanation)
function hintFor(it, part) {
  const isRead = !!part.passage, paras = isRead ? part.passage.paras : part.script;
  let scope = paras;
  if (it.kind === 'match' && isRead && paras.some(p => p[0])) {
    const m = /^paragraph ([a-z])$/i.exec(it.q.trim()), lab = m ? m[1].toUpperCase() : String(it.ans[0] || '').toUpperCase();
    const p = paras.find(x => x[0] === lab);
    if (p && m) return `Đoạn ${lab} mở đầu: “${clip((p[1].match(SENT) || [p[1]])[0].trim(), 160)}”`;
    if (p) scope = [p];
  }
  const sents = scope.flatMap(([a, t]) => (t.match(SENT) || [t]).map(x => x.trim()).filter(x => x.length > 25).map(x => ({ x, a })));
  let best = null, bs = 0;
  const flat = t => ' ' + norm(t).replace(/-/g, ' ') + ' ';
  const needles = it.kind === 'gap' ? it.ans.map(a => flat(a)).filter(n => n.trim().length > 2) : [];
  for (const nd of needles) { for (const s of sents) if (flat(s.x).includes(nd)) { best = s; bs = 99; break; } if (best) break; }
  if (!best) {
    const qw = new Set(wordsOf(it.q.replace(/_+/g, ' ')));
    for (const s of sents) { const sc = wordsOf(s.x).filter(w => qw.has(w)).length; if (sc > bs) { bs = sc; best = s; } }
    if (bs < (qw.size <= 4 ? 1 : 2)) best = null;
  }
  if (!best) return '';
  return `${best.a ? (isRead ? 'Đoạn ' + best.a + ': ' : best.a + ': ') : ''}“${clip(best.x)}”`;
}

export function renderTest(el, kind, id, DATA, only) {
  const pool = kind === 'listening' ? DATA.listening : [...DATA.reading.ac, ...DATA.reading.gt];
  const test = pool.find(t => t.id === id);
  if (!test) { el.innerHTML = '<div class="card">Không tìm thấy đề này 🙈</div>'; return; }
  const table = kind === 'listening' ? 'listening' : id.startsWith('RGT') ? 'gt' : 'ac';
  const ans = state.drafts[id] = state.drafts[id] || {};
  const solo = only ? Math.max(0, Math.min(test.parts.length, +only) - 1) : -1;
  let tmMin = kind === 'reading' ? (solo >= 0 ? 20 : 60) : (solo >= 0 ? 10 : 30);
  let submitted = false, partIdx = solo >= 0 ? solo : 0, tmLeft = tmMin * 60, tmId = null, result = null;
  const aiExpl = {}, checked = {};
  let combo = 0, wrongRun = 0, bestCombo = 0;
  const items = test.parts.flatMap(p => p.groups.flatMap(g => g.items));
  const scope = solo >= 0 ? test.parts[solo].groups.flatMap(g => g.items) : items;
  const maxPts = scope.reduce((a, i) => a + weight(i), 0), isBlank = i => !ans[i.id] || (Array.isArray(ans[i.id]) && !ans[i.id].length);
  const cleanup = () => { clearInterval(tmId); tok++; stopSay(); };

  // ---- audio ----
  let tok = 0, line = 0, playing = false, speed = 1;
  const spkIdx = {};
  function audioPlay(from = line) {
    stopSay(); const my = ++tok; playing = true; line = from; step(my); audioUI();
  }
  function audioStop(reset) { tok++; stopSay(); playing = false; if (reset) line = 0; audioUI(); }
  function step(my) {
    if (my !== tok) return;
    const part = test.parts[partIdx];
    if (line >= part.script.length) { playing = false; line = 0; audioUI(); return; }
    const [spk, text] = part.script[line]; const g = part.speakers[spk] || 'f';
    if (!(spk in spkIdx)) spkIdx[spk] = Object.keys(spkIdx).filter(k => (part.speakers[k] || 'f') === g).length;
    const i = spkIdx[spk];
    const ok = say(text, { g, rate: .92 * speed, pitch: g === 'f' ? 1.08 + .07 * i : .92 - .07 * i, idx: i, onend: () => { if (my !== tok) return; line++; setTimeout(() => step(my), 350); } });
    if (!ok) { playing = false; toast('Trình duyệt này không đọc được audio 😿'); }
    audioUI();
  }
  function audioUI() {
    const b = $('#aPlay'); if (!b) return; const n = test.parts[partIdx].script.length;
    b.textContent = playing ? '⏸ Tạm dừng' : (line > 0 ? '▶ Nghe tiếp' : '▶ Phát audio');
    $('#aInfo').textContent = playing || line > 0 ? `Đang ở câu thoại ${Math.min(line + 1, n)}/${n}` : `${n} câu thoại`;
  }

  // ---- render ----
  function qHTML(it, g) {
    const v = ans[it.id], rev = submitted || !!checked[it.id], rv = rev ? gradeItem(it, v) : null;
    const cls = rev ? (rv.ok ? 'ok' : 'no') : '';
    let input = '';
    const dis = rev ? 'disabled' : '';
    if (it.kind === 'tfng' || it.kind === 'ynng') {
      const o = it.kind === 'tfng' ? ['TRUE', 'FALSE', 'NOT GIVEN'] : ['YES', 'NO', 'NOT GIVEN'];
      input = `<div class="pills">${o.map(x => `<button class="pill${v === x ? ' on' : ''}${rev && it.ans.includes(x) ? ' right' : ''}" data-q="${it.id}" data-v="${x}" ${dis}>${x}</button>`).join('')}</div>`;
    } else if (it.kind === 'mcq' || it.kind === 'multi2') {
      const cur = Array.isArray(v) ? v : v ? [v] : [];
      input = `<div class="opts">${it.opts.map(([k, t]) => `<button class="opt${cur.includes(k) ? ' on' : ''}${rev && it.ans.includes(k) ? ' right' : ''}" data-q="${it.id}" data-v="${k}" data-multi="${it.kind === 'multi2'}" ${dis}><b>${k}</b>${esc(t)}</button>`).join('')}</div>${it.kind === 'multi2' ? '<div class="small muted">Chọn 2 đáp án</div>' : ''}`;
    } else if (it.kind === 'match') {
      input = `<select class="match-in" data-q="${it.id}" ${dis}><option value="">— chọn —</option>${g.options.map(([k, t]) => `<option value="${esc(k)}"${v === k ? ' selected' : ''}>${esc(k)}. ${esc(t)}</option>`).join('')}</select>`;
    } else if (it.kind === 'gap') {
      input = `<div class="row" style="flex-wrap:nowrap"><input class="gap-in" data-q="${it.id}" value="${esc(v || '')}" placeholder="Gõ đáp án…" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="${state.instant ? 'done' : 'next'}" ${dis}>${state.instant && !rev ? `<button class="btn sm mint" data-chk="${it.id}" style="flex:none">Kiểm tra</button>` : ''}</div>`;
    }
    if (state.instant && !rev && it.kind === 'multi2') input += `<div class="row gap"><button class="btn sm mint" data-chk="${it.id}">Kiểm tra</button></div>`;
    const shown = it.kind === 'multi2' ? Array.isArray(v) ? v.join(', ') : '—' : (v || '—');
    const correct = it.ans.join(it.kind === 'multi2' ? ' + ' : ' / ');
    const hint = it.expl ? '' : hintFor(it, test.parts[partIdx]);
    const explTxt = it.expl ? `💡 ${W(it.expl)}` : `📍 ${hint ? `Gợi ý vị trí trong bài: ${W(hint)}` : 'Không tìm được câu khớp rõ ràng — hãy tự tìm từ khoá của câu hỏi trong bài nhé.'}<div class="small muted">Đề này không kèm giải thích chi tiết nên đây là gợi ý tự động.</div>`;
    const revHtml = rev ? `<div class="ans-line">${rv.ok ? '✅ Chính xác!' : `❌ Bạn chọn: <u>${esc(shown)}</u> · Đáp án: <b>${esc(correct)}</b>`}${it.kind === 'multi2' ? ` (${rv.pts}/2 điểm)` : ''}</div>
      <div class="expl" data-ctx data-src="${esc(kind + ' ' + id)}">${explTxt}</div>
      <div class="row gap"><button class="btn sm ghost" data-tr="${it.id}">🇻🇳 Dịch giải thích</button>${aiReady() ? `<button class="btn sm lav" data-ai="${it.id}">🤖 Giải thích kỹ</button>` : ''}</div><div id="vi-${it.id}">${aiExpl[it.id] ? `<div class="expl vi md">${aiExpl[it.id]}</div>` : ''}</div>` : '';
    return `<div class="q ${cls}" id="q-${it.id}"><div class="qtext"><span class="qn">${it.n}</span><div data-ctx data-src="${esc(kind + ' ' + id)}">${W(it.q)}</div></div>${input}${revHtml}</div>`;
  }
  const groupOf = it => test.parts[partIdx].groups.find(g => g.items.includes(it));
  function popFx(msg, mood, ok) {
    document.querySelector('.fxbox')?.remove();
    const d = document.createElement('div'); d.className = 'fxbox ' + (ok ? 'good' : 'bad'); d.innerHTML = mascot(mood, 54) + `<b>${esc(msg)}</b>`;
    document.body.appendChild(d); setTimeout(() => d.remove(), 2400);
  }
  function fx(ok) {
    const PR = ['Chuẩn rồi! ⭐', 'Đỉnh quá! ✨', 'Giỏi lắm! 🎯', 'Chính xác luôn! 💫', 'Quá chuẩn! 🌟', 'Twinkle vỗ tay cho bạn! 👏'];
    const OOPS = ['Suýt nữa rồi! Xem giải thích nhé 💪', 'Chưa đúng, nhưng bạn vừa học thêm được một điều 🌱', 'Ôi trượt mất! Lần sau chắc chắn đúng 🍀', 'Không sao, câu này bẫy nhiều người lắm 😅', 'Chưa tới! Đọc giải thích rồi gỡ lại nhé 🔍'];
    let msg, mood;
    if (ok) {
      combo++; wrongRun = 0; bestCombo = Math.max(bestCombo, combo); noteCombo(combo);
      msg = combo >= 10 ? `Combo ×${combo}! Bạn là siêu sao 🌠` : combo >= 5 ? `Combo ×${combo}! Cháy quá 🔥` : combo >= 3 ? `Combo ×${combo}! Giữ phong độ nhé 🔥` : pick(PR);
      mood = combo >= 3 ? 'cheer' : 'happy';
      if ([3, 5, 10, 15, 20].includes(combo)) confetti(combo >= 10 ? 90 : 35);
    } else {
      combo = 0; wrongRun++; mood = 'sad';
      msg = wrongRun >= 3 ? 'Hít thở sâu nhé 🍵 Đọc kỹ lại đề rồi thử tiếp, bạn làm được!' : pick(OOPS);
    }
    blip(ok, state.sound); popFx(msg, mood, ok);
  }
  function checkQ(it) {
    if (!it || checked[it.id] || submitted) return;
    if (isBlank(it)) { toast('Hãy trả lời trước đã nhé 😉'); return; }
    if (it.kind === 'multi2' && ans[it.id].length < 2) { toast('Chọn đủ 2 đáp án nhé'); return; }
    checked[it.id] = true; const ok = gradeItem(it, ans[it.id]).ok;
    $('#q-' + it.id).outerHTML = qHTML(it, groupOf(it)); fx(ok);
  }
  function draw() {
    const part = test.parts[partIdx];
    const answered = scope.filter(i => !isBlank(i)).length;
    const total = scope.length;
    el.innerHTML = `
    <div class="row"><h1 class="grow">${kind === 'listening' ? '🎧' : '📖'} ${esc(test.title)}${id.startsWith('RGT') ? ' · General' : id.startsWith('RAC') ? ' · Academic' : ''}${solo >= 0 ? ' · Part ' + (solo + 1) : ''}</h1></div>
    ${submitted ? '' : `<div class="row"><span class="chip timer" id="tm">⏱ ${fmt(tmLeft)}</span><label class="small row" style="gap:6px">Thời gian <input id="tmMin" type="number" inputmode="numeric" min="1" max="180" value="${tmMin}" ${tmId ? 'disabled' : ''} style="width:68px;border:2px solid var(--line);border-radius:12px;padding:6px 8px;font-size:16px;background:#fff"> phút</label><button class="btn sm ghost" id="tmBtn">${tmId ? 'Dừng' : '▶ Bắt đầu tính giờ'}</button></div>`}
    ${submitted ? '' : `<div class="row"><label class="chip" style="cursor:pointer"><input type="checkbox" id="instant" ${state.instant ? 'checked' : ''} style="accent-color:var(--pink);width:18px;height:18px"> ⚡ Chấm ngay từng câu (có khen/chê)</label></div>`}
    <div id="sum"></div>
    <div class="row">${solo >= 0 ? `<a class="btn sm ghost" href="#/${kind}/${id}">📚 Làm cả đề</a>` : `<div class="seg" id="parts">${test.parts.map((p, i) => `<button data-p="${i}" class="${i === partIdx ? 'on' : ''}">Part ${i + 1}</button>`).join('')}</div>`}
      <span class="chip" id="ansCnt">✍️ ${answered}/${total}</span></div>
    ${kind === 'listening' ? `<div class="card tint-pink gap"><div class="row"><b class="grow">${esc(part.title)}</b></div><div class="small muted">${esc(part.context || '')}</div>
      <div class="audio gap"><button class="btn" id="aPlay">▶ Phát audio</button><button class="btn ghost sm" id="aRe">⏮ Từ đầu</button>
      <div class="seg">${[.8, 1, 1.2].map(s => `<button data-sp="${s}" class="${s === speed ? 'on' : ''}">${s}x</button>`).join('')}</div><span class="small muted" id="aInfo"></span></div>
      <div class="small muted gap">Mẹo: ở bài thi thật bạn chỉ nghe 1 lần — thử thách bản thân bằng cách không bấm nghe lại 😉. Không nghe thấy tiếng? Kiểm tra âm lượng và nút im lặng.</div></div>` : ''}
    <div class="seg only-narrow gap ${kind === 'listening' && !submitted ? 'hide' : ''}" id="view"><button data-v="p" class="on">${kind === 'listening' ? '📜 Script' : '📄 Bài đọc'}</button><button data-v="q">❓ Câu hỏi</button></div>
    <div class="split ${kind === 'listening' && !submitted ? '' : 'two'} view-${kind === 'listening' ? 'q' : 'p'} gap" id="body">
      ${kind === 'listening' && !submitted ? '' : `<div class="card pane-p ${kind === 'reading' ? 'passage' : 'script'}">${kind === 'reading' ? passageHTML(part) : scriptHTML(part)}</div>`}
      <div class="card pane-q" id="qs">${part.groups.map(g => `<div class="qgroup"><div class="instr">${esc(g.instr)}</div>${g.bank ? `<div class="expl small"><b>Từ cho sẵn:</b> ${g.bank.map(esc).join(' · ')}</div>` : ''}${g.options && g.items[0].kind === 'match' ? `<div class="expl small"><b>Lựa chọn:</b><br>${g.options.map(([k, t]) => `<b>${esc(k)}</b> ${esc(t)}`).join('<br>')}</div>` : ''}${g.items.map(it => qHTML(it, g)).join('')}</div>`).join('')}</div>
    </div>
    <div class="row gap">${solo < 0 && partIdx > 0 ? '<button class="btn ghost" id="prev">← Part trước</button>' : ''}<span class="grow"></span>
      ${solo < 0 && partIdx < test.parts.length - 1 ? '<button class="btn sky" id="next">Part tiếp →</button>' : ''}
      ${submitted ? '<button class="btn sun" id="redo">🔁 Làm lại đề</button>' : '<button class="btn mint" id="submit">✅ Nộp bài</button>'}</div>`;
    if (submitted) summary();
    wire(); if (kind === 'listening') audioUI();
    if (submitted) { /* keep scroll */ }
  }
  const passageHTML = part => { const p = part.passage; return `<h2>${esc(p.title)}</h2>${p.sub ? `<p class="muted">${esc(p.sub)}</p>` : ''}${p.paras.map(([l, t]) => `<p data-ctx data-src="Reading ${esc(id)}">${l ? `<span class="lbl">${esc(l)}</span>` : ''}${W(t)}</p>`).join('')}`; };
  const scriptHTML = part => `<h2>📜 Script</h2>${part.script.map(([s, t]) => `<p data-ctx data-src="Listening ${esc(id)}"><b>${esc(s)}:</b> ${W(t)}</p>`).join('')}`;

  function summary() {
    const r = result, pct = Math.round(r.score / r.total * 100), mood = pct >= 70 ? 'cheer' : pct >= 45 ? 'happy' : 'sad';
    $('#sum').innerHTML = `<div class="card tint-sun score"><div class="row" style="justify-content:center">${mascot(mood, 84)}<div><div class="big">${r.score}/${r.total}</div><div class="stars">${pct >= 85 ? '⭐⭐⭐' : pct >= 60 ? '⭐⭐' : '⭐'}</div></div></div>
      <div>${r.band != null ? `<span class="chip">🎯 Band ước tính: <b>${r.band}</b>${r.scaled ? ' (quy đổi thang 40)' : ''}</span>` : '<span class="chip">🎯 Làm riêng 1 Part nên chưa quy đổi band</span>'} <span class="chip xp">+${r.xp} XP</span>${bestCombo >= 3 ? ` <span class="chip">⚡ Combo dài nhất ×${bestCombo}</span>` : ''}</div>
      ${r.band != null ? '<p class="muted small">Band chỉ mang tính tham khảo (bảng quy đổi chung, đề thật có thể lệch ±0.5).</p>' : ''}
      <p>${pct >= 70 ? 'Quá đỉnh! Twinkle tự hào về bạn 🎉' : pct >= 45 ? 'Khá rồi! Đọc phần giải thích để lên điểm nhé 💪' : 'Không sao đâu, sai là cách học nhanh nhất. Xem giải thích từng câu nào 🌱'}</p></div>`;
  }
  function wire() {
    $$('#parts button').forEach(b => b.onclick = () => { audioStop(true); partIdx = +b.dataset.p; draw(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    $$('#view button').forEach(b => b.onclick = () => { $('#body').classList.remove('view-p', 'view-q'); $('#body').classList.add('view-' + b.dataset.v); $$('#view button').forEach(x => x.classList.toggle('on', x === b)); });
    if ($('#view')) { const first = $('#view button'); if (kind === 'listening') $('#view button[data-v="q"]').click(); else first.click(); }
    const nx = $('#next'), pv = $('#prev');
    if (nx) nx.onclick = () => { audioStop(true); partIdx++; draw(); window.scrollTo({ top: 0 }); };
    if (pv) pv.onclick = () => { audioStop(true); partIdx--; draw(); window.scrollTo({ top: 0 }); };
    if ($('#submit')) $('#submit').onclick = submit;
    if ($('#instant')) $('#instant').onchange = e => { state.instant = e.target.checked; save(); draw(); };
    if ($('#redo')) $('#redo').onclick = () => { if (!confirm('Xoá bài làm và làm lại từ đầu?')) return; scope.forEach(i => { delete ans[i.id]; delete checked[i.id]; }); combo = wrongRun = bestCombo = 0; save(); submitted = false; result = null; partIdx = solo >= 0 ? solo : 0; tmLeft = tmMin * 60; draw(); window.scrollTo({ top: 0 }); };
    if ($('#tmBtn')) $('#tmBtn').onclick = () => { if (tmId) { clearInterval(tmId); tmId = null; } else { if (tmLeft <= 0) tmLeft = tmMin * 60; tmId = setInterval(tick, 1000); } $('#tmBtn').textContent = tmId ? 'Dừng' : '▶ Tiếp tục'; $('#tmMin').disabled = !!tmId; };
    if ($('#tmMin')) $('#tmMin').onchange = e => { tmMin = Math.max(1, Math.min(180, Math.round(+e.target.value) || tmMin)); e.target.value = tmMin; if (!tmId) { tmLeft = tmMin * 60; $('#tm').textContent = '⏱ ' + fmt(tmLeft); $('#tm').classList.remove('low'); } };
    if ($('#aPlay')) { $('#aPlay').onclick = () => playing ? audioStop() : audioPlay(); $('#aRe').onclick = () => audioPlay(0); }
    $$('[data-sp]').forEach(b => b.onclick = () => { speed = +b.dataset.sp; $$('[data-sp]').forEach(x => x.classList.toggle('on', x === b)); if (playing) audioPlay(); });
    const qs = $('#qs');
    qs.onclick = async e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.chk) { checkQ(items.find(i => i.id === t.dataset.chk)); return; }
      if (t.dataset.tr) { const it = items.find(i => i.id === t.dataset.tr); t.textContent = '⏳ Đang dịch…'; const vi = await translate(it.expl || hintFor(it, test.parts[partIdx]) || it.ans.join(', ')); t.textContent = '🇻🇳 Dịch giải thích'; $('#vi-' + it.id).innerHTML = `<div class="expl vi">${vi ? esc(vi) : 'Chưa dịch được (có thể đang offline hoặc hết hạn mức).'}</div>`; return; }
      if (t.dataset.ai) { const it = items.find(i => i.id === t.dataset.ai); t.textContent = '⏳ AI đang nghĩ…'; try { const r = await ask(explainPrompt(it.q, it.ans.join(', '), it.expl || hintFor(it, test.parts[partIdx]) || '(none)')); aiExpl[it.id] = md(r); $('#vi-' + it.id).innerHTML = `<div class="expl vi md">${aiExpl[it.id]}</div>`; } catch (er) { toast(er.message); } t.textContent = '🤖 Giải thích kỹ'; return; }
      if (submitted || !t.dataset.q) return;
      const qid = t.dataset.q, v = t.dataset.v;
      if (t.dataset.multi === 'true') { const cur = Array.isArray(ans[qid]) ? [...ans[qid]] : []; const i = cur.indexOf(v); if (i >= 0) cur.splice(i, 1); else if (cur.length < 2) cur.push(v); else { toast('Chỉ chọn tối đa 2 đáp án'); return; } ans[qid] = cur; }
      else ans[qid] = ans[qid] === v ? '' : v;
      const sel = [].concat(ans[qid]); $$(`[data-q="${qid}"]`, qs).forEach(b => b.classList.toggle('on', sel.includes(b.dataset.v)));
      save(); counter();
      const it = items.find(i => i.id === qid);
      if (state.instant && !submitted && (it.kind !== 'multi2' || ans[qid].length === 2) && ans[qid] && ans[qid].length) checkQ(it);
    };
    qs.oninput = e => { const t = e.target; if (submitted || !t.dataset.q) return; ans[t.dataset.q] = t.value; save(); counter(); };
    qs.onchange = e => { qs.oninput(e); const t = e.target; if (t.tagName === 'SELECT' && state.instant && !submitted && t.value) checkQ(items.find(i => i.id === t.dataset.q)); };
    qs.onkeydown = e => { if (e.key === 'Enter' && e.target.matches('input.gap-in') && state.instant && !submitted) { e.preventDefault(); checkQ(items.find(i => i.id === e.target.dataset.q)); } };
  }
  function counter() { const n = scope.filter(i => !isBlank(i)).length; const c = $('#ansCnt'); if (c) c.textContent = `✍️ ${n}/${scope.length}`; }
  function tick() { tmLeft--; const t = $('#tm'); if (t) { t.textContent = '⏱ ' + fmt(tmLeft); t.classList.toggle('low', tmLeft < Math.min(300, tmMin * 6)); } if (tmLeft === 0) { clearInterval(tmId); tmId = null; toast('⏰ Hết giờ! Nộp bài nhé'); blip(false, state.sound); } }
  function submit() {
    const blank = scope.filter(isBlank).length;
    if (blank && !confirm(`Còn ${blank} câu chưa trả lời. Vẫn nộp bài?`)) return;
    audioStop(true); clearInterval(tmId); tmId = null;
    let score = 0; scope.forEach(i => { score += gradeItem(i, ans[i.id]).pts; });
    const b = solo >= 0 ? null : band(table, maxPts === 40 ? score : Math.round(score * 40 / maxPts)), xp = score * 3 + (solo >= 0 ? 10 : 30);
    const rid = solo >= 0 ? id + '#p' + (solo + 1) : id;
    result = { score, total: maxPts, band: b, xp, scaled: solo < 0 && maxPts !== 40 }; saveResult(rid, { score, total: maxPts, band: b });
    recordKinds(scope.map(i => ({ kind: i.kind, ok: gradeItem(i, ans[i.id]).ok }))); logAct('test', { id: rid, skill: kind, score, total: maxPts, band: b }); addXp(xp);
    submitted = true; draw(); window.scrollTo({ top: 0, behavior: 'smooth' });
    blip(score >= maxPts / 2, state.sound); if (score >= maxPts * .7) confetti();
  }
  draw();
  return cleanup;
}
