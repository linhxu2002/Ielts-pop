// "Twinkle" the star. mood: hi | happy | cheer | sad | think   (original character)
const star = (cx, cy, R, r) => Array.from({ length: 10 }, (_, i) => { const a = (-90 + i * 36) * Math.PI / 180, d = i % 2 ? r : R; return `${(cx + d * Math.cos(a)).toFixed(1)},${(cy + d * Math.sin(a)).toFixed(1)}`; }).join(' ');
export function mascot(mood = 'hi', size = 96) {
  const dot = (x, big) => `<ellipse cx="${x}" cy="56" rx="4.6" ry="5.4" fill="#383266"/><circle cx="${x + 1.5}" cy="54" r="1.6" fill="#fff"/>`;
  const arc = x => `<path d="M${x - 6} 57 Q${x} 48 ${x + 6} 57" stroke="#383266" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  const eyes = { hi: dot(39) + dot(61), think: dot(39) + dot(61), happy: arc(39) + arc(61), cheer: arc(39) + arc(61),
    sad: '<path d="M33 54 Q39 61 45 54" stroke="#383266" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M55 54 Q61 61 67 54" stroke="#383266" stroke-width="4" fill="none" stroke-linecap="round"/><ellipse cx="34" cy="64" rx="2.4" ry="4" fill="#8CC8FF"/>' }[mood] || '';
  const mouth = { sad: '<path d="M44 71 Q50 66 56 71" stroke="#383266" stroke-width="3" fill="none" stroke-linecap="round"/>',
    cheer: '<path d="M42 66 Q50 79 58 66 Z" fill="#EE86B2" stroke="#383266" stroke-width="2.5" stroke-linejoin="round"/>' }[mood]
    || '<path d="M44 67 Q50 74 56 67" stroke="#383266" stroke-width="3" fill="none" stroke-linecap="round"/>';
  const extra = mood === 'cheer' ? '<path d="M10 20 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z M88 16 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6z" fill="#FFB3D1"/>'
    : mood === 'think' ? '<text x="76" y="18" font-size="17">💭</text>' : '<path d="M12 24 l1.4 3.6 3.6 1.4 -3.6 1.4 -1.4 3.6 -1.4 -3.6 -3.6 -1.4 3.6 -1.4z" fill="#C3A6FF" opacity=".9"/>';
  return `<svg class="mascot" viewBox="0 0 100 100" width="${size}" height="${size}" role="img" aria-label="Twinkle">
<polygon points="${star(50, 54, 45, 29)}" fill="#FFD84D" stroke="#FFD84D" stroke-width="9" stroke-linejoin="round"/>
<polygon points="${star(50, 54, 45, 29)}" fill="#FFE677" stroke="#383266" stroke-width="3" stroke-linejoin="round" transform="translate(0 0)"/>
<ellipse cx="34" cy="66" rx="6" ry="4" fill="#FF9CC4" opacity=".6"/><ellipse cx="66" cy="66" rx="6" ry="4" fill="#FF9CC4" opacity=".6"/>
${eyes}${mouth}${extra}</svg>`;
}
