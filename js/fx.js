// Efekty sceny walki 2.0: odłamki, lecące iskry, pociski, cięcia, napisy i rozpad sylwetki. Bez logiki gry.
import { rr } from './art.js';

export const HEAD = '"Texturina", "Baloo 2", Georgia, "Times New Roman", serif';
export const BODY = '"Baloo 2", system-ui, sans-serif';
export const font = (px, w = 700) => `${w} ${px}px ${BODY}`;
export const head = (px, w = 800) => `${w} ${px}px ${HEAD}`;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const ease = (t) => 1 - (1 - t) ** 3;
export const easeIn = (t) => t * t;
export const backOut = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;

// Kamienna tabliczka ze ściętymi rogami — wspólny kształt paneli na canvasie i w HTML.
export function cut(ctx, x, y, w, h, c = 7) {
  ctx.beginPath(); ctx.moveTo(x + c, y); ctx.lineTo(x + w - c, y); ctx.lineTo(x + w, y + c); ctx.lineTo(x + w, y + h - c);
  ctx.lineTo(x + w - c, y + h); ctx.lineTo(x + c, y + h); ctx.lineTo(x, y + h - c); ctx.lineTo(x, y + c); ctx.closePath();
}
export function slab(ctx, x, y, w, h, o = {}) {
  const c = o.c ?? 7, e = o.edgeW ?? 1.5;
  ctx.fillStyle = o.edge || '#3f5a62'; cut(ctx, x, y, w, h, c); ctx.fill();
  ctx.fillStyle = o.fill || '#17272e'; cut(ctx, x + e, y + e, w - e * 2, h - e * 2, c - e * 0.4); ctx.fill();
  if (o.lit !== false) { ctx.fillStyle = o.lit || 'rgba(255,255,255,.07)'; ctx.fillRect(x + c, y + e, w - c * 2, 2); }
}
export function wrapText(ctx, text, maxW) {
  const out = []; let line = '';
  for (const w of String(text).split(' ')) { const t = line ? `${line} ${w}` : w; if (line && ctx.measureText(t).width > maxW) { out.push(line); line = w; } else line = t; }
  if (line) out.push(line);
  return out;
}

export function createFx(ctx) {
  let bits = [], flyers = [], texts = [], chunks = [], cuts = [];
  const CAP = 280; // tyle drobin naraz wystarcza, a słaby telefon nadal rysuje 60 klatek
  const fx = {
    clear() { bits = []; flyers = []; texts = []; chunks = []; cuts = []; },
    burst(x, y, col, n = 8, speed = 160, size = 5) {
      for (let i = 0; i < n && bits.length < CAP; i++) {
        const a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.8);
        bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, s: size * (0.6 + Math.random() * 0.8), r: Math.random() * 6, col, life: 0.4 + Math.random() * 0.35, t: 0 });
      }
    },
    // iskra po łuku do celu; `hit` woła się przy dotarciu
    fly(x, y, tx, ty, col, o = {}) {
      flyers.push({ x, y, tx, ty, col, t: -(o.delay || 0), life: o.life || 0.4, s: o.size || 6, hit: o.hit, k: o.k || 'spark',
        cx: o.cx ?? x + (Math.random() - 0.5) * 150, cy: o.cy ?? Math.min(y, ty) - 40 - Math.random() * 70 });
    },
    text(text, x, y, col, size = 26, life = 1, vy = -40, o = {}) {
      if (o.max) { ctx.font = o.head ? head(size) : font(size, 800); const w = ctx.measureText(text).width; if (w > o.max) size = Math.max(12, size * o.max / w); } // napis nie wychodzi poza swoje miejsce
      const q = { text, x, y, y0: y, col, size, life, vy, t: -(o.delay || 0), head: !!o.head, board: !!o.board }; texts.push(q); if (texts.length > 26) texts.shift(); return q;
    },
    // Wielka tablica (faza, Wyłom, śmierć strażnika) zabiera głos: napisy nad planszą gasną, zapowiedziane nie wchodzą.
    hush() { texts = texts.filter((t) => !t.board || t.t >= 0); for (const t of texts) if (t.board) t.life = Math.min(t.life, t.t + 0.1); },
    // prostokąty napisów widocznych w tej chwili (test nakładania się)
    boxes() { return texts.filter((t) => t.t >= 0.05 && t.t < t.life * 0.85).map((t) => { ctx.font = t.head ? head(t.size) : font(t.size, 800); const w = ctx.measureText(t.text).width; return { text: t.text, x: t.x - w / 2, y: t.y - t.size * 0.38, w, h: t.size * 0.76 }; }); },
    // sylwetka (osobny canvas) rozsypana na kawałki, które spadają na ziemię `ground`
    shatter(img, x, y, w, h, ground, power = 1) {
      const n = 6, iw = img.width / n, ih = img.height / n;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const px = x + (i + 0.5) * w / n, py = y + (j + 0.5) * h / n, dx = (i + 0.5) / n - 0.5, dy = (j + 0.5) / n - 0.4;
        chunks.push({ img, sx: i * iw, sy: j * ih, sw: iw, sh: ih, x: px, y: py, w: w / n, h: h / n, vx: dx * 420 * power + (Math.random() - 0.5) * 90, vy: dy * 240 * power - 120 - Math.random() * 140, a: 0, va: (Math.random() - 0.5) * 9, ground: ground - Math.random() * 5, t: 0, life: 0.85 + Math.random() * 0.3 });
      }
    },
    slash(x, y, len, col, delay = 0, ang = -0.5) { cuts.push({ x, y, len, col, ang, t: -delay, life: 0.26 }); },
    update(dt) {
      bits = bits.filter((p) => { p.t += dt; if (p.t > p.life) return false; p.vy += 560 * dt; p.x += p.vx * dt; p.y += p.vy * dt; return true; });
      flyers = flyers.filter((p) => { p.t += dt; if (p.t < p.life) return true; p.hit?.(p.tx, p.ty); return false; });
      texts = texts.filter((t) => { t.t += dt; if (t.t > 0) t.y += t.vy * dt * (1 - t.t / t.life); return t.t < t.life; });
      cuts = cuts.filter((c) => { c.t += dt; return c.t < c.life; });
      chunks = chunks.filter((c) => {
        c.t += dt; if (c.t > c.life) return false;
        c.vy += 900 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.va * dt;
        if (c.y > c.ground) { c.y = c.ground; c.vy *= -0.32; c.vx *= 0.6; c.va *= 0.4; }
        return true;
      });
    },
    draw() {
      for (const c of chunks) {
        ctx.save(); ctx.globalAlpha = Math.min(1, (c.life - c.t) * 4); ctx.translate(c.x, c.y); ctx.rotate(c.a);
        ctx.drawImage(c.img, c.sx, c.sy, c.sw, c.sh, -c.w / 2, -c.h / 2, c.w, c.h); ctx.restore();
      }
      for (const p of bits) { ctx.globalAlpha = 1 - (p.t / p.life) ** 2; ctx.fillStyle = p.col; const s = p.s * (1 - 0.4 * p.t / p.life); rr(ctx, p.x - s / 2, p.y - s / 2, s, s, s * 0.22); ctx.fill(); }
      ctx.globalAlpha = 1;
      for (const p of flyers) {
        if (p.t < 0) continue;
        const k = p.t / p.life, t = p.k === 'shot' ? k : ease(k), q = 1 - t;
        const x = q * q * p.x + 2 * q * t * p.cx + t * t * p.tx, y = q * q * p.y + 2 * q * t * p.cy + t * t * p.ty;
        const r = p.s * (p.k === 'shot' ? 1 : 1 - k * 0.35);
        ctx.fillStyle = p.col; ctx.strokeStyle = 'rgba(12,24,30,.85)'; ctx.lineWidth = 1.6;
        if (p.k === 'shot') { ctx.save(); ctx.translate(x, y); ctx.rotate(k * 9); rr(ctx, -r, -r, r * 2, r * 2, r * 0.4); ctx.fill(); ctx.stroke(); ctx.restore(); }
        else { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke(); if (p.k === 'coin') { ctx.fillStyle = 'rgba(120,70,0,.55)'; ctx.fillRect(x - 1, y - r * 0.5, 2, r); } }
      }
      for (const c of cuts) {
        if (c.t < 0) continue;
        const k = c.t / c.life, w = 9 * (1 - k) + 1, L = c.len * ease(Math.min(1, k * 2.4));
        ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.ang); ctx.globalAlpha = 1 - k * k;
        for (const [ww, col] of [[w, c.col], [w * 0.45, '#ffffff']]) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-L / 2, 0); ctx.quadraticCurveTo(0, -ww, L / 2, 0); ctx.quadraticCurveTo(0, ww, -L / 2, 0); ctx.fill(); }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    },
    drawTexts() {
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      for (const t of texts) {
        if (t.t < 0) continue;
        const k = t.t / t.life, pop = t.t < 0.16 ? backOut(t.t / 0.16) : 1;
        ctx.globalAlpha = k > 0.7 ? Math.max(0, 1 - (k - 0.7) / 0.3) : 1;
        ctx.font = t.head ? head(Math.max(8, Math.round(t.size * pop))) : font(Math.max(8, Math.round(t.size * pop)), 800);
        ctx.lineWidth = Math.max(3.5, t.size * 0.17); ctx.strokeStyle = 'rgba(8,16,20,.9)'; ctx.strokeText(t.text, t.x, t.y);
        ctx.fillStyle = t.col; ctx.fillText(t.text, t.x, t.y);
      }
      ctx.globalAlpha = 1;
    },
    busy: () => chunks.length > 0,
  };
  return fx;
}
