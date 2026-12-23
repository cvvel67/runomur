// Ilustracje ekranów 2.0 (menu, mapa, ognisko, kram, zdarzenia, zwycięstwo, porażka).
// Tło daje drawArena3, rekwizyty rysuje ten sam zestaw co postacie: cel, jeden kontur, światło z lewej u góry.
// Każda scena to funkcja czystego rysowania: (ctx, w, h, t, o). Czas t w sekundach, bez stanu.
import { E, P, S, R, OUT, tone, kit } from './art3.js';
import { drawArena3 } from './arena3.js';
import { drawHero } from './art20.js';
import { drawSprite } from './art.js';
import { drawTile, cellColor } from './tiles.js';
import { drawUI, drawRune } from './icons.js';
import { RUNES, REGIONS, POWERS } from './data.js';
import { head, clamp, ease, easeIn, backOut } from './fx.js';

const STONE = '#a39684', SLATE = '#7f8a99', WOOD = '#8a5a3c', GOLD = '#e0b040', IRON = '#5f6670', BONE = '#e6dcc6', FROST = '#bfe9f5';
const GROUND = { podgrodzie: '#22170f', krypty: '#141127', kuznie: '#1a0d08', korona: '#3b3a4c' };
const hash = (n) => { let h = (n * 374761393 + 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// Rekwizyt w układzie 100×100 (x −50…50, y −100…0), dół na (x, y), wysokość s.
function prop(ctx, x, y, s, fn, flip) { ctx.save(); ctx.translate(x, y); const k = s / 100; ctx.scale(flip ? -k : k, k); fn(kit(ctx, null), ctx); ctx.restore(); }
function shadow(ctx, x, y, rx) { ctx.fillStyle = 'rgba(4,8,12,.35)'; ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.16, 0, 0, Math.PI * 2); ctx.fill(); }
function light(ctx, x, y, rx, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.24, 0, 0, Math.PI * 2); ctx.fill(); }
const tear = (w, h, sx) => (c) => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-w * 1.35, 0, -w * 1.1, -h * 0.52, sx, -h); c.bezierCurveTo(w * 0.4, -h * 0.66, w * 1.45, -h * 0.1, 0, 0); c.closePath(); };
function flame(d, ctx, x, y, s, t, seed = 0) {
  const a = Math.sin(t * 9 + seed) * 0.06, b = Math.sin(t * 13 + seed * 2) * 0.05, sw = Math.sin(t * 6 + seed) * 5;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  d.flat(tear(17, 58 * (1 + a), sw), '#ff6b3d', 3); d.flat(tear(11, 38 * (1 + b), sw * 0.7), '#ffad3d'); d.flat(tear(5.5, 20 * (1 + a), sw * 0.4), '#ffe9a6');
  ctx.restore();
}
function sparks(ctx, x, y, t, n = 6, col = '255,190,90', up = 70, wide = 26) {
  for (let i = 0; i < n; i++) { const k = (t * (0.32 + hash(i) * 0.25) + hash(i + 9)) % 1; ctx.fillStyle = `rgba(${col},${(1 - k) * 0.9})`; ctx.fillRect(x + Math.sin(i * 2.4 + t * 2) * wide * (0.3 + k), y - k * up, 2.5, 2.5); }
}
// pryzma gruzu
const rubble = (d, x, y, w) => { for (const [dx, s, c] of [[-0.42, 9, 0], [0.38, 11, -0.1], [-0.12, 14, 0.06], [0.16, 10, -0.05]]) d.cel(P([[x + dx * w - s, y], [x + dx * w - s * 0.7, y - s * 0.9], [x + dx * w + s * 0.2, y - s * 1.2], [x + dx * w + s, y - s * 0.4], [x + dx * w + s * 0.9, y]]), tone(STONE, c), { lw: 2.6, off: 1.6 }); };

// ---------- rekwizyty ----------
const PROPS = {
  altar(d, ctx, t) {
    d.cel(P([[-34, -8], [34, -8], [40, 0], [-40, 0]]), SLATE); d.cel(P([[-22, -36], [22, -36], [26, -8], [-26, -8]]), SLATE, { hl: P([[-19, -34], [-8, -34], [-10, -12], [-21, -12]]) });
    d.cel(P([[-36, -48], [36, -48], [32, -36], [-32, -36]]), tone(SLATE, 0.1), { hl: R(-31, -46, 26, 4, 1) });
    for (const s of [-1, 1]) d.mark([[s * 9, -31], [s * 9, -14]], tone(SLATE, -0.45), 2);
    d.limb([[-16, -38], [-18, -27], [-15, -20]], '#d8303f', 3); d.limb([[13, -38], [14, -30]], '#d8303f', 3);
    const y = -74 + Math.sin(t * 2) * 3; d.cel(P([[0, y - 17], [13, y], [0, y + 17], [-13, y]]), '#ff5a5f', { hl: P([[-2, y - 11], [-8, y - 1], [-3, y + 2]]), hlf: 0.45 });
    d.mark([[0, y - 8], [0, y + 8]], '#ffe1dc', 2.6).mark([[0, y - 3], [5, y + 3]], '#ffe1dc', 2.6);
  },
  chest(d, ctx, t) {
    const up = Math.sin(t * 2.2) * 1.2;
    d.cel(R(-34, -34, 68, 34, 4), WOOD); for (const x of [-20, 0, 20]) d.mark([[x, -32], [x, -2]], tone(WOOD, -0.4), 2);
    d.flat(R(-34, -20, 68, 6, 0), GOLD, 2.2); d.cel(R(-37, -34, 8, 34, 2), GOLD, { lw: 2.6, off: 1.4 }); d.cel(R(29, -34, 8, 34, 2), GOLD, { lw: 2.6, off: 1.4 });
    d.flat(R(-30, -42 + up, 60, 9, 2), '#ffe08a', 0); for (const [x, y] of [[-18, -40], [-6, -43], [7, -41], [19, -42]]) d.cel(E(x, y + up, 6, 4), GOLD, { lw: 2, off: 1 });
    d.cel(S([[-38, -44 + up], [-33, -64 + up], [0, -72 + up], [33, -64 + up], [38, -44 + up], [0, -50 + up]]), WOOD, { hl: E(-14, -62 + up, 10, 3, -0.2) }); d.cel(E(0, -52 + up, 7, 7), GOLD, { lw: 2.6, off: 1.4 });
    d.cel(S([[2, -70 + up], [12, -98 + up], [36, -102 + up], [52, -80 + up], [44, -58 + up], [20, -62 + up]]), STONE, { hl: E(24, -92 + up, 9, 4, -0.2) }); d.mark([[34, -96 + up], [30, -82 + up], [38, -72 + up]], tone(STONE, -0.45), 2.2);
  },
  anvil(d) {
    d.cel(P([[-20, 0], [-14, -16], [14, -16], [20, 0]]), tone(IRON, -0.15)); d.cel(R(-9, -30, 18, 16, 2), IRON);
    d.cel(P([[-44, -48], [30, -50], [34, -34], [12, -28], [-16, -28], [-24, -36]]), tone(IRON, 0.12), { hl: P([[-34, -46], [16, -47], [16, -43], [-30, -42]]) });
  },
  statue(d, ctx, t) {
    d.cel(P([[-34, -10], [34, -10], [38, 0], [-38, 0]]), SLATE); d.cel(P([[-18, -46], [18, -46], [26, -10], [-26, -10]]), tone(SLATE, 0.05)); for (const x of [-10, 0, 10]) d.mark([[x * 0.7, -42], [x, -14]], tone(SLATE, -0.35), 2);
    d.cel(S([[-20, -68], [20, -68], [22, -44], [-22, -44]]), tone(SLATE, 0.1), { hl: E(-10, -60, 4, 6) });
    d.limb([[-18, -64], [-30, -52], [-24, -42]], tone(SLATE, 0.1), 8); d.limb([[18, -64], [30, -76], [28, -90]], tone(SLATE, 0.1), 8);
    d.cel(E(0, -80, 13, 13), tone(SLATE, 0.12), { hl: E(-5, -85, 4, 2.4) }); d.mark([[-6, -80], [-2, -80]], OUT, 2.2).mark([[4, -80], [8, -80]], OUT, 2.2); d.cel(S([[-11, -76], [0, -72], [11, -76], [6, -60], [0, -56], [-6, -60]]), SLATE, { lw: 2.4, off: 1.4 });
    d.flat(P([[-14, -88], [-10, -98], [-3, -92], [2, -102], [7, -92], [13, -96], [14, -87]]), GOLD, 2.4);
    const k = Math.sin(t * 11) > 0.55; d.cel(P([[34, -116], [18, -92], [27, -92], [20, -72], [42, -98], [32, -98], [40, -116]]), k ? '#fff3b0' : '#ffd34d', { lw: 2.8, off: 1.4 });
  },
  ice(d, ctx, t) { // zamarznięty Runołamacz: postać pod taflą lodu
    drawHero(ctx, 'runolamacz', 0, -4, 82, 0.6, { sleep: true, noShadow: true });
    ctx.globalAlpha = 0.62; d.flat(P([[-40, 0], [-46, -48], [-32, -96], [4, -108], [36, -92], [46, -44], [38, 0]]), '#8fd4ee'); ctx.globalAlpha = 1;
    P([[-40, 0], [-46, -48], [-32, -96], [4, -108], [36, -92], [46, -44], [38, 0]])(ctx); ctx.strokeStyle = OUT; ctx.lineWidth = 3.2; ctx.stroke();
    ctx.globalAlpha = 0.85; d.flat(P([[-36, -50], [-26, -90], [-14, -96], [-26, -46]]), '#e8fbff'); d.flat(P([[24, -88], [31, -84], [38, -46], [33, -40]]), '#cdf3ff'); ctx.globalAlpha = 1;
    d.mark([[-10, -104], [-4, -84], [-14, -70]], '#ffffff', 2).mark([[28, -30], [18, -20], [22, -8]], '#ffffff', 2);
    for (const [x, h] of [[-44, 24], [-32, 14], [40, 20], [28, 12]]) d.cel(P([[x - 7, 0], [x, -h], [x + 7, 0]]), FROST, { lw: 2.4, off: 1.2 });
  },
  forge(d, ctx, t) {
    d.cel(P([[-44, 0], [-44, -56], [-24, -78], [-20, -110], [20, -110], [24, -78], [44, -56], [44, 0]]), '#6d4a3d', { hl: P([[-40, -4], [-40, -52], [-32, -56], [-32, -4]]) });
    for (const [x, y, w] of [[-38, -16, 18], [-12, -92, 22], [18, -20, 20], [-36, -66, 18], [22, -64, 14], [-14, -74, 26]]) d.mark([[x, y], [x + w, y]], '#4a2f27', 2);
    d.flat((c) => { c.beginPath(); c.moveTo(-24, -4); c.lineTo(-24, -34); c.arc(0, -34, 24, Math.PI, 0); c.lineTo(24, -4); c.closePath(); }, '#1b0e0a', 3);
    for (const [x, r] of [[-12, 7], [0, 9], [12, 6]]) d.flat(E(x, -8, r, 5), '#7a2c14'); const g = 0.6 + Math.sin(t * 3) * 0.2; ctx.globalAlpha = g; d.flat(E(-4, -8, 5, 3), '#ff8a3d'); d.flat(E(9, -9, 3, 2), '#ffc04d'); ctx.globalAlpha = 1;
  },
  stones(d, ctx, t) { // zaklęty krąg
    for (const [x, h, w] of [[-52, 58, 9], [52, 60, 9], [-34, 74, 9], [34, 72, 9]]) { d.cel(P([[x - w, 0], [x - w * 0.8, -h], [x + w * 0.5, -h - 5], [x + w, 0]]), tone(STONE, -0.12), { hl: P([[x - w * 0.6, -h + 4], [x, -h + 2], [x - w * 0.2, -h + 24], [x - w * 0.6, -h + 22]]) }); d.mark([[x, -h * 0.68], [x, -h * 0.36]], '#c9a6ff', 2.6).mark([[x, -h * 0.58], [x + 4, -h * 0.48]], '#c9a6ff', 2.6); }
    const y = -46 + Math.sin(t * 1.8) * 4; ctx.save(); ctx.translate(0, y); drawRune(ctx, 'klepsydra', 3, 0, 0, 38); ctx.restore();
    for (const x of [-20, 20]) d.cel(P([[x - 8, 6], [x - 6, -14], [x + 5, -16], [x + 8, 6]]), STONE, { lw: 2.8, off: 1.6 });
  },
  book(d, ctx, t) {
    d.cel(P([[-22, 0], [-14, -30], [14, -30], [22, 0]]), SLATE); d.cel(P([[-30, -38], [30, -38], [26, -29], [-26, -29]]), tone(SLATE, 0.1));
    ctx.save(); ctx.translate(0, -44); d.cel(P([[0, 6], [-40, -4], [-44, -44], [-4, -34], [0, -34], [4, -34], [44, -44], [40, -4]]), '#5c3f86', { lw: 3 });
    d.cel(P([[-1, 1], [-36, -8], [-39, -42], [-1, -32]]), BONE, { lw: 2.4, off: 1.4 }); d.cel(P([[1, 1], [36, -8], [39, -42], [1, -32]]), BONE, { lw: 2.4, off: 1.4 });
    for (let i = 0; i < 3; i++) d.mark([[-31, -33 + i * 8], [-9, -27 + i * 8]], '#9a8a6a', 2);
    const k = 0.5 + Math.sin(t * 2.4) * 0.5; ctx.globalAlpha = 0.55 + k * 0.45; d.mark([[20, -32], [20, -12]], '#a33cc0', 3.4).mark([[20, -26], [28, -20]], '#a33cc0', 3.4).mark([[20, -16], [12, -22]], '#a33cc0', 3.4); ctx.globalAlpha = 1; ctx.restore();
    for (let i = 0; i < 5; i++) { const q = (t * 0.35 + i / 5) % 1; ctx.fillStyle = `rgba(201,150,255,${(1 - q) * 0.8})`; ctx.fillRect(Math.sin(i * 2 + t) * 22, -84 - q * 34, 3, 3); }
  },
  tunnel(d, ctx, t) {
    d.cel(S([[-66, 0], [-62, -56], [-34, -96], [30, -98], [62, -58], [66, 0]]), tone(STONE, -0.24), { hl: E(-26, -80, 14, 5, -0.5) });
    d.flat((c) => { c.beginPath(); c.moveTo(-34, 0); c.lineTo(-34, -40); c.arc(0, -40, 34, Math.PI, 0); c.lineTo(34, 0); c.closePath(); }, '#0b0f14', 3);
    d.cel(R(-37, -60, 9, 60, 1), WOOD, { lw: 2.8, off: 1.4 }); d.cel(R(28, -60, 9, 60, 1), WOOD, { lw: 2.8, off: 1.4 }); d.cel(R(-42, -68, 84, 10, 1), WOOD, { lw: 2.8, off: 1.6 });
    d.mark([[-6, -68], [-2, -58]], tone(WOOD, -0.5), 2.4); d.cel(E(12, -7, 9, 8), '#b9814e', { lw: 2.4, off: 1.4 }); d.flat(E(12, -9, 3, 3), GOLD, 1.6); d.cel(E(-9, -5, 6, 5.5), '#b9814e', { lw: 2.4, off: 1.2 });
    ctx.save(); ctx.translate(0, -58); ctx.rotate(Math.sin(t * 1.7) * 0.12); d.limb([[0, 0], [0, 10]], IRON, 1.6, false); d.cel(R(-5, 10, 10, 12, 2), '#ffd97a', { lw: 2.4, off: 1 }); ctx.restore();
    for (let i = 0; i < 3; i++) { const k = (t * 0.7 + i / 3) % 1; d.flat(E(-20 + i * 19, -58 + k * k * 56, 1.6, 1.6), '#8d8070'); }
  },
  spring(d, ctx, t) {
    d.cel(S([[-52, -4], [-46, -18], [46, -18], [52, -4], [30, 4], [-30, 4]]), STONE); const C = ['#ff6b52', '#ffcc3d', '#5fd36a', '#3db4ff'];
    d.flat(E(0, -10, 40, 7), '#2a6fa8', 2.4); ctx.save(); E(0, -10, 40, 7)(ctx); ctx.clip();
    for (let i = 0; i < 4; i++) { ctx.strokeStyle = C[i]; ctx.lineWidth = 3; ctx.beginPath(); const r = ((t * 0.25 + i / 4) % 1) * 46; ctx.ellipse(0, -10, r, r * 0.17, 0, 0, Math.PI * 2); ctx.stroke(); } ctx.restore();
    d.cel(P([[-20, -14], [-14, -56], [6, -70], [20, -50], [22, -14]]), tone(STONE, -0.1), { hl: P([[-13, -20], [-9, -50], [-2, -56], [-4, -20]]) });
    d.flat(E(4, -44, 6, 5), '#0d1a20', 2.4);
    for (let i = 0; i < 4; i++) { ctx.strokeStyle = OUT; ctx.lineWidth = 6; ctx.lineCap = 'round'; }
    for (let i = 0; i < 4; i++) { const x = 1 + i * 2.6; ctx.strokeStyle = C[i]; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.moveTo(x, -44); ctx.quadraticCurveTo(x + 4, -34, x + 3 + Math.sin(t * 5 + i) * 1.2, -11); ctx.stroke(); }
    for (let i = 0; i < 5; i++) { const k = (t * 0.6 + i / 5) % 1; d.flat(E(10 + Math.sin(i * 3) * 10, -12 - Math.sin(k * Math.PI) * 14, 2, 2), C[i % 4]); }
  },
  well(d, ctx, t) {
    for (const s of [-1, 1]) d.cel(R(s * 26 - 3.5, -78, 7, 60, 1), WOOD, { lw: 2.8, off: 1.4 }); d.cel(P([[-42, -72], [0, -98], [42, -72], [36, -66], [-36, -66]]), '#a8472a', { hl: P([[-34, -71], [-4, -90], [-6, -84], [-28, -70]]) });
    d.limb([[-26, -60], [26, -60]], WOOD, 4, false); d.limb([[4, -58], [4, -40]], '#cdb98a', 1.8, false); d.cel(P([[-3, -42], [11, -42], [9, -29], [-1, -29]]), WOOD, { lw: 2.6, off: 1.2 });
    d.cel(S([[-38, -26], [38, -26], [34, 0], [-34, 0]]), STONE); for (const [x, y, w] of [[-30, -10, 16], [-6, -14, 18], [14, -7, 16]]) d.mark([[x, y], [x + w, y]], tone(STONE, -0.4), 2);
    d.flat(E(0, -26, 34, 7), '#2f7fae', 2.8); for (let i = 0; i < 4; i++) { const k = Math.sin(t * 2 + i * 1.9); if (k > 0) d.flat(E(-18 + i * 12, -26 + (i % 2) * 2, 2.6 * k, 1.4 * k), '#ffe08a'); }
  },
  bundle(d, ctx, t) { // runiarz: tobół z runami
    d.cel(S([[-30, 0], [-34, -30], [-10, -52], [18, -50], [34, -26], [30, 0]]), '#7d5a8a', { hl: E(-12, -38, 8, 5, -0.4) }); d.limb([[-8, -52], [0, -60], [10, -52]], '#cdb98a', 3); const w = Math.sin(t * 6) * (Math.sin(t * 0.9) > 0.6 ? 2 : 0);
    ctx.save(); ctx.translate(w, 0); drawRune(ctx, 'mozaika', 2, -8, -20, 26); drawRune(ctx, 'mroz', 1, 16, -14, 20); ctx.restore();
  },
  tablet(d, ctx, t) { drawRune(ctx, 'krzyz', 2, 0, -24 + Math.sin(t * 2) * 1.5, 44); },
  stall(d, ctx, t, o) {
    for (const s of [-1, 1]) d.cel(R(s * 84 - 4, -104, 8, 104, 1), WOOD, { lw: 3, off: 1.6 });
    drawHero(ctx, 'kret', -4, -26, 84, t, { noShadow: true, wave: o.wave });
    d.cel(R(-92, -34, 184, 34, 2), WOOD); for (let x = -70; x < 90; x += 28) d.mark([[x, -26], [x, -3]], tone(WOOD, -0.4), 2); d.cel(R(-97, -42, 194, 10, 2), tone(WOOD, 0.14), { lw: 3, off: 1.6 });
    // na ladzie: runy i element z worka
    drawRune(ctx, 'gwiazda', 2, -66, -55, 25); drawRune(ctx, 'ped', 1, -40, -53, 20); for (const [i, c] of [[0, 'r'], [1, 'b'], [2, 'g']]) drawTile(ctx, 44 + i * 13, -56, 13, { c }, 1, 1, 0, { t, dpr: 2, v: i });
    // markiza w pasy
    for (let i = 0; i < 8; i++) d.flat((c) => { const x = -100 + i * 25; c.beginPath(); c.moveTo(x + 4, -128); c.lineTo(x + 21 + (i === 7 ? 0 : 0), -128); c.lineTo(x + 25, -104); c.quadraticCurveTo(x + 12.5, -90, x, -104); c.closePath(); }, i % 2 ? BONE : '#c0432f', 3);
    d.cel(R(-98, -134, 196, 9, 2), WOOD, { lw: 3, off: 1.4 });
    ctx.save(); ctx.translate(70, -98); ctx.rotate(Math.sin(t * 1.3) * 0.1); d.limb([[0, 0], [0, 12]], IRON, 1.8, false); d.cel(R(-6, 12, 12, 15, 3), '#ffd97a', { lw: 2.6, off: 1.2 }); ctx.restore();
  },
  fire(d, ctx, t) {
    for (const [a, b] of [[[-26, -3], [22, -13]], [[26, -3], [-22, -13]]]) d.limb([a, b], WOOD, 8, false);
    flame(d, ctx, -9, -8, 0.8, t, 2); flame(d, ctx, 10, -8, 0.72, t, 5); flame(d, ctx, 0, -7, 1.12, t);
    for (const x of [-34, -19, -3, 14, 31]) d.cel(S([[x - 8, 3], [x - 6, -7], [x + 4, -8], [x + 9, 3]]), SLATE, { lw: 2.4, off: 1.3 });
  },
  tripod(d, ctx, t) {
    d.limb([[-34, 0], [2, -92]], WOOD, 4, false).limb([[34, 0], [-2, -92]], WOOD, 4, false); d.limb([[0, -88], [0, -66]], IRON, 1.8, false);
    d.cel(S([[-17, -62], [17, -62], [15, -42], [0, -36], [-15, -42]]), IRON, { hl: E(-8, -54, 3, 5) }); d.cel(R(-19, -66, 38, 6, 2), tone(IRON, 0.1), { lw: 2.6, off: 1.2 });
    for (let i = 0; i < 3; i++) { const k = (t * 0.35 + i / 3) % 1; ctx.fillStyle = `rgba(230,236,240,${0.35 * (1 - k)})`; ctx.beginPath(); ctx.arc(Math.sin(t + i * 2) * 6, -70 - k * 34, 3 + k * 6, 0, 7); ctx.fill(); }
  },
  pedestal(d, ctx, t, o) {
    d.cel(P([[-26, 0], [-18, -8], [-15, -40], [15, -40], [18, -8], [26, 0]]), o.col || SLATE); d.cel(P([[-22, -50], [22, -50], [18, -40], [-18, -40]]), tone(o.col || SLATE, 0.12), { lw: 2.8, off: 1.6 });
    const y = -74 + Math.sin(t * 2 + (o.k || 0)) * 3; if (o.rune) drawRune(ctx, o.rune, RUNES[o.rune].tier, 0, y, 40);
    if (o.icon) { d.cel(R(-21, y - 21, 42, 42, 6), '#0c171c', { lw: 3, off: 0 }); ctx.save(); ctx.strokeStyle = o.ev ? '#f0a63a' : '#4a666e'; ctx.lineWidth = 2; ctx.strokeRect(-17, y - 17, 34, 34); ctx.restore(); drawUI(ctx, o.icon, 0, y, 30); }
  },
  flag(d, ctx, t, o) {
    d.limb([[0, 0], [0, -96]], WOOD, 4, false); const w = (x) => Math.sin(t * 4 + x * 0.12) * (x * 0.09);
    d.cel(P([[2, -94], [22, -92 + w(22)], [44, -94 + w(44)], [36, -80 + w(36)], [44, -66 + w(44)], [22, -64 + w(22)], [2, -66]]), o.col || '#ff8a3d', { lw: 3, off: 2 }); d.cel(E(0, -98, 4, 4), GOLD, { lw: 2.2, off: 1 });
  },
};

// ---------- ściana z run: żywy znak gry w menu ----------
// Element wpada w lukę górnego rzędu, rząd pęka, a mur odrasta od ziemi.
const LOOP = 3.6, COLS = 5, ROWS = 4;
const rowCell = (n, i) => ({ c: 'rrbbgyrbgy'[Math.floor(hash(n * 31 + i * 7) * 10)] });
const rowGap = (n) => Math.floor(hash(n * 17 + 5) * COLS);
export function wallPhase(t) { const u = (t / LOOP % 1) * LOOP; return { n: Math.floor(t / LOOP), u, win: u > 0.62 && u < 1.9 }; }
function runeWall(ctx, x0, bottom, s, t, dpr) {
  const { n, u } = wallPhase(t), up = u < 0.95 ? 0 : ease(clamp((u - 0.95) / 0.45, 0, 1)), top = bottom - ROWS * s;
  ctx.save(); ctx.beginPath(); ctx.rect(x0 - s * 4, 0, s * (COLS + 8), bottom + 1); ctx.clip();
  ctx.fillStyle = '#0a1418'; ctx.fillRect(x0 - 4, top - 4 + (up ? 0 : 0), s * COLS + 8, ROWS * s + 8);
  for (let r = 0; r <= ROWS; r++) {
    const id = n + r, y = top + (r - up) * s, gap = rowGap(id);
    if (r === ROWS && !up) continue;
    for (let i = 0; i < COLS; i++) {
      const x = x0 + i * s, hole = i === gap;
      if (r === 0) {
        if (u > 0.82) continue;
        const pop = clamp((u - 0.6 - i * 0.02) / 0.16, 0, 1), fl = u > 0.52 ? 1 - pop : 0;
        if (hole) { if (u < 0.12) continue; const f = easeIn(clamp((u - 0.12) / 0.34, 0, 1)); drawTile(ctx, x, y - (1 - f) * s * 3.2, s, rowCell(id, i), 1 - pop, 1, fl * 0.7, { t, dpr, v: id + i }); } else drawTile(ctx, x, y, s, rowCell(id, i), 1 - pop, 1, fl * 0.7, { t, dpr, v: id + i });
      } else if (!hole) drawTile(ctx, x, y, s, rowCell(id, i), 1, 1, 0, { t, dpr, v: id + i });
    }
  }
  ctx.restore();
  // odłamki pękającego rzędu
  const k = u - 0.62;
  if (k > 0 && k < 0.8) for (let i = 0; i < COLS; i++) for (let j = 0; j < 4; j++) {
    const a = hash(n * 13 + i * 5 + j) * Math.PI * 2, v = 60 + hash(n + i * 11 + j * 3) * 90, px = x0 + (i + 0.5) * s + Math.cos(a) * v * k, py = top + s / 2 + (Math.sin(a) * v - 70) * k + 260 * k * k;
    ctx.globalAlpha = 1 - k / 0.8; ctx.fillStyle = cellColor(rowCell(n, i)); ctx.fillRect(px - 3, py - 3, 6, 6);
  }
  ctx.globalAlpha = 1;
}

// Napis gry: litery z kamienia, ten sam kontur i dolny cień co w grafikach.
export function drawLogo(ctx, cx, y, maxW, maxH = 76) {
  let px = 64; ctx.font = head(px, 900); const w = ctx.measureText('RUNOMUR').width; px = Math.min(76, maxH, Math.floor(px * maxW / w)); ctx.font = head(px, 900);
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
  ctx.strokeStyle = '#0a1418'; ctx.lineWidth = px * 0.2; ctx.strokeText('RUNOMUR', cx, y); ctx.strokeText('RUNOMUR', cx, y + px * 0.05);
  ctx.fillStyle = '#c99a4a'; ctx.fillText('RUNOMUR', cx, y + px * 0.045); ctx.fillStyle = '#f8ebcb'; ctx.fillText('RUNOMUR', cx, y);
  ctx.save(); ctx.beginPath(); ctx.rect(cx - maxW, y - px * 0.34, maxW * 2, px * 0.5); ctx.clip(); ctx.fillStyle = '#ecd2a0'; ctx.fillText('RUNOMUR', cx, y); ctx.restore();
  return px;
}

const back = (ctx, reg, w, h, t, o, cx = w / 2) => drawArena3(ctx, reg, 0, 0, w, h, t, { cx, dpr: o.dpr || 1 });
const dim = (ctx, w, h, a) => { ctx.fillStyle = `rgba(8,14,20,${a})`; ctx.fillRect(0, 0, w, h); };
const reg0 = (o) => o.region || 'podgrodzie';
// Układ zdarzeń: gracz z lewej, to, co spotkał, z prawej.
const meet = (draw, { hero = true, night = 0, size = 0.8, at = 0.62 } = {}) => (ctx, w, h, t, o) => {
  back(ctx, reg0(o), w, h, t, o); if (night) dim(ctx, w, h, night);
  const g = h * 0.9, s = h * size, x = w * at; draw(ctx, x, g, s, t, o, w, h);
  if (hero) drawHero(ctx, o.cls, w * 0.2, g + 2, h * 0.5, t);
};
const one = (id, rx = 0.45) => (ctx, x, g, s, t, o) => { shadow(ctx, x, g, s * rx); prop(ctx, x, g, s, (d, c) => PROPS[id](d, c, t, o)); };

export const SCENES = {
  menu(ctx, w, h, t, o) {
    const reg = reg0(o), g = h * 0.9;
    back(ctx, reg, w, h, t, o, w * 0.62);
    const s = Math.min(h * 0.118, w * 0.086), x0 = w - s * COLS - w * 0.055, ph = wallPhase(t);
    runeWall(ctx, x0, g, s, t, o.dpr || 1);
    ctx.fillStyle = GROUND[reg]; ctx.fillRect(x0 - 8, g, s * COLS + 16, h - g);
    prop(ctx, x0 - 6, g + 3, h * 0.3, (d) => rubble(d, 0, 0, 44));
    drawHero(ctx, o.cls, w * 0.24, g + 3, h * 0.5, t, { win: ph.win });
    drawLogo(ctx, w / 2, h * 0.27, w - 44, Math.floor(h * 0.29));
  },
  rest(ctx, w, h, t, o) {
    back(ctx, reg0(o), w, h, t, o); dim(ctx, w, h, 0.5);
    const g = h * 0.88, fx = w * 0.56; light(ctx, fx, g, h * 0.9 + Math.sin(t * 7) * 3, 'rgba(255,150,60,.10)'); light(ctx, fx, g, h * 0.55 + Math.sin(t * 9) * 2, 'rgba(255,180,80,.14)');
    prop(ctx, fx, g, h * 0.72, (d, c) => PROPS.tripod(d, c, t)); prop(ctx, fx, g + 4, h * 0.44, (d, c) => PROPS.fire(d, c, t)); sparks(ctx, fx, g - h * 0.22, t, 8, '255,190,90', h * 0.5, 22);
    drawHero(ctx, o.cls, w * 0.25, g + 5, h * 0.54, t * 0.7);
    prop(ctx, w * 0.84, g + 4, h * 0.5, (d) => { d.cel(S([[-34, 0], [-36, -16], [22, -20], [34, -10], [34, 0]]), '#5c86b8', { hl: E(-10, -14, 12, 3) }); d.cel(E(26, -14, 12, 10), BONE, { lw: 2.8, off: 1.6 }); d.mark([[-24, -15], [-24, -2]], tone('#5c86b8', -0.4), 2.2); });
  },
  shop(ctx, w, h, t, o) {
    back(ctx, reg0(o), w, h, t, o); const g = h * 0.96; shadow(ctx, w * 0.5, g, h * 0.8); prop(ctx, w * 0.5, g, h * 0.7, (d, c) => PROPS.stall(d, c, t, o));
  },
  oltarz: meet(one('altar')), skrzynia: meet(one('chest'), { size: 0.62 }), posag: meet(one('statue'), { size: 0.76 }), studnia: meet(one('well'), { size: 0.74 }),
  kowal: meet((ctx, x, g, s, t) => { shadow(ctx, x - s * 0.12, g, s * 0.5); prop(ctx, x + s * 0.42, g, s * 0.95, (d) => PROPS.forge(d, ctx, t)); drawHero(ctx, 'mistrz', x - s * 0.62, g + 2, s * 0.62, t); prop(ctx, x - s * 0.12, g + 3, s * 0.5, (d) => PROPS.anvil(d)); sparks(ctx, x + s * 0.42, g - s * 0.2, t, 6, '255,170,80', s * 0.5, 12); }, { at: 0.66 }),
  runolamacz: meet(one('ice'), { size: 0.78 }),
  kuznia: meet((ctx, x, g, s, t) => { prop(ctx, x + s * 0.3, g, s * 0.95, (d) => PROPS.forge(d, ctx, t)); shadow(ctx, x - s * 0.38, g + 2, s * 0.3); prop(ctx, x - s * 0.38, g + 3, s * 0.56, (d) => PROPS.anvil(d)); ctx.save(); ctx.translate(x - s * 0.4, g - s * 0.33); ctx.rotate(-0.1); drawRune(ctx, 'kowalzar', 2, 0, 0, s * 0.2); ctx.restore(); }),
  herold: meet((ctx, x, g, s, t) => drawHero(ctx, 'herold', x, g + 2, s * 0.8, t, { flip: true })),
  kowadla: meet((ctx, x, g, s, t) => { for (const [dx, f] of [[-0.42, 0], [0.42, 1]]) { shadow(ctx, x + dx * s, g + 2, s * 0.3); prop(ctx, x + dx * s, g + 3, s * 0.62, (d) => PROPS.anvil(d), f); } const k = Math.abs(Math.sin(t * 2)) * 4; for (const [dx, c] of [[-0.42, 'r'], [0.42, 'r']]) { const q = s * 0.12; for (const [i, j] of [[0, 0], [1, 0], [1, 1]]) drawTile(ctx, x + dx * s - q * 0.8 + i * q, g - s * 0.32 - (2 - j) * q - k, q, { c: i && j ? 'y' : c }, 1, 1, 0, { t, dpr: 2, v: i }); } sparks(ctx, x, g - s * 0.3, t, 5, '255,230,150', s * 0.3, s * 0.4); }),
  kram: meet((ctx, x, g, s, t) => { shadow(ctx, x + s * 0.36, g + 2, s * 0.3); prop(ctx, x + s * 0.38, g + 2, s * 0.6, (d, c) => PROPS.bundle(d, c, t)); drawHero(ctx, 'kret', x - s * 0.12, g + 2, s * 0.74, t, { wave: true }); }),
  krag: meet(one('stones', 0.6), { night: 0.3, size: 0.74 }), ksiega: meet(one('book', 0.3), { night: 0.25, size: 0.82 }), tunel: meet(one('tunnel', 0.5), { size: 0.82 }), zrodlo: meet(one('spring', 0.5), { size: 0.84 }),
  mistrz: meet((ctx, x, g, s, t) => { drawHero(ctx, 'mistrz', x, g + 2, s * 0.76, t, { flip: true }); prop(ctx, x + s * 0.55, g + 2, s * 0.6, (d) => rubble(d, 0, 0, 60)); }),
  secret(ctx, w, h, t, o) {
    back(ctx, 'krypty', w, h, t, o); dim(ctx, w, h, 0.22); const g = h * 0.9, its = o.items?.length ? o.items : [{ k: 'rune', id: 'krzyz' }, { k: 'rune', id: 'klepsydra' }, { k: 'rune', id: 'gwiazda' }], n = its.length; // na postumentach stoi dokładnie to, co na kartach pod spodem
    its.forEach((c0, i) => { const x = w * (n > 1 ? 0.44 + i * 0.42 / (n - 1) : 0.65); shadow(ctx, x, g, h * 0.17); prop(ctx, x, g, h * (n === 3 && i === 1 ? 0.78 : 0.66), (d, c) => PROPS.pedestal(d, c, t, { ...(c0.k === 'rune' ? { rune: c0.id } : { icon: POWERS[c0.id]?.icon, ev: c0.k === 'evo' }), k: i })); });
    drawHero(ctx, o.cls, w * 0.16, g + 2, h * 0.5, t);
  },
  start(ctx, w, h, t, o) { // wybór przed wyprawą
    back(ctx, reg0(o), w, h, t, o); const g = h * 0.92; prop(ctx, w * 0.68, g, h * 0.8, (d, c) => PROPS.flag(d, c, t, { col: o.accent })); prop(ctx, w * 0.7, g + 2, h * 0.5, (d) => rubble(d, 0, 0, 60)); drawHero(ctx, o.cls, w * 0.4, g + 2, h * 0.68, t);
  },
  win(ctx, w, h, t, o) { // regał zwycięstwa: gracz na gruzach Muru
    const reg = reg0(o), g = h * 0.92; back(ctx, reg, w, h, t, o);
    prop(ctx, w * 0.5, g + 4, h * 0.62, (d) => { d.cel(P([[-78, 0], [-58, -20], [-30, -30], [32, -30], [60, -18], [80, 0]]), tone(STONE, -0.16)); rubble(d, -48, -2, 40); rubble(d, 50, -2, 40); d.mark([[-20, -28], [-14, -14], [-24, -2]], tone(STONE, -0.5), 2.2).mark([[18, -28], [22, -12], [14, -2]], tone(STONE, -0.5), 2.2); });
    prop(ctx, w * 0.5 + h * 0.26, g - h * 0.16, h * 0.56, (d, c) => PROPS.flag(d, c, t, { col: o.accent }));
    const j = Math.abs(Math.sin(t * 3.2)) * h * 0.03; drawHero(ctx, o.cls, w * 0.5 - h * 0.08, g - h * 0.17 - j, h * 0.56, t, { win: true, noShadow: true });
    for (let i = 0; i < 14; i++) { const k = (t * (0.16 + hash(i) * 0.12) + hash(i + 40)) % 1, s = 7 + hash(i + 7) * 6, x = hash(i + 80) * w + Math.sin(t * 2 + i) * 8; ctx.save(); ctx.translate(x, k * h * 1.1 - 10); ctx.rotate(t * (hash(i) - 0.5) * 4 + i); ctx.globalAlpha = k > 0.8 ? (1 - k) / 0.2 : 1; ctx.fillStyle = cellColor({ c: 'rbgy'[i % 4] }); ctx.fillRect(-s / 2, -s / 2, s, s * 0.7); ctx.restore(); }
  },
  lose(ctx, w, h, t, o) { // porażka: Runołamacz na ziemi, zwycięzca w tle
    const g = h * 0.92; back(ctx, reg0(o), w, h, t, o); dim(ctx, w, h, 0.35);
    if (o.foe) drawSprite(ctx, o.foe, w * 0.7, h * 0.86, h * 0.68, t, 0, {});
    const x = w * 0.3; shadow(ctx, x, g, h * 0.3); ctx.save(); ctx.translate(x + h * 0.2, g - h * 0.05); ctx.rotate(-Math.PI / 2 + 0.06); drawHero(ctx, o.cls, 0, 0, h * 0.5, t * 0.4, { sleep: true, noShadow: true }); ctx.restore();
    for (let i = 0; i < 3; i++) { const a = t * 2.4 + i * 2.1, px = x - h * 0.17 + Math.cos(a) * h * 0.11, py = g - h * 0.27 + Math.sin(a) * h * 0.03; drawUI(ctx, 'star', px, py, h * 0.075); }
  },
  fallen(ctx, w, h, t, o) { // strażnik pokonany
    const g = h * 0.92; back(ctx, reg0(o), w, h, t, o);
    ctx.save(); ctx.translate(w * 0.64, g); ctx.rotate(0.24); drawSprite(ctx, o.boss, 0, h * 0.1, h * 0.86, 0.6, 0, { calm: true }); ctx.restore();
    ctx.save(); ctx.globalAlpha = 0.5; ctx.translate(w * 0.64, g); ctx.rotate(0.24); drawSprite(ctx, o.boss, 0, h * 0.1, h * 0.86, 0.6, 0, { calm: true, mono: '#3a4448' }); ctx.restore();
    prop(ctx, w * 0.64, g + 4, h * 0.6, (d) => { rubble(d, -34, 0, 60); rubble(d, 36, 0, 60); });
    const j = Math.abs(Math.sin(t * 3.2)) * h * 0.03; drawHero(ctx, o.cls, w * 0.24, g + 2 - j, h * 0.6, t, { win: true });
  },
};
export const EVENT_SCENE = (id, def) => (SCENES[def?.scene] ? def.scene : SCENES[id] ? id : 'mistrz');

// ---------- mapa regionu: droga wzdłuż Muru ----------
// Punkty postojów: kolumna = piętro, rząd = drzwi. Strażnik stoi na końcu drogi. Te same punkty bierze HTML (przyciski).
export function roadPoints(floors, w, h) {
  const n = floors.length, x0 = Math.max(74, w * 0.2), x1 = w - Math.max(60, h * 0.36), Y = { 1: [0.72], 2: [0.56, 0.86], 3: [0.56, 0.86, 0.26] };
  return floors.map((row, k) => { const main = row.filter((d) => d.type !== 'secret').length, x = x0 + (x1 - x0) * (k / (n - 1)); return row.map((d, i) => (d.type === 'boss' ? { x, y: h * 0.72 } : d.type === 'secret' ? { x, y: h * Y[3][2] } : { x: x + (main > 1 ? (i ? 5 : -5) : 0), y: h * Y[main][i] })); });
}
const NODE_ICON = { fight: 'fight', elite: 'elite', event: 'event', shop: 'shop', rest: 'rest', vault: 'vault', secret: 'secret', gap: 'gap' };
function node(ctx, x, y, r, o) {
  const p = [[-r, -r * 0.5], [-r * 0.5, -r], [r * 0.5, -r], [r, -r * 0.5], [r, r * 0.5], [r * 0.5, r], [-r * 0.5, r], [-r, r * 0.5]];
  const path = (k, dy) => { ctx.beginPath(); p.forEach(([a, b], i) => (i ? ctx.lineTo(x + a * k, y + b * k + dy) : ctx.moveTo(x + a * k, y + b * k + dy))); ctx.closePath(); };
  path(1.12, 2); ctx.fillStyle = '#0a1418'; ctx.fill(); path(1, 0); ctx.fillStyle = o.edge; ctx.fill(); path(0.84, 0); ctx.fillStyle = o.fill; ctx.fill();
}
const x0Hero = (w) => Math.max(27, w * 0.075); // przed pierwszym postojem bohater stoi w kadrze
export function drawRoad(ctx, w, h, t, o) {
  const { floors, lf, chosen, open, region, boss, cls } = o, pts = roadPoints(floors, w, h), n = floors.length, sky = h * 0.6;
  drawArena3(ctx, region, 0, 0, w, sky, t, { cx: w * 0.5, dpr: o.dpr || 1 });
  ctx.fillStyle = GROUND[region]; ctx.fillRect(0, sky * 0.8 + 2, w, h - sky * 0.8);
  ctx.fillStyle = tone(GROUND[region], 0.07); for (let i = 0; i < 26; i++) { const x = hash(i + region.length * 7) * w, y = sky * 0.86 + hash(i * 3 + 1) * (h - sky * 0.86), s = 8 + hash(i * 5) * 16; ctx.beginPath(); ctx.ellipse(x, y, s, s * 0.26, 0, 0, 7); ctx.fill(); }
  // drogi: przebyta złotem, następna jasno, reszta ledwo widoczna
  const seg = (a, b, col, lw, dash) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.setLineDash(dash || []); ctx.lineCap = dash ? 'butt' : 'round'; ctx.beginPath(); ctx.moveTo(a.x, a.y); const m = (a.x + b.x) / 2; ctx.bezierCurveTo(m, a.y, m, b.y, b.x, b.y); ctx.stroke(); ctx.setLineDash([]); };
  const start = { x: -10, y: h * 0.74 };
  for (let k = 0; k < n; k++) {
    const from = k ? pts[k - 1].map((p, i) => ({ p, i, d: floors[k - 1][i] })) : [{ p: start, i: 0, d: {} }];
    pts[k].forEach((b, j) => from.forEach(({ p, i, d }) => {
      const sec = floors[k][j].type === 'secret', fromSec = d.type === 'secret';
      if (sec && d.type !== 'elite') return; // tajne przejście prowadzi tylko od elity
      if (sec && k > lf && !open) { seg(p, b, 'rgba(200,220,230,.12)', 2, [3, 5]); return; }
      const took = (k === 0 || chosen[k - 1] === i) && chosen[k] === j, next = k === lf && (k === 0 || chosen[k - 1] === i) && (!sec || open);
      if (k < lf && !took) return; if (fromSec && !next && !took && k > lf) return; if (fromSec && !took && !next) return;
      if (took) { seg(p, b, '#0a1418', 7); seg(p, b, '#ffcf4d', 3.5); } else if (next) { seg(p, b, '#0a1418', 7); seg(p, b, '#f3e6c8', 3, [7, 5]); } else seg(p, b, 'rgba(230,220,195,.22)', 2.5, [5, 6]);
    }));
  }
  // strażnik na końcu
  const bp = pts[n - 1][0], bs = Math.min(h * 0.62, w * 0.27); shadow(ctx, bp.x + 4, h * 0.93, bs * 0.4); drawSprite(ctx, boss, bp.x + 4, h * 0.93, bs, t, 0, { calm: lf < n - 1 });
  // postoje
  floors.forEach((row, k) => row.forEach((d, i) => {
    if (d.type === 'boss') return; const p = pts[k][i], now = k === lf, took = chosen[k] === i, past = k < lf, sec = d.type === 'secret', shut = sec && !open;
    if (past && !took) { ctx.globalAlpha = 0.35; node(ctx, p.x, p.y, 8, { edge: '#3f5a62', fill: '#17272e' }); ctx.globalAlpha = 1; return; }
    const r = now ? 19 + (shut ? -3 : Math.sin(t * 3.4) * 1.1) : past ? 14 : 14;
    node(ctx, p.x, p.y, r, now && !shut ? { edge: '#ffcf4d', fill: '#2b3a34' } : took ? { edge: '#ffcf4d', fill: '#3a2f17' } : { edge: '#587078', fill: '#17272e' });
    ctx.globalAlpha = now && !shut ? 1 : took ? 0.9 : shut ? 0.45 : 0.75; drawUI(ctx, shut ? 'lock' : NODE_ICON[d.type] || 'event', p.x, p.y, r * 1.3); ctx.globalAlpha = 1;
  }));
  // gracz tam, gdzie stoi
  const at = lf > 0 && chosen[lf - 1] != null ? pts[lf - 1][chosen[lf - 1]] : { x: x0Hero(w), y: h * 0.74 };
  drawHero(ctx, cls, at.x, at.y + (lf ? -10 : 8), h * 0.34, t);
}
