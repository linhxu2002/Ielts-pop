import { $, $$, esc, pick, toast, stopSay } from './util.js';
import { state, save, level, todayXp, best, vocabList, dueWords, exportData, importData, reset, today } from './store.js';
import { mascot } from './mascot.js';
import { renderTest } from './test.js';
import { renderWriting } from './writing.js';
import { renderSpeaking } from './speaking.js';
import { renderVocab } from './vocab.js';
import { openWord, closeSheet } from './sheet.js';
import { PROVIDERS, ask } from './ai.js';

let DATA, cleanup = null;
const main = $('#main');
const TIPS = ['Mỗi ngày 20 phút còn hơn dồn 3 tiếng cuối tuần nhé! 🌱', 'Chạm vào từ lạ trong bài để lưu vào sổ từ ⭐', 'Đọc kỹ phần giải thích câu sai — đó là chỗ lên điểm nhanh nhất 💡', 'Nghe xong hãy thử nhắc lại to một câu thoại (shadowing) 🎧', 'Viết xong, đọc lại một lần để bắt lỗi chính tả ✍️', 'Hôm nay ôn thẻ từ trước khi làm đề nhé 🃏'];
const TESTS = () => ({ reading: [...DATA.reading.ac, ...DATA.reading.gt], listening: DATA.listening });

function head() {
  const lv = level(); $('#chips').innerHTML = `<span class="chip fire" title="Chuỗi ngày học">🔥 ${state.streak}</span><span class="chip xp" title="Level ${lv.l}">⭐ ${state.xp} · Lv${lv.l}</span>`;
}
document.addEventListener('xp', head);

const ROUTES = {
  '': home, reading: (a, b, c) => b ? test('reading', b, c) : listTests('reading'), listening: (a, b, c) => b ? test('listening', b, c) : listTests('listening'),
  writing: (a, b) => b ? (cleanup = renderWriting(main, b, DATA)) : listWriting(), speaking: (a, b) => b ? (cleanup = renderSpeaking(main, b, DATA)) : listSpeaking(),
  vocab: (a, b) => renderVocab(main, b || ''), progress, settings
};
function route() {
  if (cleanup) { try { cleanup(); } catch (e) { /* ignore */ } cleanup = null; } stopSay(); closeSheet();
  const [a = '', b, c] = location.hash.replace(/^#\/?/, '').split('/'); const fn = ROUTES[a] || home;
  main.innerHTML = ''; window.scrollTo(0, 0); fn(a, b, c); head();
  $('#back').classList.toggle('hide', !a);
  $$('.nav a').forEach(x => x.classList.toggle('on', (x.dataset.r || '') === (['vocab', 'progress', 'settings'].includes(a) ? a : a ? 'x' : '')));
}
$('#back').onclick = () => { const [a, b] = location.hash.replace(/^#\/?/, '').split('/'); location.hash = a && b ? '#/' + a : '#/'; };
document.addEventListener('click', e => { const w = e.target.closest('.w'); if (w) openWord(w); });
window.addEventListener('hashchange', route);

function test(kind, id, part) { cleanup = renderTest(main, kind, id, DATA, part); }

function home() {
  const T = TESTS(), done = ids => ids.filter(t => best(t.id) >= 0).length;
  const lv = level(), due = dueWords().length, pct = Math.min(100, Math.round(todayXp() / state.goal * 100));
  const resume = Object.entries(state.drafts).find(([id, d]) => Object.keys(d).length && (state.results[id] || []).length === 0);
  main.innerHTML = `
  <div class="card tint-pink hero">${mascot('hi', 100)}<div class="grow"><div class="bubble">${state.name ? `Chào ${esc(state.name)}! ` : 'Chào bạn! '}${esc(pick(TIPS))}</div></div></div>
  <div class="card row"><div class="ring" style="--p:${pct}"><i>${todayXp()}/${state.goal}<br>XP</i></div><div class="grow"><b>Mục tiêu hôm nay</b><div class="small muted">${pct >= 100 ? 'Hoàn thành rồi! Giỏi quá 🎉' : 'Làm vài câu để đạt mục tiêu nhé'}</div><div class="bar"><i style="width:${lv.pct}%"></i></div><div class="small muted">Level ${lv.l} · còn ${100 - lv.pct}% để lên level</div></div></div>
  ${resume ? `<a class="item" href="#/${resume[0].startsWith('L') ? 'listening' : 'reading'}/${resume[0]}"><span class="ic">▶️</span><span class="grow"><div class="tt">Làm tiếp bài đang dở</div><div class="ss">${esc(resume[0])}</div></span></a><div class="gap"></div>` : ''}
  <div class="skills">
    <a class="skill rd" href="#/reading"><span class="em">📖</span><b>Reading</b><small>${done(T.reading)}/${T.reading.length} đề</small></a>
    <a class="skill ls" href="#/listening"><span class="em">🎧</span><b>Listening</b><small>${done(T.listening)}/${T.listening.length} đề</small></a>
    <a class="skill wr" href="#/writing"><span class="em">✍️</span><b>Writing</b><small>${Object.values(state.writing).filter(w => w.done && w.text !== undefined).length}/${12} đề</small></a>
    <a class="skill sp" href="#/speaking"><span class="em">🎤</span><b>Speaking</b><small>${DATA.speaking.length} bộ đề</small></a></div>
  <a class="card tint-lav item gap" href="#/vocab" style="display:flex"><span class="ic">⭐</span><span class="grow"><div class="tt">Sổ từ vựng · ${vocabList().length} từ</div><div class="ss">${due ? `Có ${due} thẻ cần ôn hôm nay!` : 'Chạm vào từ trong bài để lưu thêm'}</div></span>${due ? `<span class="badge warn">${due}</span>` : ''}</a>`;
}

function listTests(kind) {
  const T = TESTS()[kind], sub = sessionStorage.getItem('rt') || 'ac';
  const show = kind === 'listening' ? T : T.filter(t => t.id.startsWith(sub === 'ac' ? 'RAC' : 'RGT'));
  main.innerHTML = `<h1>${kind === 'reading' ? '📖 Reading' : '🎧 Listening'}</h1>
    ${kind === 'reading' ? `<div class="seg"><button data-t="ac" class="${sub === 'ac' ? 'on' : ''}">Academic</button><button data-t="gt" class="${sub === 'gt' ? 'on' : ''}">General Training</button></div>` : '<p class="muted">Audio được đọc bằng giọng máy ngay trên thiết bị — không cần mạng.</p>'}
    <div class="list two gap">${show.map(t => { const b = best(t.id), r = (state.results[t.id] || []).slice(-1)[0];
      return `<div class="card" style="padding:12px;margin:0"><a class="item" style="box-shadow:none;border:0;padding:0" href="#/${kind}/${t.id}"><span class="ic">${kind === 'reading' ? '📖' : '🎧'}</span><span class="grow"><div class="tt">${esc(t.title)} · cả đề (40 câu)</div></span>${b >= 0 ? `<span class="badge">${b}/40${r ? ' · B' + r.band : ''}</span>` : state.drafts[t.id] && Object.keys(state.drafts[t.id]).length ? '<span class="badge warn">đang làm</span>' : '<span class="badge new">mới</span>'}</a>
      <div class="small muted gap">Hoặc luyện riêng từng Part:</div><div class="list" style="gap:8px;margin-top:6px">${t.parts.map((p, i) => { const pr = best(t.id + '#p' + (i + 1)), n = p.groups.reduce((a, g) => a + g.items.reduce((x, it) => x + (it.kind === 'multi2' ? 2 : 1), 0), 0), name = p.passage ? p.passage.title : p.title.replace(/^Part \d: /, '');
        return `<a class="item" style="padding:8px 12px;box-shadow:none" href="#/${kind}/${t.id}/${i + 1}"><span class="badge new">Part ${i + 1}</span><span class="grow small">${esc(name)} · ${n} câu</span>${pr >= 0 ? `<span class="badge">${pr}/${n}</span>` : ''}</a>`; }).join('')}</div></div>`; }).join('')}</div>`;
  $$('[data-t]').forEach(b => b.onclick = () => { sessionStorage.setItem('rt', b.dataset.t); listTests(kind); });
}
function listWriting() {
  const G = [['ac1', '📊 Task 1 · Academic (biểu đồ/quy trình)'], ['gt1', '✉️ Task 1 · General (viết thư)'], ['t2', '📝 Task 2 · Essay']];
  main.innerHTML = `<h1>✍️ Writing</h1>` + G.map(([k, n]) => `<h3 class="gap">${n}</h3><div class="list two">${DATA.writing[k].map(t => `<a class="item" href="#/writing/${t.id}"><span class="ic">✍️</span><span class="grow"><div class="tt">${esc(t.title.replace(/^Task \d( \(\w+\))?: /, ''))}</div></span>${state.writing[t.id]?.done ? '<span class="badge">xong</span>' : '<span class="badge new">mới</span>'}</a>`).join('')}</div>`).join('');
}
function listSpeaking() {
  main.innerHTML = `<h1>🎤 Speaking</h1><p class="muted">Mỗi bộ gồm Part 1 – 2 – 3, có hẹn giờ, ghi âm và câu trả lời mẫu.</p><div class="list two">${DATA.speaking.map(s => { const d = Object.keys(state.writing['sp-' + s.id]?.done || {}).length; return `<a class="item" href="#/speaking/${s.id}"><span class="ic">🎤</span><span class="grow"><div class="tt">${esc(s.title)}</div></span><span class="badge ${d === 3 ? '' : 'new'}">${d}/3</span></a>`; }).join('')}</div>`;
}

function progress() {
  const days = []; for (let i = 27; i >= 0; i--) { const k = today(Date.now() - i * 86400000); days.push(state.days[k] || 0); }
  const all = Object.entries(state.results).map(([id, rs]) => ({ id, ...rs[rs.length - 1], best: Math.max(...rs.map(r => r.score)) })).sort((a, b) => b.t - a.t);
  main.innerHTML = `<h1>🏆 Tiến độ</h1>
  <div class="card tint-sun"><div class="row"><span class="chip fire">🔥 Chuỗi ${state.streak} ngày</span><span class="chip xp">⭐ ${state.xp} XP</span><span class="chip">Level ${level().l}</span><span class="chip">📚 ${vocabList().length} từ</span></div>
  <h3 class="gap">28 ngày gần nhất</h3><div class="cal">${days.map(d => `<i class="${d >= 60 ? 'l3' : d >= 20 ? 'l2' : d > 0 ? 'l1' : ''}" title="${d} XP"></i>`).join('')}</div></div>
  <h2>Kết quả gần đây</h2>${all.length ? `<div class="list two">${all.map(r => `<div class="item"><span class="ic">${r.id.startsWith('L') ? '🎧' : '📖'}</span><span class="grow"><div class="tt">${esc(r.id.replace('#p', ' · Part '))}</div><div class="ss">Gần nhất ${r.score}/${r.total || 40} · Cao nhất ${r.best}/${r.total || 40}</div></span><span class="badge">${r.band != null ? 'Band ' + r.band : 'Part'}</span></div>`).join('')}</div>` : '<div class="card center">Chưa có kết quả nào — vào làm một đề nhé! 🐱</div>'}`;
}

function settings() {
  const a = state.ai, P = PROVIDERS[a.provider];
  main.innerHTML = `<h1>⚙️ Cài đặt</h1>
  <div class="card"><label class="f">Tên của bạn<input id="nm" value="${esc(state.name)}" placeholder="Mochi sẽ gọi bạn là…"></label>
    <label class="f">Mục tiêu XP mỗi ngày<select id="goal">${[15, 30, 60, 100].map(g => `<option ${g === state.goal ? 'selected' : ''}>${g}</option>`).join('')}</select></label>
    <label class="check"><input type="checkbox" id="snd" ${state.sound ? 'checked' : ''}><span>Âm thanh hiệu ứng</span></label></div>
  <div class="card tint-lav"><h3>🤖 AI (tuỳ chọn)</h3><p class="small">Không bắt buộc. Có key miễn phí thì app chấm Writing/Speaking, giải thích sâu và dịch tốt hơn. Key chỉ lưu trên thiết bị này và gửi thẳng tới nhà cung cấp bạn chọn.</p>
    <label class="f">Nhà cung cấp<select id="prov"><option value="none">Không dùng AI</option>${Object.entries(PROVIDERS).map(([k, p]) => `<option value="${k}" ${a.provider === k ? 'selected' : ''}>${esc(p.label)}</option>`).join('')}</select></label>
    <div id="aiF" class="${a.provider === 'none' ? 'hide' : ''}"><label class="f">API key<input id="key" type="password" value="${esc(a.key)}" autocomplete="off" placeholder="Dán key vào đây"></label>
    <label class="f">Model (để trống = mặc định)<input id="mdl" value="${esc(a.model)}" placeholder="${esc(P?.model || '')}"></label>
    <label class="f ${a.provider === 'custom' ? '' : 'hide'}" id="baseL">Base URL<input id="base" value="${esc(a.base)}" placeholder="${esc(P?.base || '')}"></label>
    <div class="row gap"><button class="btn sm lav" id="tst">Kiểm tra kết nối</button><a id="getk" class="btn sm ghost" target="_blank" rel="noopener" href="${esc(P?.help || '#')}">Lấy key ở đâu?</a></div><div id="tstOut" class="small gap"></div></div></div>
  <div class="card"><h3>💾 Dữ liệu</h3><p class="small muted">Tiến độ, từ vựng được lưu trong trình duyệt của thiết bị này. Hãy xuất file để sao lưu hoặc chuyển sang thiết bị khác.</p>
    <div class="row"><button class="btn sm sky" id="exp">Xuất sao lưu</button><label class="btn sm ghost" style="cursor:pointer">Nhập sao lưu<input type="file" id="imp" accept="application/json" class="hide"></label><button class="btn sm ghost" id="rst">Xoá tất cả</button></div></div>
  <div class="card tint-mint"><h3>📲 Cài lên iPad / iPhone</h3><p class="small">Mở trang bằng <b>Safari</b> → nút <b>Chia sẻ</b> → <b>Thêm vào Màn hình chính</b>. App sẽ chạy toàn màn hình như app thật và dùng offline được. Ghi âm Speaking cần mở qua địa chỉ <b>https://</b>.</p></div>
  <div class="card"><h3>ℹ️ Nguồn đề & bản quyền</h3><p class="small">Đề luyện tập lấy từ <a href="${esc(DATA.credits.url)}" target="_blank" rel="noopener">${esc(DATA.credits.source)}</a> (giấy phép ${esc(DATA.credits.license)}). ${esc(DATA.credits.note)} App không liên kết với British Council, IDP hay Cambridge. Giải thích dịch sang tiếng Việt dùng dịch máy nên có thể chưa chuẩn.</p></div>`;
  const upd = () => { state.name = $('#nm').value.trim(); state.goal = +$('#goal').value; state.sound = $('#snd').checked; a.provider = $('#prov').value; a.key = $('#key').value.trim(); a.model = $('#mdl').value.trim(); a.base = $('#base').value.trim(); save(); };
  $$('#nm,#goal,#snd,#key,#mdl,#base').forEach(x => x.onchange = upd);
  $('#prov').onchange = () => { upd(); settings(); };
  $('#tst').onclick = async () => { upd(); $('#tstOut').textContent = '⏳ Đang thử…'; try { const r = await ask('Reply with the single word: OK'); $('#tstOut').textContent = '✅ Kết nối được! AI trả lời: ' + r.slice(0, 40); } catch (e) { $('#tstOut').textContent = '❌ ' + e.message + (/Failed to fetch|abort/i.test(e.message) ? ' (kiểm tra mạng / key / CORS)' : ''); } };
  $('#exp').onclick = () => { const s = JSON.parse(exportData()); s.ai.key = ''; const u = URL.createObjectURL(new Blob([JSON.stringify(s)], { type: 'application/json' })); const l = document.createElement('a'); l.href = u; l.download = 'ielts-pop-backup.json'; l.click(); setTimeout(() => URL.revokeObjectURL(u), 3000); toast('Đã xuất (không kèm API key) 💾'); };
  $('#imp').onchange = async e => { try { const o = JSON.parse(await e.target.files[0].text()); if (!confirm('Thay toàn bộ dữ liệu hiện tại bằng bản sao lưu?')) return; const k = state.ai.key; importData(JSON.stringify(o)); if (!state.ai.key) state.ai.key = k; save(); toast('Đã nhập ✨'); route(); } catch (er) { toast('File không hợp lệ'); } };
  $('#rst').onclick = () => { if (confirm('Xoá toàn bộ tiến độ và từ vựng? Không thể hoàn tác.')) { reset(); route(); toast('Đã xoá'); } };
}

async function boot() {
  try { DATA = await (await fetch('data/tests.json')).json(); }
  catch (e) { main.innerHTML = '<div class="card">😿 Không tải được dữ liệu đề. Hãy mở app qua máy chủ web (không mở trực tiếp file).</div>'; return; }
  window.__app = { DATA };
  route();
  if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => { });
}
boot();
