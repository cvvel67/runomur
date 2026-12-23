// 1.3: medale Kręgów i tabliczki Rytów — wektor SVG w stylu „Rzeźbione Runy”
// (ciemny kontur, dwa tony cel, jedno światło z lewej u góry; bez poświat i gradientów).
import { KRAG_MEDAL, RYTY } from './data.js';

const INK = '#14232a';
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

// Przyciemnienie / rozjaśnienie koloru hex (cień i blik cel).
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => ch(v).toString(16).padStart(2, '0')).join('');
}

// Medal Kręgu n (0–8). Koło z metalu, wstążka, cyfra rzymska; od Złota korona blanków, Korona Muru — pełne blanki.
export function medalSVG(n, size = 40) {
  const md = KRAG_MEDAL[Math.max(0, Math.min(KRAG_MEDAL.length - 1, n))], m = md.m;
  const dark = shade(m, -0.38), light = shade(m, 0.45);
  const ribbon = n >= 6 ? '#2f5f8a' : n >= 3 ? '#7a2f3a' : '#3c4a40';
  const crown = n >= 5 ? `<path d="M11 17 L11 7 L15 7 L15 10 L18 10 L18 4.5 L22 4.5 L22 10 L25 10 L25 7 L29 7 L29 17 Z" fill="${n >= 8 ? '#ffe08a' : light}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>` : '';
  return `<svg class="medal" width="${size}" height="${size * 1.2}" viewBox="0 0 40 48" aria-hidden="true">
    <path d="M12 38 L8 47 L14 44 L17 48 L20 40 Z M28 38 L32 47 L26 44 L23 48 L20 40 Z" fill="${ribbon}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    ${crown}
    <circle cx="20" cy="29" r="14.5" fill="${m}" stroke="${INK}" stroke-width="2.4"/>
    <path d="M7.6 33 A14.5 14.5 0 0 0 32.4 33 A14 9 0 0 1 7.6 33 Z" fill="${dark}"/>
    <path d="M11 22 A11 11 0 0 1 22 17.6" fill="none" stroke="${light}" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="20" cy="29" r="9" fill="none" stroke="${dark}" stroke-width="1.6"/>
    <text x="20" y="${n >= 4 ? 32.6 : 33}" text-anchor="middle" font-family="inherit" font-weight="800" font-size="${n >= 7 ? 8.5 : 10.5}" fill="${INK}">${n ? ROMAN[n] : '·'}</text>
  </svg>`;
}

// Znaki wyryte na tabliczkach Rytów (linie w układzie 0–24).
const GLYPH = {
  blade: 'M5 19 L15 9 L19 4 L20 5 L15 9 M8 12 L12 16 M4 20 L6 18',
  break: 'M4 12 L9 12 L11 8 L13 16 L15 12 L20 12',
  eye: 'M3 12 Q12 4 21 12 Q12 20 3 12 Z M12 9.5 A2.5 2.5 0 1 0 12.01 9.5',
  stone: 'M5 17 L8 8 L15 6 L20 12 L17 19 L8 19 Z M9 12 L14 11',
  shield: 'M12 4 L19 7 L18 14 Q16 18 12 20 Q8 18 6 14 L5 7 Z M12 8 L12 16',
  heart: 'M12 19 L5 12 Q3 8 7 6.5 Q10 6 12 9 Q14 6 17 6.5 Q21 8 19 12 Z',
  bolt: 'M13 3 L6 13 L11 13 L9 21 L18 10 L13 10 Z',
  anvil: 'M4 8 L18 8 Q20 8 20 10 L15 12 L15 15 L18 18 L7 18 L10 15 L10 12 L4 11 Z',
  snow: 'M12 3 L12 21 M4.5 7.5 L19.5 16.5 M19.5 7.5 L4.5 16.5 M10 5 L12 7 L14 5 M10 19 L12 17 L14 19',
};

// Kamienna tabliczka z wyrytym znakiem w barwie Rytu; kreski u dołu = stos (ile razy wyryty).
export function rytGlyphSVG(id, size = 44, stacks = 0) {
  const d = RYTY[id]; if (!d) return '';
  const pips = [...Array(d.max)].map((_, i) => `<rect x="${24 - d.max * 3 + i * 6 + 0.5}" y="43" width="5" height="3.6" rx="1" fill="${i < stacks ? d.col : '#0e1a20'}" stroke="${INK}" stroke-width="1"/>`).join('');
  return `<svg class="rytg" width="${size}" height="${size}" viewBox="0 0 48 48" overflow="visible" aria-hidden="true">
    <path d="M10 2 L38 2 L44 8 L44 38 L38 44 L10 44 L4 38 L4 8 Z" fill="#3d4a4f" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M44 22 L44 38 L38 44 L10 44 L4 38 L4 31 Q24 37 44 22 Z" fill="#2c373b"/>
    <path d="M9 9 L20 8" stroke="#5d6c71" stroke-width="2" stroke-linecap="round"/>
    <g transform="translate(7.2 6) scale(1.4)" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="${GLYPH[d.icon]}" stroke="${INK}" stroke-width="3.4"/>
      <path d="${GLYPH[d.icon]}" stroke="${d.col}" stroke-width="1.8"/>
    </g>
    ${stacks || size >= 40 ? pips : ''}
  </svg>`;
}
