// Scena walki 2.0 — rysowanie. Czyta wspólny stan S (tworzy go fight20.js) i niczego w nim nie zmienia poza układem L.
import * as G from './core.js';
import { BOARD, TRAY, ENEMIES, TRAITS, POWERS, POWER_SLOTS, REGIONS, KAPRYSY, RUNES, SPLOTY, GOALS } from './data.js';
import { PLACE } from './boards.js';
import { rr, drawSprite, icon } from './art.js';
import { drawArena3 } from './arena3.js';
import { drawUI, drawRune, TIER_COL } from './icons.js';
import { drawTile, cellColor } from './tiles.js';
import { font, head, clamp, ease, easeIn, backOut, cut, slab, wrapText } from './fx.js';
import { intent20, expectedLoss, ruchy, pl, LESSONS, lessonText, foeText, guardText } from './texts20.js';

export const COL = {
  ink: '#f3e6c8', text: '#eaf2f0', dim: '#a3b9b9', faint: '#5d777e', bg: '#0e1b21',
  stone: '#17272e', stoneHi: '#223a44', edge: '#3f5a62', well: '#060d10',
  gold: '#ffcf4d', hp: '#ff5a5f', block: '#5fb4ff', heal: '#7ee07f', danger: '#ff5a66', good: '#9fffe0', storm: '#ffd34d',
};
const CRUSH = '#ffb36b'; // to, co rozbije Splot Taran
const FRAME = { podgrodzie: ['#5b4b3f', '#806b58', '#352b25'], krypty: ['#3f586b', '#6d8fa6', '#233443'], kuznie: ['#5c3b32', '#8c5c49', '#371f1a'], korona: ['#4c4568', '#7b72a0', '#2b2640'] };
const PW_SHORT = { mlot: 'Młot', przes: 'Przesuń', domk: 'Domknij', klep: 'Klepsydra', kiel: 'Kielnia', osun: 'Osunięcie', przem: 'Przemiana' };
export const pwName = (p) => (p.lv >= 2 ? POWERS[p.id].evo : PW_SHORT[p.id] || POWERS[p.id].name);
export const fmtN = (n) => String(+n.toFixed(2)).replace('.', ',');
const TRAIT_ICON = { pancerny: 'shield', gruzowy: 'rock', bogaty: 'coin', zwinny: 'tempo', wsciekly: 'sword' };

export function createView(S) {
  const { ctx, fx } = S;
  let L = null;

  // ---------- układ ----------
  function layout() {
    const { W, H, run } = S; if (!W) return;
    const px = (v) => Math.round(v * S.dpr) / S.dpr; // całe piksele ekranu: bitmapy pól kopiują się 1:1, ostro i tanio
    const small = H < 620, top = small ? 42 : 46, pb = small ? 30 : 34, ctrl = small ? 50 : 54;
    const tray = clamp(H * 0.155, 86, 150), fixed = top + pb + ctrl + tray + 23, minE = small ? 104 : 122;
    const size = Math.max(BOARD * 22, Math.floor(Math.min(W - 24, 560, H - fixed - minE) / BOARD) * BOARD);
    const eh = px(clamp(H - fixed - size, 60, 260)), slack = Math.max(0, H - fixed - size - eh);
    const cw = Math.min(W - 20, 560), cx = px((W - cw) / 2);
    const ey = px(top + slack * 0.25), by = px(ey + eh + pb + slack * 0.2 + 4), bx = Math.round((W - size) / 2);
    const cy = px(by + size + 14 + slack * 0.15), ty = cy + ctrl + 1;
    const hold = run && G.has(run, 'schowek'), slots = [];
    const sw = hold ? cw * 0.262 : cw / TRAY;
    for (let i = 0; i < TRAY; i++) slots.push({ x: cx + i * sw, y: ty, w: sw, h: tray });
    if (hold) slots.push({ x: cx + sw * 3 + 5, y: ty, w: cw - sw * 3 - 5, h: tray, hold: true });
    const NS = run && G.noPowers(run) ? 0 : run?.slots || POWER_SLOTS, rw = 46, gap = 6, bz = !run?.v21 ? 0 : NS ? px(clamp(cw * 0.25, 74, 130)) + gap : px(cw - rw), bw = NS && (cw - rw - bz - gap * NS) / NS; // 2.1: Burza to przycisk w rzędzie mocy; Szlak Burzowy nie ma mocy, więc Burza zajmuje cały rząd
    L = S.L = {
      col: { x: cx, w: cw }, cell: size / BOARD, size, bx, by, top,
      enemy: { x: 0, y: ey, w: W, h: eh },
      pbar: { y: ey + eh + 4, h: pb - 6 },
      ctrl: { y: cy, h: ctrl },
      tray: { x: cx, y: ty, w: cw, h: tray, slots },
      pause: { x: cx + cw - 42, y: 2, w: 46, h: top - 2 },
      runes: { x: cx + 74, y: 2, w: cw - 74 - 50, h: top - 4 },
      stormBtn: bz ? { x: cx, y: cy, w: bz - gap, h: ctrl - 6 } : null,
      powerBtns: [...Array(NS)].map((_, i) => ({ x: cx + bz + i * (bw + gap), y: cy, w: bw, h: ctrl - 6 })),
      rerollBtn: { x: cx + cw - rw, y: cy, w: rw, h: ctrl - 6 },
    };
  }
  const cellXY = (i) => ({ x: L.bx + (i % BOARD) * L.cell, y: L.by + Math.floor(i / BOARD) * L.cell });
  const cellMid = (i) => { const p = cellXY(i); return { x: p.x + L.cell / 2, y: p.y + L.cell / 2 }; };
  const region = () => REGIONS[G.regionIndex(S.run)];
  // Wróg w lewej kolumnie, dosunięty do prawej: z lewej zostaje rynna na plakietki.
  function spriteBox() {
    const e = L.enemy, colW = Math.min(L.col.w * 0.46, 250), size = clamp(Math.min(ENEMIES[S.run.fight.enemy.id]?.boss ? (e.h - 6) / 1.09 : e.h - 12, colW - 14), 56, 230); // korony i rogi strażników wystają ponad ramkę rysunku
    return { cx: L.col.x + colW - size / 2 - 2, bottom: e.y + e.h - 6, cy: e.y + e.h - 6 - size * 0.48, size, right: L.col.x + colW };
  }
  const enemyMid = () => { const b = spriteBox(); return { x: b.cx, y: b.cy }; };
  const goldPos = () => ({ x: L.col.x + 12, y: L.top / 2 });
  // Pasek gracza: życie · pancerz · Burza (do 2.0) · seria
  function playerParts() {
    const { x, w } = L.col, y = L.pbar.y, h = L.pbar.h;
    if (L.stormBtn) { const a = w * 0.52, b = w * 0.21; return { hp: { x, y, w: a, h }, block: { x: x + a + 8, y, w: b, h }, storm: L.stormBtn, streak: { x: x + a + b + 14, y, w: w - a - b - 14, h } }; }
    const hpW = w * 0.385, blW = w * 0.16, stW = w * 0.285;
    return { hp: { x, y, w: hpW, h }, block: { x: x + hpW + 6, y, w: blW, h }, storm: { x: x + hpW + blW + 8, y, w: stW, h }, streak: { x: x + hpW + blW + stW + 14, y, w: w - hpW - blW - stW - 14, h } };
  }

  // ---------- drobne klocki ----------
  function bar(x, y, w, h, frac, ghost, col) {
    ctx.fillStyle = COL.well; cut(ctx, x, y, w, h, 5); ctx.fill();
    const iw = w - 4, f = clamp(frac, 0, 1) * iw, g = clamp(ghost, 0, 1) * iw;
    ctx.save(); cut(ctx, x + 2, y + 2, iw, h - 4, 4); ctx.clip();
    if (g > f) { ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(x + 2, y + 2, g, h - 4); }
    ctx.fillStyle = col; ctx.fillRect(x + 2, y + 2, f, h - 4);
    ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(x + 2, y + 2, f, (h - 4) * 0.36);
    ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(x + 2, y + h - 2 - (h - 4) * 0.22, f, (h - 4) * 0.22);
    ctx.restore();
  }
  function outlined(text, x, y, col, w = 4) { ctx.lineJoin = 'round'; ctx.lineWidth = w; ctx.strokeStyle = 'rgba(6,13,16,.92)'; ctx.strokeText(text, x, y); ctx.fillStyle = col; ctx.fillText(text, x, y); }
  // dopasuj rozmiar czcionki do szerokości (bez ucinania i bez ściskania liter)
  function fitFont(text, mk, px, maxW, min = 11) { let p = px; ctx.font = mk(p); while (p > min && ctx.measureText(text).width > maxW) ctx.font = mk(--p); return p; }

  // ---------- góra ----------
  let runeCache = { key: '', ids: [] };
  // Splecione runy stoją obok siebie, żeby dało się je połączyć paskiem.
  function runeOrder() {
    const run = S.run, key = run.runes.join();
    if (runeCache.key === key) return runeCache.ids;
    const pairs = G.activeSploty(run).map((k) => SPLOTY[k].r), out = [];
    const walk = (id) => { if (out.includes(id)) return; out.push(id); for (const p of pairs) if (p.includes(id)) walk(p[0] === id ? p[1] : p[0]); };
    const deg = (id) => pairs.filter((p) => p.includes(id)).length;
    for (const id of [...run.runes].sort((a, b) => (deg(a) || 9) - (deg(b) || 9))) walk(id); // końce łańcuchów najpierw
    runeCache = { key, ids: out }; return out;
  }
  function runeSpots() {
    const ids = runeOrder(), n = ids.length, r = L.runes;
    const one = n <= 8, s = one ? Math.min(30, r.w / n - 3) : Math.min(21, r.w / Math.ceil(n / 2) - 2), per = one ? n : Math.ceil(n / 2);
    return ids.map((id, i) => {
      const row = Math.floor(i / per), k = i % per, cnt = Math.min(per, n - row * per), step = s + (one ? 3 : 2);
      return { id, s, x: r.x + r.w / 2 + (k - (cnt - 1) / 2) * step, y: r.y + r.h / 2 + (one ? 0 : (row - 0.5) * (s + 1)), row };
    });
  }
  const runePos = (id) => (S.run.runes.includes(id) ? runeSpots().find((q) => q.id === id) : null);
  function drawTop() {
    const { run, view, time, dpr } = S, g = goldPos(), gp = Math.max(0, 1 - (time - (view.goldPop ?? -9)) * 4);
    ctx.fillStyle = 'rgba(9,18,22,.92)'; ctx.fillRect(0, 0, S.W, L.top - 1);
    drawUI(ctx, 'coin', g.x, g.y, 20 + gp * 6, dpr);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = font(18, 800); ctx.fillStyle = COL.ink; ctx.fillText(String(Math.round(view.goldShow)), g.x + 15, g.y + 1);
    if (run.runes.length) {
      const sp = runeSpots(), act = G.activeSploty(run);
      for (let i = 1; i < sp.length; i++) { // paski Splotów
        const a = sp[i - 1], b = sp[i]; if (a.row !== b.row) continue;
        const k = act.find((q) => SPLOTY[q].r.includes(a.id) && SPLOTY[q].r.includes(b.id)); if (!k) continue;
        ctx.fillStyle = '#0a1418'; rr(ctx, a.x, a.y + a.s * 0.33, b.x - a.x, a.s * 0.3, 3); ctx.fill();
        ctx.fillStyle = SPLOTY[k].col; rr(ctx, a.x, a.y + a.s * 0.39, b.x - a.x, a.s * 0.17, 2); ctx.fill();
      }
      for (const q of sp) {
        const t = time - (view.runePulse[q.id] ?? -9), k = t < 0.34 ? 1 + 0.42 * (1 - t / 0.34) : 1;
        drawRune(ctx, q.id, RUNES[q.id].tier, q.x, q.y, q.s * k, dpr * 1.4);
        if (t < 0.2) { ctx.globalAlpha = 0.6 * (1 - t / 0.2); ctx.fillStyle = '#fff'; cut(ctx, q.x - q.s * k / 2 + 1, q.y - q.s * k / 2 + 1, q.s * k - 2, q.s * k - 2, q.s * 0.18); ctx.fill(); ctx.globalAlpha = 1; }
      }
    } else {
      const R = region(), txt = `${R.name} ${run.floor - R.from + 1}/6`;
      ctx.textAlign = 'center'; ctx.fillStyle = COL.dim; fitFont(txt, (p) => font(p, 700), 15, L.runes.w); ctx.fillText(txt, L.runes.x + L.runes.w / 2, g.y + 1);
    }
    const p = L.pause; slab(ctx, p.x + 2, p.y + 3, 40, p.h - 6, { c: 6, fill: S.pressed === 'pause' ? COL.stoneHi : COL.stone });
    ctx.fillStyle = COL.ink; for (const dx of [-6, 2]) { rr(ctx, p.x + 22 + dx, p.y + p.h / 2 - 7, 4.5, 14, 1.5); ctx.fill(); }
  }

  // ---------- wróg ----------
  function spriteOpts() {
    const e = S.run.fight.enemy, v = S.view;
    return { p: v.pose, hurt: S.run.v23 ? clamp(1 - (S.time - v.hitT) / 0.5, 0, 1) : 0, phase2: v.phase2, loot: e.loot || 0, crack: e.id === 'zwierciadlo' && !!S.view.cracked, stone: e.stone > 0, guard: e.aff?.guard };
  }
  function spriteSize() { const d = ENEMIES[S.run.fight.enemy.id]; return spriteBox().size * (d.boss ? 1 : d.elite ? 0.96 : 0.9); }
  function drawEnemySprite() {
    const { view, time, run } = S, sb = spriteBox(), size = spriteSize(), lunge = Math.sin(view.eLunge * Math.PI), warn = view.timer <= 1 && !run.fight.over;
    if (view.dead) return;
    let enter = 1 - ease(clamp((time - view.enterT) / 0.45, 0, 1)), shx = (Math.random() - 0.5) * view.eShake * 14, shy = 0;
    if (view.leave) { const t = time - view.leave.t; if (t > 1) return; if (view.leave.k === 'fly') { shx += t * 150; shy = -t * t * 420 - t * 60; } else { shx -= t * t * 460; shy = -Math.abs(Math.sin(t * 16)) * 9; } enter = t * t; } // Sroka odlatuje, Skarbnik ucieka
    ctx.globalAlpha = 1 - enter; ctx.fillStyle = 'rgba(0,0,0,.34)'; ctx.beginPath(); ctx.ellipse(sb.cx, sb.bottom - 1, size * 0.42, Math.max(5, size * 0.05), 0, 0, 7); ctx.fill();
    ctx.save(); const k = 1 + lunge * 0.15 + (warn ? (run.v23 ? 0.008 + 0.006 * Math.sin(time * 5) : 0.025 + 0.015 * Math.sin(time * 7)) : 0); // od 2.3 cios zapowiada zamach, nie pulsowanie
    ctx.translate(sb.cx + shx - (view.leave ? 0 : enter * 70), sb.bottom + lunge * 16 + shy); ctx.scale(k, k); ctx.translate(-sb.cx, -sb.bottom);
    drawSprite(ctx, run.fight.enemy.id, sb.cx, sb.bottom, size, time, view.eFlash, spriteOpts());
    ctx.restore(); ctx.globalAlpha = 1;
  }
  function chips() {
    const { run } = S, f = run.fight, e = f.enemy, def = ENEMIES[e.id], tall = L.enemy.h > 165, out = [];
    if (e.aff) out.push({ aff: e.aff });
    if (f.ch) { const d = GOALS[f.ch.id]; out.push({ ic: 'goal', t: `${tall ? `${d.name} ` : ''}${f.ch.done ? '✓' : `${f.ch.prog}/${d.n}`}`, col: f.ch.done ? COL.good : COL.ink, hot: S.time - (S.view.goalPop ?? -9) < 0.5 }); }
    if (f.trait) out.push({ ic: TRAIT_ICON[f.trait], t: f.enraged ? 'Wściekły +3' : TRAITS[f.trait].name, col: f.enraged ? '#ff8d7d' : '#d8cdb9' });
    if (e.stone > 0) out.push({ ic: 'stone', t: `kamień ${e.stone}`, col: '#d8cdb9' });
    if (e.crack) out.push({ ic: 'star', t: 'cios ×1,5', col: '#ffe08a' });
    if (e.loot) out.push({ ic: 'steal', t: `łup ${e.loot}`, col: COL.gold });
    if (f.heartOn) out.push({ ic: 'heart', t: 'cios ×½', col: '#a9e6ff' });
    else if (def.heart && e.phase === 2 && f.heartCd > 0) out.push({ ic: 'heart', t: `za ${f.heartCd}`, col: '#8fb4c4' });
    if (e.resist) out.push({ ic: 'flame', t: `ogień ×½ · ${e.resist.left}`, col: '#ffad5c' });
    if (f.mold) out.push({ tile: f.mold.c, t: 'forma', col: '#ffc98a' });
    if (f.wallRows) out.push({ ic: 'wall', t: `Mur ${f.wallRows}/3`, col: '#c9bcff' });
    return out;
  }
  const chipW = (c) => { ctx.save(); ctx.font = font(13, 800); const w = c.aff ? ctx.measureText(`+${G.AFF_WEAK_BONUS}`).width + 53 : ctx.measureText(c.t).width + 29; ctx.restore(); return w; };
  function drawChips() {
    const { time, dpr } = S, h = 22; let y = L.enemy.y + 4; const x = Math.max(4, L.col.x - 5);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    for (const c of chips()) {
      if (y + h > L.enemy.y + L.enemy.h) break;
      ctx.font = font(13, 800);
      if (c.aff) {
        const t = `+${G.AFF_WEAK_BONUS}`, tw = ctx.measureText(t).width;
        slab(ctx, x, y, tw + 53, h, { c: 5, edgeW: 1, fill: 'rgba(12,23,28,.94)', lit: false });
        drawTile(ctx, x + 3, y + 3, 17, { c: c.aff.weak }, 1, 1, 0, { dpr }); ctx.fillStyle = COL.ink; ctx.fillText(t, x + 22, y + h / 2 + 1);
        const gx = x + tw + 30; drawTile(ctx, gx, y + 3, 17, { c: c.aff.guard }, 1, 0.55, 0, { dpr });
        ctx.lineCap = 'round'; ctx.strokeStyle = '#0c1519'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(gx + 1, y + 19); ctx.lineTo(gx + 16, y + 4); ctx.stroke(); ctx.strokeStyle = '#ff7a6b'; ctx.lineWidth = 2.4; ctx.stroke();
      } else {
        const tw = ctx.measureText(c.t).width, k = c.hot ? 1 + 0.12 * Math.sin((time - S.view.goalPop) * 12) : 1;
        ctx.save(); ctx.translate(x, y + h / 2); ctx.scale(k, k); ctx.translate(-x, -(y + h / 2));
        slab(ctx, x, y, tw + 29, h, { c: 5, edgeW: 1, fill: 'rgba(12,23,28,.94)', edge: c.hot ? COL.good : COL.edge, lit: false });
        if (c.tile) drawTile(ctx, x + 4, y + 4, 15, { c: c.tile }, 1, 1, 0, { dpr }); else drawUI(ctx, c.ic, x + 13, y + h / 2, 16, dpr);
        ctx.fillStyle = c.col; ctx.fillText(c.t, x + 24, y + h / 2 + 1); ctx.restore();
      }
      y += h + 3;
    }
  }
  const hitPv = () => { const c = S.preview?.pv.clear; return c && c.dmg > 0 ? (c.hitPv ||= G.previewHit(S.run, c)) : null; };
  function drawEnemyInfo() {
    const { view, run, time, dpr } = S, f = run.fight, def = ENEMIES[f.enemy.id], e = L.enemy, sb = spriteBox();
    const x0 = sb.right + 8, x1 = L.col.x + L.col.w, w = x1 - x0, pv = hitPv(), roomy = e.h > 165;
    let y = e.y + (roomy ? 14 : 6);
    // podgląd ciosu stoi w wierszu nazwy, pasek życia pokazuje „teraz → potem”
    let pvW = 0, pvT = '';
    if (pv) { pvT = pv.lethal ? 'POKONASZ!' : `−${pv.dmg}${pv.gate ? ' maks.' : ''}`; ctx.font = font(pv.lethal ? 17 : 19, 800); pvW = ctx.measureText(pvT).width + 8; }
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    if (!pv || w - pvW > 70) { ctx.save(); ctx.beginPath(); ctx.rect(x0 - 4, y - 4, w - pvW + 4, 28); ctx.clip(); fitFont(def.name, (p) => head(p), roomy ? 20 : 18, w, 13); outlined(def.name, x0, y + 10, def.boss ? COL.gold : def.elite ? '#ffc0ad' : COL.ink, 3.5); ctx.restore(); }
    if (pv) { ctx.textAlign = 'right'; ctx.font = font(pv.lethal ? 17 : 19, 800); outlined(pvT, x1, y + 10, pv.lethal ? '#ffe08a' : '#ffffff', 4.5); }
    y += 23;
    const bh = 19, sh = view.eblock > 0 ? 34 : 0;
    const frac = view.ehp / f.enemy.maxHp, after = pv ? pv.hp / f.enemy.maxHp : frac;
    bar(x0 + sh, y, w - sh, bh, frac, view.ehpShow / f.enemy.maxHp, view.eblock > 0 ? '#c25a72' : COL.hp);
    if (run.v21 && G.foeCap(run) && view.ehp * 2 > f.enemy.maxHp) { const mx = x0 + sh + 2 + (w - sh - 4) / 2; ctx.fillStyle = '#ffe08a'; ctx.strokeStyle = '#0d1a20'; ctx.lineWidth = 2; for (const [by, d] of [[y - 1, 6], [y + bh + 1, -6]]) { ctx.beginPath(); ctx.moveTo(mx - 5, by); ctx.lineTo(mx + 5, by); ctx.lineTo(mx, by + d); ctx.closePath(); ctx.stroke(); ctx.fill(); } } // połowa: dalej nie zejdzie jeden cios (elita) ani pierwsza faza (strażnik)
    if (pv) { const bx = x0 + sh + 2, bw = w - sh - 4; ctx.fillStyle = `rgba(255,255,255,${0.55 + 0.4 * Math.sin(time * 10)})`; ctx.fillRect(bx + bw * after, y + 2, bw * Math.max(0, frac - after), bh - 4); }
    ctx.font = font(14, 800); ctx.textAlign = 'center';
    outlined(pv ? `${view.ehp} → ${pv.hp}` : `${Math.ceil(view.ehpShow)} / ${f.enemy.maxHp}`, x0 + sh + (w - sh) / 2, y + bh / 2 + 1, '#fff', 3.5);
    if (sh) { const bp = Math.max(0, 1 - (time - (view.eblockPop ?? -9)) * 4); drawUI(ctx, 'shield', x0 + 15, y + bh / 2, 30 + bp * 8, dpr); ctx.font = font(view.eblock > 99 ? 11 : 14, 800); outlined(String(view.eblock), x0 + 15, y + bh / 2, '#fff', 3); }
    y += bh + 6;
    if (view.intent && !view.dead) drawIntent(x0, w, y, e.y + e.h - 4);
  }
  // Przerwany zamiar: stempel dokładnie tam, gdzie stał zamiar, a pod nim skreślona akcja, która nie dojdzie do skutku.
  const BROKE_T = 0.95, brokeEnd = () => (S.view.broke?.t ?? -9) + BROKE_T;
  function drawBroke(x, w, y, h) {
    const { t, was } = S.view.broke, k = clamp((S.time - t) / 0.16, 0, 1), two = was && h > 44;
    slab(ctx, x, y, w, h, { c: 8, fill: '#143629', edge: COL.good, edgeW: 2.5 }); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.save(); ctx.translate(x + w / 2, y + h * (two ? 0.37 : 0.52)); const s = 1.7 - 0.7 * ease(k); ctx.scale(s, s); ctx.globalAlpha = k; ctx.fillStyle = COL.good; fitFont('PRZERWANE!', (p) => head(p, 900), 25, w - 18, 14); ctx.fillText('PRZERWANE!', 0, 0); ctx.restore();
    if (!two) return;
    fitFont(was, (p) => font(p, 700), 14, w - 24, 11); ctx.fillStyle = '#a9bdb6'; const ty = y + h * 0.77, tw = ctx.measureText(was).width; ctx.fillText(was, x + w / 2, ty);
    ctx.strokeStyle = '#ff8d7d'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + w / 2 - tw / 2 - 5, ty); ctx.lineTo(x + w / 2 - tw / 2 - 5 + (tw + 10) * clamp((S.time - t - 0.1) / 0.18, 0, 1), ty); ctx.stroke();
  }
  // Burza po podglądanym ruchu. Piorun Iglicy bije tym, co zastanie, więc zapowiedź zmienia się razem z planem gracza.
  function mocNext() {
    const { run, view, preview: p } = S, c = p?.pv.clear; if (view.rodMoc != null) return view.rodMoc; // piorun właśnie bije: liczba ma dotrwać do uderzenia
    return p?.storm ? 0 : p?.power ? p.moc : Math.min(G.MOC_MAX, view.moc + (c ? G.mocGain(run, c) : 0));
  }
  function drawIntent(x, w, yMin, yMax) {
    const { view, run, time, dpr } = S, moc = mocNext(), info = intent20(view.intent, run, moc), warn = view.timer <= 1, h = Math.min(yMax - yMin, 62), y = yMax - h;
    if (time < brokeEnd() && !S.drag && !S.aim && !S.preview) { drawBroke(x, w, y, h); return; }
    const pulse = warn ? 0.5 + 0.5 * Math.sin(time * 9) : 0, broke = S.preview?.pv.clear?.broke, pop = Math.max(0, 1 - (time - (view.intentT ?? -9)) * 4);
    slab(ctx, x, y, w, h, { c: 8, fill: warn ? '#3a1a22' : '#14242b', edge: broke ? COL.good : warn ? `rgb(${190 + pulse * 65},${64 + pulse * 40},${76 + pulse * 40})` : COL.edge, edgeW: warn || broke ? 2.5 : 1.5 });
    drawUI(ctx, info.icon, x + 22, y + h * 0.35, 26 + pop * 8, dpr);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = COL.text; fitFont(info.label, (p) => font(p, 800), 17, w - 50, 12); ctx.fillText(info.label, x + 41, y + h * 0.35 + 1);
    const ty = y + h * 0.76, loss = expectedLoss(run, view.intent, view.block + Math.min(S.preview?.pv.clear?.block || 0, Math.max(0, G.blockCap(run) - view.block)), moc);
    if (broke) { ctx.font = font(15, 800); ctx.fillStyle = COL.good; ctx.fillText('PRZERWIESZ!', x + 11, ty); return; }
    ctx.font = font(13.5, warn ? 800 : 700); ctx.fillStyle = warn ? '#ffc2bd' : COL.dim; ctx.fillText(warn ? 'następny ruch' : `za ${ruchy(view.timer)}`, x + 11, ty);
    if (loss == null) return;
    const used = ctx.measureText(warn ? 'następny ruch' : `za ${ruchy(view.timer)}`).width; ctx.textAlign = 'right'; ctx.font = font(16, 800);
    const t = loss ? `−${loss}` : used + ctx.measureText('zatrzymasz').width + 50 < w ? 'zatrzymasz' : 'stop'; // co naprawdę stracisz po odjęciu pancerza
    ctx.fillStyle = loss ? '#ff9a93' : '#9fd6ff'; ctx.fillText(t, x + w - 26, ty); drawUI(ctx, loss ? 'heart' : 'shield', x + w - 15, ty - 1, 16, dpr);
  }

  // ---------- pasek gracza ----------
  function drawPlayer() {
    const { view, run, time, dpr } = S, p = playerParts(), c = S.preview?.pv.clear, mid = p.hp.y + p.hp.h / 2;
    ctx.textBaseline = 'middle';
    const low = view.hp / run.maxHp <= 0.3, hw = p.hp.w - 26, hx = p.hp.x + 26;
    drawUI(ctx, 'heart', p.hp.x + 12, mid, 24 + (low ? 2.5 * Math.sin(time * 7) : 0), dpr);
    bar(hx, p.hp.y + 2, hw, p.hp.h - 4, view.hp / run.maxHp, view.hpShow / run.maxHp, COL.hp);
    if (c?.heal) { const add = Math.min(run.maxHp - view.hp, c.heal); ctx.fillStyle = `rgba(126,224,127,${0.55 + 0.4 * Math.sin(time * 10)})`; ctx.fillRect(hx + 2 + (hw - 4) * view.hp / run.maxHp, p.hp.y + 4, (hw - 4) * add / run.maxHp, p.hp.h - 8); }
    ctx.textAlign = 'center'; ctx.font = font(14, 800); outlined(`${Math.ceil(view.hpShow)} / ${run.maxHp}`, hx + hw / 2, mid + 1, '#fff', 3.5);
    // pancerz
    const cap = G.blockCap(run), full = view.block >= cap;
    drawUI(ctx, 'shield', p.block.x + 12, mid, 23 + view.blockFlash * 8, dpr);
    ctx.textAlign = 'left'; ctx.font = font(18, 800); ctx.fillStyle = full ? COL.gold : view.block > 0 ? COL.text : COL.faint; ctx.fillText(String(view.block), p.block.x + 26, mid + 1);
    const bd = view.blockD, bt = bd ? time - bd.t : 9;
    if (bt < 0.95 && !c?.block) { const w0 = ctx.measureText(String(view.block)).width; ctx.globalAlpha = bt > 0.65 ? (0.95 - bt) / 0.3 : 1; ctx.font = font(14, 800); ctx.fillStyle = bd.n >= 0 ? '#9fd6ff' : '#ff9a93'; ctx.fillText(bd.n ? `${bd.n > 0 ? '+' : '−'}${Math.abs(bd.n)}` : 'pełny', p.block.x + 28 + w0, mid - 5 - 3 * ease(clamp(bt * 3, 0, 1))); ctx.globalAlpha = 1; }
    if (c?.block) { const w0 = ctx.measureText(String(view.block)).width, add = Math.min(c.block, Math.max(0, cap - view.block)); ctx.font = font(13, 800); ctx.fillStyle = '#9fd6ff'; ctx.fillText(`+${add}`, p.block.x + 27 + w0, mid - 5); }
    if (L.stormBtn) { drawStreak(p.streak, mid); return; }
    // Burza do 2.0: wskaźnik, nie przycisk
    const fr = view.mocShow / G.MOC_MAX, ready = view.moc >= G.MOC_MAX, gain = c && !ready ? G.mocGain(run, c) / G.MOC_MAX : 0, sx = p.storm.x + 20, sw = p.storm.w - 20;
    bar(sx, p.storm.y + 2, sw, p.storm.h - 4, fr, clamp(fr + gain * (0.75 + 0.25 * Math.sin(time * 10)), 0, 1), ready ? '#ffd34d' : '#d98f2f');
    drawUI(ctx, 'bolt', p.storm.x + 11, mid, 24 + (ready ? 3 * Math.sin(time * 8) : 0), dpr);
    ctx.textAlign = 'center'; const st = ready ? 'BURZA!' : `${Math.floor(fr * 100)}%`; ctx.font = font(13, 800); outlined(st, sx + sw / 2 + 2, mid + 1, ready ? '#fff3c4' : '#fff', 3.5);
    drawStreak(p.streak, mid);
  }
  function streakMult(n) { return 1 + (G.has(S.run, 'gwiazda') ? 1 : 0.5) * Math.max(0, n - 1); }
  function drawStreak(r, mid) {
    const { view, run, time } = S, n = view.streak, lim = G.MISS_LIMIT + (G.has(run, 'ped') ? 1 : 0), on = n > 0, pop = Math.max(0, 1 - (time - (view.streakPop ?? -9)) * 4);
    const m = !on || G.splot(run, 'wieczny') ? 0 : lim + 1; // ile ruchów bez linii seria jeszcze zniesie
    slab(ctx, r.x, r.y + 1, r.w, r.h - 2, { c: 5, edgeW: 1, fill: on ? '#3a2417' : COL.stone, edge: on ? '#ff9a4a' : COL.edge, lit: false });
    if (!on && time - (view.streakEnd ?? -9) < 1.1) { ctx.textAlign = 'center'; ctx.fillStyle = '#d8b9a0'; fitFont('koniec serii', (p) => font(p, 800), 14, r.w - 8, 10); ctx.fillText('koniec serii', r.x + r.w / 2, mid + 1); return; }
    ctx.textAlign = 'center'; ctx.font = font(15 + pop * 5, 800); ctx.fillStyle = on ? '#ffd9a0' : COL.faint;
    ctx.fillText(`×${fmtN(streakMult(n + 1))}`, r.x + r.w / 2, mid - (m ? 3 : -1)); // mnożnik, z którym uderzy następna linia
    for (let i = 0; i < m; i++) { ctx.fillStyle = i < lim + 1 - view.miss ? '#ff9a4a' : '#5b3a26'; ctx.fillRect(r.x + r.w / 2 + (i - (m - 1) / 2) * 8 - 2.8, r.y + r.h - 7, 5.6, 3); }
  }

  // ---------- plansza ----------
  let frame = { key: '' };
  function frameImage() {
    const { dpr } = S, { size, cell } = L, id = region().id, key = `${id}:${size}:${dpr}`;
    if (frame.key === key) return frame;
    const b = 9, px = size + b * 2, cv = document.createElement('canvas'); cv.width = cv.height = Math.ceil(px * dpr);
    const q = cv.getContext('2d'), [mid, hi, lo] = FRAME[id] || FRAME.podgrodzie; q.scale(dpr, dpr);
    q.fillStyle = '#0a1317'; cut(q, 0, 0, px, px, 8); q.fill();
    q.fillStyle = mid; cut(q, 1.5, 1.5, px - 3, px - 3, 7); q.fill();
    q.fillStyle = hi; q.fillRect(8, 1.5, px - 16, 2); q.fillRect(1.5, 8, 1.5, px - 16);
    q.fillStyle = lo; q.fillRect(8, px - 3.5, px - 16, 2);
    for (let k = 0, p = b + cell * 0.8; p < px - b - 6; p += cell * (k++ % 2 ? 1.35 : 0.95)) { q.fillStyle = lo; q.fillRect(p, 2.5, 1.6, b - 3); q.fillRect(px - p, px - b, 1.6, b - 3); q.fillRect(2.5, px - p, b - 3, 1.6); q.fillRect(px - b, p, b - 3, 1.6); } // spoiny
    q.fillStyle = '#091216'; q.fillRect(b - 2, b - 2, size + 4, size + 4);
    for (let y = 0; y < BOARD; y++) for (let x = 0; x < BOARD; x++) {
      const cx = b + x * cell, cy = b + y * cell;
      q.fillStyle = (x + y) % 2 ? '#122730' : '#152d37'; rr(q, cx + 1, cy + 1, cell - 2, cell - 2, cell * 0.13); q.fill();
      q.fillStyle = 'rgba(0,0,0,.24)'; rr(q, cx + 1, cy + 1, cell - 2, 4, 2); q.fill();
    }
    q.fillStyle = region().accent || hi; for (const [x, y] of [[7, 7], [px - 7, 7], [7, px - 7], [px - 7, px - 7]]) { q.beginPath(); q.moveTo(x, y - 3); q.lineTo(x + 3, y); q.lineTo(x, y + 3); q.lineTo(x - 3, y); q.closePath(); q.fill(); }
    frame = { key, cv, b, px }; return frame;
  }
  function drawBoard() {
    const { view, time, run, dpr } = S, { bx, by, cell, size } = L, f = frameImage();
    ctx.drawImage(f.cv, bx - f.b, by - f.b, f.px, f.px);
    if (view.moc >= G.MOC_MAX && !view.dead && !run.v21) { ctx.strokeStyle = `rgba(255,211,77,${0.6 + 0.4 * Math.sin(time * 5)})`; ctx.lineWidth = 3; cut(ctx, bx - 6, by - 6, size + 12, size + 12, 7); ctx.stroke(); } // Burza gotowa
    const c = S.preview?.pv.clear, hl = new Set(c?.cells || []), storm = new Set(c?.storm || []), ghost = new Map();
    if (S.preview) for (const q of S.preview.pv.cells) ghost.set(G.idx(S.preview.gx + q.x, S.preview.gy + q.y), q);
    if (hl.size) { ctx.fillStyle = `rgba(255,250,225,${0.26 + 0.16 * Math.sin(time * 12)})`; for (const i of hl) { const p = cellXY(i); rr(ctx, p.x + 1, p.y + 1, cell - 2, cell - 2, cell * 0.14); ctx.fill(); } }
    drawMirror(ghost);
    const sl = view.slide, st = sl ? clamp((time - sl.t0) / 0.2, 0, 1) : 1;
    ctx.save(); ctx.beginPath(); ctx.rect(bx - 3, by - 4 - (view.crumble ? 0 : L.cell * 4), size + 6, size + 8 + (view.crumble ? S.H : L.cell * 4)); ctx.clip();
    for (let i = 0; i < BOARD * BOARD; i++) {
      const q = view.board[i], x0 = bx + (i % BOARD) * cell, y0 = by + Math.floor(i / BOARD) * cell;
      if (!q) { if (ghost.has(i)) { drawTile(ctx, x0, y0, cell, ghost.get(i), 0.94, 0.62, 0, { t: time, dpr }); if (run.v23 && hl.has(i)) (dead(c, i, ghost.get(i)) ? drawDead : drawTwice)(x0, y0); } continue; }
      let k = 1, a = 1, fl = hl.has(i) ? 0.18 + 0.14 * Math.sin(time * 12) : storm.has(i) ? 0.22 + 0.18 * Math.sin(time * 16 + i) : 0, x = x0, y = y0;
      if (st < 1 && (sl.k === 'row' ? Math.floor(i / BOARD) : i % BOARD) === sl.i) { const off = -(1 - ease(st)) * sl.dir * cell; if (sl.k === 'row') x += off; else y += off; }
      if (q.fall) { const t = clamp((time - q.fall.t0) / 0.26, 0, 1); y += (1 - easeIn(t)) * q.fall.dy * cell; }
      if (q.born >= 0) {
        const t = time - q.born; if (t < 0) continue;
        if (q.drop) { const d = clamp(t / 0.2, 0, 1); y -= (1 - easeIn(d)) * cell * 3; a = Math.min(1, d * 3); if (d >= 1 && t < 0.3) k = 1 - 0.09 * Math.sin((t - 0.2) / 0.1 * Math.PI); }
        else if (t < 0.18) k = 0.72 + 0.28 * backOut(t / 0.18);
      }
      if (q.pop != null) { const t = time - q.pop; if (t >= 0) { fl = t < 0.045 ? 1 : 0.5; k = t < 0.05 ? 1 + t * 3 : 1.15 * (1 - ((t - 0.05) / 0.12)); if (k <= 0) continue; } }
      if (q.zap != null) { const t = (time - q.zap) / 0.28; if (t >= 0 && t < 1) { fl = 1 - t; k = 1 + 0.16 * Math.sin(t * Math.PI); } }
      if (q.gone != null) { const t = time - q.gone; if (t > 0) { y += 700 * t * t; x += q.vx * t; a = clamp(1.3 - t * 1.7, 0, 1); if (a <= 0) continue; } } // rozpad planszy
      drawTile(ctx, x, y, cell, q, k, a, fl, { t: time, dpr, v: (i * 7) % 5 });
      if (run.v23 && hl.has(i) && dead(c, i, q)) drawDead(x, y);
    }
    ctx.restore();
    if (S.preview?.pv.crush?.length) drawCrush(S.preview.pv.crush);
    if (!run.fight.over) { drawMold(); drawWind(); drawWeak(); if (run.fight.guide && !S.busy()) drawGuide(run.fight.guide); }
  }
  // 2.3: obręcz znaczy „liczy się podwójnie”, tak samo jak przy rozżarzonym polu. Tu nosi ją element, który domyka linię.
  function drawTwice(x, y, s = L.cell) {
    ctx.lineWidth = 4.5; ctx.strokeStyle = 'rgba(10,18,22,.9)'; rr(ctx, x + 3, y + 3, s - 6, s - 6, s * 0.15); ctx.stroke(); ctx.lineWidth = 2.4; ctx.strokeStyle = '#fff3cf'; ctx.stroke();
  }
  // Pole w kolorze odporności nic nie da: w podglądzie jest skreślone, więc widać, skąd wzięło się zero (B-127).
  const dead = (cl, i, c) => !!cl.guardC && c.c === cl.guardC && !(cl.vals?.[i] || [1]).some((n) => n);
  function drawDead(x, y, s = L.cell) {
    ctx.fillStyle = 'rgba(10,18,22,.5)'; rr(ctx, x + 1.5, y + 1.5, s - 3, s - 3, s * 0.15); ctx.fill();
    ctx.lineCap = 'round'; for (const [w, col] of [[6.5, 'rgba(10,18,22,.92)'], [3, '#e4ecec']]) { ctx.lineWidth = w; ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(x + s * 0.24, y + s * 0.76); ctx.lineTo(x + s * 0.76, y + s * 0.24); ctx.stroke(); } ctx.lineCap = 'butt';
  }
  // Splot Taran: te pola skruszy trzymany element. Gruz bywa częścią szykowanej linii, więc gracz ma to widzieć przed puszczeniem.
  function drawCrush(ids) {
    const s = L.cell, a = 0.75 + 0.25 * Math.sin(S.time * 9);
    for (const i of ids) {
      const p = cellXY(i), at = (x, y) => [p.x + x * s, p.y + y * s];
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (const [w, col] of [[5.5, 'rgba(10,18,22,.85)'], [2.6, CRUSH]]) {
        ctx.globalAlpha = col === CRUSH ? a : 1; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath();
        ctx.moveTo(...at(0.2, 0.12)); ctx.lineTo(...at(0.46, 0.4)); ctx.lineTo(...at(0.36, 0.56)); ctx.lineTo(...at(0.62, 0.9));
        ctx.moveTo(...at(0.46, 0.4)); ctx.lineTo(...at(0.72, 0.34)); ctx.lineTo(...at(0.88, 0.14));
        ctx.moveTo(...at(0.36, 0.56)); ctx.lineTo(...at(0.12, 0.72)); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    ctx.lineCap = 'butt';
  }
  // Zwierciadło: gdzie spadnie gruz, gdyby lustro odbiło ostatni (albo właśnie trzymany) element.
  function drawMirror(ghost) {
    const { view, time, run, preview } = S; if (view.intent?.k !== 'mirror' || run.fight.over) return;
    const src = preview ? [...ghost.keys()] : run.fight.last || [], gone = new Set(preview?.pv.clear?.cells || []);
    for (const i of src) {
      const j = Math.floor(i / BOARD) * BOARD + (BOARD - 1 - (i % BOARD)); if ((view.board[j] || ghost.has(j)) && !gone.has(j)) continue;
      const p = cellXY(j); ctx.globalAlpha = 0.5 + 0.2 * Math.sin(time * 5); ctx.fillStyle = 'rgba(159,224,245,.28)'; rr(ctx, p.x + 3, p.y + 3, L.cell - 6, L.cell - 6, L.cell * 0.13); ctx.fill();
      ctx.strokeStyle = '#9fe0f5'; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1;
    }
  }
  function drawMold() {
    const m = S.run.fight.mold; if (!m) return;
    const col = cellColor({ c: m.c }), s = L.cell;
    ctx.save(); ctx.setLineDash([5, 4]); ctx.lineDashOffset = -S.time * 12; ctx.lineWidth = 2.5;
    for (const i of m.cells) { if (S.view.board[i]) continue; const p = cellXY(i); ctx.globalAlpha = 0.28; ctx.fillStyle = col; rr(ctx, p.x + 3, p.y + 3, s - 6, s - 6, s * 0.14); ctx.fill(); ctx.globalAlpha = 0.65 + 0.35 * Math.sin(S.time * 5); ctx.strokeStyle = col; ctx.stroke(); }
    ctx.restore();
  }
  function drawWind() {
    const w = S.run.fight.wind; if (!w) return;
    const save = S.preview?.pv.clear?.gale, { bx, by, cell, size } = L, y = by + (w.row + 0.5) * cell, d = w.dir, m = 10, x = bx + size + 4, a = S.view.timer <= 1 ? 0.65 + 0.35 * Math.sin(S.time * 10) : 0.95;
    ctx.globalAlpha = 0.13 * a; ctx.fillStyle = '#d5e6ff'; ctx.fillRect(bx, y - cell / 2, size, cell);
    ctx.globalAlpha = a; ctx.fillStyle = save ? COL.good : '#d5e6ff'; ctx.strokeStyle = '#10202a'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x + d * m, y); ctx.lineTo(x - d * m * 0.7, y - m * 0.95); ctx.lineTo(x - d * m * 0.2, y); ctx.lineTo(x - d * m * 0.7, y + m * 0.95); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.globalAlpha = 1;
  }
  // Słaby punkt: tylko znacznik na krawędzi (bez podświetlenia linii — prośba gracza, żeby było trudniej).
  function drawWeak() {
    const { view, time, dpr } = S, w = view.weak; if (!w || !view.intent) return;
    const { bx, by, cell, size } = L, row = w.k === 'row', info = intent20(view.intent, S.run), hit = S.preview?.pv.clear?.broke, warn = view.timer <= 1;
    const x = row ? bx - 4 : bx + (w.i + 0.5) * cell, y = row ? by + (w.i + 0.5) * cell : by + size + 2, r = 11 + (warn ? Math.sin(time * 10) : 0) + (hit ? 1.5 : 0), col = hit ? COL.good : info.col;
    ctx.fillStyle = col; ctx.beginPath();
    if (row) { ctx.moveTo(x + r + 7, y); ctx.lineTo(x + r - 2, y - 7); ctx.lineTo(x + r - 2, y + 7); } else { ctx.moveTo(x, y - r - 7); ctx.lineTo(x - 7, y - r + 2); ctx.lineTo(x + 7, y - r + 2); }
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = col; ctx.fill(); ctx.beginPath(); ctx.arc(x, y, r - 2.2, 0, 7); ctx.fillStyle = '#10191e'; ctx.fill();
    drawUI(ctx, info.icon, x, y, 14, dpr * 1.5);
  }
  // Samouczek pierwszego ruchu: pulsująca luka i duch elementu płynący z tacki.
  function drawGuide(g) {
    const { time, drag, run, dpr } = S, { bx, by, cell } = L;
    ctx.strokeStyle = `rgba(255,226,154,${0.6 + 0.4 * Math.sin(time * 6)})`; ctx.lineWidth = 3.5; ctx.setLineDash([8, 5]); rr(ctx, bx + g.x * cell + 1, by + g.y * cell + 1, g.w * cell - 2, g.h * cell - 2, cell * 0.16); ctx.stroke(); ctx.setLineDash([]);
    if (drag) return;
    const t = G.trayPiece(run, 0), s = L.tray.slots[0], cyc = (time % 2.2) / 2.2; if (!t || !s || cyc > 0.8) return;
    const k = ease(clamp(cyc / 0.65, 0, 1)), sx = s.x + s.w / 2 - cell, sy = s.y + s.h / 2 - cell, x = sx + (bx + g.x * cell - sx) * k, y = sy + (by + g.y * cell - sy) * k, a = cyc < 0.1 ? cyc / 0.1 : cyc > 0.7 ? (0.8 - cyc) / 0.1 : 1;
    for (const c of G.pieceCells(t.piece, t.rot)) drawTile(ctx, x + c.x * cell, y + c.y * cell, cell, c, 0.94, 0.62 * a, 0, { dpr });
    ctx.globalAlpha = a; ctx.fillStyle = '#fff6df'; ctx.strokeStyle = '#2a1c10'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + cell * 1.25, y + cell * 1.45, cell * 0.3, 0, 7); ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1;
  }

  // ---------- moce i odrzucenie ----------
  // 2.1: przycisk Burzy. Wypełnia się od lewej, a pełny czeka na decyzję gracza.
  function drawStormBtn(over) {
    const { run, view, time, aim, dpr } = S, b = L.stormBtn, my = b.y + b.h / 2, c = S.preview?.pv.clear, on = !!aim?.storm, ready = view.moc >= G.MOC_MAX && !over;
    const fr = clamp(view.mocShow / G.MOC_MAX, 0, 1), gain = !c || ready || S.preview.storm ? 0 : S.preview.power ? S.preview.moc / G.MOC_MAX : clamp(fr + G.mocGain(run, c) / G.MOC_MAX, 0, 1), pop = Math.max(0, 1 - (time - (view.stormPop ?? -9)) * 3);
    slab(ctx, b.x, b.y, b.w, b.h, { c: 7, fill: S.pressed === 'storm' ? COL.stoneHi : '#101c22', edge: on ? '#fff' : ready ? COL.storm : COL.edge, edgeW: ready ? 2.5 + pop * 2 : 1.5 });
    ctx.save(); cut(ctx, b.x + 2.5, b.y + 2.5, b.w - 5, b.h - 5, 5); ctx.clip();
    if (gain) { ctx.fillStyle = `rgba(255,240,200,${0.4 + 0.25 * Math.sin(time * 10)})`; ctx.fillRect(b.x, b.y, b.w * gain, b.h); }
    ctx.fillStyle = ready ? `rgba(214,142,28,${on ? 0.55 : 0.78 + 0.22 * Math.sin(time * 4)})` : '#7c5220'; ctx.fillRect(b.x, b.y, b.w * fr, b.h);
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(b.x, b.y, b.w * fr, b.h * 0.3); ctx.restore();
    ctx.globalAlpha = over ? 0.5 : 1; drawUI(ctx, on ? 'close' : 'bolt', b.x + 19, my, 28 + pop * 8, dpr);
    const t = on ? 'Anuluj' : ready ? 'BURZA' : `${L.powerBtns.length ? '' : 'Burza '}${Math.floor(fr * 100)}%`, cx = b.x + 34 + (b.w - 40) / 2;
    ctx.textAlign = 'center'; fitFont(t, (q) => font(q, 800), ready ? 18 : 17, b.w - 42, 11); outlined(t, cx, my + 1, ready ? '#fff6d8' : '#e8ddc8', 3.5); ctx.globalAlpha = 1;
  }
  function drawPowers() {
    const { run, view, time, aim, dpr } = S, f = run.fight, over = f.over && !!(view.dead || view.leave); ctx.textBaseline = 'middle'; // przyciski gasną, gdy walka skończy się na ekranie, nie w regułach
    if (L.stormBtn) drawStormBtn(over);
    L.powerBtns.forEach((b, i) => {
      const p = run.powers[i], cx = b.x + b.w / 2, my = b.y + b.h / 2;
      if (!p) { ctx.strokeStyle = COL.edge; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]); cut(ctx, b.x + 1, b.y + 1, b.w - 2, b.h - 2, 7); ctx.stroke(); ctx.setLineDash([]); ctx.textAlign = 'center'; ctx.font = font(13, 700); ctx.fillStyle = COL.faint; ctx.fillText('wolne', cx, my + 1); return; }
      const def = POWERS[p.id], cost = G.powerCost(p), locked = G.powerLocked(run, i), ch = Math.min(cost, view.pw[i] ?? p.ch), ready = ch >= cost && !over && !locked, on = aim?.slot === i;
      slab(ctx, b.x, b.y, b.w, b.h, { c: 7, fill: S.pressed === 'pw' + i ? COL.stoneHi : ready ? '#223039' : COL.stone, edge: on ? '#fff' : ready ? def.col : COL.edge, edgeW: ready ? 2.5 : 1.5 });
      if (ready) { ctx.globalAlpha = on ? 0.35 : 0.13 + 0.09 * Math.sin(time * 4); ctx.fillStyle = def.col; cut(ctx, b.x + 2, b.y + 2, b.w - 4, b.h - 4, 6); ctx.fill(); ctx.globalAlpha = 1; }
      const nar = b.w < 88, ix = nar ? cx : b.x + 19, iy = nar ? b.y + 17 : my, fl = time - (view.pwFlash[i] ?? -9);
      ctx.globalAlpha = ready ? 1 : 0.55; drawUI(ctx, on ? 'close' : def.icon, ix, iy, (nar ? 24 : 28) + (fl > 0 && fl < 0.3 ? 9 * (1 - fl / 0.3) : 0), dpr); ctx.globalAlpha = 1;
      if (!nar) { ctx.textAlign = 'left'; const nm = on ? 'Anuluj' : pwName(p); ctx.fillStyle = ready ? '#fff' : COL.dim; fitFont(nm, (q) => font(q, 800), 14, b.w - 42, 11); ctx.fillText(nm, b.x + 37, b.y + 16); }
      for (let k = 0; k < cost; k++) { // ładunki: kamienne przegródki
        const pw = 9, px = nar ? cx + (k - (cost - 1) / 2) * (pw + 3) - pw / 2 : b.x + 37 + k * (pw + 3), py = b.y + b.h - 15;
        ctx.fillStyle = '#0a1418'; ctx.fillRect(px - 1, py - 1, pw + 2, 8); ctx.fillStyle = k < ch ? def.col : '#2b434c'; ctx.fillRect(px, py, pw, 6);
      }
      if (p.lv >= 2) drawUI(ctx, 'star', b.x + b.w - 9, b.y + 9, 13, dpr);
      if (locked) { ctx.fillStyle = 'rgba(16,12,26,.72)'; cut(ctx, b.x, b.y, b.w, b.h, 7); ctx.fill(); drawUI(ctx, 'lock', cx, my, 28, dpr); }
    });
    const r = L.rerollBtn, can = f.rerolls > 0 && !over, armed = can && time - S.rerollArm < 3;
    slab(ctx, r.x, r.y, r.w, r.h, { c: 7, fill: S.pressed === 'reroll' ? COL.stoneHi : armed ? '#4a3411' : COL.stone, edge: armed ? COL.gold : COL.edge, edgeW: armed ? 2.5 : 1.5 });
    ctx.globalAlpha = can ? 1 : 0.3; drawUI(ctx, 'refresh', r.x + r.w / 2, r.y + r.h * 0.36, 20, dpr); ctx.globalAlpha = 1;
    ctx.textAlign = 'center'; ctx.font = font(12, 800); ctx.fillStyle = armed ? '#ffe08a' : can ? COL.dim : COL.faint; ctx.fillText(armed ? 'Pewnie?' : can ? 'Odrzuć' : 'użyte', r.x + r.w / 2, r.y + r.h - 11, r.w - 4);
  }
  // Podczas przeciągania: co zadziała po puszczeniu (w miejscu paska mocy).
  function drawComboPreview() {
    const c = S.preview?.pv.clear, crush = S.preview?.pv.crush?.length; if (!S.drag || !(c || crush)) return;
    const bits = c?.storm?.length ? [['BURZA!', COL.storm]] : [];
    if (c?.gale) bits.push(['ruch za darmo', COL.good]);
    if (crush) bits.push([`Taran skruszy ${crush}`, CRUSH]);
    if (c?.freshN && S.run.v23) bits.push(['×2 ten element', '#fff3cf']);
    for (const q of c?.steps || []) if (!/^(poziom|Ryt|Łowczyni)/.test(q.t)) bits.push([`${q.x ? `×${fmtN(q.x)}` : `+${q.flat ?? q.add}`} ${q.t}`, q.t === 'słaby punkt' ? COL.good : '#ffe9b0']);
    if (c?.guarded) bits.push([guardText(S.run, c.guarded), '#9fb0b3']);
    if (!bits.length) return;
    ctx.font = font(15, 800); const rows = [[]]; let used = 0;
    for (const b of bits) { const w = ctx.measureText(b[0]).width + 22; if (used + w > L.col.w && rows.at(-1).length) { rows.push([]); used = 0; } rows.at(-1).push([...b, w]); used += w + 6; }
    ctx.textBaseline = 'middle'; const h = 30; let y = L.ctrl.y + L.ctrl.h - 8 - rows.length * (h + 5) + 5;
    if (rows.length === 1) y = L.ctrl.y + (L.ctrl.h - 6 - h) / 2;
    ctx.fillStyle = 'rgba(14,27,33,.9)'; ctx.fillRect(L.col.x - 2, Math.min(y - 5, L.ctrl.y - 2), L.col.w + 4, Math.max(L.ctrl.h - 1, rows.length * (h + 5) + 6));
    for (const row of rows) {
      let x = S.W / 2 - (row.reduce((a, b) => a + b[2] + 6, -6)) / 2;
      for (const [t, col, w] of row) { slab(ctx, x, y, w, h, { c: 6, fill: '#2b2110', edge: col, edgeW: 1.6, lit: false }); ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.fillText(t, x + w / 2, y + h / 2 + 1); x += w + 6; }
      y += h + 5;
    }
  }

  // ---------- tacka ----------
  const rotBtn = (s) => ({ x: s.x + s.w - 44, y: s.y - 6, w: 46, h: 46, cx: s.x + s.w - 17, cy: s.y + 17, r: 13 });
  const canRot = (t) => t && !t.coc && t.piece.sh !== 'O4' && t.piece.sh !== 'dot';
  const fits = { key: '', map: new Map() };
  function fitsNow(piece, rot) {
    const b = S.run.fight.board, key = b.map((c) => (c ? 1 : 0)).join('');
    if (fits.key !== key) { fits.key = key; fits.map.clear(); }
    const k = `${piece.uid}:${rot}`;
    if (!fits.map.has(k)) { const cells = G.pieceCells(piece, rot), { w, h } = G.pieceSize(cells); let ok = false; for (let y = 0; y <= BOARD - h && !ok; y++) for (let x = 0; x <= BOARD - w && !ok; x++) ok = G.canPlace(b, cells, x, y); fits.map.set(k, ok); }
    return fits.map.get(k);
  }
  function drawTray() {
    const { run, time, sel, drag, dpr } = S, f = run.fight, T = L.tray;
    slab(ctx, T.x, T.y, T.w, T.h, { c: 9, fill: '#101f26', lit: 'rgba(255,255,255,.04)' });
    T.slots.forEach((s, i) => {
      const slot = s.hold ? TRAY : i, t = G.trayPiece(run, slot);
      if (i) { ctx.fillStyle = '#25414b'; ctx.fillRect(s.x - (s.hold ? 3 : 0.75), s.y + 14, 1.5, s.h - 28); }
      if (s.hold) { const free = G.splot(run, 'dlonie') && !f.handUsed; ctx.font = font(12, 800); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = free ? COL.good : COL.dim; ctx.fillText(free ? 'za darmo' : 'Kieszeń', s.x + s.w / 2, s.y + s.h - 11); if (!t) { const can = sel !== null && sel !== TRAY; ctx.globalAlpha = can ? 1 : 0.4; drawUI(ctx, 'bag', s.x + s.w / 2, s.y + s.h / 2 - 6, 28 + (can ? 2 * Math.sin(time * 6) : 0), dpr); ctx.globalAlpha = 1; if (can) { ctx.strokeStyle = COL.gold; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); cut(ctx, s.x + 4, s.y + 4, s.w - 8, s.h - 8, 7); ctx.stroke(); ctx.setLineDash([]); } } }
      if (!t || (drag && drag.slot === slot && drag.moved)) return;
      if (sel === slot) { ctx.strokeStyle = `rgba(255,207,77,${0.75 + 0.25 * Math.sin(time * 6)})`; ctx.lineWidth = 2.5; cut(ctx, s.x + 4, s.y + 4, s.w - 8, s.h - 8, 7); ctx.stroke(); }
      const cells = G.pieceCells(t.piece, t.rot), { w, h } = G.pieceSize(cells), rot = canRot(t), low = s.hold ? 18 : sel === slot ? 14 : 0;
      const c = Math.min(L.cell * 0.82, (s.w - 14) / Math.max(w, 2.6), (s.h - 16 - low) / Math.max(h, 2.6)), born = S.trayBorn[t.uid] ?? (S.trayBorn[t.uid] = time + i * 0.05);
      const k = ease(clamp((time - born) / 0.2, 0, 1)), spin = clamp(1 - (time - (S.trayBorn['rot' + slot] ?? -9)) / 0.14, 0, 1);
      const corner = rot && h < 4 && cells.some((q) => q.x === w - 1 && q.y === 0) && w * c > s.w - 64; // element pod przyciskiem obrotu ustępuje mu miejsca
      const cx = s.x + s.w / 2 - (corner ? Math.min(9, (s.w - w * c) / 2 - 5) : 0), cy = s.y + (s.h - low) / 2 + (corner && h > 1 ? Math.min(8, (s.h - low - h * c) / 2 - 4) : corner ? 6 : 0), ok = fitsNow(t.piece, t.rot), other = !ok && rot && [1, 2, 3].some((q) => fitsNow(t.piece, (t.rot + q) & 3));
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(-spin * Math.PI / 2); ctx.scale(k, k);
      if (k > 0) for (const q of cells) drawTile(ctx, (q.x - w / 2) * c, (q.y - h / 2) * c, c, q, 1, ok && !t.coc ? 1 : 0.38, 0, { t: time, dpr });
      ctx.restore();
      if (rot) { const b = rotBtn(s), hot = S.pressed === 'rot' + slot; ctx.beginPath(); ctx.arc(b.cx, b.cy, b.r, 0, 7); ctx.fillStyle = hot ? COL.stoneHi : other ? '#5a4210' : 'rgba(23,43,52,.94)'; ctx.fill(); ctx.strokeStyle = other ? COL.gold : '#5d7c86'; ctx.lineWidth = other ? 2.2 : 1.4; ctx.stroke(); icon(ctx, 'rotate', b.cx, b.cy, 17, other ? '#ffe08a' : '#d5e4e4'); }
      if (t.coc) drawCocoon(cx, cy, Math.max(w, 2) * c, Math.max(h, 2) * c, t.coc);
      if (sel === slot && !s.hold) { ctx.fillStyle = '#ffe08a'; ctx.font = font(12, 800); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('dotknij pola', s.x + s.w / 2, s.y + s.h - 11); }
    });
  }
  function drawCocoon(cx, cy, w, h, n) {
    const rx = w / 2 + 10, ry = Math.min(L.tray.h / 2 - 5, h / 2 + 10);
    ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, 7); ctx.fillStyle = 'rgba(232,226,246,.3)'; ctx.fill(); ctx.clip();
    ctx.strokeStyle = 'rgba(246,242,255,.75)'; ctx.lineWidth = 1.8; for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.ellipse(cx, cy + i * ry * 0.3, rx * 1.1, ry * 0.34, i % 2 ? 0.26 : -0.22, 0, Math.PI); ctx.stroke(); }
    ctx.restore(); ctx.strokeStyle = '#efe9ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 15, 0, 7); ctx.fillStyle = '#2a2340'; ctx.fill(); ctx.strokeStyle = '#efe9ff'; ctx.stroke(); ctx.font = font(18, 800); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(n, cx, cy + 1);
  }
  const lift = (c) => c * 0.6 + 10; // palec tuż pod klockiem
  function dragGeom() {
    const { drag } = S, t = G.trayPiece(S.run, drag.slot), cells = G.pieceCells(t.piece, t.rot), { w, h } = G.pieceSize(cells), c = L.cell;
    return { cells, w, h, left: drag.x - (w * c) / 2, top: drag.y - h * c - (drag.touch ? lift(c) : (-h * c) / 2), rot: t.rot };
  }
  function drawDrag() {
    const { drag, time, dpr } = S; if (!drag?.moved) return;
    const g = dragGeom(), c = L.cell * (0.8 + 0.2 * ease(drag.k)), x = drag.x - (g.w * c) / 2, y = g.top + ((L.cell - c) * g.h) / 2;
    ctx.fillStyle = 'rgba(0,0,0,.32)'; for (const q of g.cells) { rr(ctx, x + q.x * c + 4, y + q.y * c + 9, c, c, c * 0.17); ctx.fill(); } // cień: element jest nad planszą
    for (const q of g.cells) drawTile(ctx, x + q.x * c, y + q.y * c, c, q, 1.02, 1, 0, { t: time, dpr });
    const pv = S.preview, cl = S.run.v23 && pv?.pv.clear; if (!cl) return; // trzymany element zasłania swoje miejsce na planszy, więc znaki są też na nim
    for (const q of g.cells) { const i = G.idx(pv.gx + q.x, pv.gy + q.y); if (cl.cells.includes(i)) (dead(cl, i, q) ? drawDead : drawTwice)(x + q.x * c, y + q.y * c, c); }
  }

  // ---------- licznik ciosu ----------
  const KIND = { dmg: '#ffffff', block: '#9fd6ff', heal: '#b4f5b0', gold: '#ffe08a', burza: '#ffe37a' };
  function drawCount() {
    const { count: c, time } = S; if (!c) return;
    let x = c.x, y = c.y, k = 1, a = 1;
    if (c.fly != null) { const t = clamp((time - c.fly) / 0.16, 0, 1), q = easeIn(t); x += (c.tx - x) * q; y += (c.ty - y) * q; k = 1 - 0.35 * q; }
    const pop = Math.max(0, 1 - (time - c.pop) / 0.12), size = (clamp(30 + Math.log2(Math.max(1, c.v)) * 4.4, 34, 74) + pop * 14) * k * (L.size > 330 ? 1.12 : 1);
    ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const col = KIND[c.kind];
    ctx.font = font(Math.round(size), 800); ctx.lineWidth = size * 0.2; ctx.strokeStyle = '#0a1418'; ctx.strokeText(String(c.v), x, y); ctx.fillStyle = col; ctx.fillText(String(c.v), x, y);
    if (c.kind !== 'dmg' && c.kind !== 'burza') drawUI(ctx, { block: 'shield', heal: 'heart', gold: 'coin' }[c.kind], x - ctx.measureText(String(c.v)).width / 2 - size * 0.42, y - 2, size * 0.62, S.dpr);
    if (c.label && c.fly == null) { ctx.font = font(18 + pop * 3, 800); ctx.lineWidth = 5; ctx.strokeText(c.label, x, y + size * 0.62 + 6); ctx.fillStyle = c.labelCol || '#ffe08a'; ctx.fillText(c.label, x, y + size * 0.62 + 6); }
    ctx.globalAlpha = 1;
  }

  // ---------- celowanie mocą ----------
  const lineIds = (k, i) => [...Array(BOARD)].map((_, j) => (k === 'row' ? G.idx(j, i) : G.idx(i, j)));
  // 2.1: wybór koloru Burzy. Karty kolorów leżą na tacce i od razu mówią, co się stanie; przytrzymanie pokazuje pola na planszy.
  function stormChips() {
    const a = S.aim, T = L.tray, n = a?.opts?.length || 0; if (!n) return [];
    const gap = 6, y = T.y + 24, h = T.h - 29, w = Math.min((T.w - 12 - gap * (n - 1)) / n, n === 1 ? 260 : 170), x0 = T.x + T.w / 2 - (w * n + gap * (n - 1)) / 2;
    return a.opts.map((o, i) => ({ o, x: x0 + i * (w + gap), y, w, h }));
  }
  function stormGains(o) { // tyle, ile naprawdę wejdzie: pancerz do limitu, leczenie do pełnego życia
    const { run, view } = S, out = [], add = (ic, v, col) => out.push({ ic, v, t: `${ic === 'sword' ? '−' : '+'}${v}`, col: v ? col : '#8fa0a4' });
    if (o.hit.dmg) add('sword', o.hit.dmg, o.hit.lethal ? '#ffe08a' : '#ffffff');
    if (o.block) add('shield', Math.min(o.block, Math.max(0, G.blockCap(run) - view.block)), '#9fd6ff');
    if (o.heal) add('heart', Math.min(o.heal, run.maxHp - view.hp), '#b4f5b0');
    if (o.gold) add('coin', o.gold, '#ffe08a');
    return out.some((g) => g.v) ? out : [{ t: 'bez efektu', col: '#9fb0b3', small: true, v: 0 }];
  }
  function drawStormAim() {
    const { aim, run, time, dpr } = S, { cell } = L, f = run.fight, T = L.tray, sel = aim.opts.find((o) => o.c === aim.sel), hot = new Set(sel?.cells || []);
    for (let i = 0; i < f.board.length; i++) {
      const c = f.board[i], q = cellXY(i); if (!c) continue;
      if (sel ? !hot.has(i) : c.c === 'x' && !c.seal) { ctx.fillStyle = `rgba(8,15,19,${sel ? 0.62 : 0.4})`; ctx.fillRect(q.x, q.y, cell, cell); continue; }
      ctx.strokeStyle = sel ? '#fff' : cellColor(c); ctx.lineWidth = sel ? 2.6 : 1.8; rr(ctx, q.x + 2, q.y + 2, cell - 4, cell - 4, cell * 0.16); ctx.stroke();
    }
    slab(ctx, T.x, T.y, T.w, T.h, { c: 9, fill: 'rgba(14,26,32,.97)', edge: COL.storm, edgeW: 2 });
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffeec0'; const ttl = aim.opts.length > 1 ? 'Wybierz kolor: wybuchną wszystkie jego pola' : 'Dotknij, by odpalić Burzę'; fitFont(ttl, (p) => font(p, 800), 15, T.w - 20, 12); ctx.fillText(ttl, S.W / 2, T.y + 14);
    for (const r of stormChips()) {
      const { o } = r, on = aim.sel === o.c, g = stormGains(o), dead = !g.some((q) => q.v), col = o.colors.length === 1 ? cellColor({ c: o.colors[0] }) : COL.storm, wide = r.w >= 150, tall = r.h >= 56, k = clamp(Math.min(r.h / 76, r.w / 84), 0.82, 1.45);
      const tag = o.hit.lethal ? ['POKONASZ!', '#ffe08a'] : o.c === f.enemy.aff?.weak ? ['słabość', COL.good] : null, th = tag && tall ? 18 * k : 0, my = r.y + th + (r.h - th) / 2 - (th ? 1 : 0);
      slab(ctx, r.x, r.y, r.w, r.h, { c: 8, fill: on ? '#33454d' : '#1b2c34', edge: on ? '#fff' : dead ? COL.edge : col, edgeW: on ? 3 : 2 });
      if (th) { ctx.textAlign = 'center'; ctx.fillStyle = tag[1]; fitFont(tag[0], (p) => font(p, 800), 13.5 * k, r.w - 10, 11); ctx.fillText(tag[0], r.x + r.w / 2, r.y + th / 2 + 4); }
      const s = Math.min(30 * k, (r.h - th) * (tall ? 0.42 : 0.56)), lx = r.x + (wide ? 11 : 7) + s / 2, ty = tall ? my - s * 0.5 - 8 * k : my - s / 2; ctx.globalAlpha = dead ? 0.5 : 1;
      if (o.colors.length > 1) o.colors.forEach((c, n) => drawTile(ctx, lx - s * 0.52 + (n % 2) * s * 0.54, ty + Math.floor(n / 2) * s * 0.54, s * 0.5, { c }, 1, 1, 0, { dpr }));
      else drawTile(ctx, lx - s / 2, ty, s, o.colors.length ? { c: o.colors[0] } : { c: 'x', seal: true }, 1, 1, 0, { dpr });
      ctx.globalAlpha = 1; if (tall) { ctx.textAlign = 'center'; ctx.font = font(13.5 * k, 800); ctx.fillStyle = COL.dim; ctx.fillText(`×${o.cells.length}`, lx, ty + s + 10 * k); }
      const x1 = lx + s / 2 + (wide ? 9 : 5), room = r.x + r.w - x1 - 5, lh = Math.min(24 * k, (r.h - th - 6) / g.length); let y = my - (g.length - 1) * lh / 2; ctx.textAlign = 'left';
      for (const e of g) { const ic = wide && e.ic, d = 20 * k; if (ic) drawUI(ctx, e.ic, x1 + d * 0.42, y, d * 0.85, dpr); ctx.fillStyle = e.ic === 'sword' && tag && !tall ? tag[1] : e.col; fitFont(e.t, (p) => font(p, 800), e.small ? 13.5 : Math.min(20 * k, lh * 0.98), room - (ic ? d : 0), 10); ctx.fillText(e.t, x1 + (ic ? d : 0), y + 1); y += lh; }
    }
  }
  function drawAim() {
    if (S.aim.storm) { drawStormAim(); return; }
    const { aim, run, time, dpr } = S, { cell } = L, f = run.fight, pu = 0.5 + 0.5 * Math.sin(time * 7), def = POWERS[aim.id];
    const on = aim.tg, dim = on ? 0.35 : 1; // przytrzymany cel świeci, reszta gaśnie
    const box = (i, col, w) => { const q = cellXY(i); ctx.strokeStyle = col; ctx.lineWidth = w; rr(ctx, q.x + 2, q.y + 2, cell - 4, cell - 4, cell * 0.16); ctx.stroke(); };
    const lineBox = (k, i, col, w) => { const ids = lineIds(k, i), a = cellXY(ids[0]), b = cellXY(ids[BOARD - 1]); ctx.strokeStyle = col; ctx.lineWidth = w; rr(ctx, a.x, a.y, b.x - a.x + cell, b.y - a.y + cell, 7); ctx.stroke(); };
    ctx.save();
    if (aim.id === 'mlot') { ctx.globalAlpha = dim; for (const { i } of aim.tgs) { const c = f.board[i]; if (!c) continue; const hot = c.ice || c.c === 'x'; box(i, hot ? `rgba(255,179,107,${0.65 + 0.35 * pu})` : 'rgba(255,179,107,.5)', hot ? 3 : 1.6); } ctx.globalAlpha = 1; for (const i of on ? aim.sim?.cells || [on.i] : []) box(i, '#fff', 3.4); }
    else if (aim.id === 'kiel') { for (const { i } of aim.tgs) { const q = cellXY(i), good = aim.good.has(i); drawTile(ctx, q.x, q.y, cell, { c: G.trowelColor(f.board, i), s: 'star' }, on?.i === i ? 0.94 : 0.72, on?.i === i ? 1 : (good ? 0.55 + 0.4 * pu : 0.25) * dim, 0, { dpr }); if (on?.i === i) box(i, '#fff', 3.4); else if (good && !on) box(i, COL.gold, 2.6); } }
    else if (aim.id === 'domk') for (const t of [...aim.tgs].sort((a, b) => (a === on) - (b === on))) { const me = t === on; ctx.globalAlpha = me ? 1 : dim; for (const q of lineIds(t.k, t.i)) if (!f.board[q]) { const p = cellXY(q); drawTile(ctx, p.x, p.y, cell, { c: 'x', ghost: true }, 0.92, me ? 0.95 : (0.45 + 0.4 * pu) * dim, 0, { dpr }); } lineBox(t.k, t.i, me ? '#fff' : `rgba(255,224,102,${0.55 + 0.45 * pu})`, me ? 4 : 2.6); ctx.globalAlpha = 1; }
    else if (aim.id === 'przem') {
      if (aim.sel != null) { const c = f.board[aim.sel].c; for (const i of G.dyeCells(f.board, aim.sel, aim.lv)) { const p = cellXY(i); drawTile(ctx, p.x, p.y, cell, { ...f.board[i], c, slag: false, spore: false }, 0.96, 1, 0, { t: time, dpr }); box(i, '#fff', 2.4); } box(aim.sel, COL.gold, 3.4); }
      else for (const { i } of aim.tgs) box(i, `rgba(255,159,208,${0.45 + 0.35 * pu})`, 1.8);
    } else if (aim.id === 'przes') {
      for (const key of new Set(aim.tgs.map((t) => `${t.k}:${t.i}`))) { const [k, i] = key.split(':'), on = aim.arrows?.some((a) => a.k === k && a.i === +i); lineBox(k, +i, on ? '#fff' : 'rgba(123,224,255,.4)', on ? 3 : 1.5); }
      if (on && aim.sim?.board) for (const q of lineIds(on.k, on.i)) { const p = cellXY(q), c = aim.sim.board[q]; ctx.fillStyle = '#10222a'; ctx.fillRect(p.x + 1, p.y + 1, cell - 2, cell - 2); if (c) drawTile(ctx, p.x, p.y, cell, c, 0.96, 1, 0, { t: time, dpr }); } // rząd już po przesunięciu
      for (const a of aim.arrows || []) {
        ctx.fillStyle = a.good ? '#ffd65a' : '#a5ecff'; ctx.beginPath(); ctx.arc(a.x, a.y, a.r + (a.good ? pu * 2 : 0), 0, 7); ctx.fill(); ctx.strokeStyle = '#0a1a20'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.k === 'row' ? (a.dir > 0 ? 0 : Math.PI) : a.dir > 0 ? Math.PI / 2 : -Math.PI / 2); ctx.fillStyle = '#0a1a20'; ctx.beginPath(); ctx.moveTo(a.r * 0.6, 0); ctx.lineTo(-a.r * 0.35, -a.r * 0.5); ctx.lineTo(-a.r * 0.35, a.r * 0.5); ctx.closePath(); ctx.fill(); ctx.restore();
      }
    }
    ctx.restore();
    const txt = on ? { mlot: 'Puść, by rozbić', domk: 'Puść, by odpalić tę linię', kiel: 'Puść, by wstawić gwiazdę', przes: 'Puść, by przesunąć' }[aim.id] : { mlot: aim.lv >= 2 ? 'Dotknij środka krzyżyka' : 'Dotknij pola do rozbicia', domk: 'Dotknij złotej linii. Przytrzymaj, by zobaczyć skutek', kiel: aim.good?.size ? 'Złote pole domknie linię' : 'Dotknij pustego pola', przes: aim.arrows ? 'Wybierz strzałkę. Złota domknie linię' : aim.lv >= 2 ? 'Dotknij rzędu albo kolumny' : 'Dotknij rzędu', przem: aim.sel != null ? 'Puść, by przemalować' : aim.lv >= 2 ? 'Przytrzymaj runę: rząd i kolumna wezmą jej kolor' : 'Przytrzymaj runę: rząd weźmie jej kolor' }[aim.id];
    note(txt, def.col, def.icon);
  }
  // Instrukcja celowania leży na tacce: w tym trybie elementy i tak czekają, a plansza i paski zostają odsłonięte.
  function note(txt, col, ic) {
    const T = L.tray, my = T.y + T.h / 2; slab(ctx, T.x, T.y, T.w, T.h, { c: 9, fill: 'rgba(16,31,38,.95)', edge: col, edgeW: 2 });
    ctx.font = font(17, 800); const ls = wrapText(ctx, txt, T.w - 96), w = Math.max(...ls.map((l) => ctx.measureText(l).width)), x = S.W / 2 - (w + 46) / 2;
    drawUI(ctx, ic, x + 16, my, 34, S.dpr); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = COL.text; ls.forEach((l, i) => ctx.fillText(l, x + 46, my + 1 + (i - (ls.length - 1) / 2) * 22));
  }

  // ---------- nakładki ----------
  const STUCK_WHY = { luck: 'Pech: tej tacki nie dało się ułożyć. Zawał jest tańszy.', choice: 'Dało się ułożyć inaczej: duże kształty kładź najpierw.', enemy: 'Wróg zasypał ci planszę.' };
  const stuckPower = () => S.run.powers.some((_, i) => G.powerReady(S.run, i) && G.powerTargets(S.run, i).length);
  const stuckHelp = () => { const p = stuckPower(), z = G.stormReady(S.run); return p && z ? '…albo użyj mocy lub Burzy poniżej' : z ? '…albo odpal Burzę poniżej' : p ? '…albo użyj gotowej mocy poniżej' : ''; };
  function stuckButtons() {
    const { run } = S, f = run.fight, w = Math.min(L.size - 20, 330), x = (S.W - w) / 2, tail = (f.rerolls > 0 ? 102 : 50) + (stuckHelp() ? 28 : 8), y = L.by + Math.min(L.size * 0.5, L.size - tail); // na niskim ekranie całość podchodzi wyżej
    const out = [{ id: 'collapse', x, y, w, h: 50, label: `Zawał: −${G.stuckCost(run)} życia, nowa tacka` }];
    if (f.rerolls > 0) out.push({ id: 'reroll', x, y: y + 56, w, h: 46, label: f.enemy.timer <= 1 ? 'Odrzuć tackę: wróg zadziała!' : 'Odrzuć tackę (kosztuje ruch)' });
    return out;
  }
  function drawStuck() {
    const { run } = S, f = run.fight, x = L.bx - 7, y = L.by - 7, s = L.size + 14;
    ctx.fillStyle = 'rgba(9,17,21,.84)'; cut(ctx, x, y, s, s, 8); ctx.fill();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = COL.ink; ctx.font = head(30); const ty = L.by + (L.size < 240 ? 26 : L.size * 0.2); ctx.fillText('Brak miejsca', S.W / 2, ty);
    ctx.font = font(15, 600); ctx.fillStyle = f.stuckWhy === 'luck' ? '#ffd98a' : COL.dim;
    wrapText(ctx, STUCK_WHY[f.stuckWhy] || 'Żaden element się nie zmieści.', L.size - 40).forEach((l, i) => ctx.fillText(l, S.W / 2, ty + (L.size < 240 ? 26 : 32) + i * (L.size < 240 ? 18 : 20)));
    for (const b of stuckButtons()) { const main = b.id === 'collapse'; slab(ctx, b.x, b.y, b.w, b.h, { c: 8, fill: main ? (S.pressed === b.id ? '#8f2f2b' : '#b8423a') : S.pressed === b.id ? COL.stoneHi : COL.stone, edge: main ? '#ff9a86' : COL.edge }); ctx.fillStyle = '#fff'; fitFont(b.label, (p) => font(p, 800), 16, b.w - 20, 12); ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1); }
    if (stuckHelp()) { const last = stuckButtons().at(-1); ctx.fillStyle = '#ffe08a'; ctx.font = font(14, 800); ctx.fillText(stuckHelp(), S.W / 2, Math.min(L.by + L.size - 8, last.y + last.h + 16)); }
  }
  function drawBig() {
    const b = S.big, a = clamp(Math.min(b.t * 7, (b.life - b.t) * 4), 0, 1), W = S.W, h = b.text ? 118 : 92, y = L.by + L.size * 0.34 - h / 2, sl = (1 - ease(clamp(b.t * 5, 0, 1))) * W * 0.35;
    ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(9,17,21,.95)'; ctx.fillRect(0, y, W, h);
    ctx.fillStyle = b.col; ctx.fillRect(-sl, y, W, 3); ctx.fillRect(sl, y + h - 3, W, 3);
    for (const [cx, cy] of [[W / 2, y + 1.5], [W / 2, y + h - 1.5]]) { ctx.beginPath(); ctx.moveTo(cx, cy - 7); ctx.lineTo(cx + 7, cy); ctx.lineTo(cx, cy + 7); ctx.lineTo(cx - 7, cy); ctx.closePath(); ctx.fill(); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = b.col; ctx.font = font(14, 800); ctx.fillText(b.k, W / 2 + sl, y + 22);
    ctx.fillStyle = COL.ink; fitFont(b.title, (p) => head(p, 900), 40, W - 28, 20); ctx.fillText(b.title, W / 2 - sl, y + 54);
    if (b.text) { ctx.fillStyle = COL.text; fitFont(b.text, (p) => font(p, 600), 15, W - 24, 12); ctx.fillText(b.text, W / 2, y + 92); }
    ctx.restore();
  }
  // Tabliczka placu na wejściu: gdzie jesteśmy i o co gramy. Znika po dotknięciu.
  function drawPlate() {
    const p = S.plate, a = clamp(Math.min(p.t * 6, (p.life - p.t) * 5), 0, 1), w = Math.min(L.size - 8, 340), x = S.W / 2 - w / 2, hg = p.goal ? 122 : 66, h = hg + (p.open ? 32 : 0), y = L.by + L.size * 0.4 - h / 2 + (1 - ease(clamp(p.t * 5, 0, 1))) * 16;
    ctx.save(); ctx.globalAlpha = a; slab(ctx, x, y, w, h, { c: 10, fill: 'rgba(17,31,38,.97)', edge: region().accent || COL.edge, edgeW: 2 });
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = COL.dim; ctx.font = font(13, 700); ctx.fillText(p.k, S.W / 2, y + 18);
    ctx.fillStyle = COL.ink; fitFont(p.title, (q) => head(q), 26, w - 24, 16); ctx.fillText(p.title, S.W / 2, y + 43);
    if (p.goal) {
      ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(x + 16, y + 62, w - 32, 1.5); fitFont(p.goal, (q) => font(q, 700), 15, w - 48, 12);
      const tw = ctx.measureText(p.goal).width, x0 = S.W / 2 - (tw + 23) / 2; drawUI(ctx, 'goal', x0 + 8, y + 79, 19, S.dpr); ctx.textAlign = 'left'; ctx.fillStyle = COL.good; ctx.fillText(p.goal, x0 + 23, y + 80);
      drawUI(ctx, 'coin', S.W / 2 - 16, y + 103, 17, S.dpr); ctx.fillStyle = COL.gold; ctx.font = font(16, 800); ctx.fillText(`+${p.gold}`, S.W / 2 - 4, y + 104);
    }
    if (p.open) {
      const o = p.open, y0 = y + hg - 4; ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(x + 16, y0, w - 32, 1.5); fitFont(o.t, (q) => font(q, 700), 15, w - 54, 12);
      const tw = ctx.measureText(o.t).width, x0 = S.W / 2 - (tw + 25) / 2; drawUI(ctx, o.icon, x0 + 9, y0 + 18, 19, S.dpr); ctx.textAlign = 'left'; ctx.fillStyle = o.col; ctx.fillText(o.t, x0 + 25, y0 + 19);
    }
    ctx.restore();
  }
  function drawIntro() {
    const b = S.intro, { W, H, time, run } = S, def = ENEMIES[b.id], a = clamp(b.t * 3, 0, 1), cx = W / 2, col = region().accent, kap = run.fight.kap, tw = Math.min(W - 44, 430);
    ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#0c171c'; ctx.fillRect(0, 0, W, H);
    const ah = H * 0.46; drawArena3(ctx, region().id, 0, 0, W, ah, time, { dpr: S.dpr, boss: true, cx });
    const sz = Math.min(W * 0.62, ah * 0.86); drawSprite(ctx, b.id, cx, ah - 6 + (1 - ease(clamp(b.t * 1.6, 0, 1))) * 46, sz, time, 0, {});
    ctx.fillStyle = col; ctx.fillRect(0, ah, W, 3); ctx.beginPath(); ctx.moveTo(cx, ah - 7); ctx.lineTo(cx + 8, ah + 1.5); ctx.lineTo(cx, ah + 10); ctx.lineTo(cx - 8, ah + 1.5); ctx.closePath(); ctx.fill();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = font(15, 800); ctx.fillText(def.title, cx, ah + 28);
    ctx.fillStyle = COL.ink; fitFont(def.name, (p) => head(p, 900), 42, W - 30, 24); ctx.fillText(def.name, cx, ah + 62);
    let y = ah + 98; ctx.font = font(16, 600); ctx.fillStyle = COL.text; for (const l of wrapText(ctx, foeText(b.id), tw)) { ctx.fillText(l, cx, y); y += 22; }
    if (kap) { y += 10; ctx.font = font(15, 600); const ls = wrapText(ctx, KAPRYSY[kap].desc, tw - 30), h = 40 + ls.length * 20; slab(ctx, cx - tw / 2, y - 8, tw, h, { c: 9, fill: '#2b2110', edge: COL.gold }); ctx.fillStyle = COL.gold; ctx.font = font(15, 800); ctx.fillText(`Kaprys: ${KAPRYSY[kap].name}`, cx, y + 10); ctx.font = font(15, 600); ctx.fillStyle = '#ffeec4'; ls.forEach((l, i) => ctx.fillText(l, cx, y + 32 + i * 20)); }
    if (b.t > 0.5) { ctx.globalAlpha = a * (0.65 + 0.35 * Math.sin(time * 4)); ctx.fillStyle = COL.ink; ctx.font = font(17, 800); ctx.fillText('Dotknij, by walczyć', cx, H - 34); }
    ctx.restore();
  }
  // O czym mówi karta zasady (2.2). Te miejsca zostają jasne, gdy reszta ekranu ciemnieje.
  function lessonSpots(id) {
    const { run, view } = S, f = run.fight, e = L.enemy, sb = spriteBox(), ix = sb.right + 8, iw = L.col.x + L.col.w - ix, y0 = e.y + (e.h > 165 ? 14 : 6), ih = Math.min(e.y + e.h - 4 - (y0 + 48), 62), P = playerParts();
    const intent = { x: ix - 2, y: e.y + e.h - 6 - ih, w: iw + 4, h: ih + 4 }, foe = { x: L.col.x - 4, y: e.y, w: sb.right - L.col.x + 4, h: e.h }, at = (i) => ({ ...cellXY(i), w: L.cell, h: L.cell });
    const cells = (test) => view.board.map((c, i) => (c && test(c) ? at(i) : null)).filter(Boolean), chip = (k) => { const l = chips(), i = l.findIndex((c) => (k === 'aff' ? c.aff : c.ic === k)); return i < 0 ? null : { x: Math.max(4, L.col.x - 5) - 2, y: e.y + 2 + i * 25, w: chipW(l[i]) + 4, h: 26 }; };
    const out = { power: () => run.powers.map((_, i) => (G.powerReady(run, i) ? L.powerBtns[i] : null)), storm: () => [P.storm], storm21: () => [L.stormBtn], lock: () => [L.powerBtns[f.lock?.slot]], stuck: () => stuckButtons(), splot: () => [L.runes],
      gate: () => [{ x: ix - 2, y: y0 + 20, w: iw + 4, h: 25 }], cap: () => [P.hp], big: () => [intent, P.hp], aff: () => [chip('aff')], goal: () => [chip('goal')], steal: () => [foe, intent], eat: () => [foe, intent], stone: () => [foe], parry: () => [foe],
      ice: () => cells((c) => c.ice), heat: () => cells((c) => c.hot), pil: () => cells((c) => c.pil), spore: () => cells((c) => c.spore), fuse: () => cells((c) => c.fuse), heart: () => cells((c) => c.heart),
      wind: () => f.wind && [{ x: L.bx, y: L.by + f.wind.row * L.cell, w: L.size + 18, h: L.cell }], mold: () => (f.mold?.cells || []).map(at), mirror: () => G.mirrorCells(run).map(at),
      cocoon: () => L.tray.slots.filter((_, k) => (k < TRAY ? f.tray[k] : f.hold)?.coc) };
    out.egate = out.gate; return ((out[id] || (() => []))() || []).filter(Boolean);
  }
  // Karta staje na dole, a gdy zakryłaby to, o czym mówi, to nad mocami, u góry planszy albo na samej górze.
  let lessonBox = null;
  function lessonY(h, spots) {
    const hit = (y) => spots.reduce((n, r) => n + Math.max(0, Math.min(y + h + 4, r.y + r.h) - Math.max(y - 4, r.y)) * r.w, 0);
    const at = [S.H - 8 - h, L.ctrl.y - 12 - h, L.pbar.y + L.pbar.h + 8, 6].map((y) => [y, hit(y)]); return at.find((q) => !q[1])?.[0] ?? at.sort((p, q) => p[1] - q[1])[0][0];
  }
  function drawLesson() {
    const l = S.lesson, d = LESSONS[l.id], a = ease(clamp(l.t * 5, 0, 1)), w = Math.min(L.col.w, 520), x = S.W / 2 - w / 2;
    ctx.font = font(16, 600); const ls = wrapText(ctx, lessonText(l.id, S.run.v23), w - 36), h = 62 + ls.length * 21 + 34, spots = lessonSpots(l.id), y1 = lessonY(h, spots), y = y1 + (1 - a) * (y1 > S.H / 2 ? 60 : -40);
    lessonBox = { x, y: y1, w, h };
    ctx.save(); ctx.fillStyle = `rgba(6,12,15,${(spots.length ? 0.6 : 0.42) * a})`; ctx.beginPath(); ctx.rect(0, 0, S.W, S.H); for (const r of spots) ctx.rect(r.x, r.y, r.w, r.h); ctx.fill('evenodd');
    if (spots.length) { // dzióbek karty pokazuje, gdzie patrzeć
      const l0 = Math.min(...spots.map((r) => r.x)), l1 = Math.max(...spots.map((r) => r.x + r.w)), t0 = Math.min(...spots.map((r) => r.y)), t1 = Math.max(...spots.map((r) => r.y + r.h)), px = clamp((l0 + l1) / 2, x + 26, x + w - 26), up = (t0 + t1) / 2 < y + h / 2;
      ctx.globalAlpha = a; ctx.fillStyle = '#eddfbd'; ctx.strokeStyle = '#8a6a3e'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; const e0 = up ? y + 3 : y + h - 3, tip = up ? y - 9 : y + h + 9;
      ctx.beginPath(); ctx.moveTo(px - 13, e0); ctx.lineTo(px, tip); ctx.lineTo(px + 13, e0); ctx.closePath(); ctx.stroke(); ctx.fill();
      ctx.globalAlpha = 1; l.tip = { px, e0, tip };
    }
    ctx.globalAlpha = a; slab(ctx, x, y, w, h, { c: 11, fill: '#eddfbd', edge: '#8a6a3e', edgeW: 3, lit: 'rgba(255,255,255,.5)' });
    if (l.tip) { const { px, e0, tip } = l.tip, k = tip < e0 ? 1 : -1; ctx.fillStyle = '#eddfbd'; ctx.beginPath(); ctx.moveTo(px - 11, e0 + k); ctx.lineTo(px, tip + 3 * k); ctx.lineTo(px + 11, e0 + k); ctx.closePath(); ctx.fill(); } // zakrywa krawędź karty u nasady dzióbka
    slab(ctx, x + 14, y + 12, 40, 40, { c: 7, fill: '#25383f', edge: '#0f1c21' }); drawUI(ctx, d.icon, x + 34, y + 32, 27, S.dpr);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#2a1d10'; fitFont(d.title, (p) => head(p, 900), 22, w - 80, 16); ctx.fillText(d.title, x + 66, y + 33);
    ctx.font = font(16, 600); ctx.fillStyle = '#3b2c1b'; ls.forEach((t, i) => ctx.fillText(t, x + 18, y + 73 + i * 21));
    ctx.textAlign = 'right'; ctx.font = font(15, 800); ctx.fillStyle = l.t > 0.4 ? '#8c3a22' : 'rgba(140,58,34,.35)'; ctx.fillText('Dotknij, by grać dalej', x + w - 18, y + h - 17); ctx.restore();
  }
  let toastBox = null, hintBox = null;
  function drawToast() {
    toastBox = null; const t = S.toast; if (!t) return;
    const a = clamp(Math.min(t.t * 6, (t.life - t.t) * 4), 0, 1);
    if (t.auto) { // gra odzywa się sama: tylko górny pasek, bez zasłaniania wroga i pauzy
      const w = Math.min(L.col.w - 54, 470), x = L.col.x, tight = L.top < 45, t0 = tight ? 19 : 22, lh = tight ? 0.5 : 1; ctx.save(); ctx.globalAlpha = a; let fs = tight ? 13 : 14, ls; do { ctx.font = font(fs, 600); ls = wrapText(ctx, t.text, w - 22); } while ((ls.length > 2 || (ls.length > 1 && fs > 13)) && --fs >= 11);
      const h = t0 + ls.length * (fs + lh) + 3, y = 2 - (1 - a) * 12; toastBox = { x, y: 2, w, h };
      slab(ctx, x, y, w, h, { c: 8, fill: '#1c2b31', edge: COL.gold, edgeW: 1.8 }); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = COL.gold; fitFont(t.title, (p) => font(p, 800), 15, w - 22, 12); ctx.fillText(t.title, x + 11, y + (tight ? 11 : 13)); ctx.font = font(fs, 600); ctx.fillStyle = COL.text; ls.forEach((l, i) => ctx.fillText(l, x + 11, y + t0 + (fs + lh) * (i + 0.5))); ctx.restore(); return;
    }
    const w = Math.min(S.W - 14, 440), x = S.W / 2 - w / 2; ctx.save(); ctx.globalAlpha = a;
    ctx.font = font(14, 600); const ls = wrapText(ctx, t.text, w - 28), h = (t.title ? 32 : 12) + ls.length * 18 + 8, y = 4 - (1 - a) * 14; toastBox = { x, y: 4, w, h };
    slab(ctx, x, y, w, h, { c: 9, fill: '#1c2b31', edge: COL.gold, edgeW: 2 }); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    if (t.title) { ctx.fillStyle = COL.gold; ctx.font = font(16, 800); ctx.fillText(t.title, x + 14, y + 20); }
    ctx.fillStyle = COL.text; ctx.font = font(14, 600); ls.forEach((l, i) => ctx.fillText(l, x + 14, y + (t.title ? 41 : 19) + i * 18)); ctx.restore();
  }
  function drawHint(text) {
    // Mieści się w pasku nad wrogiem (złoto i runy w pierwszych walkach są puste): nie zasłania ani wroga, ani jego zamiaru.
    const w = Math.min(L.col.w - 54, 470), x = L.col.x, maxH = Math.max(44, L.top + 4); ctx.textBaseline = 'middle';
    let fs = 16, lh = 19, ls; do { ctx.font = font(fs, 700); ls = wrapText(ctx, text, w - 24); lh = fs + 3; } while (ls.length * lh + 9 > maxH && --fs >= 13);
    const h = Math.max(38, ls.length * lh + 9), y = 3; hintBox = { x, y, w, h };
    slab(ctx, x, y, w, h, { c: 8, fill: '#eddfbd', edge: '#8a6a3e', edgeW: 2.5, lit: 'rgba(255,255,255,.5)' }); ctx.fillStyle = '#2a1d10'; ctx.textAlign = 'left'; ls.forEach((l, i) => ctx.fillText(l, x + 12, y + h / 2 + (i - (ls.length - 1) / 2) * lh + 0.5));
  }

  // ---------- całość ----------
  function draw() {
    const { run, view, time, W, H, dpr } = S; if (!run?.fight || !view || !L) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1; ctx.fillStyle = COL.bg; ctx.fillRect(0, 0, W, H);
    const sh = S.reduced ? 0 : S.shake; ctx.save(); if (sh > 0.2) ctx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
    const e = L.enemy; drawArena3(ctx, region().id, 0, e.y - 2, W, e.h + 4, time, { dpr, boss: !!ENEMIES[run.fight.enemy.id].boss, phase2: view.phase2, cx: spriteBox().cx });
    drawEnemySprite(); if (!view.dead) { drawChips(); drawEnemyInfo(); }
    drawPlayer(); drawBoard(); drawPowers(); drawTray();
    if (S.badTap && time - S.badTap.t < 0.45) { const c = L.cell, gx = Math.floor((S.badTap.x - L.bx) / c), gy = Math.floor((S.badTap.y - L.by) / c); ctx.strokeStyle = `rgba(255,100,80,${1 - (time - S.badTap.t) / 0.45})`; ctx.lineWidth = 3.5; rr(ctx, L.bx + gx * c + 2, L.by + gy * c + 2, c - 4, c - 4, c * 0.15); ctx.stroke(); }
    ctx.restore();
    drawTop(); fx.draw(); drawBolts(); drawCount(); drawDrag(); drawComboPreview(); fx.drawTexts();
    if (S.aim) drawAim();
    if (S.stuck && !S.busy() && !S.aim) drawStuck();
    if (S.plate) drawPlate();
    if (S.big) drawBig();
    hintBox = null; const hint = S.hooks.hint?.(); if (hint && !S.drag && !S.stuck && !S.aim && !S.toast && !S.lesson && !S.intro && !S.plate) drawHint(hint);
    drawToast();
    if (S.flash > 0 && !S.reduced) { ctx.fillStyle = `rgba(255,240,205,${Math.min(0.42, S.flash)})`; ctx.fillRect(0, 0, W, H); }
    if (S.red > 0) { const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.max(W, H) * 0.7); g.addColorStop(0, 'rgba(255,40,50,0)'); g.addColorStop(1, `rgba(255,40,50,${0.5 * S.red})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    if (S.lesson) drawLesson();
    if (S.intro) drawIntro();
  }
  // Pioruny Burzy: łamane linie od góry planszy do trafionych run.
  function drawBolts() {
    for (const b of S.bolts) {
      const t = S.time - b.t; if (t < 0 || t > 0.2) continue;
      ctx.globalAlpha = 1 - t / 0.2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (const [w, col] of [[7, '#0d1a20'], [4.5, '#ffd34d'], [1.8, '#fffbe2']]) { ctx.lineWidth = w; ctx.strokeStyle = col; ctx.beginPath(); b.p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
  }

  return {
    layout, draw, cellXY, cellMid, spriteBox, spriteSize, spriteOpts, enemyMid, goldPos, playerParts, stormChips, runePos, region, rotBtn, canRot, stuckButtons, dragGeom, lift, lineIds, streakMult, fitsNow, brokeEnd,
    boxes: () => ({ toast: toastBox, hint: hintBox, lesson: S.lesson ? lessonBox : null }), lessonSpots,
    // stałe napisy sceny, na których nic nie może leżeć (test nakładania się)
    fixed() {
      const sb = spriteBox(), e = L.enemy, x = sb.right + 8, w = L.col.x + L.col.w - x, y = e.y + (e.h > 165 ? 14 : 6), p = playerParts(), dead = S.view.dead, ih = Math.min(e.h - 4 - (y - e.y) - 48, 62);
      return [!dead && ['nazwa', { x, y: y + 2, w, h: 17 }], !dead && ['życie wroga', { x, y: y + 23, w, h: 19 }], !dead && S.view.intent && ['zamiar', { x, y: e.y + e.h - 4 - ih, w, h: ih }],
        ['życie', { x: p.hp.x + 26, y: p.hp.y + 2, w: p.hp.w - 26, h: p.hp.h - 4 }], ['pancerz', p.block], ['seria', p.streak], ['złoto', { x: L.col.x + 24, y: L.top / 2 - 8, w: 40, h: 14 }], ['runy', L.runes], ['pauza', L.pause]].filter(Boolean);
    },
    goalText: (f) => { const d = GOALS[f.ch?.id]; return d ? d.desc : ''; }, placeName: (f) => PLACE[f.plac]?.name || '', tierCol: (id) => TIER_COL[RUNES[id].tier], pl,
  };
}
