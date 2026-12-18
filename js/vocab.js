// Vocabulary: MochiMochi-inspired flow. Lessons of ~10 words -> flashcards -> 4 exercise steps; reviews at the "golden time" by memory level (0-5).
import { $, $$, esc, shuffle, pick, toast, confetti, blip, say, stopSay, norm, wrapWords } from './util.js';
import { state, save, vocabList, saveWord, delWord, addXp, logAct, setLevel, bumpV, vToday, isLearned, learnedWords, unlearnedWords, dueWords, LV_DELAY } from './store.js';
import { mascot } from './mascot.js';
import { lookup } from './ai.js';

const LV = ['Mới học lại', 'Lv1 · Nhận mặt', 'Lv2 · Quen', 'Lv3 · Nhớ', 'Lv4 · Vững', 'Lv5 · Thuộc'];
const dots = n => '●'.repeat(n) + '○'.repeat(5 - n);
const key = w => w.toLowerCase().trim();
const wordRe = w => new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i');
const hl = (ex, w) => esc(ex).replace(wordRe(esc(w)), m => `<b style="color:var(--pink-d)">${m}</b>`);
const PH = {};
const fmtDue = t => { const m = Math.round((t - Date.now()) / 60000); return m <= 0 ? 'Đến giờ ôn!' : m < 60 ? `Ôn sau ${m} phút` : m < 1440 ? `Ôn sau ${Math.round(m / 60)} giờ` : `Ôn sau ${Math.round(m / 1440)} ngày`; };

export function renderVocab(el, sub, arg, DATA) {
  const decks = DATA.decks || [];
  const builtin = {}; decks.forEach(d => d.words.forEach(w => { builtin[key(w.w)] = { k: key(w.w), w: w.w, pos: w.pos, meaning: w.vi, ex: w.ex, deck: d.id, deckName: d.name }; }));
  const entry = k => { const v = state.vocab[k]; if (v) return { k, w: v.w, pos: v.pos || '', meaning: v.meaning || '', ex: v.ex || '', def: v.def || '', deck: v.deck || 'my', lvl: v.box || 0 }; return builtin[k] ? { ...builtin[k], lvl: 0 } : null; };
  const pool = () => { const m = {}; Object.values(builtin).forEach(e => { m[e.k] = e; }); vocabList().forEach(v => { m[v.w] = entry(v.w); }); return Object.values(m).filter(Boolean); };
  const learnedIn = id => decks.find(d => d.id === id).words.filter(w => isLearned(state.vocab[key(w.w)] || {})).length;
  let cleanup = () => stopSay();

  const nav = `<div class="seg" style="margin-bottom:12px">${[['', '⭐ Học'], ['list', '📚 Sổ từ'], ['game', '🎮 Chơi']].map(([k, n]) => `<button data-s="${k}" class="${(sub === k || (k === '' && ['learn', 'review'].includes(sub))) ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  const shell = html => { el.innerHTML = nav + `<div id="vb">${html || ''}</div>`; $$('[data-s]', el).forEach(b => b.onclick = () => { location.hash = '#/vocab' + (b.dataset.s ? '/' + b.dataset.s : ''); }); return $('#vb', el); };


  // ------------------------------------------------------------------ HUB
  function hub(box) {
    const t = vToday(), goal = state.vgoal || 10, pct = Math.min(100, Math.round(t.learn / goal * 100));
    const due = dueWords(), lw = learnedWords(), cnt = [0, 1, 2, 3, 4, 5].map(n => lw.filter(v => (v.box || 0) === n).length);
    const mine = unlearnedWords();
    const next = decks.find(d => d.id === state.lastDeck && learnedIn(d.id) < d.words.length) || decks.find(d => learnedIn(d.id) < d.words.length);
    const nextDue = lw.filter(v => v.due > Date.now()).sort((a, b) => a.due - b.due)[0];
    box.innerHTML = `
    <div class="card tint-pink"><div class="hero">${mascot(due.length ? 'think' : t.learn >= goal ? 'cheer' : 'hi', 84)}<div class="grow"><b style="font-size:1.15rem">${due.length ? `Có ${due.length} từ đến "Thời điểm vàng"!` : t.learn >= goal ? 'Đủ mục tiêu hôm nay rồi!' : 'Cùng học từ mới nào!'}</b>
      <div class="small muted">${due.length ? 'Ôn ngay trước khi quên nhé.' : 'Học từng bài nhỏ, ôn đúng lúc là nhớ lâu.'}</div></div>
      <div class="ring" style="--p:${pct}"><i>${t.learn}/${goal}<br>từ mới</i></div></div></div>
    <div class="row gap" style="align-items:stretch"><button class="btn grow" id="goLearn" ${next || mine.length ? '' : 'disabled'}>▶ Học từ mới${next ? ' · ' + esc(next.name) : mine.length ? ' · Từ của tôi' : ''}</button>
      <button class="btn sun grow" id="goReview" ${due.length ? '' : 'disabled'}>🔔 Ôn tập${due.length ? ` (${due.length})` : ''}</button></div>
    ${due.length ? '' : `<div class="small muted center gap">${nextDue ? 'Từ kế tiếp: ' + esc(nextDue.w) + ' — ' + fmtDue(nextDue.due).toLowerCase() : 'Học bài đầu tiên để bắt đầu lịch ôn nhé.'}</div>`}
    <div class="card gap"><h3>🧠 Mức độ ghi nhớ (${lw.length} từ)</h3><div class="row" style="gap:4px;flex-wrap:nowrap">${cnt.slice(1).map((n, i) => `<div style="flex:${Math.max(n, .4)};min-width:34px;text-align:center"><div style="height:10px;border-radius:99px;background:${['#FFB3D1', '#FFD84D', '#8CC8FF', '#7FDDBF', '#8F7CF5'][i]}"></div><div class="small"><b>${n}</b></div><div class="small muted">Lv${i + 1}</div></div>`).join('')}</div></div>
    <h3 class="gap">📚 Khóa học theo chủ đề</h3><div class="list two">${decks.map(d => { const n = learnedIn(d.id); return `<div class="item" data-deck="${d.id}"><span class="ic" style="font-size:1.7rem">${d.emoji}</span><span class="grow"><div class="tt">${esc(d.name)}</div><div class="bar"><i style="width:${n / d.words.length * 100}%"></i></div><div class="ss">${n}/${d.words.length} từ ${n === d.words.length ? '✓' : ''}</div></span><span class="badge ${n === d.words.length ? '' : 'new'}">${n === d.words.length ? 'Xong' : n ? 'Học tiếp' : 'Học'}</span></div>`; }).join('')}
      <div class="item" data-deck="my"><span class="ic">📝</span><span class="grow"><div class="tt">Từ của tôi</div><div class="ss">${mine.length} từ lưu từ bài đọc, chưa học</div></span><span class="badge ${mine.length ? 'new' : ''}">${mine.length ? 'Học' : '—'}</span></div></div>`;
    $('#goLearn').onclick = () => { location.hash = '#/vocab/learn/' + (next ? next.id : 'my'); };
    $('#goReview').onclick = () => { location.hash = '#/vocab/review'; };
    $$('[data-deck]', box).forEach(n => n.onclick = () => { if (n.dataset.deck === 'my' && !mine.length) { toast('Chạm vào từ trong bài đọc để lưu nhé ⭐'); return; } location.hash = '#/vocab/learn/' + n.dataset.deck; });
  }

  // ------------------------------------------------------------------ exercise engine
  const meaningOf = e => e.meaning || e.def;
  const canType = (e, ty) => ({
    'mc-meaning': !!meaningOf(e), 'listen-word': true, cloze: !!e.ex && wordRe(e.w).test(e.ex), 'type-meaning': !!meaningOf(e),
    dictation: true, scramble: /^[a-z]+$/i.test(e.w) && e.w.length >= 4 && e.w.length <= 12
  }[ty]);
  const firstOk = (e, list) => list.find(t => canType(e, t)) || 'listen-word';
  const typeFor = e => { const l = e.lvl || 0; const L = l <= 1 ? ['mc-meaning', 'listen-word'] : l === 2 ? ['cloze', 'scramble', 'mc-meaning'] : l === 3 ? ['type-meaning', 'cloze'] : ['dictation', 'type-meaning', 'cloze']; return firstOk(e, shuffle(L)); };

  function runner(box, { tasks, title, onDone }) {
    const q = [...tasks]; let done = 0, tries = {}; const miss = {}, retry = {}, P = pool();
    const next = () => {
      if (!q.length) { onDone(miss); return; }
      const t = q.shift(), e = entry(t.k); if (!e) { next(); return; }
      draw(t, e);
    };
    const distract = (e, getter, n = 3) => {
      const seen = new Set([getter(e)]); const same = shuffle(P.filter(x => x.k !== e.k && getter(x) && x.pos === e.pos)), any = shuffle(P.filter(x => x.k !== e.k && getter(x)));
      const out = []; for (const x of [...same, ...any]) { const g = getter(x); if (!seen.has(g)) { seen.add(g); out.push(x); if (out.length === n) break; } } return out;
    };
    function frame(prompt, body) {
      const prog = Math.round(done / (done + q.length + 1) * 100);
      box.innerHTML = `<div class="row"><b class="grow">${esc(title)}</b><span class="chip">✅ ${done}</span></div><div class="bar"><i style="width:${prog}%"></i></div><div class="card gap">${prompt}</div>${body}<div id="vfb"></div>`;
    }
    function finish(t, e, ok, userAns) {
      if (ok) done++; else { miss[t.k] = (miss[t.k] || 0) + 1; const rk = t.k + t.type; if ((retry[rk] = (retry[rk] || 0) + 1) <= 2) q.push({ ...t }); }
      blip(ok, state.sound);
      $$('#vb button, #vb input').forEach(b => { b.disabled = true; });
      const fb = $('#vfb');
      fb.innerHTML = `<div class="card ${ok ? 'tint-mint' : 'tint-pink'}" style="margin-top:14px"><div class="row">${mascot(ok ? 'happy' : 'sad', 52)}<b style="font-size:1.1rem">${ok ? pick(['Chính xác! ⭐', 'Giỏi lắm! ✨', 'Chuẩn rồi! 🎯', 'Quá đỉnh! 🌟']) : pick(['Chưa đúng, nhớ nhé 🌱', 'Suýt nữa! Xem đáp án nè 💪', 'Không sao, lần sau là nhớ 🍀'])}</b></div>
        <div class="gap"><span class="wd" style="font-size:1.4rem;font-weight:900">${esc(e.w)}</span> <span class="badge new">${esc(e.pos)}</span> <button class="btn sm ghost" id="fbSay">🔊</button> — <b>${esc(meaningOf(e) || '')}</b></div>
        ${e.ex ? `<div class="small gap">“${hl(e.ex, e.w)}” <button class="btn sm ghost" id="fbEx" aria-label="Nghe câu">🔊</button></div>` : ''}
        <button class="btn block gap" id="vnext">Tiếp tục ➜</button></div>`;
      $('#fbSay').onclick = () => say(e.w, { rate: .85 }); if ($('#fbEx')) $('#fbEx').onclick = () => say(e.ex, { rate: .9 });
      const go = () => { stopSay(); next(); }; $('#vnext').onclick = go; $('#vnext').focus();
      if (ok && e.ex && t.type !== 'listen-word') say(e.w, { rate: .85 });
    }
    function mcUI(t, e, promptHtml, correct, opts, label) {
      frame(promptHtml, `<div class="opts" id="vb2">${opts.map(o => `<button class="opt" data-a="${esc(o.v)}">${esc(o.v)}</button>`).join('')}</div>`);
      $$('#vb2 .opt').forEach(b => b.onclick = () => { const ok = b.dataset.a === correct; $$('#vb2 .opt').forEach(x => { if (x.dataset.a === correct) x.classList.add('right'); }); if (!ok) b.classList.add('no'); finish(t, e, ok); });
    }
    function draw(t, e) {
      if (t.type === 'mc-meaning') {
        const opts = shuffle([{ v: meaningOf(e) }, ...distract(e, meaningOf).map(x => ({ v: meaningOf(x) }))]);
        mcUI(t, e, `<div class="center muted small">Chọn nghĩa đúng</div><div class="center"><span class="wd" style="font-size:2rem;font-weight:900">${esc(e.w)}</span> <span class="badge new">${esc(e.pos)}</span> <button class="btn sm ghost" id="pSay">🔊</button></div>`, meaningOf(e), opts);
        $('#pSay').onclick = () => say(e.w, { rate: .85 }); say(e.w, { rate: .85 });
      } else if (t.type === 'listen-word') {
        const opts = shuffle([{ v: e.w }, ...distract(e, x => x.w).map(x => ({ v: x.w }))]);
        mcUI(t, e, `<div class="center muted small">Nghe và chọn từ bạn nghe được</div><div class="center"><button class="btn sky" id="pSay" style="font-size:1.6rem;min-height:64px">🔊 Nghe lại</button></div>`, e.w, opts);
        $('#pSay').onclick = () => say(e.w, { rate: .8 }); setTimeout(() => say(e.w, { rate: .8 }), 150);
      } else if (t.type === 'cloze') {
        const opts = shuffle([{ v: e.w }, ...distract(e, x => x.w).map(x => ({ v: x.w }))]);
        mcUI(t, e, `<div class="center muted small">Điền từ còn thiếu vào câu</div><p style="font-size:1.15rem;text-align:center">${esc(e.ex).replace(wordRe(esc(e.w)), '<span style="border-bottom:3px solid var(--pink);padding:0 22px">&nbsp;</span>')}</p><div class="center small muted">Gợi ý nghĩa: ${esc(meaningOf(e) || '—')}</div>`, e.w, opts);
      } else if (t.type === 'scramble') {
        const letters = e.w.toLowerCase().split(''); let tiles = shuffle(letters.map((c, i) => ({ c, i }))); if (tiles.map(x => x.c).join('') === letters.join('')) tiles = tiles.reverse();
        let got = [];
        frame(`<div class="center muted small">Sắp xếp các chữ cái thành từ có nghĩa:</div><div class="center"><b style="font-size:1.3rem">${esc(meaningOf(e) || e.ex)}</b> <span class="badge new">${esc(e.pos)}</span></div><div class="row gap" id="slots" style="justify-content:center;min-height:54px"></div>`,
          `<div class="row" id="tiles" style="justify-content:center;gap:10px">${tiles.map(x => `<button class="pill tile" data-i="${x.i}" style="min-width:46px;text-align:center;font-size:1.3rem;text-transform:uppercase">${esc(x.c)}</button>`).join('')}</div><div class="row gap" style="justify-content:center"><button class="btn sm ghost" id="back">⌫ Xoá</button><button class="btn sm ghost" id="hintB">💡 Gợi ý</button></div>`);
        const paint = () => { $('#slots').innerHTML = letters.map((c, i) => `<span class="slot">${got[i] ? esc(got[i].c) : ''}</span>`).join(''); $$('.tile').forEach(b => { b.classList.toggle('hide', got.some(g => g.i === +b.dataset.i)); }); };
        paint();
        const check = () => { if (got.length < letters.length) return; const ok = got.map(g => g.c).join('') === letters.join(''); finish(t, e, ok); };
        $$('.tile').forEach(b => b.onclick = () => { const x = tiles.find(z => z.i === +b.dataset.i); got.push(x); paint(); check(); });
        $('#back').onclick = () => { got.pop(); paint(); };
        $('#hintB').onclick = () => { miss[t.k] = (miss[t.k] || 0) + 0; toast('Chữ cái đầu: ' + e.w[0].toUpperCase()); };
      } else { // type-meaning | dictation
        const dict = t.type === 'dictation'; let hints = 0, hinted = false;
        frame(dict ? `<div class="center muted small">Nghe và gõ lại từ</div><div class="center"><button class="btn sky" id="pSay" style="font-size:1.6rem;min-height:64px">🔊 Nghe lại</button></div>`
          : `<div class="center muted small">Gõ từ tiếng Anh có nghĩa:</div><div class="center"><b style="font-size:1.4rem">${esc(meaningOf(e))}</b> <span class="badge new">${esc(e.pos)}</span></div><div class="center ph gap" id="mask">${esc(e.w.replace(/[A-Za-z]/g, '＿ ').trim())}</div>`,
          `<div class="row gap" style="flex-wrap:nowrap"><input class="gap-in" id="ans" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Gõ đáp án…" enterkeyhint="done"><button class="btn mint" id="chk" style="flex:none">Kiểm tra</button></div><div class="row gap"><button class="btn sm ghost" id="hintB">💡 Gợi ý (mở 1 chữ)</button><button class="btn sm ghost" id="skip">Bỏ qua</button></div>`);
        if (dict) { $('#pSay').onclick = () => say(e.w, { rate: .8 }); setTimeout(() => say(e.w, { rate: .8 }), 150); }
        const inp = $('#ans'); inp.focus();
        const submit = () => { if (!inp.value.trim()) return; finish(t, e, norm(inp.value) === norm(e.w) && !hinted); };
        $('#chk').onclick = submit; inp.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); submit(); } };
        $('#skip').onclick = () => finish(t, e, false);
        $('#hintB').onclick = () => { hints++; hinted = true; const m = $('#mask'); const shown = e.w.slice(0, hints); inp.placeholder = shown + '…'; if (m) m.textContent = shown + e.w.slice(hints).replace(/[A-Za-z]/g, ' ＿').trim(); else toast('Bắt đầu bằng: ' + shown); };
      }
    }
    next();
  }

  // ------------------------------------------------------------------ LEARN
  function learn(shell, deckId) {
    const isMy = deckId === 'my';
    const deck = decks.find(d => d.id === deckId);
    let batch;
    if (isMy) batch = unlearnedWords().slice(0, 10).map(v => entry(v.w));
    else if (deck) batch = deck.words.filter(w => !isLearned(state.vocab[key(w.w)] || {})).slice(0, 10).map(w => entry(key(w.w)));
    const title = isMy ? 'Từ của tôi' : deck ? deck.name : '';
    if (!batch || !batch.length) { shell(`<div class="card center">${mascot('cheer', 90)}<h2>Bạn đã học hết ${title ? `“${esc(title)}”` : 'các từ ở đây'}!</h2><a class="btn" href="#/vocab">Về trang từ vựng</a></div>`); return; }
    state.lastDeck = deckId; save();
    const box = shell('');
    let i = 0;
    const card = () => {
      const e = batch[i]; const last = i === batch.length - 1;
      box.innerHTML = `<div class="small muted center">Flashcard ${i + 1}/${batch.length} · ${esc(title)}</div><div class="bar"><i style="width:${i / batch.length * 100}%"></i></div>
        <div class="flash gap" style="cursor:default"><div style="width:100%"><span class="badge new">${esc(e.pos || '')}</span><div class="wd">${esc(e.w)}</div><div class="ph" id="ph">${esc(PH[e.k] || '')}</div>
        <div class="row" style="justify-content:center"><button class="btn sm sky" id="s1">🔊 Từ</button>${e.ex ? '<button class="btn sm ghost" id="s2">🔊 Câu ví dụ</button>' : ''}</div>
        ${meaningOf(e) ? `<div class="gap" style="font-size:1.35rem;font-weight:800">${esc(meaningOf(e))}</div>` : `<input class="gap-in gap" id="mean" placeholder="Nhập nghĩa tiếng Việt của từ này" style="text-align:center">`}
        ${e.ex ? `<div class="gap" style="font-size:1.05rem">“${hl(e.ex, e.w)}”</div>` : ''}</div></div>
        <div class="row gap">${i ? '<button class="btn ghost" id="pv">← Trước</button>' : ''}<span class="grow"></span><button class="btn" id="nx">${last ? 'Bắt đầu luyện tập ▶' : 'Tiếp ➜'}</button></div>`;
      say(e.w, { rate: .85 });
      $('#s1').onclick = () => say(e.w, { rate: .85 }); if ($('#s2')) $('#s2').onclick = () => say(e.ex, { rate: .9 });
      if (!PH[e.k]) lookup(e.w).then(r => { PH[e.k] = r ? r.ph : ''; const p = $('#ph'); if (p && batch[i] === e) p.textContent = PH[e.k]; });
      const keep = () => { const m = $('#mean'); if (m && m.value.trim()) e.meaning = m.value.trim(); };
      if ($('#pv')) $('#pv').onclick = () => { keep(); i--; card(); };
      $('#nx').onclick = () => { keep(); if (last) { if (batch.some(x => !meaningOf(x))) toast('Một số từ chưa có nghĩa — bài tập sẽ dùng nghe & điền từ'); practice(); } else { i++; card(); } };
    };
    const practice = () => {
      const steps = [['mc-meaning', 'listen-word'], ['listen-word', 'mc-meaning'], ['cloze', 'scramble'], ['type-meaning', 'dictation']];
      const tasks = steps.flatMap(st => shuffle(batch).map(e => ({ k: e.k, type: firstOk(e, st) })));
      runner(box, { tasks, title: 'Luyện tập · ' + title, onDone: miss => done(miss) });
    };
    const done = miss => {
      const rows = batch.map(e => { const m = miss[e.k] || 0, lvl = m === 0 ? 2 : 1;
        saveWord({ w: e.w, meaning: meaningOf(e), ex: e.ex, pos: e.pos || '', def: e.def || '', ph: PH[e.k] || '', deck: isMy ? (state.vocab[e.k] || {}).deck || 'my' : deck.id, src: isMy ? (state.vocab[e.k] || {}).src || '' : deck.name, learned: true });
        setLevel(e.k, lvl); return { e, lvl, m }; });
      const clean = rows.filter(r => r.m === 0).length; bumpV('learn', batch.length); addXp(10 + clean * 2); logAct('vlearn', { n: batch.length, deck: deckId, clean });
      confetti(batch.length >= 8 ? 70 : 40); blip(true, state.sound); stopSay();
      const remain = isMy ? unlearnedWords().length : deck.words.filter(w => !isLearned(state.vocab[key(w.w)] || {})).length;
      box.innerHTML = `<div class="card tint-sun center">${mascot('cheer', 100)}<h2>Hoàn thành bài học! 🎉</h2><p>Đã học <b>${batch.length}</b> từ mới · ${clean} từ đúng ngay lần đầu · <span class="chip xp">+${10 + clean * 2} XP</span></p>
        <p class="small muted">Twinkle sẽ nhắc bạn ôn đúng "Thời điểm vàng". Lv2 ôn sau 1 ngày, Lv1 ôn sau 4 giờ.</p></div>
        ${rows.map(r => `<div class="item" style="margin-bottom:8px"><span class="grow"><b>${esc(r.e.w)}</b> <span class="small muted">${esc(meaningOf(r.e) || '')}</span></span><span class="badge ${r.lvl > 1 ? '' : 'warn'}">${dots(r.lvl)} ${r.lvl > 1 ? 'Lv2' : 'Lv1'}</span></div>`).join('')}
        <div class="row gap">${remain ? `<a class="btn grow" href="#/vocab/learn/${deckId}" id="again">▶ Học tiếp (${remain} từ nữa)</a>` : ''}<a class="btn ghost grow" href="#/vocab">Về trang từ vựng</a></div>`;
      if ($('#again')) $('#again').onclick = ev => { ev.preventDefault(); location.hash = '#/vocab'; setTimeout(() => { location.hash = '#/vocab/learn/' + deckId; }, 10); };
    };
    card();
  }

  // ------------------------------------------------------------------ REVIEW (golden time)
  function review(shell) {
    const list = dueWords().slice(0, 15);
    if (!list.length) { const nd = learnedWords().sort((a, b) => a.due - b.due)[0]; shell(`<div class="card center">${mascot('happy', 100)}<h2>Chưa tới "Thời điểm vàng"</h2><p>${nd ? `Từ kế tiếp (<b>${esc(nd.w)}</b>): ${fmtDue(nd.due).toLowerCase()}.` : 'Hãy học bài đầu tiên để bắt đầu lịch ôn.'}</p><a class="btn" href="#/vocab">Về trang từ vựng</a></div>`); return; }
    const box = shell('');
    const ents = list.map(v => entry(v.w)), tasks = shuffle(ents).map(e => ({ k: e.k, type: typeFor(e) }));
    runner(box, { tasks, title: `Ôn tập · ${list.length} từ`, onDone: miss => {
      let up = 0, down = 0;
      const rows = ents.map(e => { const m = miss[e.k] || 0, v = state.vocab[e.k], old = v.box || 0;
        if (m === 0) { setLevel(e.k, old + 1); up++; return { e, old, now: Math.min(5, old + 1), up: true }; }
        const nl = Math.max(1, old - 1); setLevel(e.k, nl, 10 * 60e3); down++; return { e, old, now: nl, up: false }; });
      bumpV('review', ents.length); addXp(5 + up); logAct('review', { n: ents.length, ok: up });
      confetti(up === ents.length ? 70 : 30); blip(true, state.sound); stopSay();
      box.innerHTML = `<div class="card tint-sun center">${mascot(up >= down ? 'cheer' : 'happy', 100)}<h2>Ôn xong ${ents.length} từ!</h2><p>⬆️ ${up} từ lên cấp · ⬇️ ${down} từ cần ôn lại · <span class="chip xp">+${5 + up} XP</span></p></div>
        ${rows.map(r => `<div class="item" style="margin-bottom:8px"><span class="grow"><b>${esc(r.e.w)}</b> <span class="small muted">${esc(meaningOf(r.e) || '')}</span></span><span class="badge ${r.up ? '' : 'warn'}">${r.up ? '⬆️' : '⬇️'} Lv${r.old} → Lv${r.now}</span></div>`).join('')}
        <div class="row gap">${dueWords().length ? '<a class="btn sun grow" href="#/vocab/review" id="more">🔔 Ôn tiếp</a>' : ''}<a class="btn ghost grow" href="#/vocab">Về trang từ vựng</a></div>`;
      if ($('#more')) $('#more').onclick = ev => { ev.preventDefault(); location.hash = '#/vocab'; setTimeout(() => { location.hash = '#/vocab/review'; }, 10); };
    } });
  }

  // ------------------------------------------------------------------ LIST (notebook)
  function list(box) {
    const draw = () => {
      const q = ($('#vs') || {}).value || '', f = ($('#vf') || {}).value || 'all';
      const all = vocabList().filter(v => (!q || (v.w + ' ' + v.meaning).toLowerCase().includes(q.toLowerCase())) && (f === 'all' || (f === 'new' ? !isLearned(v) : f === 'due' ? isLearned(v) && v.due <= Date.now() : isLearned(v) && (v.box || 0) === +f)));
      $('#vl').innerHTML = all.length ? all.map(v => `<div class="card vcard"><div class="grow"><div class="row"><span class="wd">${esc(v.w)}</span>${v.pos ? `<span class="badge new">${esc(v.pos)}</span>` : ''}<span class="ph">${esc(v.ph)}</span><button class="btn sm ghost" data-say="${esc(v.w)}" aria-label="Nghe">🔊</button></div>
        <div><b>${esc(v.meaning) || '<span class="muted">(chưa có nghĩa)</span>'}</b></div>${v.ex ? `<div class="small">“${hl(v.ex, v.w)}”</div>` : ''}
        <div class="row small"><span class="badge ${!isLearned(v) ? 'new' : v.due <= Date.now() ? 'warn' : ''}">${!isLearned(v) ? 'Chưa học' : v.due <= Date.now() ? 'Đến giờ ôn' : fmtDue(v.due)}</span>${isLearned(v) ? `<span class="chip" title="${LV[v.box || 0]}">${dots(v.box || 0)}</span>` : ''}${v.src ? `<span class="badge new">${esc(v.src)}</span>` : ''}</div></div>
        <div><button class="btn sm ghost" data-edit="${esc(v.w)}">✏️</button> <button class="btn sm ghost" data-del="${esc(v.w)}">🗑</button></div></div>`).join('')
        : `<div class="card center"><div>${mascot('think', 90)}</div><p>Chưa có từ nào ở đây. Học một khóa chủ đề hoặc chạm vào từ trong bài đọc để lưu nhé!</p></div>`;
    };
    const mine = unlearnedWords().length;
    box.innerHTML = `<div class="card"><div class="row"><input id="vs" class="gap-in grow" placeholder="🔍 Tìm từ…" style="width:auto"><select id="vf" class="match-in" style="width:auto"><option value="all">Tất cả</option><option value="new">Chưa học</option><option value="due">Đến giờ ôn</option>${[1, 2, 3, 4, 5].map(n => `<option value="${n}">Lv${n}</option>`).join('')}</select><button class="btn mint sm" id="vadd">＋ Thêm từ</button></div>
      <div id="addf" class="hide gap"><input id="aw" class="gap-in" placeholder="Từ / cụm từ (tiếng Anh)" autocapitalize="off"><input id="am" class="gap-in gap" placeholder="Nghĩa tiếng Việt"><input id="ae" class="gap-in gap" placeholder="Câu ví dụ (không bắt buộc)"><button class="btn block gap" id="asave">Lưu</button></div>
      ${mine ? `<div class="gap"><a class="btn sm sun" href="#/vocab/learn/my">▶ Học ${mine} từ đã lưu</a></div>` : ''}</div><div id="vl"></div>`;
    draw(); $('#vs').oninput = draw; $('#vf').onchange = draw;
    $('#vadd').onclick = () => { $('#addf').classList.toggle('hide'); $('#aw').focus(); };
    $('#asave').onclick = () => { const w = $('#aw').value.trim(); if (!w) return; saveWord({ w, meaning: $('#am').value.trim(), ex: $('#ae').value.trim(), src: 'tự thêm', deck: 'my' }); toast('Đã thêm ✨'); list(box); };
    $('#vl').onclick = ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.say) say(b.dataset.say, { rate: .85 });
      if (b.dataset.del && confirm('Xoá từ "' + b.dataset.del + '"?')) { delWord(b.dataset.del); draw(); }
      if (b.dataset.edit) { const v = state.vocab[b.dataset.edit]; const m = prompt('Nghĩa của "' + v.w + '":', v.meaning); if (m !== null) { v.meaning = m.trim(); save(); draw(); } }
    };
  }

  // ------------------------------------------------------------------ GAMES
  function game(box) {
    box.innerHTML = `<div class="list two"><div class="item" id="g1"><span class="ic">🎯</span><span class="grow"><div class="tt">Chọn nghĩa nhanh</div><div class="ss">8 câu · nghe và chọn</div></span></div><div class="item" id="g2"><span class="ic">🧩</span><span class="grow"><div class="tt">Ghép cặp</div><div class="ss">Nối từ với nghĩa</div></span></div></div><div id="gb" class="gap"></div>`;
    const words = n => { let p = learnedWords().map(v => entry(v.w)).filter(e => e && e.meaning); let note = ''; if (p.length < n) { const extra = shuffle(Object.values(builtin).filter(e => !p.some(x => x.k === e.k))); p = [...p, ...extra.slice(0, n - p.length + 4)]; note = 'Chưa học đủ từ nên Twinkle thêm vài từ gợi ý từ các khóa học.'; } return { p, note }; };
    $('#g1').onclick = () => quick(words(8));
    $('#g2').onclick = () => pairs(words(6));
    function quick({ p, note }) {
      const rounds = shuffle(p).slice(0, 8); let r = 0, score = 0; const gb = $('#gb');
      const nextQ = () => {
        if (r >= rounds.length) { addXp(score * 3); logAct('game', { score, of: rounds.length }); if (score >= 6) confetti(); blip(score >= 5, state.sound); gb.innerHTML = `<div class="card center tint-sun">${mascot(score >= 6 ? 'cheer' : score >= 4 ? 'happy' : 'sad', 100)}<h2>${score}/${rounds.length} đúng!</h2><p>+${score * 3} XP</p><button class="btn" id="again">🔁 Chơi lại</button></div>`; $('#again').onclick = () => quick(words(8)); return; }
        const v = rounds[r], toWord = r % 2 === 1, opts = shuffle([v, ...shuffle(p.filter(x => x.k !== v.k)).slice(0, 3)]);
        gb.innerHTML = `<div class="small muted center">Câu ${r + 1}/${rounds.length} · ⭐ ${score}</div><div class="bar"><i style="width:${r / rounds.length * 100}%"></i></div><div class="card center gap"><p class="muted">${toWord ? 'Từ nào có nghĩa này?' : 'Từ này nghĩa là gì?'}</p><div style="font-size:1.8rem;font-weight:900">${esc(toWord ? v.meaning : v.w)}</div>${toWord ? '' : '<button class="btn sm ghost" id="gs">🔊</button>'}</div><div class="opt4">${opts.map(o => `<button class="opt" data-w="${esc(o.k)}">${esc(toWord ? o.w : o.meaning)}</button>`).join('')}</div>`;
        if (!toWord) { say(v.w, { rate: .85 }); $('#gs').onclick = () => say(v.w, { rate: .85 }); }
        $$('.opt', gb).forEach(b => b.onclick = () => { const good = b.dataset.w === v.k; if (good) score++; blip(good, state.sound); $$('.opt', gb).forEach(x => { x.disabled = true; if (x.dataset.w === v.k) x.classList.add('right'); }); if (!good) b.classList.add('no'); setTimeout(() => { r++; nextQ(); }, 900); });
      };
      gb.innerHTML = note ? `<div class="small muted center">${note}</div>` : ''; setTimeout(nextQ, note ? 1200 : 0);
    }
    function pairs({ p, note }) {
      const set = shuffle(p).slice(0, 6), gb = $('#gb'); let sel = null, left = set.length, wrong = 0; const t0 = Date.now();
      const L = shuffle(set), R = shuffle(set);
      gb.innerHTML = `${note ? `<div class="small muted center">${note}</div>` : ''}<div class="small muted center">Chạm một từ rồi chạm nghĩa tương ứng</div><div class="row gap" style="align-items:flex-start;flex-wrap:nowrap"><div class="grow opts" id="cl">${L.map(e => `<button class="opt" data-s="L" data-k="${esc(e.k)}">${esc(e.w)}</button>`).join('')}</div><div class="grow opts" id="cr">${R.map(e => `<button class="opt" data-s="R" data-k="${esc(e.k)}">${esc(e.meaning)}</button>`).join('')}</div></div>`;
      $$('.opt', gb).forEach(b => b.onclick = () => {
        if (b.disabled) return;
        if (b.dataset.s === 'L') say(b.textContent, { rate: .85 });
        if (!sel || sel.dataset.s === b.dataset.s) { if (sel) sel.classList.remove('on'); sel = b; b.classList.add('on'); return; }
        if (sel.dataset.k === b.dataset.k) { [sel, b].forEach(x => { x.classList.remove('on'); x.classList.add('right'); x.disabled = true; }); blip(true, state.sound); sel = null; left--;
          if (!left) { const sec = Math.round((Date.now() - t0) / 1000), xp = Math.max(3, 12 - wrong * 2); addXp(xp); logAct('game', { score: set.length - Math.min(wrong, set.length), of: set.length }); confetti(50); gb.innerHTML = `<div class="card center tint-sun">${mascot(wrong < 3 ? 'cheer' : 'happy', 100)}<h2>Ghép xong trong ${sec}s!</h2><p>${wrong} lần nhầm · +${xp} XP</p><button class="btn" id="again">🔁 Chơi lại</button></div>`; $('#again').onclick = () => pairs(words(6)); } }
        else { wrong++; blip(false, state.sound); const a = sel; b.style.borderColor = a.style.borderColor = 'var(--bad)'; setTimeout(() => { b.style.borderColor = a.style.borderColor = ''; b.classList.remove('on'); a.classList.remove('on'); }, 450); sel = null; }
      });
    }
  }

  // ---- dispatch (kept last so every const above is initialised) ----
  if (sub === 'learn') learn(shell, arg);
  else if (sub === 'review') review(shell);
  else if (sub === 'list') list(shell());
  else if (sub === 'game') game(shell());
  else hub(shell());
  return () => cleanup();

}
