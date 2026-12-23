// Runomur 2.3 — moc pokazana obrazem: mała plansza 5×5, na której widać stan przed użyciem i po nim.
// Tylko rysunek. Na planszy gry linia ma 7 pól, tutaj 5, żeby pola były czytelne przy wielkości ikony.
import { cellColor, cellLight } from './tiles.js';
import { drawUI } from './icons.js';

const N = 5, B = (s) => s.trim().split(/\s+/).join('').split('');
// pre: plansza przed, hit: pola, które wskazuje gracz albo które moc trafia, mid: plansza w chwili wybuchu, line: pola wybuchającej linii, post: plansza po, arr: strzałki [x, y, kierunek]
const row = (y) => [0, 1, 2, 3, 4].map((x) => y * N + x), col = (x) => [0, 1, 2, 3, 4].map((y) => y * N + x);
const ART = {
  mlot: [
    { pre: B('..... ..... r.b.. rxbgg bxryy'), hit: [16], post: B('..... ..... r.b.. r.bgg bxryy') },
    { pre: B('..... .x... rxb.. rxxgg bxryy'), hit: [16, 11, 15, 17, 21], post: B('..... .x... r.b.. ...gg b.ryy') },
  ],
  przes: [
    { pre: B('..b.. ..g.. ..b.. .r.gb r.y.g'), hit: row(3), arr: [[4.1, 3, 'r']], mid: B('..b.. ..g.. ..b.. b.r.g r.y.g'), line: col(2), post: B('..... ..... ..... b...g r...g') },
    { pre: B('..... .r... .b... b.grb r...g'), hit: col(1), arr: [[1, 4.1, 'd']], mid: B('..... ..... .r... bbgrb r...g'), line: row(3), post: B('..... ..... .r... ..... r...g') },
  ],
  domk: [
    { pre: B('..... ..... .g... rb..g y..r.'), hit: [17, 18], mid: B('..... ..... .g... rb++g y..r.'), line: row(3), post: B('..... ..... .g... ..... y..r.') },
    { pre: B('..... ..... .g... r...g yb.r.'), hit: [16, 17, 18], mid: B('..... ..... .g... r+++g yb.r.'), line: row(3), post: B('..... ..... .g... ..... yb.r.') },
  ],
  kiel: [
    { pre: B('..... ..b.. ..g.. rr.rr .y...'), hit: [17], mid: B('..... ..b.. ..g.. rr*rr .y...'), line: row(3), post: B('..... ..b.. ..g.. ..... .y...') },
    { pre: B('..... ..b.. ..g.. rr.rr .y...'), hit: [17], mid: B('..... ..b.. ..g.. rr*rr .y...'), line: row(3), post: B('..... ..b.. ..g.. ..... .y...') },
  ],
  osun: [
    { pre: B('r.b.. ..... .g.yr ..... b.r.g'), hit: [], arr: [[1, 3.4, 'd'], [3, 3.4, 'd']], fall: true, mid: B('..... ..... ..... r.b.r bgryg'), line: row(4), post: B('..... ..... ..... r.b.r .....') },
    { pre: B('r.b.. ..... .g..r ..... b.r.g'), hit: [], arr: [[1, 3.4, 'd'], [3, 3.4, 'd']], fall: true, mid: B('..... ..... ..... r.b.r bgr+g'), line: row(4), post: B('..... ..... ..... ..... r.b.r') },
  ],
  przem: [
    { pre: B('..... ..... ..y.. rxgbr b..y.'), hit: [15], mid: B('..... ..... ..y.. rrrrr b..y.'), line: row(3), post: B('..... ..... ..y.. ..... b..y.') },
    { pre: B('..... g.... b.... rxgbr y..g.'), hit: [15], mid: B('..... r.... r.... rrrrr r..g.'), line: row(3), post: B('..... r.... r.... ..... r..g.') },
  ],
};
export const POWER_ART = Object.keys(ART);
export const hasPowerArt = (id) => !!ART[id] || id === 'klep';

const T0 = 1.15, T1 = 1.75, T2 = 2.05, LOOP = 3.5; // przed · ruch mocy · błysk linii · po
function cell(c, x, y, s, q, a = 1) {
  c.globalAlpha = a; c.fillStyle = '#13232a'; c.fillRect(x + 0.5, y + 0.5, s - 1, s - 1); if (q === '.' || !q) { c.globalAlpha = 1; return; }
  if (q === '+') { c.strokeStyle = '#ffd34d'; c.lineWidth = 1.5; c.strokeRect(x + 1.75, y + 1.75, s - 3.5, s - 3.5); c.fillStyle = 'rgba(255,211,77,.35)'; c.fillRect(x + 1, y + 1, s - 2, s - 2); c.globalAlpha = 1; return; } // pole dopełnione przez moc
  const k = { c: q === '*' ? 'r' : q }; c.fillStyle = cellColor(k); c.fillRect(x + 0.5, y + 0.5, s - 1, s - 1); c.fillStyle = cellLight(k); c.fillRect(x + 0.5, y + 0.5, s - 1, Math.max(1.2, s * 0.14));
  if (q === '*') { c.fillStyle = '#fff7d6'; c.beginPath(); for (let i = 0; i < 10; i++) { const r = s * (i % 2 ? 0.17 : 0.38), an = -Math.PI / 2 + i * Math.PI / 5; c[i ? 'lineTo' : 'moveTo'](x + s / 2 + Math.cos(an) * r, y + s / 2 + Math.sin(an) * r); } c.fill(); }
  c.globalAlpha = 1;
}
const arrow = (c, x, y, s, d) => { c.save(); c.translate(x, y); if (d === 'd') c.rotate(Math.PI / 2); c.fillStyle = '#fff3c9'; c.strokeStyle = '#10181c'; c.lineWidth = 2; c.lineJoin = 'round'; c.beginPath(); c.moveTo(-s * 0.42, -s * 0.16); c.lineTo(0, -s * 0.16); c.lineTo(0, -s * 0.42); c.lineTo(s * 0.46, 0); c.lineTo(0, s * 0.42); c.lineTo(0, s * 0.16); c.lineTo(-s * 0.42, s * 0.16); c.closePath(); c.stroke(); c.fill(); c.restore(); };

// t = zegar ekranu. Przy ograniczonym ruchu t stoi, więc rysunek zostaje na chwili „przed” z zaznaczonym celem.
export function drawPowerArt(c, w, h, t, id, lv = 1, dpr = 1) {
  const k = t % LOOP;
  if (id === 'klep') { // zegar wroga: tyle ruchów później zadziała
    const add = lv > 1 ? 3 : 2, on = Math.max(0, Math.min(1, (k - T0) / 0.5)), n = 1 + Math.round(add * on), pop = k > T0 && k < T2 ? 1 + 0.18 * Math.sin(((k - T0) / (T2 - T0)) * Math.PI) : 1;
    drawUI(c, 'sword', w * 0.36, h * 0.36, w * 0.56 * pop, dpr); // klepsydra jest już w rogu ramki
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${Math.round(w * 0.25)}px "Baloo 2",system-ui,sans-serif`; c.fillStyle = on > 0 ? '#d9c2ff' : '#f3e6c8'; c.fillText(`za ${n}`, w / 2, h * 0.82); return;
  }
  const d = ART[id]?.[lv > 1 ? 1 : 0]; if (!d) return;
  const s = Math.min(w, h) / N, ox = (w - s * N) / 2, oy = (h - s * N) / 2, at = (i) => [ox + (i % N) * s, oy + Math.floor(i / N) * s], mid = d.mid || d.pre, move = Math.max(0, Math.min(1, (k - T0) / (T1 - T0)));
  const stage = k < T0 ? 0 : k < T1 ? 1 : k < T2 ? 2 : 3, now = stage === 3 ? d.post : stage === 2 ? mid : d.pre;
  for (let i = 0; i < N * N; i++) { const [x, y] = at(i); cell(c, x, y, s, '.'); if (!(stage === 1 && d.fall)) cell(c, x, y, s, stage === 1 && !d.fall && move > 0.55 ? mid[i] : now[i]); }
  if (stage === 1 && d.fall) for (let x = 0; x < N; x++) { // spadanie: kolumna po kolumnie, od dołu
    let floor = N - 1; for (let y = N - 1; y >= 0; y--) { const q = d.pre[y * N + x]; if (q === '.') continue; const to = floor--, yy = y + (to - y) * Math.min(1, move * move * 1.15); cell(c, ox + x * s, oy + yy * s, s, q); }
  }
  if (stage === 0 || (stage === 1 && !d.fall && move <= 0.55)) { // cel: jasna ramka, pulsuje
    const a = 0.55 + 0.45 * Math.sin(t * 5); c.strokeStyle = `rgba(255,243,201,${a})`; c.lineWidth = 1.8; for (const i of d.hit) { const [x, y] = at(i); c.strokeRect(x + 1, y + 1, s - 2, s - 2); }
    for (const [x, y, dir] of d.arr || []) { const g = stage === 0 ? Math.sin(t * 5) * 1.5 : 0; arrow(c, ox + (x + 0.5) * s + (dir === 'r' ? g : 0), oy + (y + 0.5) * s + (dir === 'd' ? g : 0), s * 0.95, dir); }
  }
  if (stage === 2 && d.line) { c.fillStyle = `rgba(255,250,225,${0.85 - 0.5 * ((k - T1) / (T2 - T1))})`; for (const i of d.line) { const [x, y] = at(i); c.fillRect(x, y, s, s); } }
  if (stage === 3 && !d.line && k < T2 + 0.35) { const a = 1 - (k - T2) / 0.35; c.fillStyle = `rgba(232,217,196,${a})`; for (const i of d.hit) { const [x, y] = at(i); for (let j = 0; j < 4; j++) c.fillRect(x + s * (0.2 + 0.5 * (j % 2)) + (j % 2 ? 1 : -1) * (1 - a) * s * 0.5, y + s * (0.2 + 0.5 * (j >> 1)) + (j >> 1 ? 1 : -1) * (1 - a) * s * 0.5, s * 0.22, s * 0.22); } } // Młot: odłamki
}
