// Przejście 2.0 i tło ekranów. Mur zamyka stary ekran siedmioma rzędami, a potem rzędy pękają po kolei i odsłaniają nowy:
// ten sam gest, którym gracz wygrywa walkę. Nowy ekran powstaje od razu (synchronicznie), przejście tylko go zasłania.
import { ease, clamp } from './fx.js';

const TINT = { podgrodzie: ['#5b4b3f', '#705d4d', '#352b25'], krypty: ['#3f586b', '#4f6d83', '#233443'], kuznie: ['#5c3b32', '#734a3d', '#371f1a'], korona: ['#4c4568', '#5e5680', '#2b2640'], menu: ['#2b414b', '#36505b', '#16262d'] };
const ROWS = 7, SLIDE = 0.15, STEP = 0.016, COVER = 0.26, POP = 0.026, END = 0.62;
const hash = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
// Rząd nierównych bloków na całą szerokość; te same dla murów w tle i dla przejścia.
function blocks(w, h, k, seed) {
  const out = []; let x = -hash(seed + k * 3) * h * 1.2;
  for (let i = 0; x < w; i++) { const bw = h * (1.15 + hash(seed + k * 7 + i * 13) * 0.9); out.push([x, bw, hash(seed + k * 5 + i * 3)]); x += bw; }
  return out;
}

export function createWipe(stage) {
  const cv = document.createElement('canvas'), ghost = document.createElement('div'), ctx = cv.getContext('2d');
  cv.className = 'wipe20'; ghost.className = 'ghost20'; cv.hidden = ghost.hidden = true; ghost.setAttribute('aria-hidden', 'true'); ghost.inert = true; stage.append(ghost, cv);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let t = -1, tint = TINT.menu, bits = [], onLand = null;
  function stop() { t = -1; bits = []; cv.hidden = ghost.hidden = true; ghost.replaceChildren(); }
  return {
    // from: canvas walki albo element ekranu HTML (zostaje przeniesiony do warstwy ducha)
    start(from, { region = 'menu', scroll = 0, land = null } = {}) {
      if (calm.matches || document.hidden || !from) return 0;
      stop(); tint = TINT[region] || TINT.menu; onLand = land;
      const r = stage.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (from instanceof HTMLCanvasElement) { const c = document.createElement('canvas'); c.width = from.width; c.height = from.height; c.getContext('2d').drawImage(from, 0, 0); ghost.append(c); }
      else { from.style.transform = `translateY(${-scroll}px)`; from.classList.add('still'); ghost.append(from); }
      cv.hidden = ghost.hidden = false; t = 0; return COVER;
    },
    covering: () => t >= 0 && t < COVER,
    active: () => t >= 0,
    // dopóki rzędy muru zasłaniają ekran, dotknięcia nic nie robią; lecące okruchy już nie przeszkadzają
    blocking: () => t >= 0 && t < COVER + ROWS * POP + 0.07,
    stop,
    tick(dt) {
      if (t < 0) return; const before = t; t += dt;
      if (before < COVER && t >= COVER) { ghost.hidden = true; ghost.replaceChildren(); onLand?.(); onLand = null; }
      if (t > END) { stop(); return; }
      const W = cv.clientWidth, H = cv.clientHeight, h = H / ROWS; ctx.clearRect(0, 0, W, H);
      for (let k = 0; k < ROWS; k++) {
        const inn = ease(clamp((t - k * STEP) / SLIDE, 0, 1)), at = COVER + k * POP, out = t - at; if (out > 0.07) continue;
        if (out > 0 && before <= at) for (let i = 0; i < 9; i++) bits.push({ x: (i + hash(k * 9 + i)) / 9 * W, y: (k + 0.5) * h, vx: (hash(k + i * 5) - 0.5) * 260, vy: -60 - hash(i + k * 3) * 160, s: 5 + hash(i * 3 + k) * 8, c: tint[i % 2] });
        const dx = (1 - inn) * W * 1.15 * (k % 2 ? 1 : -1);
        ctx.fillStyle = tint[2]; ctx.fillRect(dx, k * h - 0.5, W, h + 1);
        for (const [x, bw, q] of blocks(W, h, k, 5)) { ctx.fillStyle = q > 0.5 ? tint[1] : tint[0]; ctx.fillRect(dx + x + 1.5, k * h + 1.5, bw - 3, h - 3); if (out > 0) { ctx.fillStyle = 'rgba(255,240,205,.34)'; ctx.fillRect(dx + x + 1.5, k * h + 1.5, bw - 3, h - 3); } if (out <= 0) { ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(dx + x + 1.5, k * h + 1.5, bw - 3, 3); } }
      }
      for (const b of bits) { b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt; ctx.globalAlpha = clamp((END - t) / 0.2, 0, 1); ctx.fillStyle = b.c; ctx.fillRect(b.x, b.y, b.s, b.s); }
      ctx.globalAlpha = 1;
    },
  };
}

// Tło menu i ekranów między walkami: ten sam mur, ledwo widoczny, i pył.
let wall = null;
const dust = [...Array(16)].map((_, i) => ({ x: hash(i), y: hash(i + 30), v: 0.01 + hash(i + 60) * 0.02 }));
export function drawWall(ctx, W, H, dpr, dt) {
  if (!wall || wall.w !== W || wall.h !== H || wall.dpr !== dpr) {
    const c = document.createElement('canvas'); c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); const q = c.getContext('2d'); q.scale(dpr, dpr); q.fillStyle = '#0b161b'; q.fillRect(0, 0, W, H);
    const h = 52; for (let k = 0; k * h < H; k++) for (const [x, bw, r] of blocks(W, h, k, 40)) { q.fillStyle = r > 0.66 ? '#10202a' : r > 0.33 ? '#0f1d24' : '#0e1b21'; q.fillRect(x + 1, k * h + 1, bw - 2, h - 2); }
    wall = { w: W, h: H, dpr, c };
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(wall.c, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = 'rgba(232,214,180,.16)'; for (const d of dust) { d.y += d.v * dt; if (d.y > 1.05) d.y = -0.05; ctx.fillRect(d.x * W, d.y * H, 2, 2); }
}
