// Achievement badges. check() awards new ones and returns them.
import { state, save } from './store.js';

const results = () => Object.values(state.results).flat();
const done = type => state.log.filter(l => l.type === type).length;
export const BADGES = [
  { id: 'first', e: '🌟', n: 'Bước đầu tiên', d: 'Hoàn thành bài làm đầu tiên', ok: () => results().length >= 1 },
  { id: 'tests10', e: '🎓', n: 'Chăm chỉ', d: 'Hoàn thành 10 lượt làm bài', ok: () => results().length >= 10 },
  { id: 'streak3', e: '🔥', n: '3 ngày liên tiếp', d: 'Học 3 ngày liền', ok: () => (state.longest || 0) >= 3 },
  { id: 'streak7', e: '🏅', n: 'Tuần lửa', d: 'Học 7 ngày liền', ok: () => (state.longest || 0) >= 7 },
  { id: 'streak30', e: '👑', n: 'Kiên trì 30 ngày', d: 'Học 30 ngày liền', ok: () => (state.longest || 0) >= 30 },
  { id: 'perfect', e: '💯', n: 'Điểm tuyệt đối', d: 'Đúng 100% một bài', ok: () => results().some(r => r.score === r.total && r.total >= 8) },
  { id: 'band7', e: '🏆', n: 'Band 7+', d: 'Đạt band ước tính từ 7.0 trong một đề đủ', ok: () => results().some(r => r.band != null && r.band >= 7) },
  { id: 'combo10', e: '⚡', n: 'Combo 10', d: '10 câu đúng liên tiếp (chế độ chấm ngay)', ok: () => (state.maxCombo || 0) >= 10 },
  { id: 'words25', e: '📚', n: '25 từ vựng', d: 'Lưu 25 từ vào sổ', ok: () => Object.keys(state.vocab).length >= 25 },
  { id: 'words100', e: '📖', n: '100 từ vựng', d: 'Lưu 100 từ vào sổ', ok: () => Object.keys(state.vocab).length >= 100 },
  { id: 'cards50', e: '🃏', n: 'Ôn bài đều', d: 'Ôn 50 thẻ từ', ok: () => (state.reviewed || 0) >= 50 },
  { id: 'writer', e: '✍️', n: 'Cây bút nhí', d: 'Hoàn thành 3 bài Writing', ok: () => done('writing') >= 3 },
  { id: 'speaker', e: '🎤', n: 'Diễn giả', d: 'Hoàn thành 3 phần Speaking', ok: () => done('speaking') >= 3 },
  { id: 'xp1000', e: '⭐', n: '1000 XP', d: 'Kiếm 1000 XP', ok: () => state.xp >= 1000 }
];
export function check() {
  const won = [];
  BADGES.forEach(b => { if (!state.badges[b.id] && b.ok()) { state.badges[b.id] = Date.now(); won.push(b); } });
  if (won.length) save();
  return won;
}
