import { $, $$, esc, shuffle, pick, toast, confetti, blip, say } from './util.js';
import { state, save, vocabList, dueWords, saveWord, delWord, grade, addXp, logAct } from './store.js';
import { mascot } from './mascot.js';

const STARTER = [
  ['significant', 'đáng kể, quan trọng', 'There was a significant increase in sales.'], ['approximately', 'xấp xỉ, khoảng', 'Approximately 40% of students passed.'],
  ['fluctuate', 'dao động, lên xuống thất thường', 'Prices fluctuate throughout the year.'], ['decline', 'giảm, suy giảm', 'The number of visitors declined sharply.'],
  ['substantial', 'lớn, đáng kể', 'A substantial amount of money was spent.'], ['contribute to', 'góp phần vào', 'Stress can contribute to health problems.'],
  ['consequence', 'hậu quả, kết quả', 'Climate change has serious consequences.'], ['advocate', 'ủng hộ, chủ trương', 'Many experts advocate a healthier diet.'],
  ['controversial', 'gây tranh cãi', 'It is a controversial decision.'], ['indicate', 'chỉ ra, cho thấy', 'The graph indicates a steady rise.'],
  ['reluctant', 'miễn cưỡng, ngần ngại', 'Some people are reluctant to change jobs.'], ['tackle', 'giải quyết, xử lý (vấn đề)', 'Governments must tackle unemployment.'],
  ['sustainable', 'bền vững', 'We need more sustainable energy sources.'], ['widespread', 'phổ biến rộng rãi', 'Internet use is now widespread.'],
  ['demonstrate', 'chứng minh, thể hiện', 'Studies demonstrate the benefits of exercise.'], ['crucial', 'cốt yếu, then chốt', 'Sleep is crucial for learning.'],
  ['enhance', 'nâng cao, cải thiện', 'Music can enhance concentration.'], ['diverse', 'đa dạng', 'The city has a diverse population.'],
  ['obtain', 'đạt được, thu được', 'She obtained a degree in law.'], ['tend to', 'có xu hướng', 'Young people tend to use social media more.'],
  ['regardless of', 'bất kể', 'Education should be free regardless of income.'], ['in contrast', 'ngược lại, trái lại', 'In contrast, rural areas saw a decrease.'],
  ['a wide range of', 'nhiều loại, đa dạng', 'The course offers a wide range of subjects.'], ['plummet', 'tụt dốc, giảm mạnh', 'Sales plummeted in the second quarter.'],
  ['soar', 'tăng vọt', 'House prices soared last year.'], ['plateau', 'đi ngang, chững lại', 'The figure reached a plateau at 20%.'],
  ['mitigate', 'giảm nhẹ, làm dịu bớt', 'Trees help mitigate air pollution.'], ['undermine', 'làm suy yếu', 'Noise can undermine students’ concentration.'],
  ['outweigh', 'nặng hơn, quan trọng hơn', 'The benefits outweigh the drawbacks.'], ['implement', 'thực hiện, triển khai', 'The council implemented a new recycling scheme.']
];

export function renderVocab(el, sub) {
  const nav = `<div class="row"><h1 class="grow">⭐ Sổ từ vựng</h1></div><div class="seg">
    <button data-s="" class="${!sub ? 'on' : ''}">📚 Danh sách</button><button data-s="review" class="${sub === 'review' ? 'on' : ''}">🃏 Ôn tập${dueWords().length ? ` (${dueWords().length})` : ''}</button><button data-s="game" class="${sub === 'game' ? 'on' : ''}">🎮 Chơi</button></div>`;
  el.innerHTML = nav + '<div id="vb" class="gap"></div>';
  $$('[data-s]', el).forEach(b => b.onclick = () => { location.hash = '#/vocab' + (b.dataset.s ? '/' + b.dataset.s : ''); });
  const box = $('#vb', el);
  if (sub === 'review') review(box); else if (sub === 'game') game(box); else list(box);
}

function list(box) {
  const draw = (q = '') => {
    const all = vocabList().filter(v => !q || (v.w + ' ' + v.meaning).toLowerCase().includes(q.toLowerCase()));
    $('#vl').innerHTML = all.length ? all.map(v => `<div class="card vcard"><div class="grow"><div class="row"><span class="wd">${esc(v.w)}</span><span class="ph">${esc(v.ph)}</span><button class="btn sm ghost" data-say="${esc(v.w)}" aria-label="Nghe">🔊</button></div>
      <div><b>${esc(v.meaning) || '<span class="muted">(chưa có nghĩa)</span>'}</b></div>${v.def ? `<div class="small muted">${esc(v.def)}</div>` : ''}${v.ex ? `<div class="small">“${esc(v.ex)}”</div>` : ''}
      <div class="row small"><span class="badge ${v.due <= Date.now() ? 'warn' : ''}">${v.due <= Date.now() ? 'Cần ôn' : 'Level ' + v.box}</span>${v.src ? `<span class="badge new">${esc(v.src)}</span>` : ''}</div></div>
      <div><button class="btn sm ghost" data-edit="${esc(v.w)}">✏️</button> <button class="btn sm ghost" data-del="${esc(v.w)}">🗑</button></div></div>`).join('')
      : `<div class="card center"><div>${mascot('think', 90)}</div><p>Sổ từ còn trống! Mở một bài đọc rồi <b>chạm vào từ bất kỳ</b> để lưu nhé, hoặc thêm bộ từ khởi động bên dưới.</p></div>`;
  };
  box.innerHTML = `<div class="card"><div class="row"><input id="vs" class="gap-in grow" placeholder="🔍 Tìm từ…" style="width:auto"><button class="btn mint sm" id="vadd">＋ Thêm từ</button></div>
    <div id="addf" class="hide gap"><input id="aw" class="gap-in" placeholder="Từ / cụm từ (tiếng Anh)" autocapitalize="off"><input id="am" class="gap-in gap" placeholder="Nghĩa tiếng Việt"><input id="ae" class="gap-in gap" placeholder="Ví dụ (không bắt buộc)"><button class="btn block gap" id="asave">Lưu</button></div>
    <div class="row gap"><button class="btn sm sun" id="starter">🎁 Thêm 30 từ IELTS khởi động</button><span class="small muted">${vocabList().length} từ đã lưu</span></div></div><div id="vl"></div>`;
  draw();
  $('#vs').oninput = e => draw(e.target.value);
  $('#vadd').onclick = () => { $('#addf').classList.toggle('hide'); $('#aw').focus(); };
  $('#asave').onclick = () => { const w = $('#aw').value.trim(); if (!w) return; saveWord({ w, meaning: $('#am').value.trim(), ex: $('#ae').value.trim(), src: 'tự thêm' }); toast('Đã thêm ✨'); list(box); };
  $('#starter').onclick = () => { let n = 0; STARTER.forEach(([w, m, e]) => { if (!state.vocab[w]) { saveWord({ w, meaning: m, ex: e, src: 'IELTS khởi động' }); n++; } }); toast(`Đã thêm ${n} từ 🎁`); list(box); };
  $('#vl').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.say) say(b.dataset.say, { rate: .85 });
    if (b.dataset.del && confirm('Xoá từ "' + b.dataset.del + '"?')) { delWord(b.dataset.del); draw($('#vs').value); }
    if (b.dataset.edit) { const v = state.vocab[b.dataset.edit]; const m = prompt('Nghĩa của "' + v.w + '":', v.meaning); if (m !== null) { v.meaning = m.trim(); save(); draw($('#vs').value); } }
  };
}

function review(box) {
  const queue = dueWords().slice(0, 20); let i = 0, ok = 0, flipped = false;
  const show = () => {
    if (!queue.length) { box.innerHTML = `<div class="card center">${mascot('happy', 100)}<h2>Không có từ nào cần ôn!</h2><p>Quay lại sau nhé, hoặc lưu thêm từ mới khi làm bài ✨</p></div>`; return; }
    if (i >= queue.length) { addXp(10); logAct('review', { n: queue.length, ok }); confetti(40); blip(true, state.sound); box.innerHTML = `<div class="card center tint-sun">${mascot('cheer', 100)}<h2>Xong ${queue.length} thẻ!</h2><p>Nhớ ${ok}/${queue.length} từ · +10 XP 🎉</p><a class="btn" href="#/vocab/game">🎮 Chơi game</a></div>`; return; }
    const v = queue[i]; flipped = false;
    box.innerHTML = `<div class="small muted center">Thẻ ${i + 1}/${queue.length}</div><div class="bar"><i style="width:${i / queue.length * 100}%"></i></div>
      <div class="flash gap" id="fl"><div><div class="wd">${esc(v.w)}</div><div class="ph">${esc(v.ph)}</div><button class="btn sm ghost gap" id="fs">🔊</button><p class="muted gap">Chạm để lật thẻ</p></div></div>
      <div class="row gap hide" id="gr"><button class="btn ghost grow" id="no">😵 Chưa nhớ</button><button class="btn mint grow" id="yes">😎 Nhớ rồi</button></div>`;
    say(v.w, { rate: .85 });
    $('#fs').onclick = e => { e.stopPropagation(); say(v.w, { rate: .85 }); };
    $('#fl').onclick = () => { if (flipped) return; flipped = true; $('#fl').innerHTML = `<div><div class="wd">${esc(v.meaning) || '—'}</div>${v.def ? `<p class="small muted">${esc(v.def)}</p>` : ''}${v.ex ? `<p>“${esc(v.ex)}”</p>` : ''}</div>`; $('#gr').classList.remove('hide'); };
    $('#no').onclick = () => { grade(v.w, false); i++; show(); };
    $('#yes').onclick = () => { grade(v.w, true); ok++; i++; show(); };
  };
  show();
}

function game(box) {
  const pool = vocabList().filter(v => v.meaning);
  if (pool.length < 4) { box.innerHTML = `<div class="card center">${mascot('think', 90)}<p>Cần ít nhất <b>4 từ có nghĩa</b> để chơi (hiện có ${pool.length}).</p><a class="btn sun" href="#/vocab">🎁 Thêm từ khởi động</a></div>`; return; }
  const rounds = shuffle(pool).slice(0, 8); let r = 0, score = 0;
  const next = () => {
    if (r >= rounds.length) { addXp(score * 3); logAct('game', { score, of: rounds.length }); if (score >= 6) confetti(); blip(score >= 5, state.sound); box.innerHTML = `<div class="card center tint-sun">${mascot(score >= 6 ? 'cheer' : score >= 4 ? 'happy' : 'sad', 100)}<h2>${score}/${rounds.length} đúng!</h2><p>+${score * 3} XP</p><button class="btn" id="again">🔁 Chơi lại</button></div>`; $('#again').onclick = () => game(box); return; }
    const v = rounds[r], toWord = r % 2 === 1;
    const opts = shuffle([v, ...shuffle(pool.filter(x => x.w !== v.w)).slice(0, 3)]);
    box.innerHTML = `<div class="small muted center">Câu ${r + 1}/${rounds.length} · ⭐ ${score}</div><div class="bar"><i style="width:${r / rounds.length * 100}%"></i></div>
      <div class="card center gap"><p class="muted">${toWord ? 'Từ nào có nghĩa này?' : 'Từ này nghĩa là gì?'}</p><div class="wd" style="font-size:1.8rem;font-weight:900">${esc(toWord ? v.meaning : v.w)}</div>${toWord ? '' : '<button class="btn sm ghost" id="gs">🔊</button>'}</div>
      <div class="opt4">${opts.map(o => `<button class="opt" data-w="${esc(o.w)}">${esc(toWord ? o.w : o.meaning)}</button>`).join('')}</div>`;
    if (!toWord) { say(v.w, { rate: .85 }); $('#gs').onclick = () => say(v.w, { rate: .85 }); }
    $$('.opt', box).forEach(b => b.onclick = () => {
      const good = b.dataset.w === v.w; if (good) score++; blip(good, state.sound);
      $$('.opt', box).forEach(x => { x.disabled = true; if (x.dataset.w === v.w) x.classList.add('right'); }); b.classList.add(good ? 'on' : 'no'); if (!good) b.style.borderColor = 'var(--bad)';
      setTimeout(() => { r++; next(); }, 900);
    });
  };
  next();
}
