// Areny oprawy 3.0: trzy plany (niebo, daleka sylwetka, ziemia) + jeden efekt atmosfery na region
// + rekwizyt strażnika za bossem. Statyczna część rysowana raz do bufora (bez kosztu na klatkę).
import { tone, OUT } from './art3.js';

const SPEC = {
  podgrodzie: { sky: ['#2a1c14', '#8a4a28'], sun: '#d9803f', far: '#3a2418', mid: '#2e1d14', ground: '#22170f', edge: '#5a3a24', stone: '#3b2a1e', mote: '232,184,135' },
  krypty: { sky: ['#141228', '#3a3470'], sun: null, far: '#1d1a3c', mid: '#17142f', ground: '#141127', edge: '#3d3870', stone: '#221e42', mote: '207,238,245' },
  kuznie: { sky: ['#1c0c07', '#5a2614'], sun: null, far: '#2a130c', mid: '#21100a', ground: '#1a0d08', edge: '#6a3018', stone: '#301a12', mote: '255,170,80' },
  korona: { sky: ['#1d2238', '#6a7aa8'], sun: '#e8d9b0', far: '#3a3f5c', mid: '#2c3048', ground: '#3b3a4c', edge: '#8a88a0', stone: '#4a4960', mote: '230,236,255' },
};

const cache = new Map();
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function paint(c, id, w, h, boss, cx) {
  const S = SPEC[id] || SPEC.podgrodzie, r = rng(id.length * 7919 + 13), gy = h * 0.8;
  // 1. niebo (jedyny gradient: dwa przystanki)
  const g = c.createLinearGradient(0, 0, 0, gy); g.addColorStop(0, S.sky[0]); g.addColorStop(1, S.sky[1]);
  c.fillStyle = g; c.fillRect(0, 0, w, gy);
  if (S.sun) { c.fillStyle = S.sun; c.globalAlpha = 0.55; c.beginPath(); c.arc(cx + w * 0.08, gy - h * 0.18, h * 0.2, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1; }
  // 2. daleka sylwetka
  c.fillStyle = S.far; c.beginPath(); c.moveTo(0, gy);
  if (id === 'krypty') {
    // rząd łuków krypty z kolumnami
    const aw = Math.max(70, h * 0.62), top = gy - h * 0.6;
    c.lineTo(0, top);
    for (let x = 0; x < w + aw; x += aw) { c.lineTo(x, top); c.lineTo(x + aw * 0.12, top); }
    c.lineTo(w, top); c.lineTo(w, gy); c.closePath(); c.fill();
    c.fillStyle = S.sky[1];
    for (let x = 0; x < w + aw; x += aw) { const ax = x + aw * 0.14, aww = aw * 0.72, ab = gy - h * 0.06; c.beginPath(); c.moveTo(ax, ab); c.lineTo(ax, top + aww * 0.5 + 8); c.arc(ax + aww / 2, top + aww * 0.5 + 8, aww / 2, Math.PI, 0); c.lineTo(ax + aww, ab); c.closePath(); c.fill(); }
    // sople z łuków
    c.fillStyle = tone(S.far, 0.18);
    for (let x = 0; x < w; x += 9 + r() * 14) { const l = 4 + r() * 12; c.beginPath(); c.moveTo(x, top); c.lineTo(x + 3, top + l); c.lineTo(x + 6, top); c.fill(); }
  } else if (id === 'kuznie') {
    // hala kuźni: ściana z kominami-piecami, w każdym żarzący się otwór
    const top = gy - h * 0.62;
    c.lineTo(0, top); c.lineTo(w, top); c.lineTo(w, gy); c.closePath(); c.fill();
    const sp = Math.max(80, h * 0.7);
    for (let x = sp * 0.3; x < w + sp; x += sp) {
      const fw = sp * 0.42, fh = h * 0.42;
      c.fillStyle = S.mid; c.beginPath(); c.moveTo(x - fw / 2, gy); c.lineTo(x - fw / 2, gy - fh); c.lineTo(x - fw * 0.2, gy - fh - 14); c.lineTo(x - fw * 0.2, 0); c.lineTo(x + fw * 0.2, 0); c.lineTo(x + fw * 0.2, gy - fh - 14); c.lineTo(x + fw / 2, gy - fh); c.lineTo(x + fw / 2, gy); c.closePath(); c.fill();
      const mw = fw * 0.5, mt = gy - fh * 0.5;
      c.fillStyle = '#c8541f'; c.beginPath(); c.moveTo(x - mw / 2, gy); c.lineTo(x - mw / 2, mt + mw / 2); c.arc(x, mt + mw / 2, mw / 2, Math.PI, 0); c.lineTo(x + mw / 2, gy); c.closePath(); c.fill();
      c.fillStyle = '#f0a040'; c.fillRect(x - mw * 0.3, gy - fh * 0.2, mw * 0.6, fh * 0.2);
    }
    // łańcuchy z sufitu
    c.strokeStyle = tone(S.far, 0.12); c.lineWidth = 2;
    for (let x = sp * 0.8; x < w; x += sp) { const l = h * (0.15 + r() * 0.2); c.beginPath(); c.moveTo(x, 0); c.lineTo(x, l); c.stroke(); c.beginPath(); c.arc(x, l + 4, 4, 0, Math.PI * 2); c.stroke(); }
  } else if (id === 'korona') {
    // szczyt Muru: chmury poniżej, w oddali kolejne wieże z blankami
    c.lineTo(0, gy - h * 0.2); c.lineTo(w, gy - h * 0.26); c.lineTo(w, gy); c.closePath(); c.fill();
    c.fillStyle = tone(S.sky[1], 0.12);
    for (let i = 0; i < 6; i++) { const cx2 = r() * w, cy = gy - h * (0.1 + r() * 0.12); c.beginPath(); c.ellipse(cx2, cy, 40 + r() * 50, 7 + r() * 5, 0, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = S.mid;
    for (let x = 10 + r() * 30; x < w; x += 70 + r() * 90) {
      const tw = 16 + r() * 16, th = h * (0.28 + r() * 0.24), tb = gy;
      c.fillRect(x, tb - th, tw, th);
      for (let k = 0; k < 3; k++) c.fillRect(x - 2 + k * (tw / 2.5), tb - th - 6, tw / 5 + 2, 6);
    }
  } else {
    // Podgrodzie: dachy i wieżyczki miasta pod Murem, nad nimi korona Muru
    const wallTop = gy - h * 0.52;
    c.lineTo(0, wallTop);
    for (let x = 0; x < w; x += 18) { c.lineTo(x, wallTop); c.lineTo(x, wallTop - 7); c.lineTo(x + 10, wallTop - 7); c.lineTo(x + 10, wallTop); }
    c.lineTo(w, wallTop); c.lineTo(w, gy); c.closePath(); c.fill();
    c.fillStyle = S.mid;
    let x = -10;
    while (x < w) {
      const bw = 26 + r() * 34, bh = h * (0.16 + r() * 0.16), roof = r() < 0.5;
      c.beginPath(); c.moveTo(x, gy); c.lineTo(x, gy - bh);
      if (roof) c.lineTo(x + bw / 2, gy - bh - bw * 0.45); else c.lineTo(x + bw * 0.1, gy - bh - 6), c.lineTo(x + bw * 0.9, gy - bh - 6);
      c.lineTo(x + bw, gy - bh); c.lineTo(x + bw, gy); c.closePath(); c.fill();
      if (r() < 0.35) { c.fillStyle = 'rgba(255,190,110,.55)'; c.fillRect(x + bw * 0.4, gy - bh * 0.6, 4, 5); c.fillStyle = S.mid; }
      x += bw + 2 + r() * 10;
    }
  }
  // rekwizyt strażnika (za bossem)
  if (boss && id === 'podgrodzie') {
    // niedokończony mur na rusztowaniu + żuraw budowlany
    const bx = cx - h * 0.55, bw = h * 1.1, top = gy - h * 0.5;
    c.fillStyle = tone(S.stone, -0.1); c.fillRect(bx, top, bw, gy - top);
    c.strokeStyle = tone(S.stone, 0.12); c.lineWidth = 1.5;
    for (let yy = top, row = 0; yy < gy; yy += 12, row++) { c.beginPath(); c.moveTo(bx, yy); c.lineTo(bx + bw, yy); c.stroke(); for (let xx = bx + (row % 2) * 12; xx < bx + bw; xx += 24) { c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx, yy + 12); c.stroke(); } }
    c.fillStyle = tone(S.stone, 0.05); for (const [ox, oy] of [[0.08, 1], [0.22, 1], [0.15, 2], [0.7, 1]]) c.fillRect(bx + bw * ox, top - oy * 10, 22, 9); // niedokończone rzędy
    c.strokeStyle = tone(S.mid, -0.2); c.lineWidth = 3;
    for (const px of [bx - 6, bx + bw * 0.5, bx + bw + 6]) { c.beginPath(); c.moveTo(px, gy); c.lineTo(px, top - 18); c.stroke(); }
    c.beginPath(); c.moveTo(bx - 10, top - 12); c.lineTo(bx + bw + 10, top - 12); c.stroke();
    c.beginPath(); c.moveTo(bx + bw + 6, top - 18); c.lineTo(bx + bw + 6, top - h * 0.28); c.lineTo(bx + bw - h * 0.5, top - h * 0.22); c.stroke();
    c.lineWidth = 1.5; c.beginPath(); c.moveTo(bx + bw - h * 0.42, top - h * 0.23); c.lineTo(bx + bw - h * 0.42, top - 4); c.stroke();
  }
  if (boss && id === 'krypty') {
    // lodowe kolumny-kryształy tronu za Szronowcem
    for (const [dx, hh, ww] of [[-0.62, 0.62, 0.16], [-0.42, 0.44, 0.11], [0.46, 0.56, 0.14], [0.64, 0.38, 0.1]]) {
      const px = cx + dx * h, top = gy - h * hh, pw = h * ww;
      c.fillStyle = '#5e86a8'; c.beginPath(); c.moveTo(px - pw / 2, gy); c.lineTo(px - pw / 2, top + pw * 0.6); c.lineTo(px, top); c.lineTo(px + pw / 2, top + pw * 0.6); c.lineTo(px + pw / 2, gy); c.closePath(); c.fill();
      c.fillStyle = '#7fa8c6'; c.beginPath(); c.moveTo(px - pw / 2, gy); c.lineTo(px - pw / 2, top + pw * 0.6); c.lineTo(px, top); c.lineTo(px, gy); c.closePath(); c.fill();
    }
  }
  if (boss && id === 'kuznie') {
    // wielki tygiel na łańcuchach za Hutnikiem
    const tx = cx, ty = gy - h * 0.5, tw = h * 0.5;
    c.strokeStyle = '#4a3a34'; c.lineWidth = 3;
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(tx + s * tw * 0.45, ty); c.lineTo(tx + s * tw * 0.2, 0); c.stroke(); }
    c.fillStyle = '#3a3438'; c.beginPath(); c.moveTo(tx - tw / 2, ty); c.lineTo(tx + tw / 2, ty); c.lineTo(tx + tw * 0.38, ty + tw * 0.5); c.lineTo(tx - tw * 0.38, ty + tw * 0.5); c.closePath(); c.fill();
    c.fillStyle = '#4c454a'; c.beginPath(); c.moveTo(tx - tw / 2, ty); c.lineTo(tx - tw * 0.1, ty); c.lineTo(tx - tw * 0.14, ty + tw * 0.5); c.lineTo(tx - tw * 0.38, ty + tw * 0.5); c.closePath(); c.fill();
    c.fillStyle = '#e07a2a'; c.beginPath(); c.ellipse(tx, ty, tw / 2, tw * 0.1, 0, 0, Math.PI * 2); c.fill();
  }
  if (boss && id === 'korona') {
    // niedokończona korona Muru: wielkie bloki ułożone schodami po obu stronach
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
      const bw = h * 0.16, bh = h * 0.11, bx = cx + s * (h * 0.36 + k * bw * 0.5) - bw / 2, by = gy - bh * (k + 1);
      c.fillStyle = tone(S.stone, k % 2 ? 0.05 : -0.05); c.fillRect(bx, by, bw, bh - 2);
      c.fillStyle = tone(S.stone, 0.22); c.fillRect(bx, by, bw, 3);
    }
  }
  // 3. ziemia
  c.fillStyle = S.ground; c.fillRect(0, gy, w, h - gy);
  c.fillStyle = S.edge; c.fillRect(0, gy, w, 2);
  c.fillStyle = S.stone;
  for (let i = 0; i < w / 22; i++) { const sx = r() * w, sy = gy + 5 + r() * (h - gy - 8), sw = 5 + r() * 10; c.beginPath(); c.ellipse(sx, sy, sw, sw * 0.32, 0, 0, Math.PI * 2); c.fill(); }
}

export function drawArena3(ctx, id, x, y, w, h, t, o = {}) {
  const dpr = o.dpr || 1, key = [id, Math.round(w), Math.round(h), o.boss ? 1 : 0, Math.round(o.cx), dpr].join('|');
  let cv = cache.get(key);
  if (!cv) {
    cv = document.createElement('canvas'); cv.width = Math.ceil(w * dpr); cv.height = Math.ceil(h * dpr);
    const c = cv.getContext('2d'); c.scale(dpr, dpr); paint(c, id, w, h, o.boss, o.cx - x);
    if (cache.size > 6) cache.delete(cache.keys().next().value);
    cache.set(key, cv);
  }
  ctx.drawImage(cv, x, y, w, h);
  // atmosfera (animowana, kilkanaście prostych kształtów)
  const S = SPEC[id] || SPEC.podgrodzie, gy = y + h * 0.8;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  if (id === 'krypty') {
    for (let i = 0; i < 16; i++) { // płatki szronu
      const k = (t * (0.05 + (i % 4) * 0.012) + i * 0.137) % 1, px = x + ((i * 97.3) % w) + Math.sin(t + i) * 8, py = y + k * h;
      ctx.fillStyle = `rgba(${S.mote},${0.5 * Math.sin(k * Math.PI)})`; ctx.fillRect(px, py, 2, 2);
    }
    for (let i = 0; i < 2; i++) { // mgła przy ziemi
      const mx = x + ((t * (12 + i * 6) + i * w * 0.5) % (w + 240)) - 120;
      ctx.fillStyle = 'rgba(123,224,255,.08)'; ctx.beginPath(); ctx.ellipse(mx, gy + 2, 140, 12, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else if (id === 'kuznie') {
    for (let i = 0; i < 14; i++) { // żarzące się drobiny unoszące się w górę
      const k = (t * (0.08 + (i % 4) * 0.02) + i * 0.157) % 1, px = x + ((i * 113.1) % w) + Math.sin(t * 2 + i) * 6, py = gy - k * h * 0.8;
      ctx.fillStyle = `rgba(${S.mote},${0.7 * (1 - k)})`; ctx.fillRect(px, py, 2, 2);
    }
    if (o.boss && o.phase2) { ctx.fillStyle = `rgba(224,122,42,${0.18 + 0.06 * Math.sin(t * 3)})`; ctx.fillRect(x, gy, w, 3); }
  } else if (id === 'korona') {
    for (let i = 0; i < 7; i++) { // smugi wiatru przelatujące poziomo
      const k = (t * (0.25 + (i % 3) * 0.08) + i * 0.31) % 1, px = x - 60 + k * (w + 120), py = y + h * (0.12 + ((i * 0.137) % 0.6));
      ctx.fillStyle = `rgba(${S.mote},${0.22 * Math.sin(k * Math.PI)})`; ctx.fillRect(px, py, 38, 1.5);
    }
  } else {
    for (let i = 0; i < 12; i++) { // kurz w świetle zachodu
      const k = (t * (0.03 + (i % 3) * 0.01) + i * 0.173) % 1, px = x + ((i * 131.7 + t * 6) % w), py = gy - k * h * 0.7;
      ctx.fillStyle = `rgba(${S.mote},${0.4 * Math.sin(k * Math.PI)})`; ctx.fillRect(px, py, 2, 2);
    }
    if (o.boss && o.phase2) for (let i = 0; i < 6; i++) { // iskry z kuźni Murarza w fazie 2
      const k = (t * 0.7 + i / 6) % 1, px = o.cx + Math.sin(i * 2.3) * h * 0.4 + Math.sin(t * 3 + i) * 6, py = gy - k * h * 0.6;
      ctx.fillStyle = `rgba(255,${150 + i * 12},70,${1 - k})`; ctx.fillRect(px, py, 2.5, 2.5);
    }
  }
  ctx.restore();
}
