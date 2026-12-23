// Bloczki run 2.0: ciosane kafle z fasetą, grubością i pełnym znakiem (ogień / kryształ / liść / moneta).
// Kształt znaku mówi to samo co kolor, więc plansza jest czytelna także bez rozróżniania barw. Gruz ma inną sylwetkę.
// Każdy wariant rysuje się raz do bitmapy; na ekranie to już tylko drawImage.
import { rr } from './art.js';
import { UI_ART, INK } from './icons.js';

//        lico        krawędź    cień       kontur     znak       cień znaku
const T = {
  r: ['#f25a40', '#ff9b80', '#bd3829', '#64191a', '#ffe0a3', '#a92c22'],
  b: ['#3b9df0', '#96d6ff', '#2170c0', '#12386b', '#e6f8ff', '#1d5fa9'],
  g: ['#55bd58', '#a8ed9a', '#2f8c42', '#15482a', '#efffd6', '#26703a'],
  y: ['#f6bb32', '#ffe695', '#c9831a', '#6d400b', '#fffbe2', '#ac6c10'],
  x: ['#867d76', '#b5aba1', '#5c554f', '#2d2926', '#a89e94', '#4d4742'],
  spore: ['#8fa93c', '#c7de78', '#617a28', '#2f3d16', '#e6f2ae', '#55701f'],
  fuse: ['#4a5863', '#8799a5', '#2f3a43', '#141b20', '#ffd98a', '#1f272d'],
};
const GLYPH = {
  r: [['f', 'M12 .8c.9 4.400 6.900 6.500 6.900 13.300a6.900 6.900 0 0 1-13.800 0c0-3.300 1.600-5.400 2.900-7 .3 2 1.100 3.100 2.100 3.400C9.800 7.400 10.200 3.800 12 .8z'], ['h', 'M12 11.800c.6 2.400 3.300 3.100 3.300 5.700a3.300 3.300 0 0 1-6.600 0c0-2.600 2.700-3.300 3.300-5.700z']],
  b: [['f', 'M12 .8l7.300 8L12 23.200 4.700 8.800z'], ['h', 'M4.700 8.800h14.600l-1 1.900H5.700zM11.300 10.500h1.400L12 20z']],
  g: [['f', 'M21 2.800C9.300 2.300 3.200 7.300 3.200 14.300c0 2 .5 3.700 1.500 5.100l-2.300 2.300 1.700 1.700 2.400-2.400c1.300.8 2.900 1.200 4.600 1.200C18 22.200 21.700 14.500 21 2.800z'], ['h', 'M17.600 6.300C12 8.500 8.300 12 6 17.300l1.200.7c2.200-4.800 5.600-8.500 10.400-11.700z']],
  y: [['f', 'M12 1.500a10.500 10.500 0 1 0 0 21a10.500 10.500 0 0 0 0-21z'], ['h', 'M12 5l5.200 7-5.200 7-5.200-7z']],
};
const paths = new Map();
const p2d = (d) => { let p = paths.get(d); if (!p) paths.set(d, p = new Path2D(d)); return p; };

// Obrys gruzu: wyszczerbiony kamień (dwa warianty, żeby ściana nie wyglądała jak tapeta).
const CHIP = [
  [[0.14, 0.02], [0.8, 0], [0.86, 0.09], [1, 0.16], [0.98, 0.8], [0.85, 1], [0.2, 0.99], [0.13, 0.9], [0, 0.84], [0.02, 0.2]],
  [[0.2, 0], [0.62, 0.02], [0.7, 0.07], [0.88, 0.01], [1, 0.2], [0.97, 0.58], [1, 0.86], [0.8, 1], [0.12, 0.98], [0, 0.8], [0.03, 0.42], [0, 0.18]],
];
function chip(q, x, y, w, h, v) { q.beginPath(); CHIP[v].forEach(([a, b], i) => (i ? q.lineTo(x + a * w, y + b * h) : q.moveTo(x + a * w, y + b * h))); q.closePath(); }

function body(q, s, pal, stone, v) {
  const pad = Math.max(0.8, s * 0.035), w = s - pad * 2, lw = Math.max(1, s * 0.035), th = s * 0.1, r = s * 0.17;
  const shape = (x, y, ww, hh, rad) => (stone ? chip(q, x, y, ww, hh, v) : rr(q, x, y, ww, hh, rad));
  q.fillStyle = pal[3]; shape(pad, pad, w, w, r); q.fill();
  q.fillStyle = pal[2]; shape(pad + lw, pad + lw, w - lw * 2, w - lw * 2, r * 0.85); q.fill();
  const fx = pad + lw, fy = pad + lw, fw = w - lw * 2, fh = w - lw * 2 - th;
  q.fillStyle = pal[0]; shape(fx, fy, fw, fh, r * 0.85); q.fill();
  q.save(); shape(fx, fy, fw, fh, r * 0.85); q.clip();
  q.fillStyle = 'rgba(255,255,255,.13)'; q.beginPath(); q.moveTo(fx, fy); q.lineTo(fx + fw * 0.86, fy); q.lineTo(fx, fy + fh * 0.86); q.closePath(); q.fill(); // faseta
  q.strokeStyle = pal[1]; q.lineWidth = Math.max(1.6, s * 0.075); q.lineJoin = 'round'; q.beginPath(); q.moveTo(fx + r * 0.2, fy + fh * 0.82); q.lineTo(fx + r * 0.2, fy + r * 0.35); q.lineTo(fx + r * 0.45, fy + r * 0.15); q.lineTo(fx + fw * 0.84, fy + r * 0.15); q.stroke(); // światło z lewej u góry
  q.fillStyle = 'rgba(0,0,0,.14)'; q.fillRect(fx, fy + fh - Math.max(1.2, s * 0.045), fw, s * 0.1); q.fillRect(fx + fw - Math.max(1.2, s * 0.04), fy, s * 0.1, fh);
  q.restore();
  return { cx: s / 2, cy: fy + fh / 2, fw, fh, fx, fy };
}
function mark(q, layers, cx, cy, size, col, low, hole) {
  q.save(); q.translate(cx - size / 2, cy - size / 2); q.scale(size / 24, size / 24);
  q.save(); q.translate(0, 1.7); q.fillStyle = low; for (const [t, d] of layers) if (t === 'f') q.fill(p2d(d)); q.restore();
  for (const [t, d] of layers) { q.fillStyle = t === 'h' ? hole : col; q.fill(p2d(d)); }
  q.restore();
}
function uiIcon(q, id, cx, cy, size) {
  q.save(); q.translate(cx - size / 2, cy - size / 2); q.scale(size / 24, size / 24); q.lineCap = 'round'; q.lineJoin = 'round'; q.strokeStyle = q.fillStyle = INK;
  for (const [t, d, , w] of UI_ART[id]) if (t !== 'i') { q.lineWidth = (t === 's' ? w : 0) + 3.4; q.stroke(p2d(d)); }
  for (const [t, d, c, w] of UI_ART[id]) if (t === 's') { q.strokeStyle = c; q.lineWidth = w; q.stroke(p2d(d)); } else { q.fillStyle = c; q.fill(p2d(d)); }
  q.restore();
}

// Filar (2.1): kolumna widziana z góry. Jedyny okrągły kształt na planszy, więc od razu widać, że to nie bloczek do zebrania.
function pillar(q, s) {
  const m = s / 2, disc = (dx, dy, r, col) => { q.fillStyle = col; q.beginPath(); q.arc(m + dx * s, m + dy * s, r * s, 0, 7); q.fill(); };
  q.fillStyle = '#221e2e'; q.fillRect(0, 0, s, s);
  q.fillStyle = '#4d4664'; rr(q, s * 0.045, s * 0.045, s * 0.91, s * 0.91, s * 0.1); q.fill();
  q.fillStyle = '#645c80'; rr(q, s * 0.045, s * 0.045, s * 0.88, s * 0.86, s * 0.1); q.fill();
  q.fillStyle = '#3a344d'; for (const [x, y] of [[0.14, 0.14], [0.86, 0.14], [0.14, 0.84], [0.86, 0.84]]) { q.beginPath(); q.arc(x * s, y * s, s * 0.035, 0, 7); q.fill(); }
  disc(0.02, 0.045, 0.385, '#2b2639'); disc(0, 0, 0.37, '#79719a'); disc(-0.012, -0.018, 0.345, '#aca4c8');
  disc(0, 0, 0.265, '#665e85'); disc(-0.008, -0.012, 0.245, '#958db4');
  q.strokeStyle = '#d6d0e8'; q.lineWidth = Math.max(1.2, s * 0.045); q.lineCap = 'round'; q.beginPath(); q.arc(m - 0.012 * s, m - 0.018 * s, s * 0.305, Math.PI * 1.02, Math.PI * 1.62); q.stroke();
  q.fillStyle = '#4d4664'; q.beginPath(); q.moveTo(m, m - s * 0.115); q.lineTo(m + s * 0.115, m); q.lineTo(m, m + s * 0.115); q.lineTo(m - s * 0.115, m); q.closePath(); q.fill();
}
function paint(q, s, c, v) {
  if (c.pil) return pillar(q, s);
  if (c.perm) { // stały Mur: ciosana cegła na pełne pole
    q.fillStyle = '#2c2838'; q.fillRect(0, 0, s, s);
    const rows = [[0, 0.5, [0, 0.52, 1]], [0.5, 1, [0, 0.24, 0.78, 1]]];
    for (const [a, b, xs] of rows) for (let i = 0; i < xs.length - 1; i++) { const x = xs[i] * s + 1, w = (xs[i + 1] - xs[i]) * s - 2, y = a * s + 1, h = (b - a) * s - 2; q.fillStyle = '#5a536f'; q.fillRect(x, y, w, h); q.fillStyle = '#766e90'; q.fillRect(x, y, w, h * 0.78); q.fillStyle = '#958cb0'; q.fillRect(x, y, w, Math.max(1.5, s * 0.05)); }
    return;
  }
  if (c.slag) { // żużel: czarna skorupa; świeży świeci w pęknięciach
    const b = body(q, s, ['#3d2c26', '#6b4c3f', '#241813', '#120b08', '', ''], true, v);
    q.strokeStyle = c.hot ? '#ffae4a' : '#8a5440'; q.lineWidth = Math.max(1.6, s * 0.06); q.lineCap = 'round'; q.lineJoin = 'round';
    q.beginPath(); q.moveTo(b.fx + b.fw * 0.12, b.fy + b.fh * 0.7); q.lineTo(b.fx + b.fw * 0.36, b.fy + b.fh * 0.48); q.lineTo(b.fx + b.fw * 0.56, b.fy + b.fh * 0.58); q.lineTo(b.fx + b.fw * 0.86, b.fy + b.fh * 0.26); q.moveTo(b.fx + b.fw * 0.4, b.fy + b.fh * 0.5); q.lineTo(b.fx + b.fw * 0.46, b.fy + b.fh * 0.16); q.stroke();
    return;
  }
  if (c.fuse) { const b = body(q, s, T.fuse, false, v); q.strokeStyle = '#ff9b3a'; q.lineWidth = Math.max(2, s * 0.07); rr(q, b.fx + s * 0.05, b.fy + s * 0.05, b.fw - s * 0.1, b.fh - s * 0.1, s * 0.1); q.stroke(); return; }
  const stone = c.c === 'x', pal = c.spore ? T.spore : T[c.c] || T.x, b = body(q, s, pal, stone, v);
  if (c.spore) { // pleśń na kamieniu: kępki i mały grzyb
    q.fillStyle = pal[2]; for (const [x, y, r] of [[0.2, 0.74, 0.09], [0.8, 0.26, 0.08], [0.78, 0.76, 0.1]]) { q.beginPath(); q.arc(b.fx + x * b.fw, b.fy + y * b.fh, r * s, 0, 7); q.fill(); }
    uiIcon(q, 'spore', b.cx, b.cy, s * 0.52);
  } else if (stone && !c.seal && !c.s) { // rysy na gruzie
    q.strokeStyle = pal[5]; q.lineWidth = Math.max(1.3, s * 0.05); q.lineCap = 'round'; q.lineJoin = 'round'; q.beginPath();
    if (v) { q.moveTo(s * 0.26, s * 0.24); q.lineTo(s * 0.42, s * 0.44); q.lineTo(s * 0.36, s * 0.66); q.moveTo(s * 0.42, s * 0.44); q.lineTo(s * 0.7, s * 0.5); } else { q.moveTo(s * 0.72, s * 0.2); q.lineTo(s * 0.56, s * 0.42); q.lineTo(s * 0.68, s * 0.68); q.moveTo(s * 0.56, s * 0.42); q.lineTo(s * 0.28, s * 0.5); }
    q.stroke();
  }
  if (c.seal) uiIcon(q, 'seal', b.cx, b.cy, s * 0.66);
  else if (c.s === 'bomb') uiIcon(q, 'bomb', b.cx, b.cy, s * 0.68);
  else if (c.s === 'star') uiIcon(q, 'star', b.cx, b.cy, s * 0.64);
  else if (GLYPH[c.c]) mark(q, GLYPH[c.c], b.cx, b.cy, s * 0.54, pal[4], pal[5], pal[0]);
  if (c.ice) { // bryła lodu: szronowa rama, blik i narożniki; kolor runy widać w środku
    const p = Math.max(0.8, s * 0.035), w = s - p * 2, r = s * 0.17;
    q.fillStyle = 'rgba(224,248,255,.3)'; rr(q, p, p, w, w, r); q.fill();
    q.strokeStyle = '#8fc4dc'; q.lineWidth = s * 0.17; rr(q, p + s * 0.075, p + s * 0.075, w - s * 0.15, w - s * 0.15, r * 0.7); q.stroke();
    q.strokeStyle = '#e4f9ff'; q.lineWidth = s * 0.11; rr(q, p + s * 0.07, p + s * 0.07, w - s * 0.14, w - s * 0.14, r * 0.75); q.stroke();
    q.fillStyle = 'rgba(255,255,255,.8)'; q.beginPath(); q.moveTo(s * 0.2, s * 0.62); q.lineTo(s * 0.62, s * 0.2); q.lineTo(s * 0.74, s * 0.2); q.lineTo(s * 0.2, s * 0.74); q.closePath(); q.fill();
    q.fillStyle = '#ffffff'; for (const [x, y, a, e] of [[0.03, 0.03, 1, 1], [0.97, 0.97, -1, -1]]) { q.beginPath(); q.moveTo(s * (x + a * 0.03), s * (y + e * 0.03)); q.lineTo(s * (x + a * 0.34), s * (y + e * 0.03)); q.lineTo(s * (x + a * 0.03), s * (y + e * 0.34)); q.closePath(); q.fill(); }
  }
}

const bmp = new Map();
function image(c, s, dpr, v) {
  const px = Math.max(6, Math.round(s * dpr));
  const key = `${c.c}${c.s || ''}${c.ice ? 'i' : ''}${c.seal ? 's' : ''}${c.pil ? 'P' : c.perm ? 'p' : ''}${c.slag ? (c.hot ? 'G' : 'g') : ''}${c.spore ? 'm' : ''}${c.fuse ? 'f' : ''}${v}@${px}`;
  let im = bmp.get(key);
  if (!im) {
    if (bmp.size > 400) bmp.clear(); // zmiana rozmiaru okna: nie trzymaj starych rozmiarów w nieskończoność
    im = document.createElement('canvas'); im.width = im.height = px;
    const q = im.getContext('2d'); q.scale(px / s, px / s); paint(q, s, c, v); bmp.set(key, im);
  }
  return im;
}

// Bloczek w polu (x, y, s). k = skala, a = krycie, flash = biały błysk 0–1, o = { t: czas, dpr, v: wariant gruzu }
export function drawTile(ctx, x, y, s, c, k = 1, a = 1, flash = 0, o = {}) {
  const w = s * k, x0 = x + (s - w) / 2, y0 = y + (s - w) / 2, t = o.t || 0;
  ctx.save(); ctx.globalAlpha = a;
  if (c.ghost) { // Domknięcie: złote dopełnienie linii
    ctx.globalAlpha = a * 0.5; ctx.fillStyle = '#ffe066'; rr(ctx, x0 + 2, y0 + 2, w - 4, w - 4, w * 0.17); ctx.fill();
    ctx.globalAlpha = a; ctx.strokeStyle = '#fff3b8'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); return;
  }
  if (c.heart) heart(ctx, x0, y0, w, c, t);
  else {
    const im = image(c, s, o.dpr || 2, c.c === 'x' && !c.spore ? (o.v || 0) & 1 : 0), d = o.dpr || 2;
    if (k === 1) ctx.drawImage(im, Math.round(x0 * d) / d, Math.round(y0 * d) / d, im.width / d, im.height / d); // spoczywający bloczek: bitmapa 1:1
    else ctx.drawImage(im, x0, y0, w, w);
  }
  if (c.hot && !c.slag) { // obręcz żaru; ostatnia tura pulsuje
    const warm = c.safe ? '#ffe08a' : '#ff9a3a', last = c.hot <= 1 && !c.safe;
    ctx.globalAlpha = a * (last ? 0.55 + 0.45 * Math.sin(t * 9) : 1); ctx.lineWidth = Math.max(2.5, w * 0.11);
    ctx.strokeStyle = '#5a1c0a'; rr(ctx, x0 + w * 0.08, y0 + w * 0.08, w * 0.84, w * 0.8, w * 0.13); ctx.stroke();
    ctx.lineWidth = Math.max(2, w * 0.075); ctx.strokeStyle = warm; ctx.stroke(); ctx.globalAlpha = a;
  }
  if (c.hot && !c.safe) for (let i = 0; i < 2; i++) {
    ctx.beginPath(); ctx.arc(x0 + w * (0.68 + i * 0.18), y0 + w * 0.17, Math.max(2.2, w * 0.08), 0, 7); ctx.fillStyle = i < c.hot ? '#ffd08a' : '#2b1712'; ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = '#3a1409'; ctx.stroke();
  }
  if (c.fuse) { // lont: liczba ruchów do wybuchu i iskra
    const last = c.fuse <= 1, pu = last ? 1 + 0.12 * Math.sin(t * 14) : 1;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 ${Math.round(w * 0.56 * pu)}px "Baloo 2", system-ui, sans-serif`;
    ctx.lineWidth = Math.max(3, w * 0.1); ctx.lineJoin = 'round'; ctx.strokeStyle = '#141b20'; ctx.strokeText(c.fuse, x0 + w / 2, y0 + w * 0.5); ctx.fillStyle = last ? '#ff6a4d' : '#ffd98a'; ctx.fillText(c.fuse, x0 + w / 2, y0 + w * 0.5);
    const sp = w * (0.09 + 0.035 * Math.sin(t * 21)); ctx.fillStyle = '#ffb04a'; ctx.beginPath(); ctx.arc(x0 + w * 0.86, y0 + w * 0.14, sp * 1.5, 0, 7); ctx.fill(); ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(x0 + w * 0.86, y0 + w * 0.14, sp * 0.75, 0, 7); ctx.fill();
  }
  if (flash > 0) { ctx.globalAlpha = a * Math.min(1, flash); ctx.fillStyle = '#ffffff'; rr(ctx, x0 + w * 0.04, y0 + w * 0.04, w * 0.92, w * 0.92, w * 0.17); ctx.fill(); }
  ctx.restore();
}
function heart(ctx, x, y, w, c, t) {
  const beat = 1 + 0.12 * Math.max(0, Math.sin(t * 6.2)) ** 4;
  ctx.fillStyle = '#0a1f2e'; rr(ctx, x + 1, y + 1, w - 2, w - 2, w * 0.17); ctx.fill();
  ctx.fillStyle = '#17405c'; rr(ctx, x + w * 0.05, y + w * 0.05, w * 0.9, w * 0.82, w * 0.14); ctx.fill();
  uiIcon(ctx, 'heart', x + w / 2, y + w * 0.47, w * 0.62 * beat);
  ctx.strokeStyle = c.ice ? '#e4f9ff' : '#ff7a90'; ctx.lineWidth = Math.max(2.5, w * 0.1); rr(ctx, x + w * 0.07, y + w * 0.07, w * 0.86, w * 0.86, w * 0.14); ctx.stroke();
}
const MUR = ['#8d85ab', '#b9b2d2'];
export const cellColor = (c) => (c.perm ? MUR : T[c.spore ? 'spore' : c.fuse ? 'fuse' : c.c] || T.x)[0];
export const cellLight = (c) => (c.perm ? MUR : T[c.spore ? 'spore' : c.fuse ? 'fuse' : c.c] || T.x)[1];

// Element jako osobny canvas do HTML (karty, worek, sklep). cell = bok pola w px CSS.
export function pieceTiles(cells, cell = 18, extra = {}) {
  const w = Math.max(...cells.map((c) => c.x)) + 1, h = Math.max(...cells.map((c) => c.y)) + 1, dpr = Math.min(3, globalThis.devicePixelRatio || 1);
  const cv = document.createElement('canvas'); cv.width = Math.round(w * cell * dpr); cv.height = Math.round(h * cell * dpr); cv.style.width = `${w * cell}px`; cv.style.height = `${h * cell}px`;
  const q = cv.getContext('2d'); q.scale(dpr, dpr);
  for (const c of cells) drawTile(q, c.x * cell, c.y * cell, cell, { ...c, ...extra }, 1, 1, 0, { dpr, v: c.x + c.y });
  return cv;
}
