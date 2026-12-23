// Wrogowie v2: wektorowe postacie z własną sylwetką, kolorem i ruchem.
// Układ lokalny: x od −50 do 50, y od −100 (góra) do 0 (ziemia). Skala = size / 100.
// Błysk trafienia: drugi przebieg z jedną białą barwą (bez offscreen canvas i shadowBlur).

const OUT = '#14232a';

function make(ctx, mono) {
  const col = (c) => (mono ? mono : c);
  const api = {
    col,
    ell(x, y, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2); },
    poly(pts) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); },
    fill(c, stroke = true, lw = 2.6) { ctx.fillStyle = col(c); ctx.fill(); if (stroke) { ctx.strokeStyle = col(OUT); ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); } },
    line(pts, c, lw) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.strokeStyle = col(c); ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); },
    // Świecące oko: półprzezroczysta poświata + jasny rdzeń + odblask.
    eye(x, y, r, c, open = 1) {
      if (open < 0.15) { api.line([[x - r, y], [x + r, y]], OUT, r * 0.6); return; }
      if (!mono) { ctx.globalAlpha = 0.3; api.ell(x, y, r * 2, r * 2 * open); ctx.fillStyle = c; ctx.fill(); ctx.globalAlpha = 1; }
      api.ell(x, y, r, r * open); api.fill(c, true, 1.6);
      if (!mono) { api.ell(x - r * 0.3, y - r * 0.35 * open, r * 0.32, r * 0.32 * open); ctx.fillStyle = '#ffffffcc'; ctx.fill(); }
    },
  };
  return api;
}

const blinkAt = (t, seed) => { const k = (t + seed) % 3.7; return k > 3.55 ? Math.abs(k - 3.625) / 0.075 : 1; };

const ART = {
  // Kamienny Szczur: niski, długi, ogon w ruchu, nos węszy.
  szczur(d, ctx, t) {
    const sniff = Math.sin(t * 9) * (Math.sin(t * 0.8) > 0.3 ? 1.2 : 0);
    const tw = Math.sin(t * 2.6) * 10;
    d.line([[-30, -22], [-44, -30 + tw * 0.4], [-52, -46 + tw]], '#5f6a76', 5);
    d.ell(-14, -6, 7, 5); d.fill('#4f5964');
    d.ell(16, -6, 7, 5); d.fill('#4f5964');
    d.ell(-2, -26, 34, 21); d.fill('#7d8896');
    d.poly([[-22, -40], [-8, -46], [4, -42], [-10, -34]]); d.fill('#5f6a76', false);
    d.poly([[-28, -26], [-20, -30], [-14, -24]]); d.fill('#5f6a76', false);
    d.ell(2, -15, 22, 8); d.fill('#a7b0ba', false);
    d.line([[-8, -38], [-2, -30], [6, -33]], '#4f5964', 1.6);
    d.ell(30, -36, 17, 15); d.fill('#8a95a2');
    d.poly([[40, -42], [54 + sniff, -32], [40, -25]]); d.fill('#8a95a2');
    d.ell(54 + sniff, -32, 3.2, 3.2); d.fill('#e07a86', false);
    d.ell(22, -52, 9, 10); d.fill('#8a95a2'); d.ell(22, -51, 5, 6); d.fill('#e3a1a8', false);
    d.eye(36, -40, 4, '#ff4f4f', blinkAt(t, 0.4));
    d.line([[48, -30], [60, -27]], '#c9d1d9', 1); d.line([[48, -28], [59, -22]], '#c9d1d9', 1);
  },
  // Skrzat Gruzownik: zielony, uszy, worek kamieni, podrzuca głaz.
  skrzat(d, ctx, t) {
    const hop = Math.abs(Math.sin(t * 3)) * 3, toss = (Math.sin(t * 3) + 1) / 2;
    ctx.save(); ctx.translate(0, -hop);
    d.ell(-22, -34, 22, 24); d.fill('#7a5a3c');
    d.ell(-30, -52, 7, 6); d.fill('#9aa1a6'); d.ell(-18, -56, 6, 5); d.fill('#8b9196'); d.ell(-34, -42, 5, 4); d.fill('#a3a9ad');
    d.line([[-22, -58], [-14, -66], [-6, -60]], '#5a4029', 3);
    d.ell(-6, -6, 6, 4); d.fill('#3f3a33'); d.ell(10, -6, 6, 4); d.fill('#3f3a33');
    d.poly([[-14, -10], [18, -10], [14, -34], [-10, -34]]); d.fill('#a0573e');
    d.line([[-12, -20], [16, -20]], '#7b3f2c', 2);
    d.ell(2, -48, 17, 15); d.fill('#8fbf5a');
    d.poly([[-14, -52], [-32, -62], [-12, -44]]); d.fill('#8fbf5a');
    d.poly([[18, -52], [36, -62], [16, -44]]); d.fill('#8fbf5a');
    d.eye(-4, -50, 3.6, '#ffe14f', blinkAt(t, 1.1)); d.eye(9, -50, 3.6, '#ffe14f', blinkAt(t, 1.1));
    d.line([[-3, -40], [3, -38], [9, -40]], '#3b5a24', 1.8);
    d.line([[16, -30], [26, -44 - toss * 10]], '#8fbf5a', 5);
    d.ell(28, -52 - toss * 14, 8, 7, 0.3 + toss); d.fill('#9aa1a6');
    ctx.restore();
  },
  // Kolczasty Pająk: fioletowy, kolce na odwłoku, 8 nóg w ruchu, gromada zielonych oczu.
  pajak(d, ctx, t) {
    const body = -30 + Math.sin(t * 4) * 1.5;
    for (let i = 0; i < 4; i++) for (const side of [-1, 1]) {
      const ph = Math.sin(t * 6 + i * 1.3 + (side > 0 ? 0.6 : 0)) * 4;
      const bx = -6 + i * 7, kx = bx + side * (16 + i * 2), fx = bx + side * (30 + i * 4);
      d.line([[bx, body], [kx, body - 18 - ph], [fx, -2 + (i % 2 ? ph * 0.3 : 0)]], i % 2 ? '#5b3a75' : '#43285a', 3);
    }
    d.ell(-18, body - 4, 26, 20); d.fill('#7a4f9a');
    for (let i = 0; i < 5; i++) { const x = -36 + i * 9; d.poly([[x, body - 16 + Math.abs(i - 2) * 2], [x + 4, body - 34 + Math.abs(i - 2) * 3], [x + 8, body - 16 + Math.abs(i - 2) * 2]]); d.fill('#c78bf0'); }
    d.ell(-18, body + 2, 12, 6); d.fill('#5b3a75', false);
    d.ell(14, body, 16, 13); d.fill('#8d63ad');
    d.line([[22, body + 8], [26, body + 14]], '#e6d8ef', 2.4); d.line([[16, body + 9], [17, body + 15]], '#e6d8ef', 2.4);
    const o = blinkAt(t, 2);
    d.eye(18, body - 4, 3.2, '#7dff8a', o); d.eye(10, body - 4, 3.2, '#7dff8a', o); d.eye(14, body - 10, 2.2, '#7dff8a', o); d.eye(22, body - 9, 2, '#7dff8a', o);
  },
  // Żywy Mur: cegły z twarzą, oddycha, cegły lekko się przesuwają.
  mur(d, ctx, t) {
    const br = Math.sin(t * 2) * 1.2;
    d.poly([[-40, 0], [40, 0], [38, -86 - br], [-38, -86 - br]]); d.fill('#3a2418');
    for (let r = 0; r < 6; r++) {
      const y = -14 * (r + 1) - br * (r / 6), off = r % 2 ? 13 : 0;
      for (let c = -1; c < 4; c++) {
        const x0 = Math.max(-38, -38 + c * 26 + off), x1 = Math.min(38, -38 + c * 26 + off + 24);
        if (x1 - x0 < 6) continue;
        const sh = Math.sin(t * 1.5 + r * 2 + c) * 0.8;
        ctx.beginPath(); ctx.rect(x0 + sh, y + 1, x1 - x0, 12); d.fill((r + c) % 3 ? '#b5704a' : '#a0623f', false);
        ctx.beginPath(); ctx.rect(x0 + sh + 2, y + 2, x1 - x0 - 4, 2.5); d.fill('#d08a62', false);
      }
    }
    const o = blinkAt(t, 0.7);
    d.ell(-14, -56 - br, 9, 7); d.fill('#2a170f', false); d.ell(14, -56 - br, 9, 7); d.fill('#2a170f', false);
    d.eye(-14, -56 - br, 4.6, '#ffd04f', o); d.eye(14, -56 - br, 4.6, '#ffd04f', o);
    d.line([[-22, -66 - br], [-6, -63 - br]], '#2a170f', 3); d.line([[22, -66 - br], [6, -63 - br]], '#2a170f', 3);
    const mo = 3 + Math.max(0, Math.sin(t * 2)) * 4;
    d.poly([[-14, -34 - br], [14, -34 - br], [10, -34 - br + mo], [-10, -34 - br + mo]]); d.fill('#1a0d08', false);
    d.poly([[-40, -86 - br], [40, -86 - br], [36, -80 - br], [-36, -80 - br]]); d.fill('#8a4f33');
  },
  // Łupkowy Nietoperz: unosi się, macha skrzydłami, pomarańczowe oczy.
  nietoperz(d, ctx, t) {
    const fl = Math.sin(t * 9), hover = Math.sin(t * 3) * 4;
    ctx.save(); ctx.translate(0, -hover);
    for (const s of [-1, 1]) {
      const up = fl * 14;
      d.poly([[s * 8, -52], [s * 30, -70 - up], [s * 50, -60 - up * 1.2], [s * 44, -44 - up * 0.6], [s * 34, -48 - up * 0.4], [s * 26, -36 - up * 0.3], [s * 14, -40]]);
      d.fill('#46566b');
      d.line([[s * 12, -50], [s * 30, -68 - up]], '#2c3846', 1.6); d.line([[s * 12, -48], [s * 34, -48 - up * 0.4]], '#2c3846', 1.6);
    }
    d.ell(0, -46, 15, 17); d.fill('#5d6f86');
    d.poly([[-11, -58], [-14, -74], [-3, -62]]); d.fill('#5d6f86'); d.poly([[11, -58], [14, -74], [3, -62]]); d.fill('#5d6f86');
    d.ell(0, -40, 8, 6); d.fill('#7b8ca3', false);
    const o = blinkAt(t, 1.6);
    d.eye(-6, -52, 3.6, '#ff8a3d', o); d.eye(6, -52, 3.6, '#ff8a3d', o);
    d.poly([[-4, -42], [-2, -37], [0, -42]]); d.fill('#eef2f6', false); d.poly([[0, -42], [2, -37], [4, -42]]); d.fill('#eef2f6', false);
    d.line([[-5, -30], [-6, -24]], '#34404f', 2.4); d.line([[5, -30], [6, -24]], '#34404f', 2.4);
    ctx.restore();
  },
  // Ognista Salamandra (0.8): nisko przy ziemi, zwinięty ogon, grzbiet z płomieni, które migoczą.
  salamandra(d, ctx, t, o) {
    const sway = Math.sin(t * 2.2) * 3, fl = (i) => Math.sin(t * 10 + i * 1.7) * 3;
    d.poly([[-20, -26], [-40, -28 - sway], [-50, -40 - sway], [-44, -52 - sway], [-36, -44 - sway], [-40, -36], [-26, -34]]); d.fill('#c2451f');
    for (const [x, s2] of [[-20, 1], [-2, -1], [16, 1]]) { d.poly([[x - 6, -10], [x - 9 + s2 * 2, 0], [x + 1, 0], [x + 4, -12]]); d.fill('#9b3417'); }
    d.ell(-2, -26, 30, 15); d.fill('#e2582a');
    for (let i = 0; i < 4; i++) { const x = -22 + i * 12; d.poly([[x - 6, -36], [x, -54 - fl(i) - (i % 2) * 4], [x + 6, -36]]); d.fill(i % 2 ? '#ffb347' : '#ff8a3d', true, 1.8); }
    d.ell(-2, -20, 22, 7); d.fill('#ffb070', false);
    d.ell(32, -34, 17, 12, -0.2); d.fill('#e2582a');
    d.ell(44, -30, 8, 5, -0.2); d.fill('#e2582a', false);
    const op = blinkAt(t, 0.9);
    d.eye(34, -40, 4, '#fff3a0', op);
    d.line([[40, -28], [48, -29]], OUT, 1.6);
    if (!o.mono) { for (let i = 0; i < 3; i++) { const k = (t * 1.3 + i / 3) % 1; ctx.globalAlpha = (1 - k) * 0.8; d.ell(-10 + i * 12, -56 - k * 34, 2.5, 3.5); ctx.fillStyle = '#ffd36b'; ctx.fill(); } ctx.globalAlpha = 1; }
  },
  // Kruk Burzojad (0.8): czarno-granatowy kruk, oko jak żółta iskra, połyka błyskawice.
  kruk(d, ctx, t, o) {
    const fl = Math.sin(t * 3) * 6, hop = Math.abs(Math.sin(t * 1.6)) * 2;
    ctx.save(); ctx.translate(0, -hop);
    d.line([[-6, -16], [-8, 0]], '#d8b25a', 3); d.line([[6, -16], [8, 0]], '#d8b25a', 3);
    d.poly([[-14, -30], [-48, -22], [-40, -32], [-46, -38], [-20, -40]]); d.fill('#1d2433');
    d.ell(0, -44, 24, 28); d.fill('#283246');
    d.poly([[-6, -60], [-40, -44 - fl], [-34, -30 - fl * 0.5], [-10, -28]]); d.fill('#1d2433');
    d.ell(4, -38, 13, 16); d.fill('#34405a', false);
    d.ell(12, -76, 15, 14); d.fill('#283246');
    d.poly([[24, -80], [46, -72], [24, -68]]); d.fill('#c9c0a8');
    d.line([[25, -74], [40, -73]], OUT, 1.4);
    const op = blinkAt(t, 2.1);
    d.eye(15, -80, 3.8, '#ffe14d', op);
    // iskra przy dziobie: kruk „połyka” błyskawice
    const k = (t * 1.7) % 1;
    if (k < 0.5) d.line([[50, -90], [44, -82], [50, -80], [44, -70]], o.mono ? '#fff' : '#ffd36b', 2.2);
    ctx.restore();
  },
  // Golem Strażnik: masywny głaz, mech, pulsujące niebieskie pęknięcia, wielkie pięści.
  golem(d, ctx, t, o) {
    const br = Math.sin(t * 1.6) * 1.5, glow = 0.55 + 0.45 * Math.sin(t * 2.4);
    const crack = o.mono ? o.mono : `rgba(95,225,255,${0.55 + glow * 0.45})`;
    d.ell(-16, -8, 13, 8); d.fill('#4b5655'); d.ell(16, -8, 13, 8); d.fill('#4b5655');
    d.poly([[-34, -14], [34, -14], [40, -52 - br], [26, -76 - br], [-26, -76 - br], [-40, -52 - br]]); d.fill('#7e8b8a');
    d.poly([[-30, -60 - br], [-14, -72 - br], [4, -68 - br], [-8, -58 - br]]); d.fill('#94a1a0', false);
    d.line([[-12, -50], [-4, -38], [-10, -26]], crack, 3); d.line([[10, -56], [16, -40], [8, -30]], crack, 3);
    d.ell(-24, -74 - br, 10, 4); d.fill('#5c8f4a', false); d.ell(20, -76 - br, 8, 3.5); d.fill('#6aa356', false);
    d.ell(-46, -34 - br * 0.6, 13, 15); d.fill('#6e7b7a'); d.ell(46, -34 - br * 0.6, 13, 15); d.fill('#6e7b7a');
    d.line([[-46, -40], [-46, -30]], '#4b5655', 2); d.line([[46, -40], [46, -30]], '#4b5655', 2);
    d.poly([[-14, -78 - br], [14, -78 - br], [16, -96 - br], [-16, -96 - br]]); d.fill('#6e7b7a');
    ctx.beginPath(); ctx.rect(-12, -90 - br, 24, 6); d.fill(OUT, false);
    const ga = ctx.globalAlpha; if (!o.mono) ctx.globalAlpha = 0.6 + glow * 0.4;
    ctx.beginPath(); ctx.rect(-10, -89 - br, 20, 4); d.fill('#5fe1ff', false); ctx.globalAlpha = ga;
  },
  // Wiedźma Klątw: unosi się, kapelusz, szata faluje, krążą przeklęte runy.
  // Pożeracz Barw (1.0.2, elita): gruba, kamienna paszcza; wokół krążą runy czterech kolorów i znikają w niej.
  pozeracz(d, ctx, t, o) {
    const br = Math.sin(t * 1.8) * 2, chew = Math.max(0, Math.sin(t * 3.2)) * 6;
    const cols = ['#ff5a4f', '#4aa8ff', '#63d66b', '#ffd36b'];
    const bits = cols.map((c, i) => { const a = t * 1.1 + i * Math.PI / 2, k = ((t * 0.35 + i * 0.25) % 1); return { c, a, r: 44 * (1 - k * 0.7), y: -50 + Math.sin(a) * 12 * (1 - k * 0.7), k }; });
    const bit = (b) => { const x = Math.cos(b.a) * b.r, sz = 7 * (1 - b.k * 0.6); ctx.save(); ctx.translate(x, b.y); ctx.rotate(b.a); d.poly([[-sz, -sz], [sz, -sz], [sz, sz], [-sz, sz]]); d.fill(b.c, true, 1.4); ctx.restore(); };
    bits.filter((b) => Math.sin(b.a) < 0).forEach(bit);
    d.ell(-18, -6, 12, 6); d.fill('#4b3a55'); d.ell(18, -6, 12, 6); d.fill('#4b3a55');
    d.ell(0, -40 - br, 36, 34); d.fill('#6e5a7e');
    d.ell(-12, -60 - br, 10, 6, -0.4); d.fill('#85709a', false);
    // paszcza
    d.ell(0, -32 - br + chew * 0.3, 24, 9 + chew); d.fill('#1c1024');
    const teeth = [-16, -8, 0, 8, 16];
    teeth.forEach((x) => { d.poly([[x - 3.5, -40 - br + chew * 0.3 - 2], [x + 3.5, -40 - br + chew * 0.3 - 2], [x, -33 - br]]); d.fill('#efe6d8', true, 1.2); });
    if (!o.mono) { ctx.globalAlpha = 0.5; d.ell(0, -30 - br + chew * 0.5, 12, 3 + chew * 0.4); ctx.fillStyle = cols[Math.floor(t * 1.5) % 4]; ctx.fill(); ctx.globalAlpha = 1; }
    const ob = blinkAt(t, 1.7);
    d.eye(-12, -60 - br, 4.5, '#ff7ad9', ob); d.eye(12, -60 - br, 4.5, '#ff7ad9', ob);
    d.line([[-20, -68 - br], [-6, -64 - br]], '#2b1e33', 3); d.line([[20, -68 - br], [6, -64 - br]], '#2b1e33', 3);
    bits.filter((b) => Math.sin(b.a) >= 0).forEach(bit);
  },
  wiedzma(d, ctx, t, o) {
    const fl = Math.sin(t * 2) * 4;
    const runes = [0, 1, 2].map((i) => t * 1.3 + i * (Math.PI * 2 / 3));
    const back = runes.filter((a) => Math.sin(a) < 0), front = runes.filter((a) => Math.sin(a) >= 0);
    const rune = (a) => { const x = Math.cos(a) * 38, y = -48 + Math.sin(a) * 10 - fl; ctx.save(); ctx.translate(x, y); ctx.rotate(a); d.poly([[-6, -6], [6, -6], [6, 6], [-6, 6]]); d.fill('#2e2440', true, 1.6); d.line([[-3, -3], [3, 3], [3, -3]], '#c8ff4f', 1.6); ctx.restore(); };
    back.forEach(rune);
    ctx.save(); ctx.translate(0, -fl);
    const w = Math.sin(t * 3) * 3;
    d.poly([[-14, -60], [14, -60], [26 + w, -12], [12, -16 + w], [0, -10], [-12, -16 - w], [-26 - w, -12]]); d.fill('#2e2440');
    d.line([[-16, -40], [-26, -34]], '#2e2440', 6); d.line([[16, -40], [30, -46]], '#2e2440', 6);
    d.line([[32, -20], [34, -76]], '#6b4a2f', 3.4);
    if (!o.mono) { ctx.globalAlpha = 0.35; d.ell(34, -80, 10, 10); ctx.fillStyle = '#6bd66b'; ctx.fill(); ctx.globalAlpha = 1; }
    d.ell(34, -80, 5.5, 5.5); d.fill('#6bd66b', true, 1.6);
    d.ell(0, -66, 12, 11); d.fill('#9fbf8f');
    d.poly([[-12, -74], [12, -74], [4, -66], [-4, -66]]); d.fill('#1c1430', false);
    const ob = blinkAt(t, 2.4);
    d.eye(-5, -66, 3, '#c8ff4f', ob); d.eye(5, -66, 3, '#c8ff4f', ob);
    d.poly([[-26, -74], [26, -74], [14, -80], [4, -104 + w], [-6, -84], [-14, -80]]); d.fill('#3b2a55');
    ctx.beginPath(); ctx.rect(-8, -80, 16, 5); d.fill('#c8ff4f', false);
    ctx.restore();
    front.forEach(rune);
  },
  // Pradawny Murarz (boss): kamienny olbrzym w złotym hełmie z młotem. Faza 2: czerwone pęknięcia.
  murarz(d, ctx, t, o) {
    const br = Math.sin(t * 1.4) * 1.6, sw = Math.sin(t * 1.4) * 0.12, p2 = o.phase2;
    const hot = o.mono ? o.mono : p2 ? `rgba(255,59,92,${0.6 + 0.4 * Math.sin(t * 6)})` : '#5c5345';
    d.ell(-16, -6, 14, 7); d.fill('#5c5345'); d.ell(16, -6, 14, 7); d.fill('#5c5345');
    d.poly([[-30, -12], [30, -12], [36, -60 - br], [-36, -60 - br]]); d.fill('#9b8f7c');
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { ctx.beginPath(); ctx.rect(-26 + c * 18 + (r % 2) * 6, -54 + r * 13 - br * 0.5, 15, 10); d.fill('#8a7e6b', false); }
    d.line([[-8, -50], [0, -34], [-6, -20]], hot, p2 ? 3 : 1.6); d.line([[14, -52], [10, -36]], hot, p2 ? 3 : 1.6);
    d.ell(-40, -46 - br, 12, 12); d.fill('#8a7e6b');
    ctx.save(); ctx.translate(40, -48 - br); ctx.rotate(-0.5 + sw);
    d.line([[0, 0], [0, -46]], '#6b4a2f', 5);
    d.poly([[-14, -58], [14, -58], [14, -42], [-14, -42]]); d.fill('#7d7466');
    d.poly([[-14, -58], [14, -58], [14, -54], [-14, -54]]); d.fill(p2 ? '#ff3b5c' : '#ffc83d', false);
    ctx.restore();
    d.ell(40, -48 - br, 11, 11); d.fill('#8a7e6b');
    d.ell(0, -72 - br, 18, 16); d.fill('#a89c88');
    d.poly([[-14, -64 - br], [14, -64 - br], [8, -50 - br], [0, -46 - br], [-8, -50 - br]]); d.fill('#7d7466');
    const ob = blinkAt(t, 3);
    d.eye(-7, -73 - br, 3.6, '#ff3b5c', ob); d.eye(7, -73 - br, 3.6, '#ff3b5c', ob);
    d.poly([[-22, -80 - br], [22, -80 - br], [16, -92 - br], [10, -86 - br], [4, -98 - br], [0, -90 - br], [-4, -98 - br], [-10, -86 - br], [-16, -92 - br]]);
    d.fill(p2 ? '#ff6b3d' : '#ffc83d');
  },
  // Szronowy Upiór (Krypty): przezroczysty duch w lodowym całunie, wokół krąży szron.
  duch(d, ctx, t, o) {
    const fl = Math.sin(t * 1.8) * 5, w = Math.sin(t * 2.6) * 3;
    const ga = ctx.globalAlpha;
    if (!o.mono) { ctx.globalAlpha = ga * 0.35; d.ell(0, -48 - fl, 34, 40); ctx.fillStyle = '#9fe8ff'; ctx.fill(); ctx.globalAlpha = ga; }
    d.poly([[-22, -64 - fl], [22, -64 - fl], [28 + w, -22 - fl], [18, -12 - fl + w], [8, -20 - fl], [0, -8 - fl], [-8, -20 - fl], [-18, -12 - fl - w], [-28 - w, -22 - fl]]);
    d.fill('#c9eef7');
    d.ell(0, -70 - fl, 22, 22); d.fill('#dff6fb');
    d.poly([[-22, -74 - fl], [-10, -96 - fl], [-4, -84 - fl], [4, -100 - fl], [10, -84 - fl], [16, -94 - fl], [22, -74 - fl]]); d.fill('#9fd9ea');
    const ob = blinkAt(t, 1.3);
    d.ell(-8, -70 - fl, 6, 8); d.fill('#14324a', false); d.ell(8, -70 - fl, 6, 8); d.fill('#14324a', false);
    d.eye(-8, -70 - fl, 2.6, '#7be0ff', ob); d.eye(8, -70 - fl, 2.6, '#7be0ff', ob);
    d.line([[-24, -46 - fl], [-40, -40 - fl + w]], '#c9eef7', 6); d.line([[24, -46 - fl], [40, -52 - fl - w]], '#c9eef7', 6);
    for (let k = 0; k < 4; k++) { const a = t * 1.4 + k * Math.PI / 2, x = Math.cos(a) * 40, y = -50 + Math.sin(a) * 14 - fl;
      d.line([[x - 3, y], [x + 3, y]], '#ffffff', 1.6); d.line([[x, y - 3], [x, y + 3]], '#ffffff', 1.6); }
  },
  // Szronowiec (boss Krypt): lodowy kolos z koroną sopli; w piersi bije Serce Lodu (faza 2: odsłonięte).
  szronowiec(d, ctx, t, o) {
    const br = Math.sin(t * 1.2) * 1.8, p2 = o.phase2;
    const beat = 1 + 0.18 * Math.max(0, Math.sin(t * 6)) ** 4;
    d.ell(-18, -6, 15, 7); d.fill('#5d8fa6'); d.ell(18, -6, 15, 7); d.fill('#5d8fa6');
    d.poly([[-32, -12], [32, -12], [42, -56 - br], [30, -74 - br], [-30, -74 - br], [-42, -56 - br]]); d.fill('#a9dcec');
    d.poly([[-30, -60 - br], [-10, -72 - br], [-18, -40], [-30, -30]]); d.fill('#cdeef7', false);
    d.line([[-36, -24], [-26, -40], [-30, -52 - br]], '#ffffff', 1.6); d.line([[30, -20], [22, -44]], '#ffffff', 1.6);
    // ramiona-sople
    d.poly([[-40, -62 - br], [-54, -54 - br], [-60, -20], [-48, -30], [-44, -48]]); d.fill('#8cc7dc');
    d.poly([[40, -62 - br], [54, -54 - br], [60, -20], [48, -30], [44, -48]]); d.fill('#8cc7dc');
    // serce w piersi
    const hc = o.mono ? o.mono : p2 ? '#ff6b8a' : '#7be0ff';
    if (!o.mono) { ctx.globalAlpha = 0.45; d.ell(0, -46 - br, 14 * beat, 14 * beat); ctx.fillStyle = hc; ctx.fill(); ctx.globalAlpha = 1; }
    d.poly([[0, -36 - br], [-9 * beat, -46 - br], [-5 * beat, -54 - br], [0, -50 - br], [5 * beat, -54 - br], [9 * beat, -46 - br]]); d.fill(hc, true, 1.6);
    if (!p2) { ctx.save(); ctx.globalAlpha *= 0.55; d.poly([[-12, -58 - br], [12, -58 - br], [10, -34 - br], [-10, -34 - br]]); d.fill('#dff6fb', false); ctx.restore(); }
    // głowa i korona sopli
    d.ell(0, -82 - br, 17, 14); d.fill('#c9eef7');
    const ob = blinkAt(t, 2.1);
    d.eye(-7, -83 - br, 3.4, p2 ? '#ff6b8a' : '#3fc8ff', ob); d.eye(7, -83 - br, 3.4, p2 ? '#ff6b8a' : '#3fc8ff', ob);
    d.poly([[-20, -90 - br], [-16, -108 - br], [-10, -94 - br], [-4, -114 - br], [2, -96 - br], [8, -112 - br], [12, -94 - br], [18, -106 - br], [20, -90 - br]]);
    d.fill(p2 ? '#bfe9ff' : '#e8fbff');
    if (!o.mono) for (let k = 0; k < 5; k++) { const a = t * 0.9 + k * 1.26, x = Math.cos(a) * 52, y = -60 + Math.sin(a * 1.3) * 26;
      ctx.globalAlpha = 0.7; d.line([[x - 3, y], [x + 3, y]], '#ffffff', 1.4); d.line([[x, y - 3], [x, y + 3]], '#ffffff', 1.4); ctx.globalAlpha = 1; }
  },
};

export const ART_IDS = Object.keys(ART);

export function drawEnemyArt(ctx, id, cx, bottom, size, t = 0, flash = 0, opts = {}) {
  const fn = ART[id]; if (!fn) return null;
  const k = size / 100;
  ctx.save();
  ctx.translate(cx, bottom); ctx.scale(k, k);
  fn(make(ctx, null), ctx, opts.calm ? 0.6 : t, opts);
  if (flash > 0) {
    ctx.globalAlpha = Math.min(1, flash) * 0.85;
    fn(make(ctx, '#ffffff'), ctx, opts.calm ? 0.6 : t, { ...opts, mono: '#ffffff' });
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  return { x: cx - size / 2, y: bottom - size, w: size, h: size };
}
