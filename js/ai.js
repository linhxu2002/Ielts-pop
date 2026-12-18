// Optional AI helpers + free no-key helpers (dictionary, translation). Keys never leave this device except to the provider you choose.
import { state } from './store.js';

export const PROVIDERS = {
  gemini: { label: 'Google Gemini (có gói miễn phí)', model: 'gemini-2.5-flash', help: 'https://aistudio.google.com/apikey' },
  groq: { label: 'Groq (có gói miễn phí)', base: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile', help: 'https://console.groq.com/keys' },
  openrouter: { label: 'OpenRouter (có model miễn phí)', base: 'https://openrouter.ai/api/v1', model: 'meta-llama/llama-3.3-70b-instruct:free', help: 'https://openrouter.ai/keys' },
  openai: { label: 'OpenAI (tính phí)', base: 'https://api.openai.com/v1', model: 'gpt-4o-mini', help: 'https://platform.openai.com/api-keys' },
  custom: { label: 'Tuỳ chỉnh (OpenAI-compatible, vd Ollama)', base: 'http://localhost:11434/v1', model: 'llama3.1', help: '' }
};
export const aiReady = () => state.ai.provider !== 'none' && (state.ai.key || state.ai.provider === 'custom');

const withTimeout = (ms, f) => { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms); return f(c.signal).finally(() => clearTimeout(t)); };

export async function ask(prompt, system = '') {
  const a = state.ai, P = PROVIDERS[a.provider]; if (!P) throw new Error('Chưa cấu hình AI');
  const model = a.model || P.model;
  if (a.provider === 'gemini') {
    const r = await withTimeout(60000, signal => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST', signal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': a.key },
      body: JSON.stringify({ systemInstruction: system ? { parts: [{ text: system }] } : undefined, contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: .4 } })
    }));
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(errMsg(r, j));
    const t = j.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || ''; if (!t) throw new Error('AI không trả về nội dung'); return t;
  }
  const base = (a.base || P.base).replace(/\/$/, '');
  const r = await withTimeout(60000, signal => fetch(base + '/chat/completions', {
    method: 'POST', signal, headers: { 'Content-Type': 'application/json', ...(a.key ? { Authorization: 'Bearer ' + a.key } : {}) },
    body: JSON.stringify({ model, temperature: .4, messages: [...(system ? [{ role: 'system', content: system }] : []), { role: 'user', content: prompt }] })
  }));
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(errMsg(r, j));
  const t = j.choices?.[0]?.message?.content || ''; if (!t) throw new Error('AI không trả về nội dung'); return t;
}
const errMsg = (r, j) => `Lỗi ${r.status}: ${(j.error?.message || j.message || r.statusText || '').slice(0, 200)}${r.status === 429 ? ' (hết hạn mức miễn phí, thử lại sau ít phút)' : ''}`;

export const SYS = 'You are a kind, precise IELTS examiner and coach. Reply in Vietnamese, but quote the learner\'s English exactly. Be concise and concrete. Band scores are estimates only.';
export const writingPrompt = (task, prompt, text) => `IELTS Writing ${task === 2 ? 'Task 2' : 'Task 1'}.\n\nQUESTION:\n${prompt}\n\nSTUDENT ANSWER (${text.trim().split(/\s+/).length} words):\n${text}\n\nGive feedback with these sections (markdown, use ### headings):\n### Band ước lượng\nFour criteria (${task === 2 ? 'Task Response' : 'Task Achievement'}, Coherence & Cohesion, Lexical Resource, Grammatical Range & Accuracy) each with a band and one-line reason, then the overall.\n### Điểm mạnh\n### Cần sửa ngay\n3-5 specific errors quoted from the text with corrections.\n### Gợi ý nâng band\n3 actionable tips.\n### Viết lại 2 câu hay hơn\nRewrite two of the weaker sentences.`;
export const speakingPrompt = (q, text) => `IELTS Speaking practice. QUESTION/CUE CARD:\n${q}\n\nTRANSCRIPT OF THE LEARNER'S ANSWER (may contain speech-recognition errors; do not penalise punctuation):\n${text}\n\nGive feedback (markdown, ### headings): ### Band ước lượng (Fluency & Coherence, Lexical Resource, Grammar, note that Pronunciation cannot be judged from text), ### Điểm mạnh, ### Cần sửa (quote errors and fix), ### Từ/cụm từ nên dùng thêm, ### Câu trả lời mẫu ngắn band 7.`;
export const explainPrompt = (q, ans, expl) => `Giải thích bằng tiếng Việt, ngắn gọn, dễ hiểu cho người học IELTS.\nCâu hỏi: ${q}\nĐáp án đúng: ${ans}\nGiải thích gốc (tiếng Anh): ${expl}\nHãy nêu: (1) vì sao đáp án này đúng, (2) bẫy thường gặp, (3) mẹo làm dạng câu này.`;

// ---- free helpers, no key ----
async function getJson(url, ms = 7000) { return withTimeout(ms, async signal => { const r = await fetch(url, { signal }); if (!r.ok) throw new Error(r.status); return r.json(); }); }
export async function lookup(word) {
  try {
    const j = await getJson('https://api.dictionaryapi.dev/v2/entries/en/' + encodeURIComponent(word));
    const e = j[0], m = e.meanings?.[0], d = m?.definitions?.[0];
    return { ph: e.phonetic || e.phonetics?.find(p => p.text)?.text || '', pos: m?.partOfSpeech || '', def: d?.definition || '', ex: d?.example || '' };
  } catch (e) { return null; }
}
export async function translate(text) {
  try {
    if (aiReady()) return (await ask('Translate to Vietnamese. Output only the translation (for a single word give 1-3 short meanings):\n' + text)).trim();
    const j = await getJson('https://api.mymemory.translated.net/get?langpair=en|vi&q=' + encodeURIComponent(text.slice(0, 450)), 9000);
    const t = j.responseData?.translatedText; return t && !/MYMEMORY WARNING/i.test(t) ? t : null;
  } catch (e) { return null; }
}

// ---- local writing stats (no AI) ----
const LINK = ['however', 'moreover', 'furthermore', 'in addition', 'therefore', 'consequently', 'for example', 'for instance', 'on the other hand', 'in contrast', 'whereas', 'while', 'although', 'despite', 'in conclusion', 'to sum up', 'overall', 'firstly', 'secondly', 'finally', 'as a result', 'nevertheless', 'similarly'];
const STOP = new Set('the a an and or but of to in on at for with by from as is are was were be been it this that these those they their there which who has have had not no do does did can could would should may might will i we you he she his her its our your them than then so such also very more most many much some any'.split(' '));
export function writeStats(text) {
  const words = text.toLowerCase().match(/[a-z][a-z'’-]*/g) || [];
  const sents = text.split(/[.!?]+(?:\s|$)/).filter(s => s.trim().length > 2);
  const paras = text.split(/\n\s*\n/).filter(s => s.trim()).length;
  const low = text.toLowerCase(), links = LINK.filter(l => new RegExp('\\b' + l + '\\b').test(low));
  const freq = {}; words.forEach(w => { if (w.length > 3 && !STOP.has(w)) freq[w] = (freq[w] || 0) + 1; });
  const rep = Object.entries(freq).filter(e => e[1] >= 4).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return { words: words.length, sents: sents.length, paras, avg: sents.length ? Math.round(words.length / sents.length) : 0, links, rep, uniq: words.length ? Math.round(new Set(words).size / words.length * 100) : 0 };
}
export const md = s => {
  const e = x => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  let h = e(s).replace(/^### (.*)$/gm, '<h3>$1</h3>').replace(/^## (.*)$/gm, '<h3>$1</h3>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/^\s*[-*] (.*)$/gm, '<li>$1</li>');
  h = h.replace(/(<li>.*<\/li>\n?)+/g, m => '<ul>' + m + '</ul>');
  return h.split(/\n{2,}/).map(p => /^<(h3|ul)/.test(p) ? p : '<p>' + p.replace(/\n/g, '<br>') + '</p>').join('');
};
