import { drawEnemyArt, ART_IDS } from './enemyart.js';
import { drawArt3, ART3 } from './art3.js';
import './art20.js'; // 2.0: nowi wrogowie dopisują się do ART3
// Runomur — rysowanie: komórki run, postacie wrogów z klocków, ikony.
export const PAL = {
  bg: '#0f2329', bg2: '#0a181d', well: '#081317', slot: '#14303a', slotHi: '#1c4250',
  ink: '#eef6f3', dim: '#8fb0ab', faint: '#4d6f72',
  hp: '#ff5d4a', block: '#3db4ff', heal: '#63d66b', gold: '#ffc83d', danger: '#ff3b5c',
  cell: {
    r: ['#ff6b52', '#c73a2b', '#ffb199'],
    b: ['#3db4ff', '#1d6eb5', '#b5e6ff'],
    g: ['#5fd36a', '#2b8a3a', '#c4f5c4'],
    y: ['#ffcc3d', '#b9861a', '#fff0b0'],
    x: ['#7b7774', '#4a4644', '#a7a29e'],
  },
};

export function rr(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Jedna komórka runy. s = rozmiar pola, k = skala (animacje), a = przezroczystość.
export function drawCell(ctx, x, y, s, cell, k = 1, a = 1, glow = 0) {
  if (cell.ghost) { // 0.9: Domknięcie — świetliste „dopełnienie” linii
    const w = (s - Math.max(1, s * 0.05) * 2) * k, x0 = x + s / 2 - w / 2, y0 = y + s / 2 - w / 2;
    ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(255,224,102,.45)'; rr(ctx, x0, y0, w, w, w * 0.2); ctx.fill();
    ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 2; rr(ctx, x0, y0, w, w, w * 0.2); ctx.stroke(); ctx.restore();
    return;
  }
  const [main, dark, light] = PAL.cell[cell.c] || PAL.cell.x;
  const pad = Math.max(1, s * 0.05);
  const w = (s - pad * 2) * k;
  const cx = x + s / 2, cy = y + s / 2;
  const x0 = cx - w / 2, y0 = cy - w / 2, r = w * 0.2;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = dark; rr(ctx, x0, y0, w, w, r); ctx.fill();
  ctx.fillStyle = main; rr(ctx, x0, y0, w, w - w * 0.12, r); ctx.fill();
  ctx.globalAlpha = a * 0.35;
  ctx.fillStyle = light; rr(ctx, x0 + w * 0.12, y0 + w * 0.08, w * 0.76, w * 0.16, w * 0.08); ctx.fill();
  ctx.globalAlpha = a * 0.85;
  glyph(ctx, cell.c, cx, cy - w * 0.04, w * 0.5, dark);
  if (cell.s) special(ctx, cell.s, cx, cy - w * 0.04, w);
  if (cell.seal) { // pieczęć bossa: czerwono-złoty znak na kamieniu
    ctx.globalAlpha = a;
    ctx.strokeStyle = '#ff5a4f'; ctx.lineWidth = Math.max(2, w * 0.1);
    ctx.beginPath(); ctx.arc(cx, cy - w * 0.04, w * 0.3, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ffc83d'; ctx.lineWidth = Math.max(1.5, w * 0.07);
    ctx.beginPath(); ctx.moveTo(cx, cy - w * 0.3); ctx.lineTo(cx, cy + w * 0.22); ctx.moveTo(cx - w * 0.2, cy - w * 0.1); ctx.lineTo(cx + w * 0.2, cy - w * 0.1); ctx.stroke();
  }
  if (cell.ice && artVersion >= 3) { // 7.0: lód = kolor runy zamknięty w bryle lodu: gruba szronowa rama, blik, szron w rogach
    ctx.globalAlpha = a * 0.28; ctx.fillStyle = '#e8fbff'; rr(ctx, x0, y0, w, w, r); ctx.fill();
    ctx.globalAlpha = a; ctx.strokeStyle = '#dff7ff'; ctx.lineWidth = Math.max(2.5, w * 0.13); rr(ctx, x0 + w * 0.065, y0 + w * 0.065, w * 0.87, w * 0.87, r * 0.8); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.moveTo(x0 + w * 0.18, y0 + w * 0.62); ctx.lineTo(x0 + w * 0.62, y0 + w * 0.18); ctx.lineTo(x0 + w * 0.74, y0 + w * 0.18); ctx.lineTo(x0 + w * 0.18, y0 + w * 0.74); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; for (const [px, py, sx, sy] of [[x0, y0, 1, 1], [x0 + w, y0 + w, -1, -1]]) { ctx.beginPath(); ctx.moveTo(px + sx * w * 0.05, py + sy * w * 0.05); ctx.lineTo(px + sx * w * 0.32, py + sy * w * 0.05); ctx.lineTo(px + sx * w * 0.05, py + sy * w * 0.32); ctx.closePath(); ctx.fill(); }
  } else if (cell.ice) { // 0.9: lód — szronowa tafla z pęknięciami; linia go nie zdejmie od razu
    ctx.globalAlpha = a * 0.62; ctx.fillStyle = '#d8f6ff'; rr(ctx, x0, y0, w, w, r); ctx.fill();
    ctx.globalAlpha = a; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1.5, w * 0.06); rr(ctx, x0 + 1, y0 + 1, w - 2, w - 2, r); ctx.stroke();
    ctx.strokeStyle = 'rgba(70,140,170,.9)'; ctx.lineWidth = Math.max(1, w * 0.04);
    ctx.beginPath(); ctx.moveTo(x0 + w * 0.2, y0 + w * 0.25); ctx.lineTo(cx, cy); ctx.lineTo(x0 + w * 0.8, y0 + w * 0.3);
    ctx.moveTo(cx, cy); ctx.lineTo(x0 + w * 0.45, y0 + w * 0.85); ctx.stroke();
  }
  if (cell.heart) { // 1.0: Serce Lodu — bijące jądro bossa (dopóki jest, boss przyjmuje ½ obrażeń)
    const beat = 1 + 0.12 * Math.max(0, Math.sin(performance.now() / 160)) ** 4;
    ctx.globalAlpha = a;
    ctx.fillStyle = '#123247'; rr(ctx, x0, y0, w, w, r); ctx.fill(); ctx.shadowBlur = 0;
    icon(ctx, 'heart', cx, cy, w * 0.78 * beat, cell.ice ? '#9fe8ff' : '#ff6b8a');
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(cx - w * 0.12, cy - w * 0.1, w * 0.06, 0, 7); ctx.fill();
    ctx.strokeStyle = cell.ice ? '#ffffff' : '#ff6b8a'; ctx.lineWidth = Math.max(2, w * 0.08); rr(ctx, x0 + 1, y0 + 1, w - 2, w - 2, r); ctx.stroke();
  }
  if (cell.perm) { // 1.2: stały Mur Pierwszego Murarza — ciosany blok, którego nic nie rusza (tylko Wyłom)
    ctx.globalAlpha = a;
    ctx.fillStyle = '#3a3646'; ctx.fillRect(x, y, s, s);
    ctx.fillStyle = '#6d6680'; ctx.fillRect(x + 1, y + 1, s - 2, s * 0.44); ctx.fillRect(x + 1, y + s * 0.52, s - 2, s * 0.44);
    ctx.fillStyle = '#857d99'; ctx.fillRect(x + 1, y + 1, s - 2, s * 0.08); ctx.fillRect(x + 1, y + s * 0.52, s - 2, s * 0.08);
    ctx.fillStyle = '#3a3646'; ctx.fillRect(x + s * 0.5 - 1, y + 1, 2, s * 0.44); ctx.fillRect(x + s * 0.2 - 1, y + s * 0.52, 2, s * 0.44); ctx.fillRect(x + s * 0.8 - 1, y + s * 0.52, 2, s * 0.44);
  }
  if (cell.slag) { // 1.2: żużel — zastygła czarna skorupa z pęknięciami; gorący świeci pęknięciami
    ctx.globalAlpha = a;
    ctx.fillStyle = '#2b1d18'; rr(ctx, x0, y0, w, w, r); ctx.fill();
    ctx.fillStyle = '#40302a'; rr(ctx, x0 + w * 0.1, y0 + w * 0.1, w * 0.5, w * 0.34, w * 0.1); ctx.fill(); rr(ctx, x0 + w * 0.42, y0 + w * 0.52, w * 0.46, w * 0.34, w * 0.1); ctx.fill();
    ctx.strokeStyle = cell.hot ? '#ffb04d' : '#7a4a36'; ctx.lineWidth = Math.max(1.5, w * 0.06);
    ctx.beginPath(); ctx.moveTo(x0 + w * 0.15, y0 + w * 0.72); ctx.lineTo(x0 + w * 0.4, y0 + w * 0.5); ctx.lineTo(x0 + w * 0.55, y0 + w * 0.56); ctx.lineTo(x0 + w * 0.85, y0 + w * 0.3); ctx.stroke();
  }
  if (cell.hot) { // 1.2: Żar — gruba pomarańczowa obręcz + kropki = ile akcji wroga do wypalenia (Tygiel: złota, bez kary)
    const warm = cell.safe ? '#ffd36b' : '#ff7a2e', last = cell.hot <= 1 && !cell.safe;
    const pulse = last ? 0.55 + 0.45 * Math.sin(performance.now() / 110) : 1;
    ctx.globalAlpha = a * pulse; ctx.strokeStyle = warm; ctx.lineWidth = Math.max(2.5, w * 0.12);
    rr(ctx, x0 + w * 0.06, y0 + w * 0.06, w * 0.88, w * 0.88, r * 0.8); ctx.stroke();
    ctx.globalAlpha = a;
    for (let k = 0; k < 2; k++) {
      const px = x0 + w * (0.72 + k * 0.17) - w * 0.17, py = y0 + w * 0.16, pr = Math.max(2, w * 0.075);
      ctx.fillStyle = k < cell.hot ? warm : '#2b1d18'; ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#2b1d18'; ctx.lineWidth = 1.2; ctx.stroke();
    }
  }
  if (glow > 0) {
    ctx.globalAlpha = a * glow;
    ctx.fillStyle = '#ffffff'; rr(ctx, x0, y0, w, w, r); ctx.fill();
  }
  ctx.restore();
}

function glyph(ctx, c, x, y, s, col) {
  ctx.strokeStyle = col; ctx.fillStyle = col;
  ctx.lineWidth = Math.max(1.5, s * 0.13); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const h = s / 2;
  ctx.beginPath();
  if (c === 'r') { // płomień
    ctx.moveTo(x, y - h); ctx.quadraticCurveTo(x + h * 0.95, y + h * 0.1, x, y + h * 0.8);
    ctx.quadraticCurveTo(x - h * 0.95, y + h * 0.1, x, y - h); ctx.stroke();
  } else if (c === 'b') { // kryształ
    ctx.moveTo(x, y - h); ctx.lineTo(x + h * 0.7, y); ctx.lineTo(x, y + h); ctx.lineTo(x - h * 0.7, y); ctx.closePath(); ctx.stroke();
  } else if (c === 'g') { // liść
    ctx.moveTo(x - h * 0.7, y + h * 0.7); ctx.quadraticCurveTo(x - h * 0.6, y - h * 0.7, x + h * 0.7, y - h * 0.7);
    ctx.quadraticCurveTo(x + h * 0.6, y + h * 0.6, x - h * 0.7, y + h * 0.7); ctx.stroke();
  } else if (c === 'y') { // moneta
    ctx.arc(x, y, h * 0.75, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y - h * 0.35); ctx.lineTo(x, y + h * 0.35); ctx.stroke();
  } else if (artVersion >= 3) { // 7.0: gruz = kupka trzech kamieni (czytelna w 22 px), nie kreska
    for (const [dx, dy, k] of [[-0.42, 0.3, 0.42], [0.38, 0.32, 0.38], [0, -0.28, 0.46]]) {
      const cx = x + dx * h, cy = y + dy * h, r = k * h;
      ctx.beginPath(); ctx.moveTo(cx - r, cy + r * 0.55); ctx.lineTo(cx - r * 0.7, cy - r * 0.6); ctx.lineTo(cx + r * 0.2, cy - r); ctx.lineTo(cx + r, cy - r * 0.2); ctx.lineTo(cx + r * 0.8, cy + r * 0.6); ctx.closePath(); ctx.fill();
    }
  } else { // pęknięcia gruzu
    ctx.moveTo(x - h * 0.8, y - h * 0.3); ctx.lineTo(x - h * 0.1, y + h * 0.1); ctx.lineTo(x + h * 0.2, y - h * 0.6);
    ctx.moveTo(x - h * 0.1, y + h * 0.1); ctx.lineTo(x + h * 0.6, y + h * 0.7); ctx.stroke();
  }
}

function special(ctx, s, x, y, w) {
  ctx.save();
  if (s === 'bomb') {
    ctx.fillStyle = '#1b1b1f'; ctx.beginPath(); ctx.arc(x, y + w * 0.04, w * 0.24, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = w * 0.07; ctx.beginPath();
    ctx.moveTo(x + w * 0.12, y - w * 0.14); ctx.quadraticCurveTo(x + w * 0.22, y - w * 0.32, x + w * 0.32, y - w * 0.28); ctx.stroke();
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(x + w * 0.33, y - w * 0.29, w * 0.06, 0, Math.PI * 2); ctx.fill();
  } else if (s === 'star') {
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#3b2a00'; ctx.lineWidth = w * 0.04;
    star(ctx, x, y, w * 0.3, w * 0.13); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

export function star(ctx, x, y, R, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r : R;
    ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  ctx.closePath();
}

// ---------- ikony interfejsu ----------
// 7.0: ikony jednego stylu — pełne glify (bez cienkich kresek), min. ~2,5 px w 14 px.
const poly = (ctx, pts) => { ctx.beginPath(); pts.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.closePath(); ctx.fill(); };
const ICON3 = {
  sword(ctx, x, y, h) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4);
    poly(ctx, [[-h * 0.17, h * 0.25], [-h * 0.17, -h * 0.7], [0, -h * 1.0], [h * 0.17, -h * 0.7], [h * 0.17, h * 0.25]]);
    ctx.fillRect(-h * 0.5, h * 0.22, h, h * 0.22); ctx.fillRect(-h * 0.12, h * 0.4, h * 0.24, h * 0.42);
    ctx.beginPath(); ctx.arc(0, h * 0.88, h * 0.16, 0, 7); ctx.fill(); ctx.restore();
  },
  coin(ctx, x, y, h) {
    ctx.beginPath(); ctx.arc(x, y, h * 0.88, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.32)'; poly(ctx, [[x, y - h * 0.48], [x + h * 0.34, y], [x, y + h * 0.48], [x - h * 0.34, y]]);
  },
  shift(ctx, x, y, h) {
    poly(ctx, [[-0.85, -0.5], [0.3, -0.5], [0.3, -0.85], [0.9, -0.3], [0.3, 0.25], [0.3, -0.1], [-0.85, -0.1]].map(([a, b]) => [x + a * h, y + b * h]));
    poly(ctx, [[0.85, 0.5], [-0.3, 0.5], [-0.3, 0.85], [-0.9, 0.3], [-0.3, -0.25], [-0.3, 0.1], [0.85, 0.1]].map(([a, b]) => [x + a * h, y + b * h]));
  },
  trowel(ctx, x, y, h) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-Math.PI / 4);
    poly(ctx, [[0, -h * 1.0], [h * 0.55, -h * 0.15], [0, h * 0.05], [-h * 0.55, -h * 0.15]]);
    ctx.fillRect(-h * 0.1, 0, h * 0.2, h * 0.4); ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-h * 0.2, h * 0.38, h * 0.4, h * 0.6, h * 0.12) : ctx.rect(-h * 0.2, h * 0.38, h * 0.4, h * 0.6); ctx.fill(); ctx.restore();
  },
  snow(ctx, x, y, h) {
    for (let k = 0; k < 3; k++) { ctx.save(); ctx.translate(x, y); ctx.rotate(k * Math.PI / 3); ctx.fillRect(-h * 0.14, -h * 0.95, h * 0.28, h * 1.9); poly(ctx, [[0, -h * 0.55], [h * 0.34, -h * 0.85], [-h * 0.34, -h * 0.85]]); poly(ctx, [[0, h * 0.55], [h * 0.34, h * 0.85], [-h * 0.34, h * 0.85]]); ctx.restore(); }
  },
  hammer(ctx, x, y, h) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-Math.PI / 4);
    ctx.fillRect(-h * 0.17, -h * 0.4, h * 0.34, h * 1.35);
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-h * 0.7, -h * 0.9, h * 1.4, h * 0.62, h * 0.12) : ctx.rect(-h * 0.7, -h * 0.9, h * 1.4, h * 0.62); ctx.fill(); ctx.restore();
  },
  rotate(ctx, x, y, h) {
    ctx.lineWidth = h * 0.42; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.arc(x, y, h * 0.58, -Math.PI * 0.15, Math.PI * 1.25); ctx.stroke();
    poly(ctx, [[x + h * 0.95, y - h * 0.75], [x + h * 0.75, y + h * 0.15], [x + h * 0.05, y - h * 0.35]]);
  },
  // 1.2: Żar, Odlew, Wicher, Rygiel, Piorunochron
  flame(ctx, x, y, h) {
    ctx.beginPath(); ctx.moveTo(x, y - h); ctx.bezierCurveTo(x + h * 0.9, y - h * 0.2, x + h * 0.8, y + h * 0.9, x, y + h * 0.95);
    ctx.bezierCurveTo(x - h * 0.8, y + h * 0.9, x - h * 0.85, y - h * 0.1, x - h * 0.2, y - h * 0.45); ctx.bezierCurveTo(x - h * 0.15, y - h * 0.1, x + h * 0.05, y - h * 0.3, x, y - h); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(x, y + h * 0.42, h * 0.3, h * 0.42, 0, 0, 7); ctx.fill();
  },
  mold(ctx, x, y, h) {
    poly(ctx, [[x - h * 0.95, y - h * 0.7], [x + h * 0.95, y - h * 0.7], [x + h * 0.7, y + h * 0.9], [x - h * 0.7, y + h * 0.9]]);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x - h * 0.6, y - h * 0.45, h * 1.2, h * 0.32);
  },
  wind(ctx, x, y, h) {
    ctx.lineWidth = h * 0.3; ctx.lineCap = 'round'; ctx.beginPath();
    ctx.moveTo(x - h * 0.95, y - h * 0.45); ctx.lineTo(x + h * 0.4, y - h * 0.45); ctx.arc(x + h * 0.4, y - h * 0.75, h * 0.3, Math.PI / 2, -Math.PI * 0.6, true);
    ctx.moveTo(x - h * 0.95, y + h * 0.1); ctx.lineTo(x + h * 0.7, y + h * 0.1);
    ctx.moveTo(x - h * 0.6, y + h * 0.65); ctx.lineTo(x + h * 0.2, y + h * 0.65); ctx.arc(x + h * 0.2, y + h * 0.9, h * 0.25, -Math.PI / 2, Math.PI * 0.6); ctx.stroke();
  },
  lock(ctx, x, y, h) {
    ctx.fillRect(x - h * 0.75, y - h * 0.1, h * 1.5, h * 1.05);
    ctx.lineWidth = h * 0.28; ctx.beginPath(); ctx.arc(x, y - h * 0.2, h * 0.48, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(x - h * 0.1, y + h * 0.2, h * 0.2, h * 0.45);
  },
  rod(ctx, x, y, h) {
    ctx.fillRect(x - h * 0.08, y - h * 0.95, h * 0.16, h * 1.9); ctx.fillRect(x - h * 0.6, y + h * 0.75, h * 1.2, h * 0.22);
    poly(ctx, [[x + h * 0.55, y - h * 0.9], [x + h * 0.15, y - h * 0.15], [x + h * 0.45, y - h * 0.15], [x + h * 0.2, y + h * 0.5], [x + h * 0.85, y - h * 0.35], [x + h * 0.55, y - h * 0.35]]);
  },
  hourglass(ctx, x, y, h) {
    ctx.fillRect(x - h * 0.75, y - h * 0.98, h * 1.5, h * 0.24); ctx.fillRect(x - h * 0.75, y + h * 0.74, h * 1.5, h * 0.24);
    poly(ctx, [[x - h * 0.58, y - h * 0.74], [x + h * 0.58, y - h * 0.74], [x + h * 0.08, y], [x - h * 0.08, y]]);
    poly(ctx, [[x - h * 0.58, y + h * 0.74], [x + h * 0.58, y + h * 0.74], [x + h * 0.08, y], [x - h * 0.08, y]]);
  },
};

const NEW12 = new Set(['flame', 'mold', 'wind', 'lock', 'rod']); // 1.2: ikony bez starszej wersji
export function icon(ctx, kind, x, y, s, col) {
  ctx.save();
  ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = s * 0.14; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const h = s / 2;
  if ((artVersion >= 3 || NEW12.has(kind)) && ICON3[kind]) { ICON3[kind](ctx, x, y, h); ctx.restore(); return; }
  ctx.beginPath();
  if (kind === 'heart') {
    ctx.moveTo(x, y + h * 0.8);
    ctx.bezierCurveTo(x - h * 1.3, y - h * 0.1, x - h * 0.6, y - h * 1.1, x, y - h * 0.35);
    ctx.bezierCurveTo(x + h * 0.6, y - h * 1.1, x + h * 1.3, y - h * 0.1, x, y + h * 0.8); ctx.fill();
  } else if (kind === 'shield') {
    ctx.moveTo(x, y - h); ctx.lineTo(x + h * 0.85, y - h * 0.6); ctx.lineTo(x + h * 0.7, y + h * 0.3);
    ctx.lineTo(x, y + h); ctx.lineTo(x - h * 0.7, y + h * 0.3); ctx.lineTo(x - h * 0.85, y - h * 0.6); ctx.closePath(); ctx.fill();
  } else if (kind === 'sword') {
    ctx.moveTo(x - h * 0.7, y + h * 0.7); ctx.lineTo(x + h * 0.75, y - h * 0.75); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - h * 0.75, y + h * 0.05); ctx.lineTo(x - h * 0.05, y + h * 0.75); ctx.stroke();
  } else if (kind === 'coin') {
    ctx.arc(x, y, h * 0.85, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(x, y, h * 0.5, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'rock') {
    ctx.moveTo(x - h * 0.9, y + h * 0.6); ctx.lineTo(x - h * 0.6, y - h * 0.4); ctx.lineTo(x + h * 0.1, y - h * 0.8);
    ctx.lineTo(x + h * 0.9, y - h * 0.1); ctx.lineTo(x + h * 0.7, y + h * 0.7); ctx.closePath(); ctx.fill();
  } else if (kind === 'skull') {
    ctx.arc(x, y - h * 0.15, h * 0.75, Math.PI, 0); ctx.lineTo(x + h * 0.5, y + h * 0.8); ctx.lineTo(x - h * 0.5, y + h * 0.8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0b1a20'; ctx.beginPath(); ctx.arc(x - h * 0.3, y, h * 0.2, 0, 7); ctx.arc(x + h * 0.3, y, h * 0.2, 0, 7); ctx.fill();
  } else if (kind === 'wall') {
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) ctx.fillRect(x - h + c * h + (r ? h * 0.5 : 0) - (r && c ? h : 0), y - h * 0.8 + r * h * 0.85, h * 0.9, h * 0.75);
  } else if (kind === 'pause') {
    ctx.fillRect(x - h * 0.55, y - h * 0.7, h * 0.4, h * 1.4); ctx.fillRect(x + h * 0.15, y - h * 0.7, h * 0.4, h * 1.4);
  } else if (kind === 'rotate') {
    ctx.arc(x, y, h * 0.6, -Math.PI * 0.2, Math.PI * 1.3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + h * 0.75, y - h * 0.65); ctx.lineTo(x + h * 0.55, y - h * 0.05); ctx.lineTo(x + h * 0.05, y - h * 0.35); ctx.closePath(); ctx.fill();
  } else if (kind === 'hammer') { // 0.9: Młot
    ctx.save(); ctx.translate(x, y); ctx.rotate(-Math.PI / 4);
    ctx.fillRect(-h * 0.12, -h * 0.35, h * 0.24, h * 1.25);
    rr(ctx, -h * 0.6, -h * 0.75, h * 1.2, h * 0.5, h * 0.1); ctx.fill(); ctx.restore();
  } else if (kind === 'shift') { // 0.9: Przesunięcie — dwie strzałki w bok
    ctx.moveTo(x - h * 0.8, y - h * 0.3); ctx.lineTo(x + h * 0.6, y - h * 0.3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + h * 0.85, y - h * 0.3); ctx.lineTo(x + h * 0.4, y - h * 0.7); ctx.lineTo(x + h * 0.4, y + h * 0.1); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + h * 0.8, y + h * 0.4); ctx.lineTo(x - h * 0.6, y + h * 0.4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - h * 0.85, y + h * 0.4); ctx.lineTo(x - h * 0.4, y); ctx.lineTo(x - h * 0.4, y + h * 0.8); ctx.closePath(); ctx.fill();
  } else if (kind === 'bolt') { // 0.9: Domknięcie
    ctx.moveTo(x + h * 0.2, y - h * 0.95); ctx.lineTo(x - h * 0.55, y + h * 0.1); ctx.lineTo(x - h * 0.02, y + h * 0.1);
    ctx.lineTo(x - h * 0.25, y + h * 0.95); ctx.lineTo(x + h * 0.55, y - h * 0.15); ctx.lineTo(x + h * 0.02, y - h * 0.15); ctx.closePath(); ctx.fill();
  } else if (kind === 'trowel') { // 1.0: Kielnia
    ctx.moveTo(x - h * 0.15, y - h * 0.1); ctx.lineTo(x + h * 0.9, y - h * 0.55); ctx.lineTo(x + h * 0.55, y + h * 0.55); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - h * 0.1, y - h * 0.05); ctx.lineTo(x - h * 0.8, y + h * 0.75); ctx.stroke();
  } else if (kind === 'snow') { // 1.0: Zamieć / Lodowa Fala
    for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; ctx.moveTo(x - Math.cos(a) * h * 0.9, y - Math.sin(a) * h * 0.9); ctx.lineTo(x + Math.cos(a) * h * 0.9, y + Math.sin(a) * h * 0.9); }
    ctx.stroke();
  } else if (kind === 'hourglass') { // 0.9: Klepsydra
    ctx.moveTo(x - h * 0.6, y - h * 0.85); ctx.lineTo(x + h * 0.6, y - h * 0.85); ctx.lineTo(x, y); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - h * 0.6, y + h * 0.85); ctx.lineTo(x + h * 0.6, y + h * 0.85); ctx.lineTo(x, y); ctx.closePath(); ctx.stroke();
  } else if (kind === 'bag') {
    rr(ctx, x - h * 0.7, y - h * 0.35, h * 1.4, h * 1.15, h * 0.3); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - h * 0.35, y - h * 0.35); ctx.lineTo(x - h * 0.2, y - h * 0.8); ctx.lineTo(x + h * 0.2, y - h * 0.8); ctx.lineTo(x + h * 0.35, y - h * 0.35); ctx.stroke();
  }
  ctx.restore();
}

// ---------- wrogowie z klocków ----------
// x = kamień, d = ciemny kamień, e = oko, a = akcent, k = kolor dodatkowy
export const SPRITES = {
  szczur: { pal: { x: '#8a8f94', d: '#585d63', e: '#ff4f4f', a: '#d9a0a0' }, rows: [
    '......dd....',
    '.....dxxd...',
    '..xxxxxxxxx.',
    '.xexxxxxxxxx',
    'xxxxxxxxxxx.',
    '.axxxxxxxx..',
    '..d.d..d.d..'] },
  skrzat: { pal: { x: '#8fa06a', d: '#5d5348', e: '#ffe14f', a: '#c0574a', k: '#6b6460' }, rows: [
    '..dddd......',
    '.dxxxxd.....',
    '.xexxex.kk..',
    '.xxaaxx.kkk.',
    '..xxxx.kkkkk',
    '.xxxxxxkkkkk',
    '.x.xx.x.kkk.',
    '...d..d.....'] },
  pajak: { pal: { x: '#6e5a7a', d: '#3f3347', e: '#7dff8a', a: '#c25bd6' }, rows: [
    'd....xx....d',
    '.d..xxxx..d.',
    '..d.exxe.d..',
    'ddddxaaxdddd',
    '...xxxxxx...',
    '..d.xxxx.d..',
    '.d...dd...d.',
    'd..........d'] },
  mur: { pal: { x: '#a0765a', d: '#6b4a37', e: '#ffd04f', a: '#3a2418' }, rows: [
    'xxdxxdxxdxx',
    'dxxdxxdxxdx',
    'xxexxdxexxd',
    'dxxdxxdxxdx',
    'xxdaaaaadxx',
    'dxxdxxdxxdx',
    'xxdxxdxxdxx'] },
  nietoperz: { pal: { x: '#5b6b7d', d: '#36424f', e: '#ff8a3d', a: '#d6dde6' }, rows: [
    'd....xx....d',
    'dd..xxxx..dd',
    'ddd.exxe.ddd',
    'ddddxaaxdddd',
    '.dddxxxxddd.',
    '..dd.xx.dd..',
    '...d....d...'] },
  golem: { pal: { x: '#7e8b8a', d: '#4b5655', e: '#5fe1ff', a: '#3db4ff', k: '#2c3534' }, rows: [
    '....xxxx....',
    '...xexxex...',
    '...xxaaxx...',
    '.dxxxxxxxxd.',
    'ddxxkxxkxxdd',
    'dd.xxxxxx.dd',
    'dd.xxxxxx.dd',
    '...xxx.xxx..',
    '..ddd...ddd.'] },
  wiedzma: { pal: { x: '#9a8fb0', d: '#2e2440', e: '#c8ff4f', a: '#6bd66b', k: '#4b3a66' }, rows: [
    '......d.....',
    '.....ddd....',
    '....ddadd...',
    '...dddddddd.',
    '..ddddddddd.',
    '....xexex...',
    '....xxxxx...',
    '...kxxxxxk..',
    '..akkxxxkka.',
    '...kk...kk..'] },
  murarz: { pal: { x: '#9b8f7c', d: '#5c5345', e: '#ff3b5c', a: '#ffc83d', k: '#3a332a' }, rows: [
    '....aaaaaa....',
    '...axxxxxxa...',
    '..xxexxxxexx..',
    '..xxxxkkxxxx..',
    'dxxxxxxxxxxxxd',
    'ddxxdxxxxdxxdd',
    'dd.xxxxxxxx.dd',
    'd..xxdxxdxx..d',
    '...xxx..xxx...',
    '..ddd....ddd..'] },
};

// Rysuje wroga z klocków; t = czas (s) do animacji, flash = błysk trafienia.
let artVersion = 3;
export function setArtVersion(v) { artVersion = v; }
export function getArtVersion() { return artVersion; }
export function drawSprite(ctx, id, cx, by, size, t = 0, flash = 0, opts = {}) {
  if (artVersion >= 3 && ART3[id]) return drawArt3(ctx, id, cx, by, size, t, flash, opts);
  if ((artVersion >= 2 || !SPRITES[id]) && ART_IDS.includes(id)) return drawEnemyArt(ctx, id, cx, by, size, t, flash, opts);
  const sp = SPRITES[id];
  if (!sp) return ART3[id] ? drawArt3(ctx, id, cx, by, size, t, flash, opts) : undefined; // wrogowie 1.2 istnieją tylko w oprawie 3.0
  const rows = sp.rows, h = rows.length, w = Math.max(...rows.map((r) => r.length));
  const s = Math.min(size / w, size / h * 0.9);
  const x0 = cx - (w * s) / 2, y0 = by - h * s;
  const blink = (t % 4) > 3.85;
  for (let j = 0; j < h; j++) {
    const row = rows[j];
    const wob = Math.sin(t * 2.2 + j * 0.45) * s * 0.05 * (opts.calm ? 0 : 1);
    for (let i = 0; i < row.length; i++) {
      const ch = row[i]; if (ch === '.') continue;
      let col = sp.pal[ch] || '#888';
      const px = x0 + i * s + wob, py = y0 + j * s;
      if (ch === 'e') {
        ctx.fillStyle = sp.pal.d; rr(ctx, px + s * 0.04, py + s * 0.04, s * 0.92, s * 0.92, s * 0.2); ctx.fill();
        if (!blink) {
          ctx.save();
          ctx.fillStyle = col; rr(ctx, px + s * 0.22, py + s * 0.22, s * 0.56, s * 0.56, s * 0.18); ctx.fill(); ctx.restore();
        }
        continue;
      }
      ctx.fillStyle = shade(col, -0.35); rr(ctx, px + s * 0.04, py + s * 0.04, s * 0.92, s * 0.92, s * 0.2); ctx.fill();
      ctx.fillStyle = col; rr(ctx, px + s * 0.04, py + s * 0.04, s * 0.92, s * 0.8, s * 0.2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.18)'; rr(ctx, px + s * 0.16, py + s * 0.1, s * 0.6, s * 0.14, s * 0.07); ctx.fill();
      // Błysk trafienia tylko na komórkach sylwetki (nie prostokąt na tle).
      if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${0.85 * flash})`; rr(ctx, px + s * 0.04, py + s * 0.04, s * 0.92, s * 0.92, s * 0.2); ctx.fill(); }
    }
  }
  return { x: x0, y: y0, w: w * s, h: h * s };
}

export function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = (c) => Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k);
  r = f(r); g = f(g); b = f(b);
  return `rgb(${r},${g},${b})`;
}

// Glif runy (stałej, nie komórki): unikalny znak z kresek na siatce 3×3 wyliczony z id.
export function runeGlyphSVG(id, tier, size = 44) {
  let h = 2166136261;
  for (const ch of id) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  const pts = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]];
  const lines = [`M${10 + 12} 6 L${10 + 12} 38`];
  for (let i = 0; i < 3; i++) {
    const a = pts[(h >>> (i * 6)) % 9], b = pts[(h >>> (i * 6 + 3)) % 9];
    if (a === b) continue;
    lines.push(`M${10 + a[0] * 12} ${6 + a[1] * 16} L${10 + b[0] * 12} ${6 + b[1] * 16}`);
  }
  const col = { 1: '#bfe0d8', 2: '#7fd0ff', 3: '#ffd36b' }[tier];
  const bg = { 1: '#1f3d44', 2: '#173a57', 3: '#4a3812' }[tier];
  return `<svg viewBox="0 0 44 44" width="${size}" height="${size}" aria-hidden="true"><rect x="2" y="2" width="40" height="40" rx="12" fill="${bg}" stroke="${col}" stroke-opacity=".5" stroke-width="2"/><path d="${lines.join(' ')}" stroke="${col}" stroke-width="3.2" stroke-linecap="round" fill="none"/></svg>`;
}

// Miniatura elementu jako canvas (do kart w sklepie, nagrodach i worku).
export function pieceCanvas(cells, cellPx = 18, dpr = 2) {
  const w = Math.max(...cells.map((c) => c.x)) + 1, h = Math.max(...cells.map((c) => c.y)) + 1;
  const cv = document.createElement('canvas');
  cv.width = w * cellPx * dpr; cv.height = h * cellPx * dpr;
  cv.style.width = w * cellPx + 'px'; cv.style.height = h * cellPx + 'px';
  const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
  for (const c of cells) drawCell(ctx, c.x * cellPx, c.y * cellPx, cellPx, c);
  return cv;
}

export function spriteCanvas(id, px = 96, dpr = 2) {
  const cv = document.createElement('canvas');
  cv.width = px * dpr; cv.height = px * dpr; cv.style.width = cv.style.height = px + 'px';
  const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
  drawSprite(ctx, id, px / 2, px * 0.92, px * 0.86, 0, 0, { calm: true });
  return cv;
}
