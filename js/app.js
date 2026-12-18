import { $, $$, esc, pick, toast, stopSay, confetti } from './util.js';
import { state, save, level, todayXp, best, vocabList, dueWords, exportData, importData, reset, today, currentStreak, studiedToday, addTime } from './store.js';
import { renderVisual } from './charts.js';
import { BADGES, check as badgeCheck } from './badges.js';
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
const homeTip = () => {
  const cs = currentStreak();
  if (cs > 0 && !studiedToday()) return `Hôm nay bạn chưa học nè! Làm 1 bài nhỏ để giữ chuỗi ${cs} ngày nhé 🔥`;
  if (studiedToday() && todayXp() >= state.goal) return 'Bạn đạt mục tiêu hôm nay rồi! Twinkle tự hào lắm ⭐';
  return pick(TIPS);
};
const TESTS = () => ({ reading: [...DATA.reading.ac, ...DATA.reading.gt], listening: DATA.listening });

function head() {
  const lv = level(); $('#chips').innerHTML = `<span class="chip fire" title="Chuỗi ngày học">🔥 ${currentStreak()}</span><span class="chip xp" title="Level ${lv.l}">⭐ ${state.xp} · Lv${lv.l}</span>`;
}
function badgePop() { badgeCheck().forEach((b, i) => setTimeout(() => { toast('🏅 Huy hiệu mới: ' + b.e + ' ' + b.n); confetti(60); }, i * 2400)); }
document.addEventListener('xp', () => { head(); badgePop(); });

const ROUTES = {
  '': home, reading: (a, b, c) => b ? test('reading', b, c) : listTests('reading'), listening: (a, b, c) => b ? test('listening', b, c) : listTests('listening'),
  writing: (a, b) => b ? (cleanup = renderWriting(main, b, DATA)) : listWriting(), speaking: (a, b) => b ? (cleanup = renderSpeaking(main, b, DATA)) : listSpeaking(),
  vocab: (a, b, c) => { cleanup = renderVocab(main, b || '', c, DATA); }, progress, settings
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
  <div class="card tint-pink hero">${mascot(currentStreak() > 0 && !studiedToday() ? 'think' : 'hi', 100)}<div class="grow"><div class="bubble">${state.name ? `Chào ${esc(state.name)}! ` : 'Chào bạn! '}${esc(homeTip())}</div></div></div>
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
    <div class="list two gap">${show.map(t => { const b = best(t.id), r = (state.results[t.id] || []).slice(-1)[0], tot = t.parts.reduce((a, p) => a + p.groups.reduce((x, g) => x + g.items.reduce((y, it) => y + (it.kind === 'multi2' ? 2 : 1), 0), 0), 0);
      return `<div class="card" style="padding:12px;margin:0"><a class="item" style="box-shadow:none;border:0;padding:0" href="#/${kind}/${t.id}"><span class="ic">${kind === 'reading' ? '📖' : '🎧'}</span><span class="grow"><div class="tt">${esc(t.title)}${t.src === 'lucho' ? ' <span class="badge new">AI</span>' : ''} · cả đề (${tot} câu)</div></span>${b >= 0 ? `<span class="badge">${b}/${tot}${r && r.band != null ? ' · B' + r.band : ''}</span>` : state.drafts[t.id] && Object.keys(state.drafts[t.id]).length ? '<span class="badge warn">đang làm</span>' : '<span class="badge new">mới</span>'}</a>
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

const KIND_LABEL = { tfng: 'True / False / Not Given', ynng: 'Yes / No / Not Given', mcq: 'Trắc nghiệm', multi2: 'Chọn 2 đáp án', match: 'Nối (Matching)', gap: 'Điền từ' };
const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 2 ? 'vừa xong' : m < 60 ? m + ' phút trước' : m < 1440 ? Math.round(m / 60) + ' giờ trước' : m < 2880 ? 'hôm qua' : Math.round(m / 1440) + ' ngày trước'; };
const chart = (title, cats, name, vals, type = 'bar', unit = '') => vals.some(v => v > 0) ? renderVisual({ type, title, unit, categories: cats, series: [{ name, values: vals }] }) : '';
function progress() {
  const DAY = 86400000, now = Date.now();
  const dayKey = i => today(now - i * DAY);
  const L = state.log, tests = L.filter(l => l.type === 'test');
  const wk = (a, b) => { const X = L.filter(l => l.t >= now - b * DAY && l.t < now - a * DAY); let xp = 0, sec = 0; for (let i = a; i < b; i++) { xp += state.days[dayKey(i)] || 0; sec += state.time[dayKey(i)] || 0; }
    const T = X.filter(l => l.type === 'test'); return { tests: T.length, other: X.filter(l => l.type === 'writing' || l.type === 'speaking').length, words: X.filter(l => l.type === 'word').length, xp, min: Math.round(sec / 60), acc: T.length ? Math.round(T.reduce((q, l) => q + l.score / l.total, 0) / T.length * 100) : null }; };
  const A = wk(0, 7), B = wk(7, 14);
  const dl = (a, b) => a == null || b == null ? '<span class="muted">—</span>' : a === b ? '<span class="muted">＝</span>' : a > b ? `<span style="color:var(--ok);font-weight:800">▲ ${b ? '+' + Math.round((a - b) / b * 100) + '%' : 'mới'}</span>` : `<span style="color:var(--bad);font-weight:800">▼ ${Math.round((a - b) / b * 100)}%</span>`;
  const row = (n, a, b, u = '') => `<div class="row" style="justify-content:space-between;padding:6px 0;border-bottom:2px dotted var(--line)"><span>${n}</span><span><b>${a == null ? '—' : a + u}</b> <span class="small muted">(tuần trước ${b == null ? '—' : b + u})</span> ${dl(a, b)}</span></div>`;
  const daysStudied = Array.from({ length: 7 }, (_, i) => state.days[dayKey(i)] > 0 ? 1 : 0).reduce((a, b) => a + b, 0);
  const days14 = Array.from({ length: 14 }, (_, i) => 13 - i), cats = days14.map(i => String(new Date(now - i * DAY).getDate()));
  const cal = Array.from({ length: 28 }, (_, i) => state.days[dayKey(27 - i)] || 0);
  const trend = skill => { const pts = tests.filter(l => l.skill === skill).slice(-12); if (pts.length < 2) return `<p class="small muted">Làm thêm ${2 - pts.length} lượt ${skill === 'reading' ? 'Reading' : 'Listening'} để xem xu hướng.</p>`;
    const v = pts.map(l => Math.round(l.score / l.total * 100)), d = v[v.length - 1] - v[0];
    return chart(`${skill === 'reading' ? '📖 Reading' : '🎧 Listening'}: % đúng qua các lần làm`, v.map((_, i) => '#' + (i + 1)), '% đúng', v, 'line', '%') + `<p>${d > 0 ? `📈 Từ lần đầu đến lần gần nhất bạn tăng <b>+${d}%</b>. Tiếp tục nhé!` : d < 0 ? `Gần đây giảm ${-d}% so với lần đầu — bình thường thôi, hãy xem lại phần giải thích 💪` : 'Giữ vững phong độ nhé!'}</p>`; };
  const kinds = Object.entries(state.kinds).filter(([, v]) => v.t > 0).map(([k, v]) => ({ k, acc: Math.round(v.r / v.t * 100), t: v.t })).sort((a, b) => a.acc - b.acc);
  const weak = kinds.find(x => x.t >= 5);
  const feed = L.filter(l => l.type !== 'word').slice(-10).reverse().map(l => {
    const t = l.type === 'test' ? `${l.skill === 'listening' ? '🎧' : '📖'} ${esc(String(l.id).replace('#p', ' · Part '))} — <b>${l.score}/${l.total}</b>${l.band != null ? ' · Band ' + l.band : ''}` : l.type === 'writing' ? `✍️ Writing ${esc(l.id)} — ${l.words} từ` : l.type === 'speaking' ? `🎤 Speaking ${esc(l.id)} · ${esc(String(l.part || '').toUpperCase())}` : l.type === 'review' ? `🃏 Ôn tập ${l.n} từ (${l.ok ?? '?'} lên cấp)` : l.type === 'vlearn' ? `⭐ Học ${l.n} từ mới` : `🎮 Game từ vựng — ${l.score}/${l.of}`;
    return `<div class="row" style="justify-content:space-between;padding:6px 0;border-bottom:2px dotted var(--line)"><span>${t}</span><span class="small muted">${ago(l.t)}</span></div>`; }).join('');
  const mastered = vocabList().filter(v => v.box >= 4).length, cs = currentStreak();
  main.innerHTML = `<h1>🏆 Tiến độ của bạn</h1>
  <div class="card tint-sun"><div class="hero">${mascot(cs >= 3 ? 'cheer' : studiedToday() ? 'happy' : 'think', 90)}<div class="grow"><div style="font-size:2rem;font-weight:900;line-height:1.1">🔥 ${cs} ngày</div><div class="small">liên tiếp · kỷ lục <b>${state.longest || 0}</b> ngày</div>
    <div class="small gap">${studiedToday() ? `Hôm nay bạn đã học <b>${Math.round((state.time[today()] || 0) / 60)} phút</b> và kiếm <b>${todayXp()} XP</b> ✅` : cs > 0 ? `⚠️ Hôm nay chưa học — làm 1 bài để giữ chuỗi ${cs} ngày!` : 'Bắt đầu chuỗi mới ngay hôm nay nhé!'}</div></div></div>
    <div class="gap small"><b>Tuần này:</b> học ${daysStudied}/7 ngày</div><div class="bar"><i style="width:${daysStudied / 7 * 100}%"></i></div></div>
  <div class="card"><h3>📊 7 ngày qua so với 7 ngày trước</h3>${row('Lượt làm bài', A.tests, B.tests)}${row('Writing + Speaking', A.other, B.other)}${row('XP', A.xp, B.xp)}${row('Phút học', A.min, B.min)}${row('Từ vựng mới', A.words, B.words)}${row('Độ chính xác TB', A.acc, B.acc, '%')}</div>
  <div class="card tint-sky"><h3>⏱ Siêng năng mỗi ngày</h3>${chart('XP mỗi ngày (14 ngày gần nhất)', cats, 'XP', days14.map(i => state.days[dayKey(i)] || 0)) || '<p class="small muted">Chưa có dữ liệu — làm bài để thấy biểu đồ nhé.</p>'}
    ${chart('Phút học mỗi ngày', cats, 'Phút', days14.map(i => Math.round((state.time[dayKey(i)] || 0) / 60)))}<h3>Lịch 28 ngày</h3><div class="cal">${cal.map(d => `<i class="${d >= 60 ? 'l3' : d >= 20 ? 'l2' : d > 0 ? 'l1' : ''}" title="${d} XP"></i>`).join('')}</div></div>
  <div class="card"><h3>📈 Tiến bộ qua các lần làm</h3>${trend('reading')}${trend('listening')}</div>
  <div class="card tint-lav"><h3>🎯 Dạng câu nào mạnh – yếu?</h3>${kinds.length ? kinds.map(x => `<div class="gap"><div class="row" style="justify-content:space-between"><span>${KIND_LABEL[x.k] || x.k}</span><b>${x.acc}% <span class="small muted">(${x.t} câu)</span></b></div><div class="bar"><i style="width:${x.acc}%;background:${x.acc >= 70 ? 'var(--mint-d)' : x.acc >= 45 ? 'var(--sun)' : 'var(--bad)'}"></i></div></div>`).join('') + (weak && weak.acc < 70 ? `<p class="gap">💡 Dạng cần luyện thêm: <b>${KIND_LABEL[weak.k] || weak.k}</b> (${weak.acc}%). Làm riêng từng Part có dạng này và đọc kỹ phần giải thích.</p>` : '<p class="gap">Tuyệt vời, chưa có dạng nào quá yếu 🎉</p>') : '<p class="small muted">Nộp vài bài làm để Twinkle phân tích điểm mạnh – yếu của bạn.</p>'}</div>
  <div class="card"><h3>🏅 Huy hiệu (${Object.keys(state.badges).length}/${BADGES.length})</h3><div class="skills" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">${BADGES.map(b => { const got = state.badges[b.id]; return `<div class="item" style="flex-direction:column;text-align:center;opacity:${got ? 1 : .45};${got ? '' : 'filter:grayscale(1)'}"><span style="font-size:2rem">${b.e}</span><b class="small">${esc(b.n)}</b><span class="small muted">${esc(b.d)}</span></div>`; }).join('')}</div></div>
  <div class="card"><h3>📚 Từ vựng</h3><div class="row"><span class="chip">Đã lưu ${vocabList().length}</span><span class="chip">Thuộc ${mastered}</span><span class="chip">Cần ôn ${dueWords().length}</span><span class="chip">Đã ôn ${state.reviewed || 0} lượt</span></div></div>
  <div class="card"><h3>🕒 Hoạt động gần đây</h3>${feed || '<p class="small muted">Chưa có hoạt động nào. Vào làm một đề nhé!</p>'}</div>`;
}

function settings() {
  const a = state.ai, P = PROVIDERS[a.provider];
  main.innerHTML = `<h1>⚙️ Cài đặt</h1>
  <div class="card"><label class="f">Tên của bạn<input id="nm" value="${esc(state.name)}" placeholder="Twinkle sẽ gọi bạn là…"></label>
    <label class="f">Mục tiêu XP mỗi ngày<select id="goal">${[15, 30, 60, 100].map(g => `<option ${g === state.goal ? 'selected' : ''}>${g}</option>`).join('')}</select></label>
    <label class="f">Mục tiêu từ vựng mới mỗi ngày<select id="vgoal">${[5, 10, 15, 20].map(g => `<option ${g === (state.vgoal || 10) ? 'selected' : ''}>${g}</option>`).join('')}</select></label>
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
  <div class="card"><h3>ℹ️ Nguồn đề & bản quyền</h3><p class="small">Đề luyện tập lấy từ: ${[DATA.credits, ...(DATA.credits_more || [])].map(c => `<a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.source)}</a> (giấy phép ${esc(c.license)}) — ${esc(c.note)}`).join('<br>')}<br>App không liên kết với British Council, IDP hay Cambridge. Giải thích dịch sang tiếng Việt dùng dịch máy nên có thể chưa chuẩn.</p></div>`;
  const upd = () => { state.name = $('#nm').value.trim(); state.goal = +$('#goal').value; state.vgoal = +$('#vgoal').value; state.sound = $('#snd').checked; a.provider = $('#prov').value; a.key = $('#key').value.trim(); a.model = $('#mdl').value.trim(); a.base = $('#base').value.trim(); save(); };
  $$('#nm,#goal,#vgoal,#snd,#key,#mdl,#base').forEach(x => x.onchange = upd);
  $('#prov').onchange = () => { upd(); settings(); };
  $('#tst').onclick = async () => { upd(); $('#tstOut').textContent = '⏳ Đang thử…'; try { const r = await ask('Reply with the single word: OK'); $('#tstOut').textContent = '✅ Kết nối được! AI trả lời: ' + r.slice(0, 40); } catch (e) { $('#tstOut').textContent = '❌ ' + e.message + (/Failed to fetch|abort/i.test(e.message) ? ' (kiểm tra mạng / key / CORS)' : ''); } };
  $('#exp').onclick = () => { const s = JSON.parse(exportData()); s.ai.key = ''; const u = URL.createObjectURL(new Blob([JSON.stringify(s)], { type: 'application/json' })); const l = document.createElement('a'); l.href = u; l.download = 'ielts-pop-backup.json'; l.click(); setTimeout(() => URL.revokeObjectURL(u), 3000); toast('Đã xuất (không kèm API key) 💾'); };
  $('#imp').onchange = async e => { try { const o = JSON.parse(await e.target.files[0].text()); if (!confirm('Thay toàn bộ dữ liệu hiện tại bằng bản sao lưu?')) return; const k = state.ai.key; importData(JSON.stringify(o)); if (!state.ai.key) state.ai.key = k; save(); toast('Đã nhập ✨'); route(); } catch (er) { toast('File không hợp lệ'); } };
  $('#rst').onclick = () => { if (confirm('Xoá toàn bộ tiến độ và từ vựng? Không thể hoàn tác.')) { reset(); route(); toast('Đã xoá'); } };
}

async function boot() {
  try { DATA = await (await fetch('data/tests.json')).json(); try { DATA.decks = (await (await fetch('data/vocab.json')).json()).decks; } catch (e) { DATA.decks = []; } }
  catch (e) { main.innerHTML = '<div class="card">😿 Không tải được dữ liệu đề. Hãy mở app qua máy chủ web (không mở trực tiếp file).</div>'; return; }
  window.__app = { DATA };
  route(); badgePop();
  let lastAct = Date.now(), n = 0;
  ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(ev => addEventListener(ev, () => { lastAct = Date.now(); }, { passive: true }));
  setInterval(() => { // count study time only while the tab is visible, you are active and on a practice screen
    if (document.hidden || Date.now() - lastAct > 60000) return;
    if (['reading', 'listening', 'writing', 'speaking', 'vocab'].includes(location.hash.replace(/^#\/?/, '').split('/')[0])) { addTime(5); if (++n % 6 === 0) save(); }
  }, 5000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => { });
}
boot();
