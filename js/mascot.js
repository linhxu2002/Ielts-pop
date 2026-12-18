// "Mochi" the cat. mood: hi | happy | cheer | sad | think
export function mascot(mood = 'hi', size = 96) {
  const eyes = {
    hi: '<circle cx="38" cy="52" r="5" fill="#4A3F55"/><circle cx="62" cy="52" r="5" fill="#4A3F55"/><circle cx="39.5" cy="50" r="1.6" fill="#fff"/><circle cx="63.5" cy="50" r="1.6" fill="#fff"/>',
    happy: '<path d="M32 54 Q38 45 44 54" stroke="#4A3F55" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M56 54 Q62 45 68 54" stroke="#4A3F55" stroke-width="4" fill="none" stroke-linecap="round"/>',
    cheer: '<path d="M32 54 Q38 45 44 54" stroke="#4A3F55" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M56 54 Q62 45 68 54" stroke="#4A3F55" stroke-width="4" fill="none" stroke-linecap="round"/>',
    sad: '<path d="M32 50 Q38 57 44 50" stroke="#4A3F55" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M56 50 Q62 57 68 50" stroke="#4A3F55" stroke-width="4" fill="none" stroke-linecap="round"/><ellipse cx="33" cy="60" rx="2.5" ry="4" fill="#8CC8FF"/>',
    think: '<circle cx="38" cy="52" r="5" fill="#4A3F55"/><circle cx="62" cy="52" r="5" fill="#4A3F55"/><circle cx="40" cy="50" r="1.6" fill="#fff"/><circle cx="64" cy="50" r="1.6" fill="#fff"/>'
  }[mood] || '';
  const mouth = { sad: '<path d="M44 68 Q50 63 56 68" stroke="#4A3F55" stroke-width="3" fill="none" stroke-linecap="round"/>',
    cheer: '<path d="M42 63 Q50 76 58 63 Z" fill="#E96A8D" stroke="#4A3F55" stroke-width="2.5" stroke-linejoin="round"/>' }[mood]
    || '<path d="M44 64 Q47 69 50 64 Q53 69 56 64" stroke="#4A3F55" stroke-width="3" fill="none" stroke-linecap="round"/>';
  const extra = mood === 'cheer' ? '<text x="8" y="22" font-size="16">✨</text><text x="78" y="22" font-size="16">⭐</text>' : mood === 'think' ? '<text x="74" y="20" font-size="18">💭</text>' : '';
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" role="img" aria-label="Mochi">
<path d="M18 40 L22 12 L42 28 Z" fill="#FFC999" stroke="#4A3F55" stroke-width="3" stroke-linejoin="round"/><path d="M82 40 L78 12 L58 28 Z" fill="#FFC999" stroke="#4A3F55" stroke-width="3" stroke-linejoin="round"/>
<path d="M24 32 L25 20 L34 27 Z" fill="#FF8FAB"/><path d="M76 32 L75 20 L66 27 Z" fill="#FF8FAB"/>
<ellipse cx="50" cy="58" rx="40" ry="34" fill="#FFD9B3" stroke="#4A3F55" stroke-width="3"/>
<ellipse cx="50" cy="70" rx="20" ry="14" fill="#FFF3E4"/>
${eyes}<ellipse cx="27" cy="63" rx="6" ry="4" fill="#FF8FAB" opacity=".55"/><ellipse cx="73" cy="63" rx="6" ry="4" fill="#FF8FAB" opacity=".55"/>
<path d="M47 60 L53 60 L50 64 Z" fill="#E96A8D"/>${mouth}
<path d="M10 56 L24 58 M10 66 L24 64 M90 56 L76 58 M90 66 L76 64" stroke="#4A3F55" stroke-width="2" stroke-linecap="round"/>${extra}</svg>`;
}
