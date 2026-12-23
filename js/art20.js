// Oprawa 3.0, dodatki 2.0: siedmiu nowych wrogów i cztery postacie gracza. Ten sam zestaw narzędzi i te same zasady
// co w art3.js (cel: baza + sierp cienia + blik, światło z lewej u góry, jeden kontur). Układ: x −50…50, y −100…0.
import { ART3, EXTENT3, E, P, S, R, OUT, EYE, tone, blink, kit, pose, mix } from './art3.js';

const STONE = '#a39684', SLATE = '#7f8a99', BONE = '#e6dcc6', WOOD = '#8a5a3c', FROST = '#cfeef5', IRON = '#5f6670', GOLD = '#e0b040';
const CELL = { r: '#ff6b52', b: '#3db4ff', g: '#5fd36a', y: '#ffcc3d' };

Object.assign(ART3, {
  // Sroka Złodziejka: czarno-biała, z długim ogonem i monetą w dziobie. Im większy łup, tym pełniejszy węzełek na plecach.
  sroka(d, ctx, t, o) {
    const { w, a } = pose(o), K = '#39435c', hop = Math.max(0, Math.sin(t * 3.4)) * 5, tilt = Math.sin(t * 1.7) * 0.14 - w * 0.42 + a * 0.6, tail = Math.sin(t * 3.4 + 1) * 3 - w * 14 + a * 6, full = Math.min(1, (o.loot || 0) / 30);
    d.limb([[-6, -16 - hop * 0.4], [-9, -1]], '#d9a640', 2.6, false).limb([[6, -16 - hop * 0.4], [8, -1]], '#d9a640', 2.6, false);
    // ogon: trzy długie sterówki
    d.cel(P([[-16, -36 - hop], [-50, -58 - hop + tail], [-52, -50 - hop + tail], [-20, -26 - hop]]), tone('#3f7fc4', -0.1), { lw: 2.6, off: 1.6 });
    d.cel(P([[-16, -32 - hop], [-49, -44 - hop + tail], [-48, -36 - hop + tail], [-16, -22 - hop]]), K, { lw: 2.6, off: 1.6 });
    // tułów i biały brzuch
    d.cel(S([[-24, -34 - hop], [-10, -56 - hop], [14, -56 - hop], [22, -34 - hop], [10, -14 - hop], [-12, -14 - hop]]), '#eef2f5', { hl: E(6, -30 - hop, 6, 8) });
    d.cel(S([[-24, -36 - hop], [-10, -58 - hop], [16, -56 - hop], [18, -44 - hop], [2, -38 - hop], [-14, -22 - hop]]), K, { hl: E(-4, -52 - hop, 8, 3, -0.2), hlf: 0.3 });
    // skrzydło z niebieskim lustrem
    ctx.save(); ctx.translate(-2, -44 - hop); ctx.rotate(w * 0.95 - a * 0.25); ctx.translate(2, 44 + hop); // skrzydło: w zamachu odchylone do góry
    d.cel(S([[-22, -40 - hop], [-4, -48 - hop], [4, -38 - hop], [-10, -22 - hop], [-26, -24 - hop]]), tone(K, -0.12), { lw: 2.6, off: 2 });
    d.cel(P([[-16, -36 - hop], [-2, -42 - hop], [0, -36 - hop], [-14, -29 - hop]]), '#4f95e0', { lw: 1.8, off: 1 });
    ctx.restore();
    // węzełek z łupem na kiju
    if (full > 0) {
      d.limb([[-20, -44 - hop], [6, -66 - hop]], WOOD, 2.8, false);
      const r = 8 + full * 7; d.cel(S([[-24 - r, -46 - hop], [-22, -56 - hop - r * 0.3], [-20 + r * 0.6, -46 - hop], [-20 + r * 0.4, -38 - hop + r * 0.6], [-24 - r * 0.6, -38 - hop + r * 0.6]]), '#c0522f', { lw: 2.4, off: 1.6 });
      d.flat(E(-26, -44 - hop, 2.4, 2.4), GOLD).flat(E(-18, -41 - hop, 2.4, 2.4), GOLD);
    }
    // głowa
    ctx.save(); ctx.translate(12 - w * 5 + a * 8, -64 - hop - w * 3 + a * 9); ctx.rotate(tilt);
    d.cel(E(0, 0, 14, 13), K, { hl: E(-5, -6, 6, 2.6, -0.3), hlf: 0.32 });
    d.cel(P([[10, -5], [30, 1], [10, 5]]), tone(IRON, 0.1), { lw: 2.2, off: 1 });
    d.cel(E(33, 3, 7.5, 7.5), GOLD, { lw: 2.4, off: 1.4, hl: E(31, 0.5, 2.6, 1.8) }); // skradziona moneta
    d.flat(P([[33, -1], [36, 3], [33, 7], [30, 3]]), tone(GOLD, -0.35));
    d.eye(4, -2, 4, EYE.regular, blink(t, 0.5), 0.35);
    d.mark([[-1, -9], [9, -7]], OUT, 2.2);
    ctx.restore();
  },

  // Pleśniak: przysadzisty grzyb z miękkim kapeluszem; zarodniki sypią się przy każdym podskoku.
  plesniak(d, ctx, t, o) {
    const { w, a } = pose(o), b = Math.sin(t * 2.6), sq = b * 1.6 + w * 7 - a * 6, CAP = '#8fb03a', ST = '#d9cfae';
    d.cel(E(-13, -4, 9, 5), tone(ST, -0.18)).cel(E(13, -4, 9, 5), tone(ST, -0.18));
    // boczne grzybki
    d.cel(R(-36, -20, 6, 18, 3), tone(ST, -0.1), { lw: 2.4, off: 1 }).cel(S([[-44, -18], [-38, -28], [-28, -28], [-22, -18], [-33, -16]]), tone(CAP, -0.12), { lw: 2.6, off: 1.4 });
    d.cel(R(28, -14, 5, 12, 2.5), tone(ST, -0.1), { lw: 2.2, off: 1 }).cel(S([[22, -12], [27, -20], [34, -20], [39, -12], [30, -10]]), tone(CAP, 0.05), { lw: 2.4, off: 1.2 });
    // trzon z twarzą
    d.cel(S([[-22, -46 + sq], [22, -46 + sq], [24, -16], [16, -4], [-16, -4], [-24, -16]]), ST, { hl: E(-12, -36, 5, 9, 0.1) });
    d.mark([[-14, -10], [-15, -20]], tone(ST, -0.3), 1.8).mark([[14, -10], [16, -20]], tone(ST, -0.3), 1.8);
    for (const s of [-1, 1]) d.limb([[s * 20, -30], [s * (32 - w * 4), -26 + b * 3 * (1 - w - a) + w * 5 - a * 6], [s * (34 - w * 8 + a * 4), -34 + b * 4 * (1 - w - a) + w * 10 - a * 10]], ST, 5);
    d.eye(-8, -30, 4.2, EYE.regular, blink(t, 1.4)).eye(9, -30, 4.2, EYE.regular, blink(t, 1.4));
    d.flat(S([[-9, -21], [10, -21], [7, -13 + a * 5 - w * 2], [-6, -13 + a * 5 - w * 2]]), OUT); d.cel(P([[-3, -21], [1, -21], [-1, -17]]), BONE, { lw: 1, off: 0.4 });
    // kapelusz
    const cap = S([[-46, -46 + sq], [-36, -68 + sq], [-10, -82 + sq * 1.5], [16, -80 + sq * 1.5], [38, -66 + sq], [46, -46 + sq], [20, -38 + sq], [-22, -38 + sq]]);
    d.cel(cap, CAP, { hl: E(-18, -70 + sq, 13, 5, -0.4) });
    ctx.save(); cap(ctx); ctx.clip();
    for (const [x, y, r] of [[-26, -56, 6], [-4, -68, 7.5], [20, -62, 6], [8, -48, 5], [34, -50, 4.5]]) d.flat(E(x, y + sq, r, r * 0.8), tone('#e6f0a8', 0));
    ctx.restore();
    if (!d.mono) for (let i = 0; i < 5; i++) { const k = (t * 0.35 + i / 5) % 1; ctx.globalAlpha = Math.sin(k * Math.PI) * 0.9; d.flat(E(-40 + i * 20 + Math.sin(t * 2 + i) * 5, -42 + k * 34, 2, 2), '#c9e26a'); ctx.globalAlpha = 1; }
    if (a > 0.1) for (let i = 0; i < 9; i++) { const q = 0.5 + i * 0.27, r0 = 26 + a * 26 + (i % 3) * 5; d.flat(E(Math.cos(q) * r0, -40 + Math.sin(q) * r0 * 0.8, 3.4 - (i % 3) * 0.6, 3.4 - (i % 3) * 0.6), d.mono || (i % 2 ? '#c9e26a' : '#8fb03a'), 1.6); } // kapelusz odskakuje w górę i sypie zarodnikami
  },

  // Kryptowa Ćma: szerokie skrzydła z „oczami”, futrzany kołnierz, pierzaste czułki. Z odwłoka snuje nić na kokon.
  cma(d, ctx, t, o) {
    const { w, a } = pose(o), f = mix(mix(Math.sin(t * 6), 1.6 + Math.sin(t * 10) * 0.15, w), -2.4, a), y = -52 + Math.sin(t * 2) * 4 - w * 3 + a * 9, W = '#8d84ad', L = '#d9d2ea';
    for (const s of [-1, 1]) {
      const k = 1 - Math.min(1, Math.abs(f)) * 0.14 - w * 0.14 + a * 0.08, X = (x) => s * x * k;
      d.cel(S([[X(6), y + 6], [X(28), y + 4 - f * 3], [X(38), y + 20 - f * 4], [X(26), y + 34], [X(10), y + 22]]), tone(W, -0.14), { lw: 2.8, off: 2 });
      d.cel(S([[X(6), y - 6], [X(22), y - 34 - f * 5], [X(48), y - 32 - f * 7], [X(50), y - 8 - f * 5], [X(30), y + 8], [X(8), y + 6]]), W, { lw: 3, hl: s < 0 ? E(X(28), y - 24 - f * 5, 9, 3.5, -0.2) : undefined });
      d.cel(E(X(33), y - 13 - f * 5, 8.5, 8), L, { lw: 2, off: 1 }); d.flat(E(X(33), y - 13 - f * 5, 4, 4), OUT); d.flat(E(X(33) - 1.4, y - 14.6 - f * 5, 1.3, 1.3), '#ffffff');
      d.flat(E(X(24), y + 20 - f * 2, 4, 3.4), L);
    }
    d.limb([[0, y + 30], [Math.sin(t * 2) * 5, y + 40], [0, -2]], '#efeaf8', 1.2); // nić
    d.cel(S([[-9, y + 2], [9, y + 2], [6, y + 26], [0, y + 34], [-6, y + 26]]), tone(L, -0.12), { hl: E(-3, y + 10, 2.5, 6) });
    for (const q of [12, 19, 26]) d.mark([[-7 + (q - 12) * 0.2, y + q], [7 - (q - 12) * 0.2, y + q]], tone(L, -0.45), 1.8);
    d.cel(S([[-15, y - 2], [-10, y - 11], [0, y - 9], [10, y - 11], [15, y - 2], [9, y + 6], [0, y + 3], [-9, y + 6]]), '#f4effc', { lw: 2.6, off: 1.6 }); // kołnierz
    d.cel(E(0, y - 16, 11, 10), tone(W, 0.18), { hl: E(-4, y - 21, 4, 2) });
    for (const s of [-1, 1]) { d.limb([[s * 5, y - 24], [s * 12, y - 38], [s * 24, y - 42]], L, 2.2); for (const [ax, ay] of [[12, -35], [18, -39]]) d.mark([[s * ax, y + ay], [s * (ax + 3), y + ay - 7]], L, 1.8); }
    d.eye(-5, y - 16, 4, EYE.regular, blink(t, 0.8), 0).eye(5, y - 16, 4, EYE.regular, blink(t, 0.8), 0);
  },

  // Żywe Zwierciadło: rzeźbiona rama na szponiastych nogach; w szkle twarz, która zawsze patrzy w odwrotną stronę.
  zwierciadlo(d, ctx, t, o) {
    const { w, a } = pose(o), sw = Math.sin(t * 1.6) * 0.05 * (1 - w - a) - w * 0.07 + a * 0.1, look = Math.sin(t * 0.9) * 0.4 * (1 - w - a), GL = '#8fd3ea';
    d.limb([[-14, -12], [-22, -8], [-26, -1]], tone(GOLD, -0.12), 5, false).limb([[14, -12], [22, -8], [26, -1]], tone(GOLD, -0.12), 5, false);
    ctx.save(); ctx.translate(0, -12); ctx.rotate(sw); ctx.translate(0, 12);
    const arms = () => { for (const s of [-1, 1]) { const q = Math.sin(t * 2.4 + s) * (1 - w - a), hx = s * (42 + w * 4 - a * 20), hy = -56 + q * 4 - w * 24 + a * 26; d.limb([[s * 26, -48], [s * (40 + w * 4), -42 + q * 3 - w * 14 + a * 8], [hx, hy]], GOLD, 5); d.cel(E(hx, hy - 3, 5, 5), tone(GOLD, 0.1), { lw: 2.2, off: 1 }); } };
    if (a < 0.1) arms();
    d.cel(E(0, -50, 31, 40), GOLD, { hl: E(-17, -76, 6, 11, 0.7) });
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + 0.3; d.cel(E(Math.cos(a) * 29, -50 + Math.sin(a) * 38, 3.6, 3.6), tone(GOLD, 0.14), { lw: 1.8, off: 0.8 }); }
    const glass = E(0, -50, 22, 31); d.flat(glass, OUT, 0);
    const inner = E(0, -50, 20, 29); d.flat(inner, tone(GL, -0.18));
    if (!d.mono) {
      ctx.save(); inner(ctx); ctx.clip();
      d.flat(E(-6, -64, 18, 20, -0.4), GL);
      const k = (t * 0.22) % 1.6; d.flat(P([[-40 + k * 70, -84], [-30 + k * 70, -84], [-52 + k * 70, -14], [-62 + k * 70, -14]]), '#ffffff66');
      ctx.restore();
    }
    // twarz w szkle
    d.eye(-8, -56, 4.4, '#ffffff', blink(t, 2.1), -look).eye(8, -56, 4.4, '#ffffff', blink(t, 2.1), -look);
    d.mark([[-13, -64], [-4, -62]], OUT, 2.2).mark([[13, -64], [4, -62]], OUT, 2.2);
    d.flat(S([[-8, -42], [8, -42], [5, -34 + (w * 0.5 + a) * 8], [-5, -34 + (w * 0.5 + a) * 8]]), OUT);
    if (a > 0.1) arms(); // w ciosie ręce wychodzą przed szkło
    if (o.crack) d.mark([[-18, -66], [-8, -54], [-12, -44], [2, -36], [-2, -26]], '#ffffff', 2).mark([[-8, -54], [6, -50], [16, -58]], '#ffffff', 1.6);
    // szczyt ramy: kamienna korona z runą
    d.cel(P([[-13, -86], [-8, -98], [0, -91], [8, -98], [13, -86]]), tone(GOLD, 0.06), { lw: 2.6, off: 1.4 }); d.flat(P([[0, -94], [3.5, -89], [0, -85], [-3.5, -89]]), '#7be0ff', 1.6);
    ctx.restore();
  },

  // Iskrowiec: chodząca beczułka prochu z lontem zamiast włosów. Krzesiwa w łapach, iskry zawsze za blisko.
  iskrowiec(d, ctx, t, o) {
    const { w, a } = pose(o), b = Math.abs(Math.sin(t * 5)) * 3 * (1 - w), sh = Math.sin(t * 22) * (0.6 + w * 0.7), W = '#a5683f', hot = d.mono || '#ffb04a';
    d.limb([[-10, -14 - b], [-14, -2]], IRON, 6, false).limb([[10, -14 - b], [14, -2]], IRON, 6, false);
    d.cel(E(-16, -3, 7, 4), tone(IRON, -0.1), { lw: 2.4, off: 1 }).cel(E(16, -3, 7, 4), tone(IRON, -0.1), { lw: 2.4, off: 1 });
    ctx.save(); ctx.translate(sh, -b);
    const barrel = S([[-20, -64], [20, -64], [28, -40], [20, -14], [-20, -14], [-28, -40]]);
    d.cel(barrel, W, { hl: E(-13, -46, 4, 13, 0.08) });
    ctx.save(); barrel(ctx); ctx.clip();
    for (const x of [-15, -3, 9]) d.mark([[x - 2, -68], [x - (x < 0 ? 4 : -4), -40], [x - 2, -10]], tone(W, -0.4), 1.8);
    d.flat(R(-32, -60, 64, 6, 1), IRON).flat(R(-32, -24, 64, 6, 1), IRON); d.flat(R(-32, -60, 64, 2, 1), tone(IRON, 0.25)).flat(R(-32, -24, 64, 2, 1), tone(IRON, 0.25));
    ctx.restore(); barrel(ctx); ctx.strokeStyle = d.mono || OUT; ctx.lineWidth = 3.2; ctx.stroke();
    // twarz w szparze między klepkami
    d.flat(R(-17, -51, 34, 15, 6), OUT);
    d.eye(-8, -44, 4.6, '#ff9b4a', blink(t, 1.8), 0.1).eye(8, -44, 4.6, '#ff9b4a', blink(t, 1.8), 0.1);
    if (w + a > 0.3) d.flat(S([[-9, -31], [9, -31], [6, -27 + a * 5], [-6, -27 + a * 5]]), OUT); else d.mark([[-9, -31], [-4, -28], [0, -31], [4, -28], [9, -31]], OUT, 2.2);
    // wieko i lont
    d.cel(E(0, -65, 20, 5.500), tone(W, 0.12), { lw: 2.8, off: 1 });
    const fx = 8 + Math.sin(t * 3) * 3; d.limb([[0, -66], [-6, -80], [fx, -88]], '#d9c49a', 3);
    d.flat(P([[fx, -100], [fx + 3, -92], [fx + 11, -89], [fx + 3, -86], [fx, -78], [fx - 3, -86], [fx - 11, -89], [fx - 3, -92]]), hot, 2);
    d.flat(E(fx, -89, 3, 3), '#fff3c4');
    if (!d.mono) for (let i = 0; i < 5; i++) { const k = (t * 1.7 + i / 5) % 1, a = i * 1.9; d.flat(R(fx + Math.cos(a) * k * 20 - 1.2, -89 - Math.sin(a) * k * 12 + k * k * 16, 2.4, 2.4, 0.5), hot); }
    // łapy z krzesiwami
    // krzesiwa: w zamachu szeroko w górze, w ciosie zderzają się przed brzuchem i sypią iskrami
    if (a > 0.1) { d.flat(P([[0, -38], [4, -26], [16, -28], [8, -18], [14, -6], [2, -11], [0, 2], [-3, -11], [-14, -6], [-8, -18], [-16, -28], [-4, -26]]), hot, 2); d.flat(E(0, -19, 5, 5), d.mono || '#fff3c4'); }
    for (const s of [-1, 1]) { const dx = s * (w * 5 - a * 24), dy = -w * 20 + a * 28; d.limb([[s * 25, -44], [s * 36 + dx * 0.4, -38 + dy * 0.4], [s * 34 + dx, -48 + Math.sin(t * 10) * s * 2 * (1 - w - a) + dy]], IRON, 5); d.cel(P([[s * 30 + dx, -50 + dy], [s * 39 + dx, -53 + dy], [s * 40 + dx, -45 + dy], [s * 32 + dx, -43 + dy]]), SLATE, { lw: 2.2, off: 1 }); }
    ctx.restore();
  },

  // Gargulec: przykucnięty na gzymsie, ze złożonymi skrzydłami. Gdy kamienieje, szarzeje i zamyka oczy.
  gargulec(d, ctx, t, o) {
    const { w, a } = pose(o), st = o.stone, tt = st ? 0.4 : t, br = Math.sin(tt * 1.8) * 1.4, C = st ? '#9c958c' : '#6d7fa0', D = tone(C, -0.16);
    d.cel(P([[-44, -10], [44, -10], [38, 0], [-38, 0]]), STONE, { lw: 3, hl: R(-38, -9, 26, 2.6, 1) });
    d.mark([[-18, -9], [-16, -1]], tone(STONE, -0.4), 1.8).mark([[14, -9], [16, -1]], tone(STONE, -0.4), 1.8);
    const lift = st ? 0 : Math.sin(tt * 2.2) * 4 + w * 9 - a * 12;
    for (const s of [-1, 1]) { d.cel(P([[s * 14, -58 - br], [s * 34, -92 - lift], [s * 50, -76 - lift], [s * 43, -60], [s * 47, -46], [s * 36, -44], [s * 34, -28], [s * 16, -32]]), D, { lw: 3, off: 2.4 }); d.mark([[s * 18, -54], [s * 40, -76 - lift]], tone(D, -0.4), 1.8).mark([[s * 20, -44], [s * 40, -50]], tone(D, -0.4), 1.8); }
    d.limb([[-20, -20], [-34, -16], [-40, -24]], C, 4); d.cel(P([[-46, -30], [-36, -28], [-38, -20]]), D, { lw: 2, off: 0.8 }); // ogon
    for (const s of [-1, 1]) { d.cel(S([[s * 6, -26], [s * 24, -34], [s * 29, -16], [s * 20, -8], [s * 6, -10]]), C, { hl: s < 0 ? E(-18, -26, 5, 3) : undefined }); d.cel(E(s * 19, -10, 9, 4.500), D, { lw: 2.6, off: 1 }); }
    d.cel(S([[-18, -58 - br], [18, -58 - br], [15, -22], [-15, -22]]), C, { hl: E(-8, -50 - br, 4, 8) });
    // przednie łapy: w zamachu prawa idzie w górę, w ciosie obie walą w gzyms
    for (const s of [-1, 1]) { const q = s > 0 ? 1 : 0.35, px = s * (9 + w * q * 21 + a * 7), py = -14 - w * q * 40 + a * 6; d.limb([[s * 15, -52 - br], [s * (19 + w * q * 12 + a * 3), -34 - w * q * 8 + a * 4], [px, py]], C, 7); d.cel(E(px, py + 2, 6 + a * 2, 4.5 + a), D, { lw: 2.4, off: 1 }); if (w * q + a > 0.3) for (const z of [-1, 0, 1]) d.mark([[px + z * 3.4, py + 3], [px + z * 4.4, py + 8]], d.mono || BONE, 1.8); }
    // łeb z rogami i szczęką
    d.cel(S([[-15, -76 - br], [0, -84 - br], [15, -76 - br], [16, -62 - br], [8, -52 - br], [-8, -52 - br], [-16, -62 - br]]), tone(C, 0.06), { hl: E(-6, -77 - br, 6, 2.500) });
    for (const s of [-1, 1]) { d.cel(P([[s * 7, -80 - br], [s * 20, -98 - br], [s * 16, -74 - br]]), BONE, { lw: 2.4, off: 1.2 }); d.cel(P([[s * 14, -72 - br], [s * 28, -74 - br], [s * 16, -63 - br]]), C, { lw: 2.4, off: 1 }); }
    if (st) d.mark([[-10, -68 - br], [-3, -67 - br]], OUT, 2.4).mark([[10, -68 - br], [3, -67 - br]], OUT, 2.4); else d.eye(-6.5, -68 - br, 3.8, EYE.regular, blink(tt, 1), 0).eye(6.5, -68 - br, 3.8, EYE.regular, blink(tt, 1), 0);
    if (w + a > 0.1) d.flat(S([[-9, -60 - br], [9, -60 - br], [6, -57 - br + (w * 0.5 + a) * 7], [-6, -57 - br + (w * 0.5 + a) * 7]]), OUT); else d.mark([[-9, -59 - br], [9, -59 - br]], OUT, 2.4);
    d.cel(P([[-7, -59 - br], [-5, -65 - br], [-3, -59 - br]]), BONE, { lw: 1.4, off: 0.4 }).cel(P([[7, -59 - br], [5, -65 - br], [3, -59 - br]]), BONE, { lw: 1.4, off: 0.4 });
    if (st) for (const q of [[[-12, -46], [-4, -38], [-8, -28]], [[8, -50], [12, -40]]]) d.mark(q, tone(C, -0.42), 2);
  },

  // Lodowy Rycerz (elita Krypt): wysoki hełm, miecz z sopla i tarcza. Barwa tarczy = kolor, przed którym się zasłonił.
  rycerz(d, ctx, t, o) {
    const { w, a } = pose(o), br = Math.sin(t * 1.5) * 1.4, A = '#7f9cc0', IC = '#a9e2f2', g = o.guard ? CELL[o.guard] : '#8fa3b8', gem = d.mono || EYE.elite;
    d.cel(S([[-26, -66 - br], [-40, -24], [-34, -2], [-14, -8], [0, -2], [12, -8], [28, -4], [26, -66 - br]]), '#34426a', { lw: 3 }); // płaszcz
    d.cel(R(-20, -24, 14, 24, 4), tone(A, -0.14)).cel(R(5, -24, 14, 24, 4), tone(A, -0.14));
    d.cel(P([[-22, -4], [-4, -4], [-3, 0], [-24, 0]]), tone(A, -0.25), { lw: 2.4, off: 0.8 }).cel(P([[4, -4], [21, -4], [23, 0], [3, 0]]), tone(A, -0.25), { lw: 2.4, off: 0.8 });
    // miecz (prawa ręka)
    const hx = 34 + w * 4 - a * 6, hy = -44 - br - w * 22 + a * 8, sword = () => { const sw = Math.sin(t * 1.5) * 0.05 * (1 - w - a); ctx.save(); ctx.translate(hx, hy); ctx.rotate(0.2 + sw + w * 0.18 - a * 0.1); if (a) ctx.scale(1 + a * 0.2, 1 - a * 1.75); // cios: ostrze w stronę patrzącego
    d.cel(P([[-4.500, -4], [-5.500, -44], [0, -58], [5.500, -44], [4.500, -4]]), IC, { lw: 2.8, off: 1.6, hl: P([[-3, -6], [-3.500, -42], [-0.500, -50], [-0.500, -6]]) });
    d.cel(R(-11, -5, 22, 5.500, 2), GOLD, { lw: 2.4, off: 1 }); d.limb([[0, 2], [0, 10]], WOOD, 3.6, false); ctx.restore(); };
    if (a < 0.1) sword();
    // korpus: napierśnik ze szronem
    d.cel(P([[-24, -70 - br], [24, -70 - br], [18, -22], [-18, -22]]), A, { hl: P([[-21, -68 - br], [-4, -68 - br], [-7, -58 - br], [-18, -58 - br]]) });
    d.mark([[0, -66 - br], [0, -24]], tone(A, -0.38), 2).mark([[-17, -36], [17, -36]], tone(A, -0.38), 2);
    d.limb([[24, -64 - br], [34 + w * 5, -54 - w * 6 + a * 4], [hx, hy]], A, 9); if (a >= 0.1) sword(); d.cel(E(hx, hy + 2 + br * 0.5, 6.500, 6.500), tone(A, -0.1), { lw: 2.4, off: 1 });
    for (const s of [-1, 1]) d.cel(S([[s * 14, -76 - br], [s * 32, -76 - br], [s * 36, -62 - br], [s * 20, -58 - br]]), tone(A, 0.12), { lw: 3, hl: s < 0 ? E(-26, -71 - br, 6, 2.500) : undefined });
    for (const [x, h] of [[-32, 9], [-26, 12], [30, 10]]) d.cel(P([[x - 3, -74 - br], [x, -74 - h - br], [x + 3, -74 - br]]), FROST, { lw: 2, off: 0.8 });
    // hełm z pióropuszem z lodu
    d.cel(P([[-3, -96 - br], [3, -96 - br], [14, -108 - br], [2, -106 - br], [-10, -110 - br]]), IC, { lw: 2.4, off: 1.2 });
    d.cel(S([[-14, -92 - br], [0, -98 - br], [14, -92 - br], [15, -74 - br], [0, -66 - br], [-15, -74 - br]]), tone(A, 0.06), { hl: E(-6, -91 - br, 5, 2.500) });
    d.flat(P([[-12, -85 - br], [12, -85 - br], [11, -79 - br], [2, -78 - br], [1, -69 - br], [-1, -69 - br], [-2, -78 - br], [-11, -79 - br]]), OUT);
    const ob = blink(t, 2.6) * (1 - (o.hurt || 0)); if (ob > 0.2) d.flat(E(-6, -82 - br, 2.8, 1.900 * ob), gem).flat(E(6, -82 - br, 2.8, 1.900 * ob), gem);
    // tarcza (lewa ręka, przed ciałem) w barwie zasłony
    ctx.save(); ctx.translate(-w * 5 + a * 3, w * 6); ctx.rotate(-w * 0.12 + a * 0.05);
    d.cel(P([[-44, -58 - br], [-14, -58 - br], [-14, -30], [-29, -12], [-44, -30]]), g, { lw: 3.4, off: 3, hl: P([[-41, -55 - br], [-30, -55 - br], [-32, -46 - br], [-41, -46 - br]]) });
    d.mark([[-29, -55 - br], [-29, -17]], tone(g, -0.4), 2.2).mark([[-42, -42], [-16, -42]], tone(g, -0.4), 2.2);
    d.flat(P([[-29, -49 - br], [-23.500, -42], [-29, -35], [-34.500, -42]]), d.mono || '#eaf8ff', 2);
    ctx.restore();
  },
});
Object.assign(EXTENT3, { sroka: 1.08, zwierciadlo: 1.02, gargulec: 1.02, rycerz: 1.12, iskrowiec: 1.02, cma: 1.02 });

// ---------- postacie gracza (menu, ognisko, koniec biegu) ----------
// Wspólna budowa: krępe proporcje (duża głowa), każda ma własną sylwetkę, broń i barwę z CLASSES.
const SKIN = '#e2a77c';
function face(d, y, t, o = {}) {
  const b = o.sleep ? 0 : blink(t, 0.7);
  for (const s of [-1, 1]) { if (b < 0.2) d.mark([[s * 6 - 2.600, y], [s * 6 + 2.600, y]], OUT, 2); else { d.flat(E(s * 6 + 1, y, 2.300, 3 * b), OUT); if (!d.mono) d.flat(E(s * 6 + 0.300, y - 1.100, 0.900, 0.900), '#ffffff'); } }
  d.mark([[-10, y - 6], [-7, y - 8], [-3, y - 7.500]], o.brow || '#4a2c1c', 2.200).mark([[3, y - 7.500], [7, y - 8], [10, y - 6]], o.brow || '#4a2c1c', 2.200);
  if (o.smile) d.mark([[-4, y + 5.500], [-1.500, y + 8], [2.500, y + 8], [5, y + 5.500]], OUT, 1.900); else d.mark([[-2, y + 7.500], [4, y + 7.500]], OUT, 1.800);
}
const legs = (d, c, b) => d.cel(R(-13, -16, 11, 15, 3), c).cel(R(3, -16, 11, 15, 3), c).cel(S([[-16, -5], [-2, -5], [-2, 0], [-17, 0]]), b, { lw: 2.600, off: 1 }).cel(S([[2, -5], [16, -5], [18, 0], [2, 0]]), b, { lw: 2.600, off: 1 });

export const HERO = {
  // Runołamacz: rzemieślnik w fartuchu, rozwichrzone włosy, pomarańczowa chusta i młot większy od niego.
  runolamacz(d, ctx, t, o) {
    const br = Math.sin(t * 2) * 1, up = o.win ? 1 : 0;
    if (!up) { ctx.save(); ctx.translate(-20, -44 - br); ctx.rotate(-0.620); d.limb([[0, 34], [0, -26]], WOOD, 5, false); d.cel(R(-17, -46, 34, 21, 4), '#8d99a3', { hl: R(-14, -44, 13, 5, 2) }); d.flat(R(-17, -39, 34, 5, 1), '#ffb04a'); ctx.restore(); }
    legs(d, '#4a5560', '#5b3a26');
    d.cel(S([[-18, -46 - br], [18, -46 - br], [19, -14], [-19, -14]]), '#c9b48c', { hl: E(-10, -38, 4, 6) });
    d.cel(P([[-12, -42 - br], [12, -42 - br], [15, -11], [-15, -11]]), WOOD, { lw: 2.600, off: 2 }); d.flat(R(-8, -29, 15, 9, 2), tone(WOOD, -0.250), 1.800); d.mark([[-1, -29], [-1, -20]], tone(WOOD, -0.450), 1.600);
    if (up) { d.limb([[16, -42 - br], [28, -54], [26, -72]], SKIN, 7); d.limb([[-16, -42 - br], [-28, -56], [-14, -76]], SKIN, 7); ctx.save(); ctx.translate(6, -84 - br); ctx.rotate(0.100); d.limb([[-26, 6], [24, -4]], WOOD, 5, false); ctx.translate(30, -6); ctx.rotate(1.500); d.cel(R(-17, -10, 34, 21, 4), '#8d99a3', { hl: R(-14, -8, 13, 5, 2) }); d.flat(R(-17, -3, 34, 5, 1), '#ffb04a'); ctx.restore(); }
    else { d.limb([[16, -42 - br], [25, -32], [20, -22]], SKIN, 7); d.cel(E(20, -21, 5.500, 5.500), SKIN, { lw: 2.400, off: 1 }); d.limb([[-16, -42 - br], [-26, -36], [-10, -31]], SKIN, 7); d.cel(E(-9, -31, 5.500, 5.500), SKIN, { lw: 2.400, off: 1 }); }
    d.cel(S([[-17, -50 - br], [17, -50 - br], [14, -40 - br], [2, -36 - br], [-14, -40 - br]]), '#ff8a3d', { lw: 2.800, off: 1.600 });
    d.cel(P([[12, -44 - br], [25, -40 - br + Math.sin(t * 3) * 2], [22, -31 - br + Math.sin(t * 3) * 2], [10, -39 - br]]), '#ff8a3d', { lw: 2.400, off: 1.200 });
    d.cel(E(0, -62 - br, 16, 15), SKIN, { hl: E(-6, -67 - br, 5, 3) }); face(d, -60 - br, t, { ...o, smile: true });
    d.cel(S([[-18, -62 - br], [-19, -76 - br], [-8, -84 - br], [0, -79 - br], [10, -85 - br], [19, -74 - br], [17, -62 - br], [12, -70 - br], [0, -73 - br], [-11, -69 - br]]), '#7a4326', { lw: 2.800, off: 2, hl: E(-7, -77 - br, 6, 2.500, -0.300) });
  },
  // Łowczyni: zielony kaptur, warkocz, kusza z runicznym bełtem.
  lowczyni(d, ctx, t, o) {
    const br = Math.sin(t * 2.200) * 1, C = '#4f8b5a';
    d.cel(S([[-20, -48 - br], [-30, -20], [-26, -4], [-6, -8], [8, -6], [24, -8], [18, -48 - br]]), tone(C, -0.250), { lw: 3 });
    legs(d, '#5a4636', '#3f2d22');
    d.cel(S([[-15, -46 - br], [15, -46 - br], [16, -14], [-16, -14]]), '#8a6446', { hl: E(-8, -38, 3.500, 6) }); d.mark([[-14, -42 - br], [14, -18]], '#e0b040', 2.600); d.flat(R(-16, -21, 32, 4.500, 1), '#4a2c1c');
    ctx.save(); ctx.translate(20, o.win ? -58 : -32); ctx.rotate((o.win ? -0.900 : -0.080) + Math.sin(t * 2) * 0.030);
    d.limb([[-18, 2], [16, 0]], WOOD, 5, false); d.limb([[11, -19], [17, -6], [17, 6], [11, 19]], '#8d99a3', 4); d.mark([[11, -19], [-3, 0], [11, 19]], '#efe6d0', 1.400); d.mark([[-6, -1], [24, -1]], '#dfe8ea', 2.400); d.cel(P([[22, -6], [33, -1], [22, 4]]), '#ff6b5a', { lw: 2.200, off: 1 }); ctx.restore();
    d.limb([[14, -42 - br], [23, o.win ? -50 : -32], [27, o.win ? -58 : -30]], SKIN, 6.500); d.limb([[-14, -42 - br], [-16, -30], [4, -29]], SKIN, 6.500);
    d.cel(E(0, -62 - br, 15, 14.500), SKIN, { hl: E(-5, -67 - br, 5, 3) }); face(d, -60 - br, t, { ...o, smile: true, brow: '#5a2a18' });
    d.cel(S([[-14, -72 - br], [2, -76 - br], [14, -70 - br], [13, -65 - br], [2, -69 - br], [-12, -63 - br]]), '#a8472a', { lw: 2.400, off: 1.400 });
    d.cel(S([[-20, -54 - br], [-20, -76 - br], [-4, -88 - br], [12, -84 - br], [21, -68 - br], [18, -50 - br], [14, -62 - br], [8, -74 - br], [-4, -77 - br], [-14, -68 - br], [-15, -54 - br]]), C, { lw: 3, hl: E(-8, -81 - br, 7, 2.500, -0.400) });
    d.limb([[-13, -54 - br], [-19, -42 - br], [-15, -28 - br]], '#a8472a', 5.500); d.flat(E(-15, -26 - br, 2.600, 2.600), '#ffd36b', 1.600);
  },
  // Strażnik Lodu: ciężka zbroja, tarcza wieżowa z runą, broda oszroniona.
  straznik(d, ctx, t, o) {
    const br = Math.sin(t * 1.700) * 1, A = '#5c86b8';
    d.cel(S([[-24, -50 - br], [-32, -14], [-22, -4], [22, -4], [32, -14], [24, -50 - br]]), '#2f4a78', { lw: 3 });
    legs(d, tone(A, -0.200), tone(A, -0.300));
    d.cel(P([[-22, -50 - br], [22, -50 - br], [19, -14], [-19, -14]]), A, { hl: P([[-19, -48 - br], [-5, -48 - br], [-7, -39 - br], [-17, -39 - br]]) }); d.mark([[0, -48 - br], [0, -16]], tone(A, -0.400), 2); d.flat(R(-20, -24, 40, 5, 1), '#d9a640', 2);
    d.limb([[-20, -46 - br], [-30, -36], [-26, -26]], A, 8.500); d.cel(E(-25, -25, 6, 6), tone(A, 0.100), { lw: 2.400, off: 1 });
    for (const s of [-1, 1]) d.cel(S([[s * 12, -56 - br], [s * 29, -56 - br], [s * 32, -44 - br], [s * 18, -40 - br]]), tone(A, 0.140), { lw: 2.900, hl: s < 0 ? E(-22, -52 - br, 5, 2.300) : undefined });
    d.cel(E(0, -64 - br, 15, 14.500), SKIN, { hl: E(-5, -69 - br, 4, 2.500) }); face(d, -63 - br, t, { ...o, brow: '#cfe3ea' });
    d.cel(S([[-15, -58 - br], [-6, -56 - br], [0, -58 - br], [6, -56 - br], [15, -58 - br], [11, -44 - br], [0, -37 - br], [-11, -44 - br]]), '#dcecf2', { lw: 2.600, off: 1.600 });
    d.cel(S([[-17, -66 - br], [-16, -82 - br], [0, -89 - br], [16, -82 - br], [17, -66 - br], [0, -73 - br]]), tone(A, 0.040), { lw: 3, hl: E(-7, -81 - br, 5, 2.500, -0.300) }); d.flat(R(-2.500, -88 - br, 5, 16, 1.500), '#d9a640', 2);
    const sy = o.win ? -44 : 0; d.limb([[20, -46 - br], [30, -40 + sy * 0.500], [30, -30 + sy]], A, 8.500); ctx.save(); if (o.win) ctx.translate(9, 0);
    d.cel(P([[10, -44 + sy], [42, -44 + sy], [42, -12 + sy], [26, 0 + sy], [10, -12 + sy]]), '#7fc4ee', { lw: 3.200, off: 2.600, hl: P([[13, -41 + sy], [23, -41 + sy], [21, -33 + sy], [13, -33 + sy]]) });
    d.mark([[26, -38 + sy], [26, -8 + sy]], '#eafaff', 3).mark([[16, -31 + sy], [36, -16 + sy]], '#eafaff', 2.600).mark([[36, -31 + sy], [16, -16 + sy]], '#eafaff', 2.600); ctx.restore();
  },
  // Burzownik: szata, włosy stojące od wyładowań, kostur z uwięzioną błyskawicą.
  burzownik(d, ctx, t, o) {
    const br = Math.sin(t * 2.100) * 1, C = '#6b4fa8', z = Math.sin(t * 13) > 0.300, ly = o.win ? -14 : 0;
    d.limb([[27, -1 + ly], [25, -78 + ly]], WOOD, 4.500, false);
    d.cel(P([[25, -104 + ly], [36, -90 + ly], [25, -76 + ly], [14, -90 + ly]]), '#e9dcff', { lw: 2.800, off: 1.600 }); d.flat(P([[27, -99 + ly], [20, -89 + ly], [25, -89 + ly], [22, -80 + ly], [31, -92 + ly], [26, -92 + ly]]), '#ffd34d', 1.600);
    if (z && !d.mono) d.mark([[36, -90 + ly], [42, -94 + ly], [40, -98 + ly], [47, -103 + ly]], '#ffe88a', 2);
    d.cel(S([[-14, -48 - br], [14, -48 - br], [21, -18], [26, 0], [-26, 0], [-21, -18]]), C, { hl: E(-9, -30, 4, 12, 0.150) }); d.cel(P([[-25, -5], [25, -5], [27, 0], [-27, 0]]), '#d9a640', { lw: 2.400, off: 1 }); d.mark([[0, -44], [1, -6]], tone(C, -0.400), 2); d.flat(R(-16, -27, 32, 4.500, 1), '#d9a640', 1.800);
    d.limb([[-13, -44 - br], [-24, -34], [-15, -26]], C, 8); d.cel(E(-14, -25, 5, 5), SKIN, { lw: 2.200, off: 1 });
    d.limb([[13, -44 - br], [23, -40 + ly * 0.500], [26, -42 + ly]], C, 8); d.cel(E(26, -43 + ly, 5, 5), SKIN, { lw: 2.200, off: 1 });
    d.cel(S([[-18, -50 - br], [18, -50 - br], [12, -40 - br], [0, -36 - br], [-12, -40 - br]]), tone(C, 0.180), { lw: 2.600, off: 1.400 });
    d.cel(E(0, -62 - br, 15, 14.500), SKIN, { hl: E(-5, -67 - br, 5, 3) }); face(d, -60 - br, t, { ...o, smile: true, brow: '#e8e2f4' });
    const w = Math.sin(t * 7) * 1.400; d.cel(P([[-17, -60 - br], [-24, -74 - br + w], [-15, -74 - br], [-17, -90 - br - w], [-7, -80 - br], [-1, -97 - br + w], [5, -81 - br], [15, -92 - br - w], [14, -76 - br], [24, -78 - br + w], [17, -61 - br], [11, -70 - br], [0, -73 - br], [-11, -69 - br]]), '#efeafa', { lw: 2.800, off: 2 });
  },
};
// Postacie niezależne: kret-kupiec (kram, wędrowny runiarz), stary mistrz i herold Pierwszego Murarza.
const NPC = {
  kret(d, ctx, t, o) {
    const br = Math.sin(t * 1.8) * 1, F = '#6b5964', V = '#a8472a', w = o.wave ? Math.sin(t * 5) * 5 : 0;
    d.cel(S([[-24, -46 - br], [-17, -66 - br], [17, -66 - br], [24, -46 - br], [29, -6], [14, 0], [-14, 0], [-29, -6]]), F);
    d.cel(S([[-13, -42 - br], [13, -42 - br], [16, -8], [0, -2], [-16, -8]]), '#d9c4a4', { lw: 2.400, off: 1.800 });
    d.cel(P([[-25, -46 - br], [-9, -46 - br], [-15, -5], [-29, -7]]), V, { lw: 2.600, off: 1.800 }); d.cel(P([[25, -46 - br], [9, -46 - br], [15, -5], [29, -7]]), V, { lw: 2.600, off: 1.800 });
    for (const y of [-36, -26, -16]) d.flat(E(-14 - (y + 36) * 0.100, y, 1.800, 1.800), GOLD);
    d.limb([[-23, -42 - br], [-33, -30], [-26, -20]], F, 8.500); d.limb([[23, -42 - br], [34, -40 - w * 0.500], [36, -54 - w]], F, 8.500);
    for (const [x, y, s] of [[-25, -18, 1], [37, -58 - w, -1]]) { d.cel(E(x, y, 6, 5), '#e7a9a0', { lw: 2.200, off: 1 }); for (const k of [-3.500, 0, 3.500]) d.limb([[x + k, y + 3 * s], [x + k * 1.300, y + 8 * s]], BONE, 1.800, false); }
    d.cel(E(0, -67 - br, 21, 17), F, { hl: E(-9, -74 - br, 5, 3, -0.300) });
    d.cel(E(4, -60 - br, 12, 8), '#e7a9a0', { lw: 2.600, off: 1.600 }); d.cel(E(13, -63 - br, 4.500, 3.800), '#d4707c', { lw: 2.200, off: 1 });
    d.mark([[-1, -56 - br], [5, -54 - br], [9, -56 - br]], OUT, 1.800); d.mark([[-6, -61 - br], [-20, -64 - br]], OUT, 1.300).mark([[-6, -58 - br], [-19, -56 - br]], OUT, 1.300);
    const b = blink(t, 1.3);
    for (const x of [-9, 7]) { d.flat(E(x, -71 - br, 6.500, 6.500), '#e8f4f0', 2.200); if (b > 0.2) d.flat(E(x + 1, -71 - br, 2.600, 3 * b), OUT); else d.mark([[x - 3, -71 - br], [x + 3, -71 - br]], OUT, 1.800); }
    d.mark([[-2.500, -71 - br], [0.500, -71 - br]], OUT, 2.200);
    d.cel(S([[-20, -78 - br], [-17, -92 - br], [0, -98 - br], [17, -92 - br], [20, -78 - br], [0, -82 - br]]), GOLD, { hl: E(-8, -91 - br, 5, 2.200, -0.400) });
    d.cel(E(0, -90 - br, 5.500, 5.500), '#fff0c0', { lw: 2.400, off: 1 });
  },
  mistrz(d, ctx, t, o) {
    const br = Math.sin(t * 1.500) * 0.800, C = '#7d6b8f', H = '#efe9dc', k = Math.sin(t * 4) * 2;
    d.cel(P([[-34, -24], [30, -26], [34, 0], [-37, 0]]), STONE, { hl: P([[-31, -22], [-10, -23], [-12, -18], [-31, -17]]) }); d.mark([[-6, -24], [-10, -12], [-4, 0]], tone(STONE, -0.450), 2);
    d.limb([[8, -27], [26, -26], [28, -7]], '#5d4d6b', 9); d.cel(S([[20, -8], [32, -8], [41, -1], [20, 0]]), WOOD, { lw: 2.400, off: 1 });
    d.cel(S([[-20, -52 - br], [16, -52 - br], [22, -24], [-26, -22]]), C, { hl: E(-12, -44 - br, 4, 7, 0.200) });
    d.limb([[15, -48 - br], [27, -42], [20, -34 + k * 0.300]], C, 8); d.cel(E(19, -34 + k * 0.300, 5, 5), SKIN, { lw: 2.200, off: 1 });
    ctx.save(); ctx.translate(20, -36 + k * 0.300); ctx.rotate(-0.500); d.limb([[0, 0], [0, 9]], WOOD, 4, false); d.cel(P([[-3.500, 0], [3.500, 0], [2.500, -18], [-2.500, -18]]), '#b8c4cc', { lw: 2.200, off: 1 }); ctx.restore();
    d.cel(E(-2, -64 - br, 15.500, 14.500), SKIN, { hl: E(-7, -72 - br, 6, 3, -0.300) });
    face(d, -63 - br, t, { ...o, brow: H });
    d.cel(S([[-18, -60 - br], [-9, -56 - br], [-2, -58 - br], [6, -56 - br], [14, -60 - br], [12, -42 - br], [1, -22 - br], [-7, -30 - br], [-15, -42 - br]]), H, { lw: 2.600, off: 1.800, hl: E(-8, -48 - br, 2.500, 6, 0.200) });
    d.mark([[-6, -48 - br], [-3, -34 - br]], tone(H, -0.220), 1.600).mark([[4, -48 - br], [2, -36 - br]], tone(H, -0.220), 1.600);
    d.cel(S([[-19, -72 - br], [-14, -74 - br], [-14, -58 - br], [-19, -58 - br]]), H, { lw: 2.200, off: 1 }); d.cel(S([[10, -74 - br], [15, -72 - br], [15, -58 - br], [10, -58 - br]]), H, { lw: 2.200, off: 1 });
  },
  herold(d, ctx, t, o) {
    const br = Math.sin(t * 1.800) * 1, A = SLATE, sway = Math.sin(t * 2.500) * 2;
    legs(d, tone(A, -0.200), tone(A, -0.350));
    d.cel(P([[-18, -48 - br], [18, -48 - br], [16, -14], [-16, -14]]), A);
    d.cel(P([[-12, -48 - br], [12, -48 - br], [14, -8], [0, -3], [-14, -8]]), '#6b4fa8', { lw: 2.600, off: 2 }); d.flat(P([[0, -40 - br], [6, -32], [0, -22], [-6, -32]]), GOLD, 1.800);
    for (const s of [-1, 1]) d.cel(E(s * 19, -46 - br, 7.500, 6.500), tone(A, 0.150), { lw: 2.600, off: 1.400 });
    d.limb([[-19, -44 - br], [-28, -34], [-24, -24]], A, 7.500);
    d.limb([[19, -44 - br], [28, -48], [26, -58 - br]], A, 7.500);
    d.cel(E(0, -64 - br, 14.500, 14), SKIN, { hl: E(-5, -69 - br, 4, 2.500) }); face(d, -63 - br, t, { ...o, brow: '#3b2c1b' });
    d.cel(S([[-17, -66 - br], [-15, -82 - br], [0, -88 - br], [15, -82 - br], [17, -66 - br], [8, -74 - br], [-8, -74 - br]]), A, { lw: 3, hl: E(-7, -81 - br, 4, 2.200, -0.300) });
    d.cel(S([[-2, -86 - br], [10, -104 - br], [24, -100 - br], [16, -92 - br], [6, -84 - br]]), '#c0435a', { lw: 2.600, off: 1.500 });
    d.limb([[8, -58 - br], [50, -66 - br]], GOLD, 3.200, false); d.cel(P([[46, -73 - br], [60, -79 - br], [60, -55 - br], [46, -60 - br]]), GOLD, { lw: 2.600, off: 1.400 });
    d.cel(P([[18, -58 - br], [44, -63 - br], [44 + sway, -34 - br], [32 + sway, -40 - br], [20 + sway, -30 - br]]), '#6b4fa8', { lw: 2.600, off: 1.600 }); d.flat(P([[31 + sway * 0.500, -55 - br], [36 + sway * 0.500, -48 - br], [31 + sway * 0.500, -41 - br], [26 + sway * 0.500, -48 - br]]), GOLD, 1.600);
  },
};
export function drawHero(ctx, cls, cx, bottom, size, t = 0, opts = {}) {
  const k = size / 100; ctx.save(); ctx.translate(cx, bottom); ctx.scale(opts.flip ? -k : k, k);
  if (!opts.noShadow) { ctx.fillStyle = 'rgba(4,8,12,.35)'; E(0, 0, 30, 5)(ctx); ctx.fill(); }
  (HERO[cls] || NPC[cls] || HERO.runolamacz)(kit(ctx, opts.mono || null), ctx, t, opts); ctx.restore();
}
