// Oprawa 3.0 „Rzeźbione Runy” (MISSION 7.0) — zasady w docs/ART_DIRECTION.md.
// Cieniowanie cel (baza + sierp cienia + blik), światło z lewej góry, jeden kolor i grubość konturu.
// Układ lokalny jak w 2.0: x od −50 do 50, y od −100 (góra) do 0 (ziemia); skala = size / 100.
// Poprzednia oprawa zostaje w js/enemyart.js (przełącznik „Oprawa graficzna”).

export const OUT = '#14232a';
export const EYE = { regular: '#ffd36b', elite: '#ff7ad9' };

// ---------- kolor ----------
const hex2 = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const cache = new Map();
// f > 0 rozjaśnia, f < 0 przyciemnia; cień lekko w stronę chłodnego otoczenia (nie do czerni).
export function tone(h, f) {
  const k = h + f; if (cache.has(k)) return cache.get(k);
  const [r, g, b] = hex2(h);
  const out = f >= 0 ? toHex(r + (255 - r) * f, g + (255 - g) * f, b + (255 - b) * f)
    : toHex(r * (1 + f) + 18 * -f, g * (1 + f) + 14 * -f, b * (1 + f) + 34 * -f);
  cache.set(k, out); return out;
}

// ---------- ścieżki ----------
export const E = (x, y, rx, ry, rot = 0) => (c) => { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2); };
export const P = (pts) => (c) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
// gładki zamknięty kształt przez punkty (krzywe przez środki boków)
export const S = (pts) => (c) => {
  const n = pts.length, m = (i) => { const a = pts[i % n], b = pts[(i + 1) % n]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  c.beginPath(); const s = m(n - 1); c.moveTo(s[0], s[1]);
  for (let i = 0; i < n; i++) { const q = m(i); c.quadraticCurveTo(pts[i][0], pts[i][1], q[0], q[1]); }
  c.closePath();
};
export const R = (x, y, w, h, r) => (c) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); };

// Poza walki (2.3): p od −1 do 1. w = zamach (wróg zaraz uderzy), a = cios. Bez pozy rysunek jest dokładnie taki jak wcześniej.
export const pose = (o) => { const p = o?.p || 0; return { w: Math.max(0, -p), a: Math.max(0, p) }; };
export const mix = (a, b, k) => a + (b - a) * k;

export function kit(ctx, mono, hurt = 0) {
  let eyes = 0;
  const d = {
    mono,
    // Bryła: cień (sierp prawy-dół), baza, blik w obrysie, opcjonalna obwódka światła (strażnicy), kontur.
    cel(path, base, o = {}) {
      const lw = o.lw ?? 3.2;
      if (mono) { path(ctx); ctx.fillStyle = mono; ctx.fill(); return d; }
      ctx.save(); path(ctx); ctx.clip();
      if (o.rim) { path(ctx); ctx.fillStyle = o.rim; ctx.fill(); ctx.translate(-2.4, 0); }
      path(ctx); ctx.fillStyle = tone(base, o.sh ?? -0.32); ctx.fill();
      const off = o.off ?? 3.4; ctx.translate(-off, -off * 0.9);
      path(ctx); ctx.fillStyle = base; ctx.fill();
      if (o.hl) { ctx.translate(off, off * 0.9); o.hl(ctx); ctx.fillStyle = tone(base, o.hlf ?? 0.24); ctx.fill(); }
      ctx.restore();
      if (lw > 0) { path(ctx); ctx.strokeStyle = OUT; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }
      return d;
    },
    flat(path, col, lw = 0) { path(ctx); ctx.fillStyle = mono || col; ctx.fill(); if (lw) { ctx.strokeStyle = OUT; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); } return d; },
    // linia z konturem (ogon, kończyny, trzonek)
    limb(pts, col, w, smooth = true) {
      const path = () => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
        if (smooth && pts.length > 2) { for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my); } const l = pts[pts.length - 1]; ctx.lineTo(l[0], l[1]); }
        else pts.slice(1).forEach(([x, y]) => ctx.lineTo(x, y)); };
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      path(); ctx.strokeStyle = mono || OUT; ctx.lineWidth = w + 6.4; ctx.stroke();
      path(); ctx.strokeStyle = mono || col; ctx.lineWidth = w; ctx.stroke();
      if (!mono && w >= 5) { ctx.save(); ctx.translate(-w * 0.18, -w * 0.18); path(); ctx.strokeStyle = tone(col, 0.2); ctx.lineWidth = w * 0.3; ctx.stroke(); ctx.restore(); }
      return d;
    },
    // detal wewnętrzny (pęknięcie, szew): ciemna kreska bez konturu
    mark(pts, col = OUT, w = 2) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.strokeStyle = mono || col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); return d; },
    // oko: ciemny oczodół, tęczówka w kolorze rangi, odblask; open 0..1 (mrugnięcie)
    eye(x, y, r, col, open = 1, look = 0.25) {
      if (hurt > 0.35 && r > 2.4) { // trafiony: zaciśnięte oczy „> <”
        const s = eyes++ % 2 ? -1 : 1, q = [[x - s * r * 0.9, y - r * 0.8], [x + s * r * 0.7, y], [x - s * r * 0.9, y + r * 0.8]];
        return d.mark(q, OUT, r * 1.05).mark(q, mono || col, r * 0.42);
      }
      if (open < 0.15) return d.mark([[x - r, y], [x + r, y]], OUT, r * 0.55);
      E(x, y, r * 1.18, r * 1.18 * open)(ctx); ctx.fillStyle = mono || OUT; ctx.fill();
      E(x + r * look, y, r * 0.82, r * 0.82 * open)(ctx); ctx.fillStyle = mono || col; ctx.fill();
      if (!mono) { E(x + r * look - r * 0.32, y - r * 0.3 * open, r * 0.28, r * 0.28 * open)(ctx); ctx.fillStyle = '#ffffffd9'; ctx.fill(); }
      return d;
    },
  };
  return d;
}

export const blink = (t, seed) => { const k = (t + seed) % 3.7; return k > 3.55 ? Math.abs(k - 3.625) / 0.075 : 1; };

// ---------- wrogowie ----------
const STONE = '#a39684', SLATE = '#7f8a99', BONE = '#e6dcc6', WOOD = '#8a5a3c', RUST = '#b8683c', PLUM = '#5e4372', FROST = '#cfeef5';

export const ART3 = {
  // Kamienny Szczur: krępy łupkowy gryzoń z kamiennymi płytami na grzbiecie. Pyszczek w stronę planszy.
  szczur(d, ctx, t, o) {
    const { w, a } = pose(o), m = w * 0.55 + a, br = Math.sin(t * 2.4) * 1.2, sniff = Math.sin(t * 9) * (Math.sin(t * 0.8) > 0.3 ? 1 : 0), tw = Math.sin(t * 2.2) * 6 - w * 9;
    d.limb([[-30, -16], [-46, -20 + tw * 0.3], [-52, -36 + tw], [-44, -46 + tw]], '#9aa3ad', 5);
    d.cel(E(-14, -5, 8, 5), tone(SLATE, -0.15)); d.cel(E(14 + a * 8, -5 - w * 7, 8, 5, -w * 0.4), tone(SLATE, -0.15));
    d.cel(S([[-38, -14], [-34, -40 - br], [-6, -50 - br], [22, -42 - br], [30, -16], [8, -6], [-24, -6]]), SLATE, { hl: E(-14, -40, 14, 6, -0.2) });
    // kamienne płyty grzbietu
    d.cel(P([[-26, -40 - br], [-14, -50 - br], [-2, -46 - br], [-12, -36 - br]]), STONE, { lw: 2.4, off: 2 });
    d.cel(P([[-6, -46 - br], [8, -50 - br], [16, -40 - br], [2, -36 - br]]), STONE, { lw: 2.4, off: 2 });
    // głowa: w zamachu cofnięta z rozwartym pyskiem, w ciosie kłapie do przodu
    ctx.save(); ctx.translate(12 + a * 9 - w * 5, -38 - w * 4 + a * 3); ctx.rotate(0.12 * a - 0.24 * w); ctx.translate(-12, 38);
    d.cel(E(17, -50 - br, 9, 10), SLATE); d.flat(E(17, -50 - br, 4.5, 5.5), '#c99a9a');
    if (m > 0.02) { d.cel(S([[12, -30 - br], [38, -27 - br + m * 8], [33, -19 - br + m * 9], [12, -21 - br]]), tone(SLATE, -0.1), { lw: 2.6, off: 1.2 }); d.flat(P([[16, -30 - br], [41, -29 - br], [36, -24 - br + m * 7], [16, -23 - br]]), OUT); }
    d.cel(S([[6, -40 - br], [14, -52 - br], [30, -46 - br], [44 + sniff, -32 - br], [34, -24 - br], [12, -26 - br]]), tone(SLATE, 0.08), { hl: E(18, -46 - br, 8, 4) });
    d.flat(E(44 + sniff, -32 - br, 3.6, 3), '#c98b8b', 2);
    d.eye(26, -38 - br, 3.8, EYE.regular, blink(t, 0.3), 0.3);
    if (m > 0.02) d.cel(P([[34, -27 - br], [37, -20 - br], [40, -28 - br]]), BONE, { lw: 1.4, off: 0.5 });
    d.mark([[42, -28 - br], [50, -26 - br]], OUT, 1.6).mark([[42, -30 - br], [50, -33 - br]], OUT, 1.6);
    ctx.restore();
    d.mark([[-20, -26], [-12, -20], [-14, -12]], tone(SLATE, -0.45), 2);
  },

  // Skrzat Gruzownik: mały, w kapturze, dźwiga worek gruzu i zamachuje się kamieniem.
  skrzat(d, ctx, t, o) {
    const { w, a } = pose(o), b = Math.abs(Math.sin(t * 3)) * 2.4, sw = Math.sin(t * 3) * 0.25, SK = '#a7a982';
    d.cel(S([[-40, -30 - b], [-44, -60 - b], [-24, -70 - b], [-8, -56 - b], [-12, -28 - b]]), WOOD, { hl: E(-32, -60 - b, 7, 4) });
    d.mark([[-36, -48 - b], [-26, -44 - b]], tone(WOOD, -0.4), 2);
    d.cel(E(-32, -70 - b, 6, 5), STONE, { lw: 2.4, off: 1.6 }).cel(E(-22, -72 - b, 5, 4), tone(STONE, -0.1), { lw: 2.4, off: 1.4 });
    d.cel(R(-12, -14, 9, 14, 3), tone(WOOD, -0.3)).cel(R(4, -14, 9, 14, 3), tone(WOOD, -0.3));
    d.cel(S([[-16, -42 - b], [16, -42 - b], [18, -12], [-18, -12]]), '#5b6b80', { hl: R(-14, -40 - b, 10, 4, 2) });
    d.mark([[-17, -22], [17, -22]], tone(WOOD, -0.45), 2.4);
    ctx.save(); ctx.translate(16, -40 - b); ctx.rotate(-0.6 + sw * (1 - w - a) + w * 0.5 + a * 1.75); if (w) ctx.scale(1 + w * 0.12, 1 + w * 0.12);
    d.limb([[0, 0], [10, -14], [14, -26]], SK, 6); d.cel(E(15, -32, 8, 7), STONE, { hl: E(12, -35, 3, 2) });
    ctx.restore();
    // głowa w kapturze, długie uszy
    d.cel(P([[-30, -62 - b], [-14, -60 - b], [-14, -54 - b]]), SK, { lw: 2.4, off: 1.4 }).cel(P([[30, -62 - b], [14, -60 - b], [14, -54 - b]]), SK, { lw: 2.4, off: 1.4 });
    d.cel(E(0, -58 - b, 15, 14), SK, { hl: E(-5, -64 - b, 6, 3) });
    d.cel(S([[-18, -56 - b], [-16, -78 - b], [0, -84 - b], [16, -78 - b], [18, -56 - b], [0, -68 - b]]), tone(WOOD, -0.12), { hl: E(-6, -76 - b, 6, 2.5) });
    d.eye(-6, -56 - b, 3.6, EYE.regular, blink(t, 1.1)).eye(7, -56 - b, 3.6, EYE.regular, blink(t, 1.1));
    if (w + a > 0.3) d.flat(E(0, -47 - b, 4.5 + a * 1.5, 2 + (w + a) * 2), OUT); else d.mark([[-4, -48 - b], [0, -46 - b], [5, -48 - b]], OUT, 1.8);
  },

  // Kolczasty Pająk: śliwkowy odwłok z kościanymi kolcami, skupisko oczu.
  pajak(d, ctx, t, o) {
    const { w, a } = pose(o), b = Math.sin(t * 5) * 1.4 + w * 6 - a * 3;
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const ph = Math.sin(t * 6 + i * 1.3 + (s > 0 ? 0.7 : 0)) * 3, x0 = s * (6 + i * 3), y0 = -30 - b;
      const up = i > 1 ? w * (i - 1) * 13 : 0, st = i > 1 ? a * (i - 1) * 6 : 0; // przednie nogi: w zamachu w górze, w ciosie wbijają się bliżej
      d.limb([[x0, y0], [s * (20 + i * 8 - st * 0.6), -48 - i * 2 + ph - up * 0.9 + st], [s * (30 + i * 6 - st * 1.4), -2 - up * 1.7]], tone(PLUM, -0.25), 3.6, false);
    }
    d.cel(E(-14, -36 - b, 24, 19), PLUM, { hl: E(-22, -46 - b, 9, 4, -0.3) });
    for (let i = 0; i < 4; i++) { const x = -30 + i * 10; d.cel(P([[x - 4, -50 - b + i], [x, -64 - b + i * 2], [x + 4, -50 - b + i]]), BONE, { lw: 2.2, off: 1.2 }); }
    d.mark([[-26, -32 - b], [-4, -34 - b]], tone(PLUM, -0.45), 2).mark([[-24, -24 - b], [-6, -26 - b]], tone(PLUM, -0.45), 2);
    d.cel(E(14, -32 - b, 14, 12), tone(PLUM, 0.08), { hl: E(10, -38 - b, 5, 2.5) });
    d.eye(12, -35 - b, 3.6, EYE.regular, blink(t, 2)).eye(21, -34 - b, 3.2, EYE.regular, blink(t, 2)).eye(16, -27 - b, 2.2, EYE.regular, 1);
    const fg = (w + a) * 4; d.cel(P([[20, -22 - b], [24 + fg * 0.5, -14 - b + fg], [18, -18 - b]]), BONE, { lw: 1.8, off: 0.8 }).cel(P([[12, -22 - b], [10 - fg * 0.5, -14 - b + fg], [16, -18 - b]]), BONE, { lw: 1.8, off: 0.8 });
  },

  // Żywy Mur: zwarty kawał muru z ciosanych bloków na zaprawie; mech na koronie, twarz ze szczelin.
  mur(d, ctx, t, o) {
    const { w, a } = pose(o), sh = Math.sin(t * 1.6) * 0.8, M = '#8c9a5a', MOR = '#4a4038';
    ctx.save(); ctx.rotate(a * 0.05 - w * 0.05);
    const wall = P([[-40, -78], [-10, -79], [40, -77], [41, -40], [42, -2], [-42, -2], [-41, -44]]);
    d.cel(wall, MOR, { lw: 3.4, off: 0 });
    const rows = [[-2], [-28], [-54]];
    // bloki w wiązaniu muru; cienki kontur detalu, gruby kontur całej bryły
    rows.forEach(([y], r) => { const all = r === 0 ? [-41, -8, 20, 41] : r === 1 ? [-41, -16, 6, 20, 41] : [-41, -4, 20, 41]; for (let i = 0; i < all.length - 1; i++) { if (w + a > 0 && !r && i === 1) continue; const x = all[i] + 1.5, bw = all[i + 1] - all[i] - 3; d.cel(R(x + (r === 2 ? sh : 0), y - 24, bw, 22, 3), tone(STONE, ((i + r) % 3) * 0.05 - 0.05), { lw: 1.6, off: 2.4, hl: R(x + 3, y - 22, bw * 0.45, 3.5, 1.5) }); } });
    wall(ctx); ctx.strokeStyle = OUT; ctx.lineWidth = 3.4; ctx.stroke();
    d.cel(S([[-42, -76], [-30, -86], [-10, -82], [6, -88], [26, -82], [42, -76], [20, -72], [-20, -72]]), M, { lw: 2.6, off: 1.8 });
    // twarz: oczy w szczelinach górnego rzędu, paszcza = pęknięty środkowy blok
    d.flat(R(-30, -68, 16, 9, 3), OUT).flat(R(10, -68, 16, 9, 3), OUT);
    const bl = blink(t, 0.6); d.eye(-22, -63.5, 3.4, EYE.regular, bl, 0).eye(18, -63.5, 3.4, EYE.regular, bl, 0);
    const o2 = (w + a) * 5; d.flat(P([[-14, -46], [14, -46], [12, -36 + o2], [6, -40 + o2], [0, -34 + o2], [-6, -40 + o2], [-12, -36 + o2]]), OUT);
    if (w + a > 0) { // cegła z dolnego rzędu: cofa się w głąb muru i wystrzeliwuje
      const q = 1 - w * 0.2 + a * 0.55; d.flat(R(-7, -27, 26, 23, 3), OUT);
      ctx.save(); ctx.translate(6, -15 + a * 5); ctx.scale(q, q); d.cel(R(-12.5, -11, 25, 22, 3), tone(STONE, a * 0.08 - w * 0.18), { lw: 1.6 + a * 1.2, off: 2.4, hl: R(-9.5, -9, 11, 3.5, 1.5) }); ctx.restore();
    }
    ctx.restore();
  },

  // Łupkowy Nietoperz: łupkowe ciało, śliwkowe błony skrzydeł, kościane pazury.
  nietoperz(d, ctx, t, o) {
    const { w, a } = pose(o), f = mix(mix(Math.sin(t * 8), 1.5 + Math.sin(t * 11) * 0.16, w), -1.7, a), y = -56 + Math.sin(t * 2.6) * 4 - w * 3 + a * 12;
    for (const s of [-1, 1]) {
      const tip = y - 20 - f * 12;
      d.cel(P([[s * 8, y - 8], [s * 30, tip], [s * 50, tip + 6], [s * 44, y + 6], [s * 34, y], [s * 26, y + 10], [s * 16, y + 4]]), tone(PLUM, -0.1), { lw: 2.8, off: 2.2 });
      d.mark([[s * 10, y - 6], [s * 30, tip], [s * 34, y]], tone(PLUM, -0.45), 1.8);
    }
    d.cel(E(0, y, 15, 17), SLATE, { hl: E(-5, y - 7, 6, 3) });
    d.cel(P([[-12, y - 12], [-10, y - 28], [-3, y - 15]]), SLATE, { lw: 2.4, off: 1.2 }).cel(P([[12, y - 12], [10, y - 28], [3, y - 15]]), SLATE, { lw: 2.4, off: 1.2 });
    d.eye(-6, y - 4, 3.6, EYE.regular, blink(t, 0.9), 0).eye(6, y - 4, 3.6, EYE.regular, blink(t, 0.9), 0);
    if (w + a > 0.1) d.flat(E(0, y + 6, 5.5, 1.5 + (w + a) * 4), OUT);
    d.cel(P([[-4, y + 5], [-2, y + 10], [0, y + 5]]), BONE, { lw: 1.4, off: 0.6 }).cel(P([[4, y + 5], [2, y + 10], [0, y + 5]]), BONE, { lw: 1.4, off: 0.6 });
    d.limb([[-5, y + 16], [-6, y + 22]], tone(SLATE, -0.3), 2.4).limb([[5, y + 16], [6, y + 22]], tone(SLATE, -0.3), 2.4);
  },

  // Ognista Salamandra (późne Podgrodzie): rdzawy jaszczur z żarzącym się grzbietem.
  salamandra(d, ctx, t, o) {
    const { w: wi, a } = pose(o), m = wi * 0.6 + a, w = Math.sin(t * 3) * 4 - wi * 6, glow = d.mono || `rgba(255,${170 + 40 * Math.sin(t * 5)},80,1)`;
    d.limb([[-22, -22], [-40, -20 + w * 0.4], [-50, -32 + w], [-44, -42 + w]], RUST, 7);
    d.cel(E(-14, -6, 7, 6), tone(RUST, -0.2)).cel(E(14, -6, 7, 6), tone(RUST, -0.2));
    d.cel(S([[-28, -22], [-18, -38], [10, -40], [26, -28], [16, -14], [-20, -12]]), RUST, { hl: E(-8, -34, 12, 3.5, -0.1) });
    for (let i = 0; i < 5; i++) { const x = -20 + i * 8; d.cel(P([[x - 4, -36 - (i === 2 ? 2 : 0)], [x, -48 - Math.sin(t * 6 + i) * 2 - wi * 7], [x + 4, -36]]), '#ffb057', { lw: 2, off: 1 }); }
    ctx.save(); ctx.translate(14 + a * 5 - wi * 3, -30); ctx.rotate(a * 0.14 - wi * 0.34); ctx.translate(-14, 30);
    if (m > 0.02) { // rozwarty pysk, a w ciosie płomień w stronę planszy
      d.cel(S([[14, -26], [40, -25 + m * 6], [36, -17 + m * 8], [14, -18]]), tone(RUST, -0.12), { lw: 2.6, off: 1.2 }); d.flat(P([[18, -27], [44, -28], [37, -22 + m * 6], [18, -21]]), OUT);
      if (a > 0.12) { d.flat(S([[38, -26], [50 + a * 6, -24], [54 + a * 8, -8 + a * 6], [44, 2 + a * 4], [40, -8]]), d.mono || '#ff8a3a', 2); d.flat(S([[41, -23], [49, -20], [51, -8 + a * 4], [45, -4]]), d.mono || '#ffe08a'); }
    }
    d.cel(S([[14, -38], [36, -40], [48, -30], [38, -22], [16, -24]]), tone(RUST, 0.06), { hl: E(28, -37, 7, 2.5) });
    if (m <= 0.02) d.mark([[38, -26], [46, -28]], OUT, 1.8);
    d.eye(32, -33, 3.6, EYE.regular, blink(t, 1.7), 0.3);
    ctx.restore();
    if (!d.mono) for (let i = 0; i < 3; i++) { const k = (t * 0.6 + i / 3) % 1; ctx.globalAlpha = 1 - k; d.flat(E(-14 + i * 12, -52 - k * 30, 2.2, 2.2), glow); ctx.globalAlpha = 1; }
  },

  // Kruk Burzojad: ciemny granat z jasnym obrzeżem pióra (czytelny na ciemnym tle), kościany dziób.
  kruk(d, ctx, t, o) {
    const { w, a } = pose(o), m = (w + a) * 0.24, K = '#40506c', hop = Math.max(0, Math.sin(t * 2.2)) * 3, cock = Math.sin(t * 1.3) * 0.12;
    d.limb([[-4, -14], [-6, 0]], '#d9a640', 2.6, false).limb([[6, -14], [8, 0]], '#d9a640', 2.6, false);
    d.cel(P([[-22, -40 - hop], [-46 + a * 6, -22 - hop - w * 46], [-40 + w * 2, -16 - hop - w * 28], [-14, -26 - hop]]), tone(K, -0.2), { lw: 2.8 }); // skrzydło: w zamachu uniesione
    d.cel(S([[-26, -36 - hop], [-10, -62 - hop], [14, -58 - hop], [22, -36 - hop], [8, -14 - hop], [-16, -16 - hop]]), K, { hl: E(-6, -54 - hop, 10, 4, -0.3), hlf: 0.3 });
    d.mark([[-14, -40 - hop], [-2, -30 - hop], [8, -38 - hop]], tone(K, 0.35), 2);
    ctx.save(); ctx.translate(8 - w * 5 + a * 8, -62 - hop - w * 3 + a * 9); ctx.rotate(cock - w * 0.42 + a * 0.55);
    d.cel(E(0, 0, 14, 13), K, { hl: E(-5, -5, 5, 2.5), hlf: 0.3 });
    d.cel(P([[-6, -10], [-2, -22], [2, -12], [6, -20], [8, -9]]), tone(K, 0.15), { lw: 2.2, off: 1 });
    if (m > 0.02) for (const s of [1, -1]) { ctx.save(); ctx.translate(10, 1); ctx.rotate(s * m); d.cel(s > 0 ? P([[0, 0], [18, 1], [0, 5]]) : P([[0, -5], [22, 0], [0, 1]]), s > 0 ? tone(BONE, -0.12) : BONE, { lw: 2.4, off: 1.2 }); ctx.restore(); }
    else d.cel(P([[10, -4], [32, 1], [10, 6]]), BONE, { lw: 2.4, off: 1.4 });
    d.eye(4, -2, 3.6, EYE.regular, blink(t, 2.4), 0.3);
    ctx.restore();
  },

  // ---- elity: rozmiar 85–95, oczy magenta, znak elity (magentowy kamień runiczny) ----
  // Golem Strażnik: omszały monolit z runicznym rdzeniem i dużymi pięściami.
  golem(d, ctx, t, o) {
    const { w, a } = pose(o), br = Math.sin(t * 1.5) * 1.4, M = '#8c9a5a', core = d.mono || `rgba(255,122,217,${0.7 + 0.3 * Math.sin(t * 3)})`;
    d.cel(R(-26, -22, 18, 22, 4), tone(SLATE, -0.1)).cel(R(8, -22, 18, 22, 4), tone(SLATE, -0.1));
    d.cel(P([[-34, -82 - br], [34, -82 - br], [30, -20], [-30, -20]]), SLATE, { hl: P([[-30, -80 - br], [-6, -80 - br], [-10, -74 - br], [-28, -74 - br]]) });
    d.mark([[-30, -52], [-8, -50], [-4, -36]], tone(SLATE, -0.45), 2).mark([[30, -60], [12, -56]], tone(SLATE, -0.45), 2);
    d.cel(P([[0, -64 - br], [10, -50 - br], [0, -36 - br], [-10, -50 - br]]), tone(PLUM, -0.2), { lw: 2.6, off: 1.4 });
    d.flat(P([[0, -59 - br], [6, -50 - br], [0, -41 - br], [-6, -50 - br]]), core);
    d.cel(S([[-34, -82 - br], [-20, -90 - br], [0, -86 - br], [20, -92 - br], [34, -82 - br], [10, -78 - br], [-14, -78 - br]]), M, { lw: 2.6, off: 1.8 });
    // pięści: w zamachu nad barkami, w ciosie spadają przed nogi
    for (const s of [-1, 1]) { const fx = s * (44 - w * 5 - a * 17), fy = -30 - w * 54 + a * 15; d.limb([[s * 34, -74 - br], [s * (46 + w * 3), -54 - w * 20 + a * 8], [fx, fy - 6 + w * 10]], tone(SLATE, -0.05), 13); d.cel(R(fx - 12, fy - 10, 24, 20, 6), tone(SLATE, 0.04), { hl: R(fx - 9, fy - 8, 8, 4, 2) }); }
    d.flat(R(-20, -74 - br, 40, 10, 3), OUT);
    const bl = blink(t, 1.3); d.eye(-10, -69 - br, 3.4, EYE.elite, bl, 0).eye(10, -69 - br, 3.4, EYE.elite, bl, 0);
  },

  // Wiedźma Klątw: śliwkowe szaty, kapelusz z wgnieceniem, kostur z magentowym kamieniem.
  wiedzma(d, ctx, t, o) {
    const { w, a } = pose(o), fl = Math.sin(t * 2) * 2, SK = '#a7a982', gem = d.mono || `rgba(255,122,217,${0.75 + 0.25 * Math.sin(t * 4)})`;
    ctx.save(); ctx.translate(28 + a * 4, -46 - w * 11 + a * 4); ctx.rotate(a * 0.55 - w * 0.12); ctx.translate(-28, 46); // kostur: uniesiony, potem wymierzony
    d.limb([[30, -2 - w * 6 - a * 22], [28, -78]], WOOD, 4.5, false);
    d.cel(E(28, -84, 7 + w * 2 + a * 2, 7 + w * 2 + a * 2), tone(PLUM, -0.2), { lw: 2.4, off: 1 }); d.flat(E(28, -84, 4 + w * 2 + a * 2, 4 + w * 2 + a * 2), gem);
    ctx.restore();
    d.cel(S([[-28, 0], [-20, -30], [-12, -54 - fl * 0.3], [12, -54 - fl * 0.3], [20, -30], [28, 0], [10, -4], [0, 0], [-12, -4]]), PLUM, { hl: E(-12, -40, 5, 12, 0.2) });
    d.mark([[-6, -46], [-10, -8]], tone(PLUM, -0.4), 2).mark([[6, -46], [12, -10]], tone(PLUM, -0.4), 2);
    d.limb([[12, -46], [24, -40 - w * 9], [28 + a * 4, -46 - w * 11 + a * 4]], PLUM, 7);
    d.cel(E(28 + a * 4, -48 - w * 11 + a * 4, 5, 5), SK, { lw: 2.2, off: 1 });
    d.cel(E(0, -60 - fl, 12, 12), SK, { hl: E(-4, -65 - fl, 4, 2) });
    d.cel(P([[-12, -76 - fl], [-6, -86 - fl], [-6, -84 - fl], [10, -96 - fl], [6, -84 - fl], [12, -76 - fl]]), tone(PLUM, -0.25), { lw: 2.8, off: 2 });
    d.cel(E(0, -72 - fl, 24, 5), tone(PLUM, -0.25), { lw: 2.8, off: 1.4 });
    d.eye(-5, -60 - fl, 3.2, EYE.elite, blink(t, 0.4)).eye(5, -60 - fl, 3.2, EYE.elite, blink(t, 0.4));
    d.cel(P([[-1, -56 - fl], [2, -50 - fl], [3, -56 - fl]]), SK, { lw: 1.6, off: 0.6 });
  },

  // Pożeracz Barw: okrągła paszcza; w zębach odłamki run (kolor = mechanika: zjada dominujący kolor).
  pozeracz(d, ctx, t, o) {
    const { w, a } = pose(o), ch = (Math.sin(t * 3) + 1) / 2, sq = 1 + Math.sin(t * 3) * 0.03 - w * 0.05 + a * 0.08, P2 = tone(PLUM, -0.15);
    ctx.save(); ctx.scale(sq, 2 - sq);
    d.cel(R(-22, -12, 14, 12, 4), tone(P2, -0.2)).cel(R(8, -12, 14, 12, 4), tone(P2, -0.2));
    d.cel(E(0, -44, 38, 36), P2, { hl: E(-14, -66, 12, 6, -0.4) });
    const my = -36, mh = mix(mix(12 + ch * 7, 26 + ch * 2, w), 4.5, a); // w zamachu paszcza na oścież, w ciosie kłapie
    d.flat(E(0, my, 28, mh), OUT);
    if (!d.mono && mh > 9) { d.flat(R(-17, my - 6, 13, 13, 3), '#e85a5a', 2.4).flat(R(4, my - 4 + ch * 2, 12, 12, 3), '#4ea4f0', 2.4); }
    for (let i = -2; i <= 2; i++) { d.cel(P([[i * 9 - 4, my - mh + 1], [i * 9, my - mh + 8], [i * 9 + 4, my - mh + 1]]), BONE, { lw: 1.6, off: 0.6 }); d.cel(P([[i * 9 - 4, my + mh - 1], [i * 9, my + mh - 7], [i * 9 + 4, my + mh - 1]]), BONE, { lw: 1.6, off: 0.6 }); }
    d.eye(-12, -66, 5, EYE.elite, blink(t, 2.2)).eye(12, -66, 5, EYE.elite, blink(t, 2.2));
    d.mark([[-20, -75], [-6, -72 + (w + a) * 3]], OUT, 2.6).mark([[20, -75], [6, -72 + (w + a) * 3]], OUT, 2.6);
    ctx.restore();
  },

  // ---- Krypty ----
  // Szronowy Upiór: lodowa zjawa w postrzępionym płaszczu, bez nóg.
  duch(d, ctx, t, o) {
    const { w, a } = pose(o), y = Math.sin(t * 2) * 4 - w * 3 + a * 6, wv = Math.sin(t * 4) * 3;
    d.cel(S([[-26, -40 + y], [-20, -74 + y], [0, -84 + y], [20, -74 + y], [26, -40 + y], [22, -14 + wv], [12, -22], [4, -8 - wv], [-6, -20], [-14, -8 + wv], [-22, -18]]), FROST, { hl: E(-8, -72 + y, 8, 4, -0.3), sh: -0.25 });
    d.mark([[-10, -40 + y], [-14, -20]], tone(FROST, -0.35), 2).mark([[8, -42 + y], [12, -22]], tone(FROST, -0.35), 2);
    for (const s of [-1, 1]) d.limb([[s * 20, -56 + y], [s * (34 + w * 4 - a * 6), -48 + y + s * wv * 0.5 - w * 18 + a * 8], [s * (40 - a * 16), -54 + y - w * 30 + a * 28]], FROST, 6); // ręce: nad głową, potem przed siebie
    d.flat(E(-8, -62 + y, 6, 7.5), OUT).flat(E(8, -62 + y, 6, 7.5), OUT);
    const bl = blink(t, 1.6); d.eye(-8, -62 + y, 3, '#7be0ff', bl, 0).eye(8, -62 + y, 3, '#7be0ff', bl, 0);
    d.flat(E(0, -50 + y, 4 + (w + a) * 2, 3 + Math.max(0, wv) * 0.5 + (w + a) * 5), OUT);
    for (const [x, h] of [[-14, 8], [-4, 12], [6, 9], [14, 7]]) d.cel(P([[x - 3, -80 + y + (x * x) / 30], [x, -80 + y - h + (x * x) / 30], [x + 3, -80 + y + (x * x) / 30]]), '#ffffff', { lw: 2, off: 0.8 });
  },

  // Szronowiec (strażnik Krypt): wysoki lodowy władca z porożem z kryształu, płaszczem mgły i berłem.
  // Własna sylwetka (wąska, pionowa, rogi) — nie jest powiększonym Upiorem. Faza 2: poroże pęka, płaszcz w odłamkach.
  szronowiec(d, ctx, t, o) {
    const { w, a } = pose(o), br = Math.sin(t * 1.4) * 1.6, p2 = o.phase2, m = o.mono, rim = m ? null : '#7be0ff', IC = '#9fd6e6', DK = '#3c4f7a';
    const sx = 36 + w * 4 + a * 4, sy = -46 - w * 14 + a * 6; // dłoń z berłem
    // płaszcz (za postacią)
    d.cel(S([[-30, -70 - br], [-44, -30], [-40, 0], [-14, -6], [0, 0], [14, -6], [40, 0], [44, -30], [30, -70 - br]]), DK, { rim, hl: E(-30, -50, 4, 14, 0.2) });
    if (p2) for (const [x, y] of [[-34, -16], [-20, -8], [30, -14]]) d.cel(P([[x - 4, y], [x, y - 12], [x + 4, y]]), IC, { lw: 2, off: 1 });
    // berło
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(a * 0.62 + w * 0.16); ctx.translate(-36, 46);
    d.limb([[38, -2 - w * 8], [36, -80]], tone(SLATE, 0.1), 4.5, false);
    const cr = 1 + w * 0.3 + a * 0.2; d.cel(P([[36, -86 - 12 * cr], [36 + 8 * cr, -84], [36, -84 + 8 * cr], [36 - 8 * cr, -84]]), IC, { rim, lw: 2.6, off: 1.4 });
    ctx.restore();
    // tułów: zbroja z lodowych płyt
    d.cel(P([[-22, -72 - br], [22, -72 - br], [16, -24], [-16, -24]]), IC, { rim, hl: P([[-20, -70 - br], [-4, -70 - br], [-6, -60 - br], [-18, -60 - br]]) });
    d.mark([[-14, -56 - br], [0, -46], [14, -56 - br]], tone(IC, -0.4), 2).mark([[0, -46], [0, -26]], tone(IC, -0.4), 2);
    for (const s of [-1, 1]) d.cel(P([[s * 14, -76 - br], [s * 36, -80 - br], [s * 40, -64 - br], [s * 22, -62 - br]]), FROST, { rim: s > 0 ? rim : null, lw: 3 });
    d.limb([[-30, -66 - br], [-36 - w * 8, -44 - w * 14], [-28 - w * 11, -30 - w * 46 + a * 4]], IC, 10); d.cel(E(-28 - w * 11, -28 - w * 50 + a * 4, 7, 7), FROST, { lw: 2.6, off: 1.4 });
    d.limb([[30, -66 - br], [36 + w * 2, -54 - w * 6 + a * 4], [sx, sy]], IC, 10); d.cel(E(sx, sy, 7, 7), FROST, { lw: 2.6, off: 1.4 });
    // głowa: wąska czaszka-hełm
    d.cel(S([[-11, -92 - br], [11, -92 - br], [12, -74 - br], [0, -68 - br], [-12, -74 - br]]), FROST, { rim, hl: E(-5, -88 - br, 4, 2.5) });
    d.flat(P([[-9, -84 - br], [-2, -82 - br], [-3, -78 - br], [-9, -79 - br]]), OUT).flat(P([[9, -84 - br], [2, -82 - br], [3, -78 - br], [9, -79 - br]]), OUT);
    const ob = blink(t, 2.8) * (1 - (o.hurt || 0)), ec = m || (p2 ? '#ffffff' : '#7be0ff');
    if (ob > 0.2) { d.flat(E(-5.5, -81 - br, 2.4, 2 * ob), ec); d.flat(E(5.5, -81 - br, 2.4, 2 * ob), ec); }
    // poroże z kryształu — znak rozpoznawczy sylwetki
    for (const s of [-1, 1]) {
      const crack = p2 && s > 0;
      d.limb([[s * 8, -90 - br], [s * 16, -96 - br], [s * 32, -98 - br]], FROST, 4, false);
      d.limb([[s * 16, -96 - br], [s * 17, -104 - br]], FROST, 3.4, false);
      if (!crack) d.limb([[s * 27, -98 - br], [s * 33, -105 - br]], FROST, 3.4, false);
      else d.limb([[s * 27, -98 - br], [s * 29, -101 - br]], FROST, 3.4, false);
    }
    if (p2) for (let i = 0; i < 3; i++) { // faza 2: krążące odłamki lodu
      const a = t * 1.6 + i * 2.09, x = Math.cos(a) * 44, y = -54 + Math.sin(a) * 12;
      d.cel(P([[x, y - 8], [x + 5, y], [x, y + 8], [x - 5, y]]), FROST, { rim, lw: 2.2, off: 1 });
    }
    if (p2 && !m) { ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 5); d.mark([[-4, -70 - br], [2, -56], [-2, -40]], '#ffffff', 2.4); ctx.globalAlpha = 1; }
  },

  // Pradawny Murarz (strażnik Podgrodzia): zgarbiony kamienny olbrzym-budowniczy o długich ramionach,
  // w skórzanym fartuchu, z młotem opartym o ziemię. Faza 2: młot uniesiony nad bark, w szczelinach żar.
  murarz(d, ctx, t, o) {
    const { w, a } = pose(o), br = Math.sin(t * 1.3) * 1.6, p2 = o.phase2, m = o.mono, mv = w + a > 0;
    const k = p2 ? 1 + w * 0.12 - a : w, hx = mix(54, 52, k) - a * 16, hy = mix(-36, -88 - br, k) - a * 3; // k: 0 = młot przy ziemi, 1 = nad barkiem
    const rim = m ? null : '#ff9a4a';
    const ember = m || `rgba(255,${p2 ? 150 : 120},60,${p2 ? 0.8 + 0.2 * Math.sin(t * 6) : 0.55})`;
    const G = '#8f8577';
    const head = (x, y) => { d.cel(R(x - 15, y - 10, 30, 20, 4), '#6f6a66', { rim, hl: R(x - 12, y - 8, 10, 5, 2) }); d.flat(R(x - 15, y - 3, 30, 5, 1.5), m || (p2 ? '#ff8a3d' : '#c8a24a')); };
    if (!p2 && !mv) { d.limb([[54, -40], [52, -16]], WOOD, 5.5, false); head(52, -10); } // faza 1: obuch oparty o ziemię
    // nogi: krótkie, krępe
    d.cel(S([[-30, -26], [-10, -26], [-8, 0], [-32, 0]]), tone(G, -0.1), { rim });
    d.cel(S([[10, -26], [30, -26], [32, 0], [8, 0]]), tone(G, -0.1), { rim });
    // tułów: przygarbiony głaz, ciosany w kilka dużych bloków
    const torso = S([[-46, -70 - br], [-30, -92 - br], [30, -92 - br], [46, -70 - br], [36, -26], [-36, -26]]);
    d.cel(torso, G, { rim, hl: E(-20, -78 - br, 18, 7, -0.25) });
    ctx.save(); torso(ctx); ctx.clip();
    const sc = tone(G, -0.42);
    d.mark([[-40, -60 - br * 0.6], [-6, -58], [2, -44], [40, -46]], sc, 2).mark([[-6, -58], [-4, -90]], sc, 2).mark([[18, -46], [20, -84 - br]], sc, 2);
    d.mark([[-14, -86 - br], [-10, -70], [-18, -60]], ember, p2 ? 3.2 : 2).mark([[26, -80 - br], [30, -64], [24, -50]], ember, p2 ? 3.2 : 2);
    if (p2) d.mark([[-30, -48], [-16, -40], [-4, -46], [10, -36]], ember, 3.2);
    ctx.restore();
    // fartuch budowniczego z kieszenią i kielnią
    d.cel(P([[-22, -50], [22, -50], [26, -18], [-26, -18]]), WOOD, { lw: 2.6, off: 2.4, hl: R(-20, -49, 14, 4, 2) });
    d.flat(R(-12, -40, 13, 10, 2), tone(WOOD, -0.25), 2);
    d.cel(P([[4, -44], [12, -44], [10, -36], [6, -36]]), '#c9ccd1', { lw: 1.8, off: 1 });
    d.mark([[-26, -50], [-30, -60 - br]], tone(WOOD, -0.3), 2.4).mark([[26, -50], [30, -60 - br]], tone(WOOD, -0.3), 2.4);
    // lewe ramię: długie, pięść niemal przy ziemi
    const ly = w * 10 - a * 4; d.limb([[-40, -78 - br], [-54, -54 - ly * 0.4], [-50 + a * 8, -30 - ly]], G, 15);
    d.cel(E(-50 + a * 8, -20 - ly, 12, 11), tone(G, -0.04), { rim: null, hl: E(-54 + a * 8, -25 - ly, 4, 3) });
    d.mark([[-56 + a * 8, -20 - ly], [-46 + a * 8, -20 - ly]], tone(G, -0.42), 1.6);
    // prawe ramię: trzyma młot (faza 1: w dół, faza 2: nad barkiem)
    if (!p2 && !mv) { d.limb([[40, -78 - br], [54, -56], [54, -40]], G, 15); d.cel(E(54, -36, 10, 9), tone(G, -0.04), { rim }); }
    // naramienniki: ciosane bloki — szeroki „murowy” bark to znak rozpoznawczy sylwetki
    for (const s of [-1, 1]) d.cel(P([[s * 22, -94 - br], [s * 50, -88 - br], [s * 52, -72 - br], [s * 30, -74 - br]]), tone(STONE, 0.04), { rim: s > 0 ? rim : null, lw: 3, hl: P([[s * 24, -92 - br], [s * 46, -87 - br], [s * 44, -84 - br], [s * 26, -88 - br]]) });
    if (mv) { // zamach i cios: trzonek skraca się, gdy młot leci na patrzącego
      const oy = mix(26, -18, k), big = 1 + Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, k)))) * 0.3 + a * 0.28;
      d.limb([[41, -77 - br], [mix(54, 58, k) - a * 3, mix(-56, -66, k)], [hx, hy]], G, 14.5);
      d.limb([[hx, hy], [hx - 2, hy + oy * 0.7]], WOOD, 5.5, false);
      ctx.save(); ctx.translate(hx - 2, hy + oy); ctx.scale(big, big); head(0, 0); ctx.restore();
      d.cel(E(hx, hy, 10, 9), tone(G, -0.04), { rim });
    } else if (p2) { // faza 2: młot wzniesiony do ciosu — zmienia sylwetkę
      d.limb([[42, -76 - br], [58, -66], [52, -86 - br]], G, 14);
      d.limb([[52, -84 - br], [50, -100 - br]], WOOD, 5.5, false); head(50, -106 - br);
      d.cel(E(52, -88 - br, 10, 9), tone(G, -0.04), { rim });
    }
    // głowa: nisko, wysunięta między barki; przyłbica ze świecącą szczeliną
    d.cel(S([[-14, -96 - br], [14, -96 - br], [16, -76 - br], [-16, -76 - br]]), tone(G, 0.05), { rim, hl: E(-6, -92 - br, 6, 2.5) });
    d.flat(R(-12, -89 - br, 24, 7, 3), OUT);
    const ob = blink(t, 3) * (1 - (o.hurt || 0)), ec = m || (p2 ? '#ffd36b' : '#ff8a3d');
    if (ob > 0.2) { d.flat(R(-9.5, -87.5 - br, 7, 4 * ob, 1.5), ec); d.flat(R(2.5, -87.5 - br, 7, 4 * ob, 1.5), ec); }
    // korona: blanki z kamienia na złotej opasce (faza 2: przekrzywiona)
    ctx.save(); ctx.translate(0, -96 - br); if (p2) ctx.rotate(-0.16);
    d.cel(P([[-14, 0], [-14, -9], [-8, -9], [-8, -5], [-3, -5], [-3, -10], [3, -10], [3, -5], [8, -5], [8, -9], [14, -9], [14, 0]]), '#d9a640', { lw: 2.4, off: 1.6 });
    ctx.restore();
  },
  // ---- 1.2 Kuźnie Żaru ----
  // Miechownik: żywy miech postawiony pionowo — dwie drewniane łopaty (przód i tył) ze skórzaną harmonijką między nimi,
  // uchwyty jako ramiona, żelazna dysza u dołu dmucha iskrami. Pompowanie = rozchylanie łopat.
  miech(d, ctx, t, o) {
    const { w, a } = pose(o), pump = mix(mix((Math.sin(t * 3.2) + 1) / 2, 1.3 + Math.sin(t * 6) * 0.08, w), -0.15, a), sp = 4 + pump * 9, LEA = '#94603f', IRON = '#5f6670';
    const spark = d.mono || '#ffb04a';
    d.cel(R(-22, -16, 14, 16, 4), tone(IRON, -0.1)).cel(R(8, -16, 14, 16, 4), tone(IRON, -0.1));
    // dysza i iskry
    d.cel(P([[10, -30], [40, -22], [40, -14], [10, -18]]), IRON, { lw: 2.4, off: 1.4, hl: R(12, -28, 18, 2.5, 1) });
    for (let i = 0; i < (a > 0.1 ? 7 : 3); i++) { const k = (t * 1.6 + i / 3) % 1, r0 = (3 + a * 3) * (1 - k) + 0.8; d.flat(E(44 + k * (12 + a * 8), -18 - k * 10 * (1 - a * 2.4) + (i % 3) * 3, r0, r0), a > 0.1 && i % 2 && !d.mono ? '#ffe08a' : spark); } // w ciosie dysza zieje iskrami w dół
    // skórzana harmonijka (szerokość zależy od pompowania)
    const blade = (dx) => S([[-34 + dx, -64], [-26 + dx, -92], [0 + dx, -100], [26 + dx, -92], [34 + dx, -64], [16 + dx, -30], [-16 + dx, -30]]);
    d.cel(S([[-36, -64], [-28, -94 - sp * 0.3], [0, -102 - sp * 0.3], [28, -94 - sp * 0.3], [36, -64], [18, -26], [-18, -26]]), LEA, { lw: 2.6, off: 2 });
    for (let i = 1; i <= 3; i++) d.mark([[-30 + i * 2, -64 + i * 2], [0, -96 + i * 4 - sp * 0.2], [30 - i * 2, -64 + i * 2]], tone(LEA, -0.38), 1.8);
    // przednia łopata (twarz), przesunięta w dół przy pompowaniu
    ctx.save(); ctx.translate(0, sp * 0.4);
    d.cel(blade(0), WOOD, { hl: E(-14, -84, 9, 5, -0.4) });
    d.mark([[-20, -58], [20, -58]], tone(WOOD, -0.42), 1.8).mark([[-26, -74], [26, -74]], tone(WOOD, -0.42), 1.8);
    for (const x of [-16, 16]) d.flat(E(x, -46, 2, 2), tone(IRON, 0.3));
    d.flat(R(-15, -92, 30, 11, 5), OUT);
    const bl = blink(t, 0.9); d.eye(-7, -86.5, 3.6, EYE.regular, bl, 0.2).eye(7, -86.5, 3.6, EYE.regular, bl, 0.2);
    d.flat(E(0, -66, 7, 4 + pump * 3), OUT);
    ctx.restore();
    // uchwyty-ramiona
    const hs = w * 8 - a * 3, hy = a * 18; // uchwyty rozchylają się i zamykają
    for (const s of [-1, 1]) { d.limb([[s * 32, -76], [s * (44 + hs * 0.6), -88 + hy * 0.5], [s * (40 + hs), -102 + hy]], WOOD, 6, false); d.cel(E(s * (40 + hs), -104 + hy, 5, 4), tone(WOOD, 0.1), { lw: 2, off: 0.8 }); }
  },

  // Odlewnik: chudy, wysoki, w skórzanym kapturze z goglami; dźwiga kadź z płynnym metalem na długim drągu.
  odlewnik(d, ctx, t, o) {
    const { w, a } = pose(o), sw = Math.sin(t * 1.8) * 0.06, br = Math.sin(t * 2) * 1.2, IRON = '#6b707a', HOOD = '#6e4a34';
    const molten = d.mono || `rgba(255,${140 + Math.round(Math.sin(t * 5) * 30)},60,1)`;
    d.limb([[-8, -34], [-12, -2]], tone(IRON, -0.2), 6, false).limb([[8, -34], [12, -2]], tone(IRON, -0.2), 6, false);
    d.cel(S([[-14, -70 - br], [14, -70 - br], [18, -30], [-18, -30]]), IRON, { hl: E(-8, -64 - br, 5, 3) });
    d.cel(P([[-15, -56], [15, -56], [19, -24], [-19, -24]]), WOOD, { lw: 2.6, off: 2 });
    d.mark([[-10, -44], [10, -44]], tone(WOOD, -0.4), 2);
    // drąg i kadź po prawej
    ctx.save(); ctx.translate(14, -60 - br - w * 4); ctx.rotate(0.35 + sw - w * 0.5 + a * 0.5);
    d.limb([[0, 0], [30, 10]], tone(WOOD, -0.1), 4, false);
    d.cel(S([[24, 6], [44, 6], [42, 26], [26, 26]]), tone(IRON, -0.1), { lw: 2.8, off: 1.6 });
    d.flat(E(34, 7, 10, 3), molten);
    ctx.restore();
    if (a > 0.12) { d.flat(S([[34, -26], [42, -26], [46, -14], [52 + a * 2, -2], [47, 5], [40, 1], [33, 5], [30, -3], [36, -14]]), molten, 2.2); d.flat(S([[37, -22], [40, -22], [42, -10], [45, -2], [38, -3]]), d.mono || '#ffe08a'); } // chlust metalu
    d.limb([[-14, -64 - br], [-24 - w * 4, -48 - w * 8], [-18 - w * 10, -36 - w * 26]], IRON, 7);
    d.limb([[14, -64 - br], [24, -58 - w * 8 + a * 4]], IRON, 7);
    // głowa w kapturze z goglami
    d.cel(S([[-14, -72 - br], [-12, -92 - br], [0, -98 - br], [12, -92 - br], [14, -72 - br], [0, -66 - br]]), HOOD, { hl: E(-5, -90 - br, 5, 2.5) });
    d.flat(E(0, -80 - br, 10, 8), OUT);
    for (const s of [-1, 1]) { d.cel(E(s * 5, -81 - br, 4.6, 4.6), '#c9a24a', { lw: 2, off: 0.8 }); d.eye(s * 5, -81 - br, 2.6, EYE.regular, blink(t, 2.1), 0); }
  },

  // Strażnik Pieca (elita): chodzący piec z cegły — łukowe palenisko z rusztem, komin zamiast głowy, ramiona z kamienia.
  piec(d, ctx, t, o) {
    const { w, a } = pose(o), br = Math.sin(t * 1.6) * 1.2, BR = '#9a4f37', fire = o.mono || `rgba(255,${120 + Math.round(Math.sin(t * 6) * 40)},50,1)`;
    d.cel(R(-28, -20, 20, 20, 4), tone(SLATE, -0.15)).cel(R(8, -20, 20, 20, 4), tone(SLATE, -0.15));
    const body = P([[-36, -80 - br], [36, -80 - br], [40, -18], [-40, -18]]);
    d.cel(body, BR, { hl: P([[-32, -78 - br], [-8, -78 - br], [-10, -72 - br], [-30, -72 - br]]) });
    ctx.save(); body(ctx); ctx.clip();
    for (let y = -70; y < -18; y += 10) d.mark([[-42, y - br * 0.5], [42, y - br * 0.5]], tone(BR, -0.4), 1.6);
    for (let y = -75; y < -18; y += 20) for (let x = -30; x < 40; x += 20) d.mark([[x, y - 5], [x, y + 5]], tone(BR, -0.4), 1.6);
    ctx.restore();
    // palenisko (łuk) z ogniem i rusztem
    const mouth = (c) => { c.beginPath(); c.moveTo(-20, -24); c.lineTo(-20, -44 - br); c.arc(0, -44 - br, 20, Math.PI, 0); c.lineTo(20, -24); c.closePath(); };
    d.flat(mouth, OUT, 3);
    if (!o.mono) { ctx.save(); mouth(ctx); ctx.clip(); d.flat(E(0, -26, 18, 16 + Math.sin(t * 5) * 3 + w * 14), fire); d.flat(E(0, -24, 10, 8 + w * 10), '#ffe08a'); ctx.restore(); }
    for (let x = -14; x <= 14; x += 7) d.mark([[x, -44 - br], [x, -24]], tone(SLATE, -0.3), 2.4);
    if (a > 0.12) { d.flat(S([[-15, -34], [15, -34], [12 + a * 4, -12], [5, 2 + a * 5], [0, -5], [-6, 3 + a * 5], [-12 - a * 4, -12]]), fire, 2.4); d.flat(S([[-8, -30], [8, -30], [6, -14], [0, -7], [-6, -14]]), o.mono || '#ffe08a'); } // jęzor ognia przez ruszt
    // komin-głowa z oczami
    d.cel(R(-14, -100 - br, 28, 22, 3), tone(BR, -0.08), { hl: R(-12, -99 - br, 10, 3, 1.5) });
    d.cel(R(-18, -104 - br, 36, 7, 2), tone(SLATE, 0.05), { lw: 2.6, off: 1.2 });
    d.flat(R(-10, -93 - br, 20, 8, 3), OUT);
    const bl = blink(t, 0.6); d.eye(-5, -89 - br, 3, EYE.elite, bl, 0).eye(5, -89 - br, 3, EYE.elite, bl, 0);
    for (const s of [-1, 1]) { const hx = s * (46 - w * 4 - a * 10), hy = -30 - w * 54 + a * 14; d.limb([[s * 36, -72 - br], [s * (50 + w * 2), -52 - w * 18 + a * 6], [hx, hy - 4 + w * 8]], tone(SLATE, -0.05), 12); d.cel(E(hx, hy, 10, 9), tone(SLATE, 0.05), { hl: E(hx - 3, hy - 3, 3, 2) }); }
  },

  // Złoty Skarbnik: mały chciwiec na wielkim worku złota, rozgląda się nerwowo (ucieka po kilku ruchach).
  skarbnik(d, ctx, t, o) {
    const { w, a } = pose(o), look = Math.sin(t * 2.6) > 0 ? 0.5 : -0.4, hop = Math.abs(Math.sin(t * 4)) * 2, GOLD = '#e0b040', SK = '#a7a982';
    d.cel(S([[-38, -4], [-42, -30], [-26, -48], [-4, -50], [14, -40], [18, -6], [0, 0]]), tone(WOOD, 0.1), { hl: E(-24, -38, 9, 4, -0.3) });
    d.mark([[-30, -46], [-14, -42], [-2, -48]], tone(WOOD, -0.45), 2.4);
    for (const [x, y] of [[-30, -50], [-18, -54], [-8, -50], [-24, -58]]) d.cel(E(x, y, 6, 4), GOLD, { lw: 2, off: 1, hl: E(x - 2, y - 1.5, 2.5, 1.2) });
    // sam Skarbnik po prawej
    d.cel(R(14, -14 - hop, 8, 14, 3), tone(PLUM, -0.2)).cel(R(26, -14 - hop, 8, 14, 3), tone(PLUM, -0.2));
    d.cel(S([[12, -48 - hop], [36, -48 - hop], [38, -14 - hop], [10, -14 - hop]]), PLUM, { hl: R(14, -46 - hop, 10, 3, 1.5) });
    const cx = -2 + w * 6 - a * 18, cy = -36 - hop - w * 26 + a * 6; d.limb([[12, -40 - hop], [cx + 2, cy]], SK, 6); d.cel(E(cx, cy, 5 + a * 2, 5 + a * 2), GOLD, { lw: 2, off: 1 });
    d.cel(E(24, -60 - hop, 13, 12), SK, { hl: E(20, -66 - hop, 4, 2) });
    d.cel(P([[10, -62 - hop], [2, -70 - hop], [12, -66 - hop]]), SK, { lw: 2, off: 1 }).cel(P([[38, -62 - hop], [46, -70 - hop], [36, -66 - hop]]), SK, { lw: 2, off: 1 });
    d.eye(19, -61 - hop, 3.2, EYE.regular, blink(t, 0.2), look).eye(29, -61 - hop, 3.2, EYE.regular, blink(t, 0.2), look);
    d.mark([[20, -52 - hop], [24, -54 - hop], [28, -52 - hop]], OUT, 1.8);
  },

  // Mistrz Hutnik (strażnik Kuźni): masywny kowal w żelaznej masce; na plecach tygiel, w dłoni obcęgi z żarzącą się sztabą.
  // Sylwetka: szeroka i okrągła z tyglem nad barkiem (Murarz jest zgarbiony, Szronowiec wąski). Faza 2: tygiel przechylony, leje lawę.
  hutnik(d, ctx, t, o) {
    const { w, a } = pose(o), br = Math.sin(t * 1.4) * 1.6, p2 = o.phase2, m = o.mono, rim = m ? null : '#ff7a2e', IRON = '#5c6068', SKIN = '#9b7a62';
    const k = w, hx = -48 + a * 12 + w * 15, hy = mix(-38, -84 - br, k), oy = mix(28, -22, k), big = 1 + Math.sin(Math.PI * k) * 0.3 + a * 0.3;
    const hot = m || `rgba(255,${p2 ? 190 : 150},70,${0.85 + 0.15 * Math.sin(t * 6)})`;
    // tygiel na plecach (za postacią)
    ctx.save(); ctx.translate(-30, -88 - br); ctx.rotate(p2 ? -0.5 : -0.15);
    d.cel(S([[-16, -10], [16, -10], [12, 16], [-12, 16]]), tone(IRON, -0.05), { rim, lw: 3 });
    d.flat(E(0, -10, 16, 4.5), hot);
    ctx.restore();
    if (p2) for (let i = 0; i < 4; i++) { const k = (t * 1.3 + i / 4) % 1; d.flat(E(-48 + k * 4, -96 + k * 90, 3 + k * 2, 4 + k * 3), hot); }
    d.cel(R(-28, -26, 20, 26, 5), tone(IRON, -0.15), { rim }).cel(R(8, -26, 20, 26, 5), tone(IRON, -0.15), { rim });
    // tułów: beczkowaty, skórzany fartuch
    d.cel(S([[-42, -76 - br], [-24, -92 - br], [24, -92 - br], [42, -76 - br], [40, -30], [-40, -30]]), SKIN, { rim, hl: E(-20, -80 - br, 14, 6, -0.2) });
    d.cel(P([[-30, -64], [30, -64], [34, -22], [-34, -22]]), tone(WOOD, -0.15), { lw: 2.8, off: 2.4, hl: R(-28, -63, 18, 4, 2) });
    d.mark([[-34, -40], [34, -40]], tone(WOOD, -0.5), 2).mark([[-10, -64], [-12, -22]], tone(WOOD, -0.5), 1.6);
    // lewe ramię: młot opuszczony
    d.limb([[-40, -80 - br], [-52 - w * 1, -56 - w * 4], [hx, hy]], SKIN, 14);
    d.limb([[hx, hy], [hx, hy + oy]], WOOD, 5, false); ctx.save(); ctx.translate(hx, hy + oy + 2); ctx.scale(big, big); d.cel(R(-12, -6, 24, 12, 3), IRON, { rim: null, lw: 2.6 }); ctx.restore();
    d.cel(E(hx, hy, 9, 8), tone(SKIN, -0.05));
    // prawe ramię: obcęgi ze sztabą przed sobą
    d.limb([[40, -80 - br], [54, -62], [46, -48]], SKIN, 14); d.cel(E(46, -48, 9, 8), tone(SKIN, -0.05), { rim });
    d.limb([[46, -50], [56, -70 - br], [60, -76 - br]], IRON, 4, false).limb([[46, -48], [62, -66 - br], [64, -72 - br]], IRON, 4, false);
    d.flat(R(54, -86 - br, 14, 9, 2), hot, 2.4);
    // głowa: żelazna maska ze szczeliną, broda z sadzy
    d.cel(S([[-16, -110 - br], [16, -110 - br], [18, -88 - br], [0, -82 - br], [-18, -88 - br]]), IRON, { rim, hl: E(-6, -105 - br, 6, 2.5) });
    d.flat(R(-12, -101 - br, 24, 5, 2), OUT);
    const ob = blink(t, 1.9) * (1 - (o.hurt || 0)), ec = m || (p2 ? '#fff0b0' : '#ff9a4d');
    if (ob > 0.2) d.flat(R(-10, -100 - br, 20, 3 * ob, 1), ec);
    d.cel(S([[-14, -88 - br], [14, -88 - br], [8, -76 - br], [0, -72 - br], [-8, -76 - br]]), '#3a2e2a', { lw: 2.4, off: 1.2 });
  },

  // ---- 1.2 Korona Muru ----
  // Harpia Wichrów: kamiennopióra harpia z rozpostartymi skrzydłami i grzebieniem; skrzydła biją rytmicznie.
  harpia(d, ctx, t, o) {
    const { w, a } = pose(o), flap = mix(mix(Math.sin(t * 4), -1.3 + Math.sin(t * 9) * 0.1, w), 2.6, a), y = Math.sin(t * 4 + 1) * 3 - w * 3 + a * 9, F = '#8fa3c0';
    for (const s of [-1, 1]) {
      const tip = -78 + flap * 14 + y;
      d.cel(P([[s * 8, -56 + y], [s * 30, tip - 6], [s * 50, tip], [s * 44, tip + 10], [s * 48, tip + 18], [s * 38, tip + 22], [s * 40, tip + 30], [s * 14, -40 + y]]), s > 0 ? F : tone(F, -0.12), { hl: s < 0 ? E(s * 24, tip + 6, 8, 3, 0.4) : undefined });
      d.mark([[s * 14, -50 + y], [s * 40, tip + 12]], tone(F, -0.4), 1.8);
    }
    for (const s of [-1, 1]) { const tx = s * (14 - w * 4 + a * 4), ty = -4 - w * 12 + a * 5; d.limb([[s * 6, -32 + y], [s * (10 + w * 4), -14 - w * 6 + a * 2], [tx, ty]], '#c9a24a', 3.4, false); if (w + a > 0.1) for (const q of [-1, 0, 1]) d.mark([[tx, ty], [tx + q * 4, ty + 3 + (w + a) * 3]], d.mono || BONE, 2.2); } // szpony
    d.cel(S([[-12, -62 + y], [12, -62 + y], [10, -30 + y], [0, -24 + y], [-10, -30 + y]]), tone(F, 0.1), { hl: E(-4, -56 + y, 4, 6) });
    d.cel(E(0, -70 + y, 10, 10), tone(F, 0.15), { hl: E(-3, -74 + y, 4, 2.5) });
    for (const [x, h] of [[-4, 10], [1, 14], [6, 10]]) d.cel(P([[x - 2.5, -78 + y], [x, -78 - h + y], [x + 2.5, -78 + y]]), '#d9a640', { lw: 1.8, off: 0.6 });
    d.cel(P([[6, -70 + y], [16, -66 + y], [6, -64 + y]]), '#c9a24a', { lw: 1.8, off: 0.6 });
    d.eye(-3, -71 + y, 2.8, EYE.regular, blink(t, 0.7), 0.4).eye(5, -71 + y, 2.4, EYE.regular, blink(t, 0.7), 0.4);
  },

  // Odźwierny: żywa brama — dębowe wrota z żelaznymi okuciami na kamiennych nogach, w dłoni wielki klucz; twarz w judaszu.
  odzwierny(d, ctx, t, o) {
    const { w, a } = pose(o), br = Math.sin(t * 1.5) * 1, sw = Math.sin(t * 1.5) * 0.12 * (1 - w - a), IRON = '#5f6670';
    d.cel(R(-24, -16, 16, 16, 4), tone(STONE, -0.2)).cel(R(8, -16, 16, 16, 4), tone(STONE, -0.2));
    const gate = (c) => { c.beginPath(); c.moveTo(-28, -14); c.lineTo(-28, -64 - br); c.arc(0, -64 - br, 28, Math.PI, 0); c.lineTo(28, -14); c.closePath(); };
    d.cel(gate, WOOD, { hl: E(-14, -78 - br, 8, 10, 0.3) });
    ctx.save(); gate(ctx); ctx.clip();
    for (const x of [-14, 0, 14]) d.mark([[x, -96], [x, -14]], tone(WOOD, -0.42), 1.8);
    for (const y of [-74, -36]) d.flat(R(-30, y - br, 60, 6, 1), IRON);
    for (const y of [-74, -36]) for (const x of [-20, -6, 8, 22]) d.flat(E(x, y + 3 - br, 1.6, 1.6), tone(IRON, 0.4));
    ctx.restore();
    d.flat(R(-12, -64 - br, 24, 12, 3), OUT);
    const bl = blink(t, 2.4); d.eye(-5, -58 - br, 3, EYE.regular, bl, 0).eye(5, -58 - br, 3, EYE.regular, bl, 0);
    d.cel(R(-14, -66 - br - w * 3, 28, 3, 1), IRON, { lw: 1.6, off: 0.6 });
    // ramię z kluczem
    ctx.save(); ctx.translate(28 - a * 10, -54 - br - w * 6 + a * 6); ctx.rotate(-0.4 + sw + w * 0.42 - a * 0.2); if (a) ctx.scale(1, 1 - a * 1.75); // klucz spada na patrzącego
    d.limb([[0, 0], [16, 4], [20, -6]], tone(STONE, -0.05), 8);
    d.limb([[20, -6], [20, -44]], '#c9a24a', 4.5, false);
    d.cel(E(20, -50, 8, 8), '#d9a640', { lw: 2.6, off: 1.2 }); d.flat(E(20, -50, 3.2, 3.2), OUT);
    d.cel(R(20, -18, 9, 4, 1), '#d9a640', { lw: 1.8, off: 0.6 }).cel(R(20, -12, 7, 4, 1), '#d9a640', { lw: 1.8, off: 0.6 });
    ctx.restore();
    d.limb([[-28, -54 - br], [-40 - w * 2, -40 - w * 10], [-36 - w * 4, -28 - w * 30 + a * 4]], tone(STONE, -0.05), 8);
  },

  // Iglica Burz (elita): żywy obelisk z żelaznym grotem; wokół szczytu krążą kamienie, między nimi przeskakują wyładowania.
  iglica(d, ctx, t, o) {
    const { w, a } = pose(o), fl = Math.sin(t * 1.8) * 3 - w * 2, ST = '#6f7590', arc = o.mono || '#ffd36b';
    d.cel(P([[-26, -8], [26, -8], [20, -2], [-20, -2]]), tone(ST, -0.2), { lw: 2.6 });
    d.cel(P([[-18, -10], [18, -10], [10, -78 + fl], [-10, -78 + fl]]), ST, { hl: P([[-15, -12], [-6, -12], [-4, -74 + fl], [-8, -74 + fl]]) });
    d.mark([[-8, -30], [2, -40], [-2, -52]], tone(ST, -0.42), 2).mark([[10, -20], [4, -30]], tone(ST, -0.42), 2);
    d.cel(P([[-10, -78 + fl], [10, -78 + fl], [0, -104 + fl]]), '#9aa1ab', { lw: 2.6, off: 1.2, hl: P([[-6, -79 + fl], [-1, -79 + fl], [-1, -98 + fl]]) });
    // runiczne oczy na obelisku
    d.flat(R(-9, -60 + fl, 18, 8, 3), OUT);
    const bl = blink(t, 1.2); d.eye(-4, -56 + fl, 2.8, EYE.elite, bl, 0).eye(4, -56 + fl, 2.8, EYE.elite, bl, 0);
    // krążące kamienie i łuki
    const pts = [];
    for (let i = 0; i < 3; i++) { const q = t * 1.4 + i * 2.09, x = Math.cos(q) * (30 - w * 11 + a * 14), y = -84 + fl - w * 6 + Math.sin(q) * 8; pts.push([x, y]); d.cel(P([[x - 5, y - 4], [x + 4, y - 5], [x + 6, y + 3], [x - 3, y + 5]]), tone(ST, 0.1), { lw: 2.2, off: 1 }); }
    const top = [0, -100 + fl]; pts.forEach((q, i) => { if (w > 0.35 ? Math.sin(t * 23 + i * 2) > -0.6 : Math.sin(t * 7) > 0.2 && i === Math.floor(t * 2) % 3) d.mark([q, [(q[0] + top[0]) / 2 + 5, (q[1] + top[1]) / 2 - 4], top], arc, 2.4 + w); });
    if (a > 0.1) for (const s of [-1, 1]) { const z = [[s * 4, -54 + fl], [s * 17, -38], [s * 9, -30], [s * 24, -12], [s * 17, -8], [s * 28, 4 + a * 4]]; d.mark(z, OUT, 6).mark(z, arc, 3.2); } // wyładowanie z oczu w ziemię
  },

  // Pierwszy Murarz (finał): wysoki pradawny budowniczy w kamiennej szacie, z brodą z łupku i koroną z blanków;
  // w dłoni węgielnica i pion. Faza 2: korona płonie złotem, wokół wznoszą się bloki Muru.
  pierwszy(d, ctx, t, o) {
    const { w, a } = pose(o), br = Math.sin(t * 1.1) * 1.4, p2 = o.phase2, m = o.mono, rim = m ? null : '#ffd36b', ROBE = '#bdb29a', GOLD = '#d9a640', gx = 40 + w * 3 - a * 8, gy = -56 - w * 17 + a * 12;
    if (p2) for (let i = 0; i < 4; i++) { const k = ((t * 0.5 + i / 4) % 1), x = [-46, 44, -40, 40][i], y = -10 - k * 80; ctx.globalAlpha = m ? 1 : Math.min(1, (1 - k) * 2); d.cel(R(x - 7, y - 5, 14, 10, 2), tone(STONE, 0.05), { lw: 2.2, off: 1 }); ctx.globalAlpha = 1; }
    // szata (dzwon) do ziemi
    d.cel(S([[-18, -84 - br], [18, -84 - br], [30, -40], [38, 0], [-38, 0], [-30, -40]]), ROBE, { rim, hl: E(-16, -60, 6, 18, 0.15) });
    d.mark([[-6, -70], [-12, -2]], tone(ROBE, -0.38), 2).mark([[8, -70], [14, -2]], tone(ROBE, -0.38), 2);
    d.cel(P([[-30, -6], [30, -6], [38, 0], [-38, 0]]), GOLD, { lw: 2.4, off: 1 });
    // pion (lewa ręka) i węgielnica (prawa)
    d.limb([[-18, -78 - br], [-34, -60], [-38, -50]], ROBE, 10);
    ctx.save(); ctx.translate(-38, -48); ctx.rotate(Math.sin(t * 1.1 + 1) * 0.05 + w * 0.35 - a * 0.5); ctx.translate(38, 48); // pion kołysze się na sznurku
    d.mark([[-38, -48], [-38, -18]], m || '#3a3a3a', 1.4); d.cel(P([[-42, -18], [-34, -18], [-38, -10]]), GOLD, { lw: 2, off: 0.8 }); ctx.restore();
    d.limb([[18, -78 - br], [34 + w * 4, -62 - w * 14 + a * 6], [gx, gy]], ROBE, 10);
    ctx.save(); ctx.translate(gx, gy); ctx.rotate((p2 ? -0.7 : -0.2) - w * 0.35 + a * 0.3); if (a) ctx.scale(1 + a * 0.15, 1 - a * 1.7);
    d.cel(P([[0, 0], [6, 0], [6, -36], [26, -36], [26, -30], [0, -30]]), GOLD, { rim, lw: 2.6, off: 1.2 });
    ctx.restore();
    // głowa: twarz z kamienia, broda z łupku
    d.cel(S([[-12, -104 - br], [12, -104 - br], [13, -86 - br], [-13, -86 - br]]), tone(STONE, 0.1), { rim, hl: E(-5, -100 - br, 5, 2.5) });
    d.cel(S([[-14, -88 - br], [14, -88 - br], [10, -66 - br], [0, -58 - br], [-10, -66 - br]]), SLATE, { lw: 2.6, off: 1.6, hl: E(-4, -82 - br, 4, 6) });
    d.mark([[-4, -84 - br], [-2, -66 - br]], tone(SLATE, -0.4), 1.6).mark([[4, -84 - br], [3, -66 - br]], tone(SLATE, -0.4), 1.6);
    const ob = blink(t, 3.3) * (1 - (o.hurt || 0)), ec = m || (p2 ? '#ffffff' : '#ffd36b');
    d.flat(R(-10, -97 - br, 20, 6, 2.5), OUT);
    if (ob > 0.2) { d.flat(E(-5, -94 - br, 2.6, 2 * ob), ec); d.flat(E(5, -94 - br, 2.6, 2 * ob), ec); }
    // korona z blanków (znak rozpoznawczy: Mur na głowie)
    ctx.save(); ctx.translate(0, -104 - br);
    d.cel(P([[-16, 0], [-16, -12], [-10, -12], [-10, -7], [-4, -7], [-4, -14], [4, -14], [4, -7], [10, -7], [10, -12], [16, -12], [16, 0]]), p2 ? '#ffd36b' : GOLD, { rim, lw: 2.6, off: 1.4 });
    if (!m) { d.flat(E(0, -4, 2.4, 2.4), '#7be0ff'); }
    ctx.restore();
  },
};

export const ART3_IDS = Object.keys(ART3);
// Zasięg rysunku względem pola 100×100 (szersze/wyższe sylwetki strażników skalujemy w dół, żeby nie wchodziły pod pasek HP).
export const EXTENT3 = { murarz: 1.22, szronowiec: 1.12, nietoperz: 1.04, pajak: 1.04, hutnik: 1.2, pierwszy: 1.1, piec: 1.06, miech: 1.08, odzwierny: 1.1, iglica: 1.06, harpia: 1.04, odlewnik: 1.12 };

export function drawArt3(ctx, id, cx, bottom, size, t = 0, flash = 0, opts = {}) {
  const fn = ART3[id]; if (!fn) return null;
  const k = size / 100 / (EXTENT3[id] || 1), tt = opts.calm ? 0.6 : t;
  ctx.save();
  ctx.translate(cx, bottom); ctx.scale(k, k);
  fn(kit(ctx, opts.mono || null, opts.hurt || 0), ctx, tt, opts);
  if (flash > 0) {
    ctx.globalAlpha = Math.min(1, flash) * 0.85;
    fn(kit(ctx, '#ffffff'), ctx, tt, { ...opts, mono: '#ffffff' });
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  return { x: cx - size / 2, y: bottom - size, w: size, h: size };
}
