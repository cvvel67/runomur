// Runomur 2.0 — ekrany między walkami: menu, mapa, nagroda, kram, ognisko, wydarzenie, koniec wyprawy, Warsztat, Zlecenia, Kodeks.
// HTML + małe canvasy (ilustracje, wrogowie, klocki). Bez stanu gry: ekran = funkcja (run, profile). Obsługa kliknięć jest w main.js.
import * as G from './core.js';
import {
  RUNES, SPLOTY, splotyOf, splotPartner, runeDesc, powerDesc, ENEMIES, POWERS, RELICS, BOSS_RELICS, RYTY, REGIONS, POOLS20, EVENTS, TRAITS, GOALS, GOAL_GOLD, UNLOCKS, BOMB23,
  KREGI, KRAG_MEDAL, CHECKPOINTS, CLASSES, BELT, TRAIN, FOUND_LEFT, WARSZTAT, QUESTS, QUESTS21, QTRACKS, COMBOS, KAPRYSY, KAPRYS_NAGRODA, ELITE_HP, ECON, ECON20, COLOR_NAME, BOARD, SECRET_FLOOR, SZLAKI, TRAILS, GAP,
} from './data.js';
import { uiSVG, runeSVG, TIER_NAME } from './icons.js';
import { pieceTiles, cellColor, cellLight } from './tiles.js';
import { drawPowerArt } from './powerart.js';
import { SCENES, EVENT_SCENE, roadPoints, drawRoad } from './scene.js';
import { placBoard, PLACE } from './boards.js';
import { questState, questsDone, nextRune, canPostpone, ensure, nextTrail, trailOf, trails } from './progress.js';
import { drawArena3 } from './arena3.js';
import { drawSprite } from './art.js';
import { drawHero } from './art20.js';
import { medalSVG, rytGlyphSVG } from './medal.js';
import { pl, linie, foeTag, LESSONS, lessonIds, lessonText } from './texts20.js';
import { sfx } from './audio.js';
import { FLAGS } from './flags.js';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const VERSION = '2.3.1';
export const num = (x, d = 1) => x.toFixed(d).replace('.', ',');
const odl = (n) => `${n} ${pl(n, 'odłamek', 'odłamki', 'odłamków')}`;
export const is21 = (run) => (run ? !!run.v21 : FLAGS.v21); // teksty zależne od zasad: w biegu jego wersja, w menu wybrana
export const is22 = (run) => (run ? !!run.v22 : FLAGS.v22);
export const is23 = (run) => (run ? !!run.v23 : FLAGS.v23);
// Opis runy i mocy na zasadach tej wyprawy (w menu: wybranej wersji).
export const rdesc = (id, run) => runeDesc(id, run ? run.v20 : true, is22(run), is23(run));
export const pdesc = (id, lv, run) => powerDesc(id, lv, is23(run));
export const sdesc = (id, run) => (is23(run) && SPLOTY[id].d23) || SPLOTY[id].desc;
const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

// ---------- obrazki w HTML ----------
// Znacznik rysunku trafia do tekstu HTML, a funkcja rysująca czeka w `hooks`, aż element powstanie.
let hooks = [];
const slot = (fn, cls = '', tag = 'i', attr = '') => `<${tag} class="${cls}" data-h="${hooks.push(fn) - 1}" ${attr}></${tag}>`;
const live = []; // canvasy rysowane na bieżąco
export const scene = (paint, cls = '', label = '') => slot((cv) => live.push({ cv, paint, w: 0, h: 0 }), `scn ${cls}`, 'canvas', label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"');
export const pieceTag = (p, cell = 18) => slot((n) => n.append(pieceTiles(G.pieceCells(p, 0), cell)), 'pce');
export function hydrate(root) {
  const list = hooks; hooks = [];
  root.querySelectorAll('[data-h]').forEach((n) => list[+n.dataset.h]?.(n));
}
let lastDraw = 0;
export function tickScenes(now) {
  if (!live.length || now - lastDraw < 30) return; // ~30 klatek na sekundę wystarcza, telefon się nie grzeje
  lastDraw = now;
  for (let i = live.length - 1; i >= 0; i--) {
    const s = live[i], cv = s.cv; if (!cv.isConnected) { live.splice(i, 1); continue; }
    const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, globalThis.devicePixelRatio || 1); if (!w || !h) continue;
    const fresh = s.w !== w || s.h !== h; if (calm?.matches && !fresh) continue;
    if (!fresh) { const r = cv.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) continue; }
    if (fresh) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); s.w = w; s.h = h; }
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h); s.paint(c, w, h, calm?.matches ? 0.6 : now / 1000, dpr);
  }
}
// Dźwięki i liczniki zsynchronizowane z wjazdem kart. Nowy ekran kasuje stare.
let timers = [], lag = 0;
const cue = (ms, fn) => timers.push(setTimeout(fn, ms + lag));
export function clearCues(ms = 0) { timers.forEach(clearTimeout); timers = []; lag = ms || 0; }
function countUps(root) {
  root.querySelectorAll('b[data-n]').forEach((n) => { // tylko liczby: przyciski też noszą data-n
    const to = +n.dataset.n, at = +(n.dataset.at || 200), ms = Math.min(900, 250 + to * 12); if (calm?.matches || to <= 0) { n.textContent = to; return; }
    const w = n.getBoundingClientRect().width; if (w) { n.style.display = 'inline-block'; n.style.minWidth = `${w.toFixed(1)}px`; }
    n.textContent = '0'; let shown = 0, k = 0;
    cue(at, () => { const t0 = performance.now(), step = () => { if (!n.isConnected) return; const p = Math.min(1, (performance.now() - t0) / ms), v = Math.round(to * (1 - (1 - p) ** 2)); if (v !== shown) { shown = v; n.textContent = v; if (++k % 3 === 1) sfx.coinTick(k / 3); } if (p < 1) requestAnimationFrame(step); }; step(); });
  });
}

// ---------- wspólne klocki ----------
export const btn = (act, label, { cls = '', data = '', sub = '', icon = '', dis = false, aria = '' } = {}) =>
  `<button class="b ${cls}" data-act="${act}" ${data} ${dis ? 'disabled' : ''} ${aria ? `aria-label="${esc(aria)}"` : ''}>${icon ? uiSVG(icon, 22) : ''}<span>${label}${sub ? `<small>${sub}</small>` : ''}</span></button>`;
export const chip = (t, cls = '', icon = '') => `<span class="cp ${cls}">${icon ? uiSVG(icon, 14) : ''}${t}</span>`;
// Rysunek ciosu w Kodeksie: plansza 5×5, na której widać układ, a nie kolejna ikona miecza.
const C5 = { r: '#ff5a48', b: '#46aefc', g: '#5fd36a', y: '#ffc93d', w: '#fff0c4', o: '#22343c' }, ROW5 = [0, 1, 2, 3, 4];
const ART5 = {
  linia: () => ROW5.map((x) => [x, 2, 'rbgyr'[x]]), jedno: () => ROW5.map((x) => [x, 2, 'r']), multi: () => ROW5.flatMap((x) => [[x, 1, 'brgyb'[x]], [x, 3, 'gyrbr'[x]]]),
  seria: () => ROW5.flatMap((x) => [[x, 0, 'y', 0.35], [x, 2, 'y', 0.65], [x, 4, 'y']]), krzyz: () => ROW5.flatMap((x) => [[x, 2, 'b'], [2, x, 'b']]),
  slaby: () => ROW5.map((x) => [x, 2, 'g']), burza: () => [[0, 1], [3, 0], [1, 3], [4, 4], [4, 2], [2, 2]].map(([x, y]) => [x, y, 'b']), pusta: () => [],
  bomba: () => [1, 2, 3].flatMap((x) => [1, 2, 3].map((y) => [x, y, 'r'])), gwiazda: () => ROW5.map((x) => [x, 2, 'y']),
};
const MARK5 = {
  slaby: '<path d="M-3 13l5 4-5 4z" fill="#9fffe0" stroke="#10181c" stroke-width="1"/>', burza: '<path d="M19 4l-8 13h6l-3 13 11-16h-7z" fill="#ffd34d" stroke="#10181c" stroke-width="1.600"/>',
  pusta: '<path d="M17 8l2.600 6.400L26 17l-6.400 2.600L17 26l-2.600-6.400L8 17l6.400-2.600z" fill="#9fffe0" stroke="#10181c" stroke-width="1.400"/>', bomba: '<circle cx="17" cy="17" r="4.600" fill="#141b20" stroke="#ffd34d" stroke-width="1.400"/>',
  gwiazda: '<path d="M17 10.500l2 4.300 4.700.6-3.500 3.200.9 4.700-4.100-2.300-4.100 2.300.9-4.700-3.500-3.200 4.700-.6z" fill="#fff7d6" stroke="#10181c" stroke-width="1.200"/>',
};
const comboSVG = (id) => `<svg class="ico" width="44" height="44" viewBox="-3 -1 38 36" aria-hidden="true">${ROW5.flatMap((x) => ROW5.map((y) => `<rect x="${1 + x * 6.6}" y="${1 + y * 6.6}" width="5.800" height="5.800" fill="${C5.o}"/>`)).join('')}${(ART5[id]?.() || []).map(([x, y, c, a = 1]) => `<rect x="${1 + x * 6.6}" y="${1 + y * 6.6}" width="5.800" height="5.800" fill="${C5[c]}" opacity="${a}"/>`).join('')}${MARK5[id] || ''}</svg>`;
export const pips = (n, max) => `<i class="pp" aria-hidden="true">${'<u class="on"></u>'.repeat(n)}${'<u></u>'.repeat(Math.max(0, max - n))}</i>`;
const purse = (n) => `<span class="purse" aria-label="Złoto: ${n}">${uiSVG('coin', 20)}<b>${n}</b></span>`;
const regionOf = (run) => REGIONS[G.regionIndex(run)];
const heroOf = (x) => (CLASSES[x?.cls] ? x.cls : 'runolamacz');
const portrait = (id, reg, cls = '', mono = null) => scene((c, w, h, t, dpr) => {
  drawArena3(c, reg, 0, 0, w, h * 1.18, 0, { cx: w / 2, dpr });
  drawSprite(c, id, w / 2, h * 0.94, h * 0.84, t, 0, mono ? { mono } : {});
}, `face ${cls}`);
const heroFace = (cls, reg = 'podgrodzie', mono = null) => scene((c, w, h, t, dpr) => { drawArena3(c, reg, 0, 0, w, h * 1.18, 0, { cx: w / 2, dpr }); drawHero(c, cls, w / 2, h * 0.95, h * 0.84, t, mono ? { mono } : {}); }, 'face');
const iconFace = (icon, cls = '') => `<i class="face ic ${cls}">${uiSVG(icon, 40)}</i>`;
// Podgląd placu 7×7: płaskie pola, przy tej wielkości czytelniejsze od pełnych kafli.
export const boardThumb = (plac, cls = '') => scene((c, w) => {
  const b = placBoard(plac), s = w / BOARD;
  c.fillStyle = '#060d10'; c.fillRect(0, 0, w, w);
  for (let i = 0; i < b.length; i++) {
    const x = (i % BOARD) * s, y = Math.floor(i / BOARD) * s, q = b[i]; c.fillStyle = q?.pil ? '#3a344d' : q ? cellColor(q) : '#13232a'; c.fillRect(x + 0.5, y + 0.5, s - 1, s - 1);
    if (q?.pil) { c.fillStyle = cellLight(q); c.beginPath(); c.arc(x + s / 2, y + s / 2, s * 0.32, 0, 7); c.fill(); continue; }
    if (!q) continue; c.fillStyle = q.ice ? '#dff6ff' : cellLight(q); c.fillRect(x + 0.5, y + 0.5, s - 1, q.ice ? s * 0.5 : 1.5);
    if (q.s) { c.fillStyle = q.s === 'bomb' ? '#141b20' : '#fff7d6'; c.beginPath(); c.arc(x + s / 2, y + s / 2, s * 0.27, 0, 7); c.fill(); }
    if (q.hot) { c.strokeStyle = '#ff9a3a'; c.lineWidth = 1.5; c.strokeRect(x + 1.5, y + 1.5, s - 3, s - 3); }
  }
}, `thumb ${cls}`);
function top(run, title, sub = '', lead = false) {
  return `<header class="top"><div class="tt"><h1>${title}</h1>${sub ? `<small${lead ? ' class="lead20"' : ''}>${sub}</small>` : ''}</div>${purse(run.gold)}
    <button class="ib" data-act="pause" aria-label="Menu gry">${uiSVG('gear', 24)}</button></header>`;
}
export const back = (title, act = 'home', right = '') => `<header class="top"><button class="ib" data-act="${act}" aria-label="Wróć">${uiSVG('back', 24)}</button><div class="tt"><h1>${title}</h1></div>${right}</header>`;
// Pasek zestawu: życie, moce, runy i worek. Dotknięcie otwiera pełny zestaw z opisami.
// 2.2: pod życiem i mocami leży pas. Widać każdą noszoną runę i każde wolne miejsce, bo od nich zależy, czy brać następną.
export const beltRow = (run, cls = '') => { const n = G.beltSize(run); return `<span class="blt ${cls}" style="--n:${Math.max(n, 6)}">${run.runes.map((id) => runeSVG(id, RUNES[id].tier, 28)).join('')}${'<i></i>'.repeat(Math.max(0, n - run.runes.length))}</span>`; };
const miejsc = (n) => `${n} ${pl(n, 'miejsce', 'miejsca', 'miejsc')}`;
function kitBar22(run) {
  const n = G.beltSize(run), pct = Math.max(2, Math.round(100 * run.hp / run.maxHp));
  return `<button class="kit sl k22" data-act="build" aria-label="Twój zestaw. Życie ${run.hp} z ${run.maxHp}, moce: ${run.powers.length}, runy w pasie: ${run.runes.length} z ${n}, elementy w worku: ${run.bag.length}">
    <span class="hp${run.hp / run.maxHp < 0.35 ? ' low' : ''}"><i style="width:${pct}%"></i><b>${run.hp}/${run.maxHp}</b></span>
    <span class="kr">${run.powers.map((p) => `<i class="kp${p.lv > 1 ? ' ev' : ''}">${uiSVG(POWERS[p.id].icon, 22)}</i>`).join('')}</span>
    <span class="kb">${uiSVG('bag', 20)}<b>${run.bag.length}</b></span>${beltRow(run)}</button>`;
}
export function kitBar(run) {
  if (run.v22) return kitBar22(run);
  const room = Math.max(3, Math.floor((Math.min(520, globalThis.innerWidth || 390) - 204) / 30)), pw = run.powers.slice(0, room - 1), left = room - pw.length, all = run.runes.length, n = all <= left ? all : left - 1;
  const show = n > 0 ? run.runes.slice(-n) : [], more = all - n, pct = Math.max(2, Math.round(100 * run.hp / run.maxHp));
  return `<button class="kit sl" data-act="build" aria-label="Twój zestaw. Życie ${run.hp} z ${run.maxHp}, moce: ${run.powers.length}, runy: ${run.runes.length}, elementy w worku: ${run.bag.length}">
    <span class="hp${run.hp / run.maxHp < 0.35 ? ' low' : ''}"><i style="width:${pct}%"></i><b>${run.hp}/${run.maxHp}</b></span>
    <span class="kr">${pw.map((p) => `<i class="kp${p.lv > 1 ? ' ev' : ''}">${uiSVG(POWERS[p.id].icon, 22)}</i>`).join('')}${show.map((id) => runeSVG(id, RUNES[id].tier, 25)).join('')}${more > 0 ? `<em>+${more}</em>` : ''}${run.powers.length + run.runes.length ? '' : '<em>Twój zestaw</em>'}</span>
    <span class="kb">${uiSVG('bag', 20)}<b>${run.bag.length}</b></span></button>`;
}
// Z czym splata się runa: gotowy Splot (masz drugą połowę) albo podpowiedź, czego szukać.
export function splotLine(run, id) {
  const woke = G.wouldSplot(run, id);
  if (woke.length) return woke.map((k) => `<span class="spl on" style="--k:${SPLOTY[k].col}">${uiSVG('link', 15)}<b>Splot z: ${esc(RUNES[splotPartner(k, id)].name)}</b> ${esc(sdesc(k, run))}</span>`).join('');
  const names = splotyOf(id).map((k) => splotPartner(k, id)).filter((x) => run.pool?.includes(x) || run.runes.includes(x)).map((x) => esc(RUNES[x].name));
  return names.length ? `<span class="spl">${uiSVG('link', 13)}Splata się z: ${names.join(', ')}</span>` : '';
}
const MULT23 = 'jedna gwiazda w linii mnoży cios ×1,5, dwie ×2, trzy ×2,5';
export function special(p, run) {
  const b = p.cells.filter((c) => c.s === 'bomb').length, s = p.cells.filter((c) => c.s === 'star').length;
  if (!is23(run)) return b ? 'Bomba rozsadza sąsiednie pola 3×3 i rani wroga.' : s ? 'Gwiazda dodaje 1 do mnożnika ciosu.' : '';
  return [b ? `${b > 1 ? `Bomby (${b}): każda rani` : 'Bomba rani'} o ${BOMB23} i rozsadza pola obok (3×3).` : '', s ? `${s > 1 ? `Gwiazdy (${s})` : 'Gwiazda'}: ${MULT23}.` : ''].filter(Boolean).join(' ');
}
export function pieceDesc(p) {
  if (p.curse) return 'Głaz: sam gruz';
  const n = {}; for (const c of p.cells) n[c.c] = (n[c.c] || 0) + 1;
  return Object.entries(n).map(([c, k]) => `${COLOR_NAME[c].toLowerCase()} ×${k}`).join(', ');
}

// 2.3: moc pokazana obrazem, przed użyciem i po nim (js/powerart.js). Ikona w rogu to ta sama, którą gracz naciska w walce.
const powerPic = (id, lv, run) => (is23(run) ? `<i class="pwa${lv > 1 ? ' ev' : ''}">${scene((c, w, h, t, dpr) => drawPowerArt(c, w, h, t, id, lv, dpr))}<u>${uiSVG(POWERS[id].icon, 22)}</u></i>` : `<i class="pwf${lv > 1 ? ' ev' : ''}">${uiSVG(POWERS[id].icon, 42)}</i>`);

// ---------- karty nagród ----------
// Każda karta mówi: co to jest, co zmieni i z czym się łączy.
export function cardFace(run, c) {
  if (c.k === 'rune') { const r = RUNES[c.id]; return { tier: r.tier, icon: runeSVG(c.id, r.tier, 58), kind: `${TIER_NAME[r.tier]} runa`, name: r.name, body: esc(rdesc(c.id, run)), foot: splotLine(run, c.id) }; }
  if (c.k === 'power') { const d = POWERS[c.id]; return { tier: 2, icon: powerPic(c.id, 1, run), kind: `Nowa moc · koszt: ${linie(d.cost[0])}`, name: d.name, body: esc(pdesc(c.id, 1, run)), foot: `<span class="spl tp">${uiSVG('help', 13)}${esc((run.v21 && d.combo21) || d.combo)}</span>` }; }
  if (c.k === 'evo') { const d = POWERS[c.id]; return { tier: 3, icon: powerPic(c.id, 2, run), kind: `Ewolucja: ${d.name} · koszt: ${linie(d.cost[1])}`, name: d.evo, body: esc(pdesc(c.id, 2, run).replace(/^[^:]{1,18}: /, '').replace(/^./, (x) => x.toUpperCase())), foot: `<span class="spl tp">Teraz: ${esc(pdesc(c.id, 1, run))}</span>` }; }
  if (c.k === 'ryt') { const d = RYTY[c.id], n = (run.ryty?.[c.id] || 0) - (c.taken ? 1 : 0); return { tier: 2, icon: rytGlyphSVG(c.id, 56, n + 1), kind: `Ryt · działa do końca wyprawy${n ? ` (${n + 1} z ${d.max})` : ''}`, name: d.name, body: `${n ? `<s>${esc(d.desc(n))}</s> ` : ''}${esc(d.desc(n + 1))}`, foot: '' }; }
  if (c.k === 'splot') { const d = SPLOTY[c.id]; return { tier: 3, icon: `<i class="duo tall">${d.r.map((id) => runeSVG(id, RUNES[id].tier, 38)).join('')}</i>`, kind: 'Gotowy Splot: dwie runy', name: d.name, body: esc(sdesc(c.id, run)), foot: d.r.map((id) => `<span class="spl half"><b>${esc(RUNES[id].name)}:</b> ${esc(rdesc(id, run))}</span>`).join('') }; }
  if (c.k === 'relic') { const d = RELICS[c.id]; return { tier: 3, icon: `<i class="pwf rl" style="--k:${d.col}">${uiSVG(`relic_${c.id}`, 44)}</i>`, kind: c.taken && is23(run) ? 'Twój relikt' : 'Relikt strażnika', name: d.name, body: esc(d.desc), foot: '' }; }
  const p = c.p; return { tier: p.cells.some((q) => q.s) ? 2 : 1, icon: `<i class="pwf pcf">${pieceTag(p, p.cells.length > 5 ? 15 : 17)}</i>`, kind: 'Nowy element do worka', name: pieceDesc(p).replace(/^./, (x) => x.toUpperCase()), body: special(p, run), foot: '' };
}
function card(run, c, i, k, o = {}) {
  const f = cardFace(run, c);
  return `<button class="kard sl t${f.tier}${c.taken ? ' got' : ''}" style="--i:${k}" data-act="takecard" data-i="${i}" ${c.taken || o.off ? 'disabled' : ''}>
    <span class="ci">${f.icon}</span><span class="cx"><small>${run.fresh?.includes(c.id) && ['rune', 'power'].includes(c.k) ? `${chip('Nowość', 'new')} ` : ''}${f.kind}${c.k === 'rune' && !c.taken && G.beltFull(run) ? ` ${chip('wymiana', 'xch', 'belt')}` : ''}</small><strong>${esc(f.name)}</strong><span>${f.body}</span>${f.foot}</span></button>`;
}
const cardTier = (run, c) => (c.k === 'rune' ? RUNES[c.id].tier : ['evo', 'relic', 'splot'].includes(c.k) ? 3 : c.k === 'piece' ? 1 : 2);
function dealCues(run, cards) { cards.forEach((c, i) => cue(120 + i * 95, () => sfx.reveal(cardTier(run, c)))); }

// ---------- menu ----------
export const nextGoal = (p) => {
  const b = p.atlas?.bosses || {};
  if (!b.murarz) return { icon: 'boss', t: 'Pokonaj Pradawnego Murarza', r: 'Nowa moc Kielnia i postać Łowczyni' };
  if (!b.szronowiec) return { icon: 'boss', t: 'Pokonaj Szronowca', r: 'Start z mocą i postać Strażnik Lodu' };
  if (!p.atlas?.secret) return { icon: 'secret', t: 'Znajdź Ukrytą Komnatę', r: 'Elita na 3. piętrze Podgrodzia otwiera przejście' };
  if (!b.hutnik) return { icon: 'boss', t: 'Pokonaj Mistrza Hutnika', r: 'Runa Kowal Żaru i postać Burzownik' };
  if (!b.pierwszy) return { icon: 'krag', t: 'Zdobądź Koronę Muru', r: 'Pierwszy Murarz czeka na szczycie' };
  if ((p.krag || 0) < G.MAX_KRAG) return { icon: 'krag', t: `Wygraj Krąg ${p.krag || 0}`, r: `Medal ${KRAG_MEDAL[(p.krag || 0) + 1]?.name || ''}` };
  return { icon: 'krag', t: 'Wszystko zdobyte', r: 'Wielki Mur leży w gruzach' };
};
export const farRegion = (p) => { const b = p.atlas?.bosses || {}; return b.hutnik || b.pierwszy ? 3 : b.szronowiec ? 2 : b.murarz ? 1 : 0; };
export const cpOpen = (p, r) => !!CHECKPOINTS[r] && !!p.atlas?.bosses?.[CHECKPOINTS[r].need];
const metaReady = (p, free) => Object.keys(WARSZTAT).some((id) => { const c = G.metaCost(id, p.meta?.[id] || 0); return c != null && c <= free; });

// Kafel w menu: runa albo moc, która czeka w następnej wyprawie, albo ta, na którą gracz teraz zbiera.
function runeTile(p, wait, nr) {
  const id = wait || nr.id, icon = RUNES[id] ? runeSVG(id, RUNES[id].tier, 34) : uiSVG(POWERS[id].icon, 32);
  return `<button class="tile sl" data-act="codex" data-t="${RUNES[id] ? 'runy' : 'moce'}">${icon}<span><small>${wait ? 'Czeka na ciebie' : RUNES[id] ? 'Następna runa' : 'Następna moc'}</small><strong>${esc((RUNES[id] || POWERS[id]).name)}</strong>${wait ? '<em>w następnej wyprawie</em>' : nr.ready ? '<em>po następnej wyprawie</em>' : `<em>jeszcze ${odl(nr.need)}</em><i class="prog"><i style="--to:${Math.round(100 * nr.part)}%"></i></i>`}</span></button>`;
}
// 2.3: gdy wszystkie runy są już odblokowane, w tym samym miejscu stoi szlak: ten do przejścia, następny do otwarcia albo zebrane medale.
function trailTile(p, sel) {
  const s = trails(p), todo = s.open.find((id) => !s.medal[id]), nt = nextTrail(p), id = todo || nt?.id, n = Object.keys(s.medal).length;
  const box = (icon, small, big, more) => `<button class="tile sl" data-act="starts" data-at="szlaki">${icon}<span><small>${small}</small><strong>${big}</strong>${more}</span></button>`;
  if (!id) return box(medalSVG(Math.min(...TRAILS.map((t) => s.medal[t] - 1)), 26), 'Szlaki', `Medale: ${n} z ${TRAILS.length}`, '<em>wyższy Krąg da lepszy medal</em>'); // brąz zostaje, dopóki choć jeden szlak ma tylko brąz
  const icon = uiSVG(SZLAKI[id].icon, 28);
  if (todo) return box(icon, sel === id ? 'Wybrany szlak' : 'Szlak do przejścia', esc(SZLAKI[id].name), `<em>${n ? `medale: ${n} z ${TRAILS.length}` : 'wygraj Wyprawę, a dostaniesz medal'}</em>`);
  return box(icon, 'Następny szlak', esc(SZLAKI[id].name), nt.ready ? '<em>po następnej wyprawie</em>' : `<em>jeszcze ${odl(nt.need)}</em><i class="prog"><i style="--to:${Math.round(100 * nt.part)}%"></i></i>`);
}
function titleScreen(ctx) {
  const { profile: p, saved } = ctx, b = p.atlas?.bosses || {}, reg = REGIONS[farRegion(p)], cls = heroOf(p), at = cpOpen(p, p.startAt) ? p.startAt : 0, tr = FLAGS.v23 ? trailOf(p) : null, road = FLAGS.v21 ? questState(p).find((x) => x.q.track === 'droga')?.q : null, goal = nextGoal(p), played = p.runs > 0;
  const sR = saved && REGIONS[G.regionIndex(saved)], set = [];
  const on = ['v20', 'v21', 'v22', 'v23'].filter((k) => FLAGS[k]), older = saved && on.some((k) => !saved[k]), now = on.at(-1); // starsza: zaczęta na wcześniejszych zasadach, więc na nich się skończy (B-150)
  const pick = (act, icon, t, v) => set.push(`<button class="b set" data-act="${act}"><small>${icon}${t}</small><span>${v}</span></button>`);
  if (b.murarz) pick('classes', uiSVG(CLASSES[cls].icon, 17), 'Postać', esc(CLASSES[cls].name));
  if (b.murarz || (FLAGS.v23 && p.szlaki?.open.length)) pick('starts', uiSVG(tr ? SZLAKI[tr].icon : 'flag', 17), tr ? 'Szlak' : 'Start', esc(tr ? SZLAKI[tr].name : REGIONS[at].name));
  if (p.krag > 0) pick('kregi', medalSVG(p.kragSel || 0, 17), 'Trudność', `Krąg ${p.kragSel || 0}`);
  const day = p.daily?.date === ctx.today ? `Dziś najlepiej: ${p.daily.best} pkt` : 'Ta sama wyprawa dla wszystkich';
  const v21 = FLAGS.v21, qs = v21 ? QUESTS21 : QUESTS, qn = v21 ? questsDone(p) : QUESTS.filter((q) => p.quests?.[q.id]).length, nr = v21 && played ? nextRune(p) : null, wait = v21 ? ensure(p).debut.find((id) => RUNES[id] || POWERS[id]) : null; const nav = (act, icon, t, badge = '') => `<button class="nv" data-act="${act}">${uiSVG(icon, 30)}<span>${t}</span>${badge ? `<b>${badge}</b>` : ''}</button>`;
  // Pierwsze uruchomienie: tylko tytuł, jedno zdanie i „Graj”. Kliknięcie odblokowuje też dźwięk na telefonie (B-143).
  if (!played && !saved && !p.tut && !ctx.full) return `<section class="s20 menu20 cov">
    ${scene((c, w, h, t, dpr) => SCENES.menu(c, w, h, t, { region: reg.id, cls, dpr }), 'hero', 'Runomur')}
    <div class="acts"><p class="say">Ułóż pełny rząd albo kolumnę. Mur pęknie, a wróg to poczuje.</p>${btn('new', 'Graj', { cls: 'go' })}</div>
    ${btn('settings', 'Opcje', { cls: 'sm' })}
    ${ctx.pt?.active ? btn('ptend', 'Zakończ sesję testu (prowadzący)', { cls: 'red sm' }) : ''}
  </section>`;
  return `<section class="s20 menu20${played ? ' vet' : ''}${saved ? ' sv' : ''}">
    ${scene((c, w, h, t, dpr) => SCENES.menu(c, w, h, t, { region: reg.id, cls, dpr }), 'hero', 'Runomur')}
    <div class="acts">
    ${saved ? btn('continue', 'Kontynuuj', { cls: 'go', sub: `${esc(sR.name)} · piętro ${saved.floor - sR.from + 1} · ${older ? 'starsza wersja' : `${saved.hp}/${saved.maxHp} życia`}` }) + btn('new', 'Nowa wyprawa', { cls: 'sm', sub: older ? `w wersji ${now[1]}.${now[2]}` : '' })
    : btn('new', 'Graj', { cls: 'go' })}
    ${set.length ? `<div class="sets">${set.join('')}</div>` : ''}
    ${played ? `${road ? `<button class="qs sl" data-act="zlecenia">${uiSVG('flag', 24)}<span><b>${esc(road.name)}</b> ${esc(road.desc)}</span></button>` : ''}<div class="two">${v21 && (wait || nr) ? runeTile(p, wait, nr) : FLAGS.v23 ? trailTile(p, tr) : ''}${road ? '' : `<button class="tile sl" data-act="${goal.icon === 'krag' && p.krag > 0 ? 'kregi' : 'codex'}" data-t="swiat">${uiSVG(goal.icon, 26)}<span><small>Następny cel</small><strong>${esc(goal.t)}</strong><em>${esc(goal.r)}</em></span></button>`}
      <button class="tile sl" data-act="daily">${uiSVG('daily', 26)}<span><small>Wyzwanie dnia</small><strong>${p.daily?.date === ctx.today ? 'Popraw wynik' : 'Czeka na ciebie'}</strong><em>${day}</em></span></button></div>`
    : '<p class="say">Ułóż pełny rząd albo kolumnę. Mur pęknie, a wróg to poczuje.</p>'}
    </div>
    <nav class="nav20">${nav('warsztat', 'workshop', 'Warsztat', metaReady(p, ctx.shardsFree) ? '!' : '')}${nav('zlecenia', 'quests', 'Zlecenia', `${qn}/${qs.length}`)}${nav('codex', 'codex', 'Kodeks')}${nav('settings', 'gear', 'Opcje')}</nav>
    <p class="meta20">${uiSVG('shard', 16)}${odl(ctx.shardsFree)}${p.bestScore ? ` · rekord ${p.bestScore} pkt` : ''} · wersja ${VERSION}</p>
    ${ctx.pt?.active ? btn('ptend', 'Zakończ sesję testu (prowadzący)', { cls: 'red sm' }) : ''}
  </section>`;
}

// ---------- mapa ----------
const DOOR = { fight: 'Walka', elite: 'Elita', boss: 'Strażnik', event: 'Wydarzenie', shop: 'Kram', rest: 'Ognisko', secret: 'Ukryta Komnata', vault: 'Skarbiec', gap: 'Niewiadoma' };
const pct = (x) => `${Math.round(100 * x)}%`;
function doorGain(run, d) {
  const heal = Math.round(G.kragMods(run.krag || 0).rest * 100);
  const tag = `${esc(foeTag(d.enemy))}.`;
  if (d.type === 'elite') return `${tag} <b>${G.noPowers(run) ? 'Dwie nagrody' : 'Moc i runa'}, +${ELITE_HP} maks. życia</b>${run.floor === SECRET_FLOOR - 1 ? ' i wejście do Ukrytej Komnaty' : ''}`;
  if (d.type === 'fight') return `${tag}${run.floor === 0 ? ` <b>Potem pierwsza ${G.noPowers(run) ? 'runa' : 'moc'}</b>` : ''}${d.rest ? ` <b>Po walce +${d.rest} życia</b>` : ''}`;
  if (d.type === 'boss') return `${tag} <b>${G.regionIndex(run) === 3 ? 'Korona Muru' : 'Relikt i nowy region'}</b>`;
  if (d.type === 'vault') return `${tag} Im więcej mu zadasz, <b>tym więcej złota</b>`;
  if (d.type === 'gap') return `Po drugiej stronie: skarb bez walki, elita i ${GAP.gold} złota albo Kret z przeceną.`;
  if (d.type === 'shop') return `Runy, elementy${G.noPowers(run) ? '' : ', moc'} i usługi za złoto`;
  if (d.type === 'rest') return `+${heal}% życia albo praca nad elementem`;
  if (d.type === 'secret') return 'Moc albo runa bez walki i 20 złota';
  return 'Kilka dróg do wyboru, jedna zawsze bezpieczna';
}
function doorRow(run, p, d, i, solo, tri) { // tri: trzy drzwi naraz, więc rząd jest niższy, a rodzaj drzwi stoi obok nazwy
  const R = regionOf(run), e = ENEMIES[d.enemy];
  if (d.type === 'secret' && !G.secretOpen(run)) return `<p class="shut">${uiSVG('lock', 18)}<span><b>Ukryta Komnata</b> Otwiera ją zwycięstwo nad elitą z 3. piętra.</span></p>`;
  const name = e ? e.name : d.type === 'event' ? EVENTS[d.event]?.title || 'Nieznane' : d.type === 'shop' ? 'Kret z towarem' : d.type === 'rest' ? 'Chwila spokoju' : d.type === 'gap' ? 'Szczelina' : 'Przejście otwarte';
  const ch = [], kind = d.chief ? 'Herszt' : DOOR[d.type];
  if (e && d.type !== 'vault') { if (!p.met?.[d.enemy]) ch.push(chip('Nowy', 'new')); if (d.trait) ch.push(chip(esc(TRAITS[d.trait].name), 'tr')); if (d.goal) ch.push(chip(`${esc(GOALS[d.goal].name)} +${GOAL_GOLD[G.regionIndex(run)] + (d.type === 'elite' ? 8 : 0)}`, 'gl', 'star')); }
  if (d.type === 'gap') ch.push(chip(`<b>${pct(GAP.odds.skarb)}</b> skarb`), chip(`<b>${pct(GAP.odds.elita)}</b> elita`), chip(`<b>${pct(GAP.odds.kret)}</b> Kret`)); // szanse takie, jakimi losuje gra
  const kap = d.type === 'boss' ? G.kaprysOf(run) : null;
  return `<button class="dr sl d-${d.type}${solo ? ' solo' : ''}" style="--i:${i}" data-act="door" data-i="${i}">
    ${e ? portrait(d.enemy, R.id) : iconFace(d.type)}
    <span class="dx">${tri ? '' : `<small>${kind}</small>`}<strong>${esc(name)}${tri ? ` <small>${kind}</small>` : ''}</strong><span>${doorGain(run, d)}</span>${solo && d.trait ? `<em>${esc(TRAITS[d.trait].desc)}</em>` : ''}${d.type === 'boss' ? '<span class="tip">Jeden cios zabiera mu najwyżej ⅓ życia. Przy połowie życia zmienia zasady walki.</span>' : ''}${kap ? `<em>Kaprys: ${esc(KAPRYSY[kap].name)}. ${esc(KAPRYSY[kap].desc)}</em>` : ''}${ch.length ? `<span class="chs">${ch.join('')}</span>` : ''}</span>
    ${d.plac ? `<span class="pl">${boardThumb(d.plac)}<small>${esc(PLACE[d.plac.id]?.name || '')}</small></span>` : uiSVG('next', 22, 'arr')}</button>`;
}
function mapScreen({ run, profile: p }) {
  const ri = G.regionIndex(run), R = REGIONS[ri], lf = run.floor - R.from, floors = run.map.floors, n = floors.length, chosen = {}, kap = G.kaprysOf(run);
  for (const q of run.path || []) if (q.floor >= R.from && q.floor < R.from + n) chosen[q.floor - R.from] = q.i;
  const open = G.secretOpen(run), road = { floors, lf, chosen, open, region: R.id, boss: R.boss, cls: heroOf(run) };
  const stops = slot((n0) => { const cv = n0.previousElementSibling, put = () => { const w = cv.clientWidth, h = cv.clientHeight; if (!w) return; const pts = roadPoints(floors, w, h)[lf]; n0.innerHTML = floors[lf].map((d, i) => (d.type === 'secret' && !open ? '' : `<button data-act="door" data-i="${i}" tabindex="-1" aria-hidden="true" style="left:${pts[i].x}px;top:${pts[i].y}px"></button>`)).join(''); }; put(); requestAnimationFrame(put); }, 'stops', 'div');
  const live0 = run.doors.filter((d) => d.type !== 'secret' || open).length;
  const news = lf === 0 ? `<div class="rule" style="--k:${R.accent}"><b>${ri ? 'Nowa zasada' : esc(R.sub)}</b><span>${esc(ri ? (run.v23 && R.mech23) || R.mech : R.desc)}</span>${kap ? `<span><b>Kaprys strażnika: ${esc(KAPRYSY[kap].name)}.</b> ${esc(KAPRYSY[kap].desc)} Nagroda: +${KAPRYS_NAGRODA.gold} złota i +${KAPRYS_NAGRODA.shards} odłamki.</span>` : ''}</div>` : '';
  const next = run.nextFight?.zawal ? 'Następna walka zacznie się pod zawałem.' : run.nextFight?.rada ? 'Rada mistrza: moce i połowa Burzy gotowe na następną walkę.' : run.heraldMoc || run.moc >= 100 ? `Burza naładowana. ${run.v21 ? 'W następnej walce odpalisz ją od pierwszego ruchu.' : 'Pierwsza linia następnej walki ją odpali.'}` : '';
  return `<section class="s20 map20${live0 > 2 ? ' tri' : ''}" style="--ac:${R.accent}">
    ${top(run, esc(R.name), `Piętro ${lf + 1} z ${n}${run.krag ? ` · Krąg ${run.krag}` : ''}${run.szlak ? ` · Szlak ${esc(SZLAKI[run.szlak].name)}` : ''}${run.daily ? ' · wyzwanie dnia' : ''}`)}
    <div class="road">${scene((c, w, h, t, dpr) => drawRoad(c, w, h, t, { ...road, dpr }), 'rd', `Droga przez region ${R.name}. Jesteś na piętrze ${lf + 1} z ${n}. Na końcu czeka ${ENEMIES[R.boss].name}.`)}${stops}</div>
    ${news}
    <div class="doors20">${run.doors.map((d, i) => doorRow(run, p, d, i, live0 === 1, live0 > 2)).join('')}</div>
    ${next ? `<p class="say">${uiSVG('bolt', 16)}${next}</p>` : ''}
    ${questStrip(run, p)}
    <div class="foot">${kitBar(run)}</div>
  </section>`;
}
// 2.1: najbliższe zlecenie tej wyprawy. Jedna linijka pod drzwiami, reszta w oknie po dotknięciu.
function questStrip(run, p) {
  if (!run.q?.length) return '';
  const x = questState(p, run).filter((y) => !y.done).sort((a, b) => b.v / b.q.n - a.v / a.q.n)[0]; if (!x) return '';
  return `<button class="qs sl" data-act="quests" data-spare="1">${uiSVG(QTRACKS[x.q.track].icon, 24)}<span><b>${esc(x.q.name)}</b> ${esc(x.q.desc)}</span>${x.q.n > 1 ? `<b class="qn">${x.v}/${x.q.n}</b>` : ''}</button>`;
}

// ---------- nagroda po walce ----------
function lootRow(run, r) {
  const g = r.kind === 'vault' || r.gold || r.loot || r.lich || r.ch?.done, out = [], own = (r.gold || 0) - (r.gap || 0);
  if (g) out.push(`<span class="lt">${uiSVG('coin', 20)}<b data-n="${own}">${own}</b></span>`);
  if (r.gap) out.push(`<span class="lt">${uiSVG('gap', 18)}<b data-n="${r.gap}" data-at="380">${r.gap}</b><small>ze Szczeliny</small></span>`);
  if (r.ch?.done && r.ch.gold) out.push(`<span class="lt">${uiSVG('star', 18)}<b data-n="${r.ch.gold}" data-at="380">${r.ch.gold}</b><small>cel placu</small></span>`);
  if (r.loot) out.push(`<span class="lt">${uiSVG('steal', 18)}<b data-n="${r.loot}" data-at="380">${r.loot}</b><small>odzyskany łup</small></span>`);
  if (r.lich) out.push(`<span class="lt">${runeSVG('lichwiarz', 1, 20)}<b data-n="${r.lich}" data-at="480">${r.lich}</b><small>Lichwiarz</small></span>`);
  if (r.hpUp) out.push(`<span class="lt hpu">${uiSVG('heart', 18)}<b>+${r.hpUp}</b><small>maks. życia</small></span>`);
  if (r.healed || r.rytHeal) out.push(`<span class="lt hpu">${uiSVG('heart', 18)}<b>+${(r.healed || 0) + (r.rytHeal || 0)}</b><small>życia</small></span>`);
  if (G.beltGrows(run) && r.kind === 'boss' && !r.final && G.beltSize(run) < BELT.max) out.push(`<span class="lt">${uiSVG('belt', 20)}<b>+1</b><small>miejsce w pasie</small></span>`);
  if (r.up) out.push(`<span class="lt lvl">${uiSVG('sword', 18)}<b>Poziom ${r.up.to}</b><small>ciosy ×${num(1 + 0.1 * (r.up.to - 1 + (run.train || 0)))}</small></span>`);
  return out.length ? `<div class="loot">${out.join('')}</div>` : '';
}
// Elita bez wolnej mocy i Rytu daje dwie rzeczy z jednej puli: nagłówek mówi, ile jeszcze zostało do wzięcia.
const TWO_LEAD = { Runa: ['Wybierz 2 runy', 'Wybierz jeszcze 1 runę', 'Wybierz 1 runę'], Ryt: ['Wybierz 2 Ryty', 'Wybierz jeszcze 1 Ryt', 'Wybierz 1 Ryt'], Nagroda: ['Wybierz 2 karty', 'Wybierz jeszcze 1 kartę', 'Wybierz 1 kartę'] };
const KIT_TITLE = { splot: ['Wybierz Splot', 'Wybierz Splot'], powers: ['Wybierz moce', 'Wybierz moc'], runes: ['Wybierz runy', 'Wybierz runę'], relic: ['Wybierz relikt', 'Wybierz relikt'], ryty: ['Wybierz Ryty', 'Wybierz Ryt'] };
function rewardScreen(ctx) {
  const { run } = ctx, r = run.reward;
  if (r.kind === 'boss') return bossScreen(ctx);
  const R = regionOf(run), start = r.kind === 'start', secret = r.kind === 'secret', find = r.kind === 'find', vault = r.kind === 'vault', gs = r.groups, gi = gs ? gs.findIndex((g) => g.n > 0) : -1, grp = gi >= 0 ? gs[gi] : null;
  const list = r.cards.map((c, i) => [c, i]).filter(([c]) => !gs || c.g === gi), left = grp ? grp.n : r.picks, first = run.floor === 0 && !start && !run.powers.length;
  const h1 = r.kit === 'splot' ? 'Szlak Spleciony' : find ? 'Skarb w Szczelinie' : r.kit ? `Start: ${esc(R.name)}` : start ? 'Przed wyprawą' : secret ? 'Ukryta Komnata' : vault ? 'Skarbiec' : r.fled ? 'Zdobycz uciekła' : r.kind === 'elite' ? (run.fight?.chief ? 'Herszt rozbity!' : 'Elita rozbita!') : 'Mur pękł!';
  const lead = r.kit ? `${KIT_TITLE[r.kit][left > 1 ? 0 : 1]}${left > 1 ? ` (${left})` : ''}${run.kitEvo && r.kit === 'powers' ? ', od razu po ewolucji' : ''}` : start ? 'Wybierz moc, z którą ruszasz' : grp && gs.length === 1 ? (TWO_LEAD[grp.title] || TWO_LEAD.Nagroda)[left > 1 ? 0 : r.took ? 1 : 2] : grp ? `Wybierz: ${grp.title.toLowerCase()} (${gi + 1} z ${gs.length})` : first ? `Wybierz pierwszą ${G.noPowers(run) ? 'runę' : 'moc'}` : left > 1 ? `Wybierz ${left} karty` : 'Wybierz 1 kartę';
  const after = gs && gi === 0 && gs[1]?.n > 0 ? r.cards.filter((c) => c.g === 1) : [];
  const parts = (r.best?.parts || []).filter((x) => !/^poziom/.test(x)).slice(0, 2), best = r.best?.dmg ? `<p class="say" data-spare="1">Najmocniejszy cios: <b>${r.best.dmg}</b>${parts.length ? ` (${esc(parts.join(', '))})` : ''}</p>` : '';
  const show = ((start && (r.step || 1) === 1 && r.kit !== 'splot') || secret || find) && list.length < 4;
  const news = (ctx.newCombos || []).map((id) => COMBOS.find((c) => c.id === id)?.name).filter(Boolean);
  if (!ctx.still) dealCues(run, list.map(([c]) => c));
  return `<section class="s20 rew20${ctx.still ? ' still' : ''}">
    ${top(run, h1, r.kit ? (r.steps > 1 ? `Zestaw na drogę, krok ${r.step} z ${r.steps}` : 'Dwie runy na start') : start || secret ? '' : lead, !start && !secret)}
    ${show ? scene((c, w, h, t, dpr) => SCENES[start ? 'start' : find ? 'skrzynia' : 'secret'](c, w, h, t, { region: R.id, accent: R.accent, cls: heroOf(run), items: list.map(([c]) => c), dpr }), 'pic low') : ''}
    ${start || secret || (gs && r.took) ? '' : lootRow(run, r)}
    ${vault ? `<p class="say">Zadane obrażenia: <b>${r.dmgDealt}</b></p>` : start || secret || find || r.took ? '' : best}
    ${news.length && !r.took ? `<p class="say new">${uiSVG('star', 16)}Nowy cios w Kodeksie: <b>${esc(news.join(', '))}</b></p>` : ''}
    ${start || secret ? `<h2>${lead}</h2>` : ''}
    <div class="cards20${start || secret || list.length > 3 ? ' tight' : ''}">${list.map(([c, i], k) => card(run, c, i, k)).join('')}</div>
    ${after.length ? `<p class="later">Potem runa: ${after.map((c) => `<button class="mini" data-act="runeinfo" data-id="${c.id}" aria-label="${esc(RUNES[c.id].name)}">${runeSVG(c.id, RUNES[c.id].tier, 36)}</button>`).join('')}</p>` : ''}
    <div class="foot">${(first || start) && !r.took ? '' : btn('skip', r.took ? 'Dalej bez wyboru' : gs ? 'Pomiń wszystko' : secret || find ? 'Zostaw' : 'Pomiń', { cls: 'sm', sub: r.took || start || secret || find ? '' : `+${ECON.skipPieceGold} złota` })}${kitBar(run)}</div>
  </section>`;
}
// Droga za graczem: pokonani strażnicy, liczba walk i najmocniejszy cios w każdym regionie.
function recap(run) {
  const from = run.shortcut ? run.start || 2 : 0;
  return `<div class="recap">${REGIONS.slice(from, G.regionIndex(run) + 1).map((R, i) => {
    const h = (run.hist || []).filter((x) => G.regionIndex({ v10: true, floor: x.fl }) === from + i), best = Math.max(0, ...h.map((x) => x.best || 0));
    return `<div class="rcp sl" style="--k:${R.accent};--i:${i}">${portrait(R.boss, R.id, 'sm')}<span><small>${esc(R.name)}</small><strong>${esc(ENEMIES[R.boss].name)}</strong><span>${h.length} ${pl(h.length, 'walka', 'walki', 'walk')}${best ? `, najmocniejszy cios ${best}` : ''}</span></span>${uiSVG('trophy', 24)}</div>`;
  }).join('')}</div>`;
}
function bossScreen(ctx) {
  const { run, profile: p } = ctx, r = run.reward, e = ENEMIES[r.boss], R = REGIONS[r.region], next = REGIONS[r.region + 1], got = r.cards.find((c) => c.taken), beat = p.atlas?.bosses || {};
  const lead = r.final ? 'Pierwszy kamień pęka. Korona Muru jest twoja.' : r.choice ? 'Wyprawa wygrana! To zwycięstwo już się liczy.' : `Droga do regionu ${esc(next.name)} stoi otworem.`;
  if (!ctx.still) { cue(60, () => sfx.region(r.region)); dealCues(run, r.done ? [] : r.cards); }
  const news = r.firstKill ? newsRows(ctx, { boss: r.boss }) : [], step2 = r.done || !r.cards.length;
  const go = r.choice ? `<div class="two">${btn('bosscont', 'Zakończ', { data: 'data-deep="0"', sub: 'wygrana zapisana' })}${btn('bosscont', 'Idź głębiej', { cls: 'go', data: 'data-deep="1"', dis: !r.done, sub: r.done ? esc(next.name) : 'najpierw relikt' })}</div>`
    : r.done ? btn('bosscont', r.final ? 'Odbierz nagrody' : `Dalej: ${esc(next.name)}`, { cls: 'go' }) : '';
  // 2.3: wybrany relikt stoi na górze, a nowości dopiero pod nim. Wcześniej ramka z nowościami spychała go poza ekran.
  const top23 = is23(run) && got && step2, relic = r.cards.length ? `${top23 ? '' : `<h2>${got ? 'Twój relikt' : 'Wybierz relikt'}</h2>`}<div class="cards20">${r.cards.map((c, i) => [c, i]).filter(([c]) => !got || c.taken).map(([c, i], k) => card(run, c, i, k)).join('')}</div>${got && r.relicPower ? `<p class="say">Korona od razu daje moc: <b>${esc(POWERS[r.relicPower].name)}</b></p>` : ''}` : '';
  return `<section class="s20 boss20${ctx.still ? ' still' : ''}${r.final ? ' fin' : ''}" style="--ac:${R.accent}">
    ${scene((c, w, h, t, dpr) => SCENES.fallen(c, w, h, t, { region: R.id, boss: r.boss, cls: heroOf(run), accent: R.accent, dpr }), 'pic')}
    <div class="lg"><small>${esc(e.title)} pokonany</small><h1>${esc(e.name)} upada!</h1><p${r.final || r.choice ? '' : ' data-spare="1"'}>${lead}</p></div>
    ${top23 ? relic : ''}${news.length && step2 ? newsBox(news, 'Odblokowane na zawsze') : r.final ? '' : lootRow(run, r)}
    ${news.length && !step2 ? `<p class="say new" data-spare="2">${uiSVG('star', 16)}<b>Coś nowego na stałe.</b> Pokażemy po wyborze reliktu.</p>` : ''}
    ${r.final ? recap(run) : ''}
    ${top23 ? '' : relic}
    ${r.choice && r.done ? `<p class="say">Dalej czekają Kuźnie Żaru i Korona Muru${beat.pierwszy ? '' : ': nowe zasady planszy i dwaj strażnicy'}. Przegrana głębiej nie odbierze wygranej.</p>` : ''}
    <div class="foot">${go}${r.final ? '' : kitBar(run)}</div>
  </section>`;
}

// ---------- kram ----------
export function shopItem(run, sel) {
  const s = run.shop; if (!sel) return null; const [k, i] = sel.split(':'), g = run.gold;
  const base = (o) => ({ ...o, short: o.price > g ? o.price - g : 0 }), big = (i) => `<i class="pwf">${uiSVG(i, 42)}</i>`;
  if (k === 'rune') { const q = s.runes[+i]; if (!q || q.sold) return null; const r = RUNES[q.id]; return base({ icon: runeSVG(q.id, r.tier, 74), name: r.name, kind: `${TIER_NAME[r.tier]} runa`, body: esc(rdesc(q.id, run)), foot: `${splotLine(run, q.id)}${G.beltFull(run) ? '<em>Pas jest pełny: przy zakupie oddasz jedną z noszonych run.</em>' : ''}`, price: q.price, act: 'buyrune', data: `data-i="${i}"` }); }
  if (k === 'piece') { const q = s.pieces[+i]; if (!q || q.sold) return null; return base({ icon: pieceTag(q.p, 21), name: pieceDesc(q.p).replace(/^./, (x) => x.toUpperCase()), kind: 'Element do worka', body: special(q.p, run) || 'Zwykły element. Im więcej jednego koloru w worku, tym łatwiej o Jednolitą linię.', price: q.price, act: 'buypiece', data: `data-i="${i}"` }); }
  if (k === 'power') { const q = s.power; if (!q || q.sold) return null; const f = cardFace(run, q); return base({ icon: f.icon, name: f.name, kind: f.kind, body: f.body, foot: f.foot, price: q.price, act: 'buypower', data: '' }); }
  if (k === 'heal') { if (s.heal.sold) return null; const h = Math.min(run.maxHp - run.hp, Math.round(run.maxHp * ECON20.heal.pct)); return base({ icon: big('heart'), name: 'Gorąca zupa', kind: 'Usługa', body: h > 0 ? `Leczy ${h} życia.` : 'Masz pełne życie.', price: s.heal.price, act: 'buyheal', data: '', block: h <= 0 }); }
  if (k === 'belt') { if (!s.belt || s.belt.sold) return null; const n = G.beltSize(run); return base({ icon: big('belt'), name: 'Dłuższy pas', kind: 'Raz na wyprawę', body: `Nosisz o jedną runę więcej, do końca wyprawy: ${miejsc(n)} → <b>${n + 1}</b>.`, price: s.belt.price, act: 'buybelt', data: '' }); }
  if (k === 'train') { if (!s.train) return null; const lv = run.hero || 1, t = run.train || 0; return base({ icon: big('sword'), name: 'Trening', kind: `Usługa, za każdym razem o ${Math.round(TRAIN.step * (s.sale || 1))} droższa`, body: `Poziom ${lv} → <b>${lv + 1}</b>. Ciosy ×${num(1 + 0.1 * (lv - 1 + t))} → <b>×${num(1 + 0.1 * (lv + t))}</b> do końca wyprawy.`, price: s.train.price, act: 'buytrain', data: '' }); }
  if (k === 'smith') { if (s.smith.sold) return null; return base({ icon: big('workshop'), name: 'Szybka kuźnia', kind: 'Usługa, raz na wizytę', body: run.v23 ? 'Przekuj cały element: każde jego pole stanie się bombą albo gwiazdą.' : 'Dodaj bombę albo gwiazdę do wybranego elementu.', price: s.smith.price, act: 'shopsmith', data: '' }); }
  if (k === 'remove') { if (s.removed) return null; const few = run.bag.length <= 5; return base({ icon: big('trash'), name: 'Wyrzuć element', kind: 'Usługa, raz na wizytę', body: few ? 'Worek jest już tak lekki, jak się da (5 elementów).' : 'Mniejszy worek to częściej twoje najlepsze elementy.', price: G.removePrice(run), act: 'remove', data: '', block: few }); }
  return base({ icon: big('refresh'), name: 'Świeża dostawa', kind: 'Usługa', body: 'Nowe runy i nowe elementy. Każda następna dostawa jest droższa.', price: s.refresh, act: 'refresh', data: '' });
}
function shopScreen(ctx) {
  const { run, shopSel: sel } = ctx, s = run.shop, R = regionOf(run), it = shopItem(run, sel);
  const cost = (n, sold) => (sold ? '<em class="sold">sprzedane</em>' : `<em class="${n > run.gold ? 'no' : ''}">${uiSVG('coin', 14)}${n}</em>`);
  const cell = (key, inner, n, sold, name, wk = '') => `<button class="gd sl${wk ? ' wk' : ''}${sel === key ? ' on' : ''}" ${wk ? `style="--k:${wk}"` : ''} data-act="pickgood" data-g="${key}" ${sold ? 'disabled' : ''} aria-label="${esc(name)}, ${sold ? 'sprzedane' : n + ' złota'}">${inner}${cost(n, sold)}</button>`;
  const sv = (key, icon, t, n, sold) => cell(key, `${uiSVG(icon, 26)}<span>${t}</span>`, n, sold, t);
  const serv = [s.power ? sv('power', POWERS[s.power.id].icon, s.power.k === 'evo' ? 'Ewolucja' : 'Moc', s.power.price, s.power.sold) : '', sv('heal', 'heart', 'Zupa', s.heal.price, s.heal.sold), sv('smith', 'workshop', 'Kuźnia', s.smith.price, s.smith.sold), sv('remove', 'trash', 'Wyrzuć', G.removePrice(run), s.removed), sv('refresh', 'refresh', 'Dostawa', s.refresh, false), s.belt ? sv('belt', 'belt', 'Pas +1', s.belt.price, s.belt.sold) : '', s.train ? sv('train', 'sword', 'Trening', s.train.price, false) : ''].filter(Boolean);
  return `<section class="s20 shop20">
    ${top(run, s.sale ? 'Kret z przeceną' : 'Kram kreta', s.sale ? 'Szczelina: wszystko za pół ceny' : `${esc(R.name)}, piętro ${run.floor - R.from + 1}`, !!s.sale)}
    ${it ? `<div class="offer" aria-live="polite">${it.icon}<div><small>${it.kind}</small><strong>${esc(it.name)}</strong><span>${it.body}</span>${it.foot || ''}</div></div>`
    : scene((c, w, h, t, dpr) => SCENES.shop(c, w, h, t, { region: R.id, cls: heroOf(run), wave: true, dpr }), 'pic shp', 'Kret za ladą kramu')}
    <div class="shelf">${s.runes.length ? s.runes.map((q, i) => { const k = q.sold ? null : G.wouldSplot(run, q.id)[0]; return cell(`rune:${i}`, `${k ? `<i class="bdg">${uiSVG('link', 17)}</i>` : ''}${runeSVG(q.id, RUNES[q.id].tier, 46)}<span>${esc(RUNES[q.id].name)}</span>`, q.price, q.sold, `${RUNES[q.id].name}${k ? ', splecie się z twoją runą' : ''}`, k ? SPLOTY[k].col : ''); }).join('') : '<p class="say all">Masz już wszystkie runy, które kret potrafi zdobyć.</p>'}</div>
    <div class="shelf">${s.pieces.map((q, i) => cell(`piece:${i}`, `<i class="pwc">${pieceTag(q.p, 13)}</i>`, q.price, q.sold, pieceDesc(q.p))).join('')}</div>
    <div class="shelf five${serv.length > 6 ? ' eight' : serv.length > 5 ? ' six' : ''}">${serv.join('')}</div>
    <p class="say${ctx.note && !it ? ' new' : ''}" role="status">${it ? '' : ctx.note ? `<b>${esc(ctx.note)}</b>` : 'Dotknij towaru, żeby zobaczyć, co robi.'}</p>
    <div class="foot">${it ? `<div class="two">${btn('leave', 'Ruszaj dalej', { cls: 'sm' })}${btn(it.act, it.short ? `Brakuje ${it.short}` : 'Kup', { cls: 'go sm', data: it.data, dis: !!it.short || !!it.block, sub: it.short ? 'złota' : `za ${it.price} złota` })}</div>` : btn('leave', 'Ruszaj dalej', { cls: 'go sm' })}${kitBar(run)}</div>
  </section>`;
}

// ---------- ognisko ----------
const opt = (act, icon, t, d, { data = '', dis = false, why = '', i = 0, cls = '' } = {}) => `<button class="opt sl ${cls}" style="--i:${i}" data-act="${act}" ${data} ${dis ? 'disabled' : ''}>${icon ? `<i class="oi">${uiSVG(icon, 32)}</i>` : ''}<span><strong>${t}</strong><span>${d}</span>${why ? `<em>${why}</em>` : ''}</span>${uiSVG('next', 20, 'arr')}</button>`;
function restScreen({ run }) {
  const R = regionOf(run), heal = Math.min(run.maxHp - run.hp, Math.round(run.maxHp * G.kragMods(run.krag || 0).rest));
  return `<section class="s20 rest20">
    ${top(run, 'Ognisko', `${esc(R.name)}, piętro ${run.floor - R.from + 1}`)}
    ${scene((c, w, h, t, dpr) => SCENES.rest(c, w, h, t, { region: R.id, cls: heroOf(run), dpr }), 'pic')}
    <h2>Jedna rzecz przed drogą</h2>
    <div class="opts">
      ${opt('restheal', heal > 0 ? 'heart' : 'flag', heal > 0 ? 'Odpocznij' : 'Ruszaj dalej', heal > 0 ? `Odzyskaj ${heal} życia (masz ${run.hp} z ${run.maxHp}).` : 'Masz pełne życie, więc nie ma czego leczyć.', { i: 0 })}
      ${opt('restsmith', 'workshop', 'Przekuj element', run.v23 ? 'Wszystkie jego pola staną się bombami albo gwiazdami.' : 'Dodaj mu bombę albo gwiazdę.', { i: 1, dis: !run.bag.some((p) => G.canUpgrade(p, 'bomb', !!run.v23) || G.canUpgrade(p, 'star', !!run.v23)) })}
      ${opt('recolor', 'drop', 'Przefarbuj element', 'Cały wybrany element przyjmie kolor, który wskażesz.', { i: 2 })}
    </div>
    <div class="foot">${kitBar(run)}</div>
  </section>`;
}

// ---------- wydarzenie ----------
function eventScreen({ run }) {
  const ev = EVENTS[run.event.id], R = regionOf(run), id = EVENT_SCENE(run.event.id, ev);
  const why = (o) => (G.optOpen(run, o) ? '' : o.gold ? `Masz ${run.gold} z ${o.gold} złota` : o.need === 'rune' ? 'Nie masz jeszcze żadnej runy' : o.up ? 'Każdy element jest już przekuty' : 'Worek jest już za lekki');
  return `<section class="s20 ev20">
    ${top(run, esc(ev.title), `${esc(R.name)}, piętro ${run.floor - R.from + 1}`)}
    ${scene((c, w, h, t, dpr) => SCENES[id](c, w, h, t, { region: R.id, cls: heroOf(run), accent: R.accent, dpr }), 'pic')}
    <p class="tale">${esc(ev.text)}</p>
    <div class="opts">${ev.opts.map((o, i) => opt('eventopt', '', esc(o.t), esc((run.v23 && o.d23) || o.d), { data: `data-o="${o.id}"`, dis: !G.optOpen(run, o), why: why(o), i })).join('')}</div>
    <div class="foot">${kitBar(run)}</div>
  </section>`;
}

// ---------- koniec wyprawy ----------
// Siła w biegu: średni cios w każdej walce. Jedna seria, liczby tylko na początku, szczycie i końcu.
function powerChart(run) {
  const v = (x) => x.avg || x.best, h = (run.hist || []).filter((x) => v(x) > 0); if (h.length < 3) return '';
  const max = Math.max(...h.map(v)), iMax = h.findIndex((x) => v(x) === max), W = 340, H = 104, bot = 18, top0 = 16, gap = 3, bw = Math.min(26, (W - 16 - gap * (h.length - 1)) / h.length), x0 = (W - (bw + gap) * h.length + gap) / 2, last = h.length - 1, near = (i) => i !== iMax && Math.abs(i - iMax) * (bw + gap) < 34, show = new Set([0, iMax, last].filter((i) => !near(i)));
  const tx = (cx, s) => Math.max(s.length * 4.5, Math.min(W - s.length * 4.5, cx)); // podpis skrajnego słupka nie wychodzi poza wykres
  const tall = (i) => Math.max(3, (H - bot - top0) * v(h[i]) / max), posX = (i) => x0 + i * (bw + gap), over = (cx, half) => Math.max(...h.map((_, j) => (posX(j) < cx + half && posX(j) + bw > cx - half ? tall(j) : 0))); // liczba staje nad każdym słupkiem, którego dotyka
  return `<div class="chart"><h2>Twoja siła w tej wyprawie</h2><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Średni cios w kolejnych walkach: ${h.map(v).join(', ')}">${h.map((x, i) => {
    const bh = tall(i), bx = posX(i), col = REGIONS[G.regionIndex({ v10: true, floor: x.fl })].accent, s = String(v(x)), cx = tx(bx + bw / 2, s);
    return `<rect x="${bx}" y="${H - bot - bh}" width="${bw}" height="${bh}" fill="${x.won ? col : '#5d777e'}"/>${show.has(i) ? `<text x="${cx}" y="${H - bot - over(cx, s.length * 4.5) - 4}" class="v">${s}</text>` : ''}${x.kind === 'boss' || show.has(i) ? `<text x="${bx + bw / 2}" y="${H - 4}" class="f">${x.fl + 1}</text>` : ''}`;
  }).join('')}</svg><p>Średni cios w walce. Liczby na dole to piętra.</p></div>`;
}
function pathBar(run) {
  const from = run.shortcut ? CHECKPOINTS[run.start || 2].floor : 0, at = run.floor, won = run.stage === 'won';
  return `<div class="path24" role="img" aria-label="Wyprawa doszła do piętra ${at + 1} z 24">${REGIONS.map((R, r) => `<span style="--k:${R.accent}">${[...Array(6)].map((_, k) => { const f = R.from + k; return `<u class="${f < from ? 'skip' : f < at || (won && f <= at) ? 'on' : f === at ? 'now' : ''}${k === 5 ? ' bs' : ''}"></u>`; }).join('')}<small>${esc(R.name.split(' ')[0])}</small></span>`).join('')}</div>`;
}
// Zlecenie z paskiem postępu. Jedno źródło dla końca wyprawy, listy Zleceń i okna pauzy.
export function questRow({ q, v, done }, { later = null, fresh = false, right = '' } = {}) {
  return `<div class="rw sl qr${done ? ' ok' : ''}"><i class="oi">${uiSVG(done ? 'trophy' : QTRACKS[q.track].icon, 28)}</i><span><strong>${esc(q.name)}${fresh ? ` ${chip('nowe', 'new')}` : ''}</strong><span>${esc(q.desc)}</span>${done || q.n < 2 ? '' : `<span class="qp"><i class="prog"><i style="--to:${Math.round(100 * v / q.n)}%"></i></i><b>${v}/${q.n}</b></span>`}</span>
    ${right || `<span class="purse">${uiSVG('shard', 18)}<b>${done ? '+' : ''}${q.shards}</b></span>`}${later ? `<button class="ib qx" data-act="qlater" data-id="${q.id}" aria-label="Odłóż na później: ${esc(q.name)}" ${later === 'off' ? 'disabled' : ''}>${uiSVG('refresh', 22)}</button>` : ''}</div>`;
}
// Dalsze zlecenia ścieżki, które ta sama wyprawa też już spełniła: jedna linia z nazwami zamiast kilkunastu kart.
const alsoRow = (list) => (list?.length ? `<div class="rw sl qr ok"><i class="oi">${uiSVG('trophy', 28)}</i><span><strong>${list.length === 1 ? 'Przy okazji' : `Przy okazji jeszcze ${list.length}`}</strong><span>${list.map((q) => esc(q.name)).join(', ')}</span></span><span class="purse">${uiSVG('shard', 18)}<b>+${list.reduce((a, q) => a + q.shards, 0)}</b></span></div>` : '');
// Co ta wyprawa dała na stałe. Każda nowość ma nazwę, działanie i miejsce, w którym gracz ją zobaczy.
function newsRows(ctx, { boss = null } = {}) {
  const { run, profile: p } = ctx, out = [], v21 = is21(run), row = (icon, t, d, more = '') => `<li>${icon}<span><b>${t}</b><span>${d}</span>${more}</span></li>`;
  const un = boss ? [] : ctx.unlocked || []; // ekran strażnika pokazuje tylko to, co dał strażnik
  if (un.length > 2) out.push(row(uiSVG('codex', 40), `Nowe runy: ${un.length}`, `<span class="chs">${un.map((id) => `<button class="mini" data-act="runeinfo" data-id="${id}" aria-label="${esc(RUNES[id].name)}">${runeSVG(id, RUNES[id].tier, 36)}</button>`).join('')}</span>`)); // zasady do 2.0: jeden bieg potrafił odblokować kilkanaście
  else for (const id of un) out.push(row(runeSVG(id, RUNES[id].tier, 42), `Nowa runa: ${esc(RUNES[id].name)}`, `${esc(rdesc(id, run))}${v21 ? ' <em>Czeka w następnej wyprawie.</em>' : ''}`));
  const starts = [], kills = boss ? [boss] : (ctx.firstKills || []).map((u) => u.boss), clsOf = (b) => Object.keys(CLASSES).find((c) => CLASSES[c].need === b), unlText = (u) => esc((is23(run) && u.d23) || (v21 && u.d21) || u.desc);
  // 2.3: pierwsza pełna wygrana potrafiła dać dziewięć wierszy (trzy ekrany przewijania). Od dwóch strażników naraz: jeden wiersz na postacie i jeden na resztę.
  const many = is23(run) && kills.length > 1;
  if (many) {
    const ks = kills.map(clsOf).filter(Boolean), us = kills.map((b) => UNLOCKS[b]).filter(Boolean), sel = ks.includes(p.cls) ? p.cls : null;
    if (ks.length) out.push(row(uiSVG(CLASSES[sel || ks[0]].icon, 40), `Nowe postacie: ${ks.length}`, sel ? esc(CLASSES[sel].rule) : 'Dotknij, żeby zagrać tą postacią następną wyprawę.', `<span class="chs">${ks.map((k) => `<button class="b sm${sel === k ? ' on' : ''}" data-act="endcls" data-c="${k}" aria-pressed="${sel === k}">${esc(CLASSES[k].name)}</button>`).join('')}</span>`));
    if (us.length) out.push(row(uiSVG('codex', 40), `Nowe w grze: ${us.length}`, us.map((u) => `<b>${esc(u.name)}.</b> ${esc(u.short)}`).join('<br>')));
  }
  for (const b of kills) {
    const u = many ? null : UNLOCKS[b], k = many ? null : clsOf(b), cp = Object.keys(CHECKPOINTS).find((c) => CHECKPOINTS[c].need === b);
    if (k) out.push(row(uiSVG(CLASSES[k].icon, 40), `Nowa postać: ${esc(CLASSES[k].name)}`, esc(CLASSES[k].rule), boss ? '' : `<button class="b sm${p.cls === k ? ' on' : ''}" data-act="endcls" data-c="${k}" aria-pressed="${p.cls === k}">${p.cls === k ? 'Wybrana na następną wyprawę' : 'Zagraj tą postacią'}</button>`));
    if (u) out.push(row(u.kind === 'power' ? uiSVG(POWERS[u.id].icon, 40) : u.kind === 'rune' ? runeSVG(u.id, RUNES[u.id].tier, 42) : uiSVG('bolt', 40), esc(u.name), unlText(u)));
    if (cp) starts.push(esc(REGIONS[cp].name));
  }
  if (starts.length) out.push(row(uiSVG('flag', 40), starts.length > 1 ? `Nowe starty: ${starts.length}` : `Nowy start: ${starts[0]}`, starts.length > 1 ? `${starts.join(', ')}. Wybierzesz je w menu.` : 'Wybierzesz go w menu.'));
  if (ctx.medal && !boss) out.push(row(medalSVG(ctx.medal.krag, 44), `Szlak ${esc(SZLAKI[ctx.medal.id].name)}: ${esc(KRAG_MEDAL[ctx.medal.krag].name)}`, ctx.medal.up ? 'Medal za wygraną Wyprawę na tym szlaku. Wyższy Krąg da lepszy.' : 'Ten medal już masz. Wyższy Krąg da lepszy.', nextTrailBtn(p)));
  if (ctx.trail && !boss) out.push(row(uiSVG(SZLAKI[ctx.trail].icon, 40), `Nowy szlak: ${esc(SZLAKI[ctx.trail].name)}`, `${esc(SZLAKI[ctx.trail].plus)} <em>${esc(SZLAKI[ctx.trail].minus)}</em>`, ctx.medal ? '' : trailBtn(p, ctx.trail)));
  if (ctx.newKrag && !boss) out.push(row(medalSVG(ctx.newKrag, 44), ctx.leap > 1 ? `Od razu dwa Kręgi: ${ctx.newKrag - 1} i ${ctx.newKrag}` : `Krąg ${ctx.newKrag}: ${esc(KRAG_MEDAL[ctx.newKrag].name)}`, `${ctx.leap > 1 ? `Twoje życie ani razu nie spadło w walce poniżej ⅓, więc jeden Krąg to za mało. ${esc(KREGI[ctx.newKrag - 1].desc)} ` : ''}${esc(KREGI[ctx.newKrag].desc)} <em>Następna wyprawa: Krąg ${p.kragSel}.</em>`, `<button class="b sm" data-act="endkrag" data-n="${p.kragSel === ctx.newKrag ? ctx.newKrag - 1 : ctx.newKrag}">${p.kragSel === ctx.newKrag ? `Wolę Krąg ${ctx.newKrag - 1}` : `Jednak Krąg ${ctx.newKrag}`}</button>`));
  return out;
}
// Wybór szlaku na następną wyprawę wprost z ekranu końca: tak samo jak postać.
const trailBtn = (p, id) => `<button class="b sm${trailOf(p) === id ? ' on' : ''}" data-act="endtrail" data-s="${id}" aria-pressed="${trailOf(p) === id}">${trailOf(p) === id ? 'Wybrany na następną wyprawę' : 'Rusz tym szlakiem'}</button>`;
function nextTrailBtn(p) { const s = trails(p), id = s.open.find((t) => !s.medal[t]); return id ? `<button class="b sm${trailOf(p) === id ? ' on' : ''}" data-act="endtrail" data-s="${id}" aria-pressed="${trailOf(p) === id}">${trailOf(p) === id ? `Następny: ${esc(SZLAKI[id].name)}` : `Teraz szlak: ${esc(SZLAKI[id].name)}`}</button>` : ''; }
const newsBox = (rows, title) => (rows.length ? `<div class="rule gld news20 pop20"><b>${title}</b><ul>${rows.join('')}</ul></div>` : '');
function endScreen(ctx) {
  const { run, profile: p, loss } = ctx, won = run.stage === 'won', crown = G.runCrown(run), deep = !won && run.wyprawa, reg = G.regionIndex(run), R = REGIONS[reg], st = run.stats, foe = run.fight?.enemy?.id, v21 = is21(run);
  const cp = run.daily || run.szlak ? 0 : [3, 2, 1].find((r) => r <= reg && cpOpen(p, r)) || 0, free = ctx.shardsFree;
  const h1 = crown ? 'Korona Muru zdobyta!' : won ? 'Zwycięstwo!' : deep ? 'Wyprawa wygrana!' : ctx.gaveUp ? 'Koniec wyprawy' : 'Mur wytrzymał';
  const sub = `${run.szlak ? `Szlak ${esc(SZLAKI[run.szlak].name)}. ` : ''}` + (crown ? 'Wielki Mur leży w gruzach, od podstaw po szczyt.' : won ? 'Murarz i Szronowiec pokonani. Kuźnie Żaru czekają na następny raz.' : `${esc(R.name)}, piętro ${run.floor - R.from + 1}${deep ? '. To zwycięstwo zostaje na koncie' : ''}`);
  const nid = ctx.nextId, sploty = G.activeSploty(run), news = newsBox(newsRows(ctx), 'Nowe na stałe'), far = ctx.far && !won && !deep ? `<p class="say new">${uiSVG('flag', 16)}<b>Najdalej jak dotąd!</b></p>` : '';
  const why = loss ? `<div class="rule why"><small>Ostatni przeciwnik</small><b>${esc(loss.name)}</b>${loss.facts.length ? `<span>${loss.facts.map(esc).join(' ')}</span>` : ''}<span class="nxt"><b>Następnym razem:</b> ${esc(loss.tip)}</span></div>` : '';
  const runeBar = nid ? `<div class="nx">${runeSVG(nid, RUNES[nid].tier, 34)}<span><small>Następna runa: <b>${esc(RUNES[nid].name)}</b></small><i class="prog"><i style="--to:${Math.round(100 * Math.min(1, ctx.progress))}%"></i></i><small>${ctx.nextUnlock ? `jeszcze ${odl(ctx.nextUnlock)}, po jednym za piętro` : 'dostaniesz ją po następnej wyprawie'}</small></span></div>` : ctx.nextTrail ? `<div class="nx">${uiSVG(SZLAKI[ctx.nextTrail.id].icon, 34)}<span><small>Następny szlak: <b>${esc(SZLAKI[ctx.nextTrail.id].name)}</b></small><i class="prog"><i style="--to:${Math.round(100 * ctx.nextTrail.part)}%"></i></i><small>${ctx.nextTrail.need ? `jeszcze ${odl(ctx.nextTrail.need)}, po jednym za piętro` : 'otworzy się po następnej wyprawie'}</small></span></div>` : '';
  const quests = v21 ? [...(ctx.state || []).filter((x) => x.done).map((x) => questRow(x)), alsoRow(ctx.also), ...(ctx.state || []).filter((x) => !x.done).map((x) => questRow(x)), ...(ctx.fresh || []).map((q) => questRow({ q, v: 0 }, { fresh: true }))].join('') : (ctx.quests || []).map((q) => `<p class="qd">${uiSVG('quests', 20)}<span><b>${esc(q.name)}</b> ${esc(q.desc)}</span><b>+${q.shards}</b></p>`).join('');
  const got = ctx.gained + (v21 ? (ctx.quests || []).reduce((a, q) => a + q.shards, 0) : 0);
  return `<section class="s20 end20 ${won || deep ? 'won' : 'lost'}${ctx.still ? ' still' : ''}">
    ${scene((c, w, h, t, dpr) => SCENES[won || deep ? 'win' : 'lose'](c, w, h, t, { region: R.id, cls: heroOf(run), foe: foe && ENEMIES[foe] ? foe : null, boss: run.bosses?.at(-1) || 'murarz', accent: R.accent, dpr }), `pic${why || news ? ' mid' : ''}`)}
    <div class="lg"><h1>${h1}</h1><p>${sub}</p></div>
    ${run.v10 ? pathBar(run) : ''}${far}${won || deep ? news + why : why + news}
    <div class="sum sl"><span class="lt">${uiSVG('shard', 24)}<b data-n="${got}">${got}</b><small>${pl(got, 'odłamek', 'odłamki', 'odłamków')}</small></span><span class="lt">${uiSVG('trophy', 22)}<b>${ctx.score}</b><small>${ctx.daily ? (ctx.daily.dayRecord ? 'najlepszy dziś' : `dziś najlepiej ${ctx.daily.best}`) : ctx.record ? 'nowy rekord!' : `pkt, rekord ${p.bestScore}`}</small></span>${runeBar}</div>
    ${quests ? `${v21 ? '<h2>Zlecenia</h2>' : ''}<div class="rows">${quests}</div>` : ''}
    <div class="stat20"><span><b>${st.bestHit}</b>najmocniejszy cios</span><span><b>${st.dmg}</b>obrażeń razem</span><span><b>${st.lines || st.clears}</b>${pl(st.lines || st.clears, 'linia', 'linie', 'linii')}</span><span><b>${st.bestCombo}</b>najdłuższa seria</span></div>
    ${powerChart(run)}
    ${sploty.length || run.runes.length ? `<div class="built"><h2>Twój zestaw</h2>${sploty.map((k) => `<span class="spl on" style="--k:${SPLOTY[k].col}">${uiSVG('link', 15)}<b>${esc(SPLOTY[k].name)}</b> ${esc(sdesc(k, run))}</span>`).join('')}<div class="chs">${run.runes.map((id) => `<button class="mini" data-act="runeinfo" data-id="${id}" aria-label="${esc(RUNES[id].name)}">${runeSVG(id, RUNES[id].tier, 36)}</button>`).join('')}</div></div>` : ''}
    <div class="lnk">${btn('share', 'Udostępnij', { cls: 'sm', icon: 'share' })}${btn('warsztat', 'Warsztat', { cls: 'sm', icon: 'workshop', sub: metaReady(p, free) ? 'możesz coś kupić' : '' })}${btn('home', 'Menu', { cls: 'sm', icon: 'back' })}</div>
    <div class="foot">${cp && !won ? `<div class="two">${btn('again', 'Od początku', { cls: '' })}${btn('shortcut', 'Jeszcze raz', { cls: 'go', data: `data-r="${cp}"`, sub: `od: ${esc(REGIONS[cp].name)}` })}</div>` : btn('again', won || deep ? 'Następna wyprawa' : 'Jeszcze raz', { cls: 'go' })}</div>
  </section>`;
}

// ---------- Warsztat i Zlecenia ----------
// 2.1: trzy otwarte zlecenia, po jednym z każdej ścieżki. Wykonane schodzą na dół.
function quests21(p, run) {
  const st = questState(p, run?.v21 && !['won', 'lost'].includes(run.stage) ? run : null), did = QUESTS21.filter((q) => p.quests?.[q.id]);
  return `<section class="s20 list20">${back('Zlecenia', 'home', chip(`${did.length} z ${QUESTS21.length}`))}
    <p class="say">Trzy cele naraz, bez terminów. Po wykonanym przyjdzie następny z tej samej ścieżki. Strzałki odkładają cel na później.</p>
    ${st.map((x) => `<h2 class="trk">${esc(QTRACKS[x.q.track].name)} <small>${QUESTS21.filter((q) => q.track === x.q.track && p.quests?.[q.id]).length} z ${QUESTS21.filter((q) => q.track === x.q.track).length}</small></h2>${questRow(x, { later: run ? null : canPostpone(p, x.q.id) ? 'on' : 'off' })}`).join('') || '<p class="say">Wszystkie zlecenia wykonane.</p>'}
    ${did.length ? `<h2 class="trk">Wykonane</h2><div class="rows">${did.map((q) => `<div class="rw sl done"><i class="oi">${uiSVG('trophy', 26)}</i><span><strong>${esc(q.name)}</strong><span>${esc(q.desc)}</span></span></div>`).join('')}</div>` : ''}</section>`;
}
const W_ICON = { hart: 'heart', sakwa: 'coin', iskra: 'bolt', rzut: 'refresh', podejscie: 'skull' };
function warsztatScreen(ctx) {
  const p = ctx.profile, free = ctx.shardsFree, from = ctx.from || 'home';
  return `<section class="s20 list20">${back('Warsztat', from, `<span class="purse">${uiSVG('shard', 20)}<b>${free}</b></span>`)}
    <p class="say">Ulepszenia działają w każdej następnej wyprawie. Wydane odłamki dalej liczą się do odblokowania run.</p>
    <div class="rows">${Object.entries(WARSZTAT).map(([id, d]) => { const lv = p.meta?.[id] || 0, max = d.cost.length, cost = d.cost[lv];
    return `<div class="rw sl"><i class="oi">${uiSVG(W_ICON[id], 30)}</i><span><strong>${esc(d.name)} ${pips(lv, max)}</strong><span>${lv < max ? (lv ? `${esc(d.desc(lv))} <b>→ ${esc(d.desc(lv + 1))}</b>` : esc(d.desc(1))) : esc(d.desc(lv))}</span></span>${lv < max ? `<button class="b sm ${free >= cost ? 'go' : ''}" data-act="metabuy" data-id="${id}" ${free >= cost ? '' : 'disabled'} aria-label="Kup za ${odl(cost)}">${uiSVG('shard', 16)}<span>${cost}</span></button>` : chip('komplet', 'ok')}</div>`; }).join('')}</div></section>`;
}
function zleceniaScreen({ profile: p, run }) {
  if (FLAGS.v21) return quests21(p, run);
  const got = p.quests || {}, n = QUESTS.filter((q) => got[q.id]).length, list = [...QUESTS].sort((a, b) => !!got[a.id] - !!got[b.id]);
  return `<section class="s20 list20">${back('Zlecenia', 'home', chip(`${n} z ${QUESTS.length}`))}
    <p class="say">Jednorazowe cele bez terminów. Odłamki dostajesz na końcu wyprawy, w której je spełnisz.</p>
    <div class="rows">${list.map((q) => `<div class="rw sl${got[q.id] ? ' done' : ''}"><i class="oi">${uiSVG(got[q.id] ? 'trophy' : 'quests', 28)}</i><span><strong>${esc(q.name)}</strong><span>${esc(q.desc)}</span></span>${got[q.id] ? chip('zrobione', 'ok') : `<span class="purse">${uiSVG('shard', 18)}<b>${q.shards}</b></span>`}</div>`).join('')}</div></section>`;
}

// ---------- Kodeks ----------
export const TABS = [['swiat', 'Świat'], ['runy', 'Runy'], ['sploty', 'Sploty'], ['moce', 'Moce'], ['ciosy', 'Ciosy'], ['rady', 'Poradnik']];
export const BASICS = [
  ['drop', 'Ruch', 'Przeciągnij element na planszę albo dotknij go, a potem dotknij pola. Strzałka w rogu elementu go obraca.'],
  ['sword', 'Linie', 'Pełny rząd albo kolumna pęka. Ogień rani, lód daje pancerz, mech leczy, złoto to monety. Gruz nie robi nic.'],
  ['star', 'Mnożnik', 'Kilka linii naraz, seria czyszczeń, krzyż i jednolity kolor mnożą cios. Podgląd pokazuje wynik, zanim puścisz element.'],
  ['shield', 'Zamiar wroga', 'Ikona obok wroga mówi, co zrobi i za ile ruchów. Pancerz przyjmuje cios, a potem znika.'],
  ['goal', 'Słaby punkt', 'Znak na krawędzi planszy. Wyczyść tę linię przed akcją wroga, a przerwiesz zamiar i uderzysz dwa razy mocniej.'],
  ['link', 'Runy i Sploty', 'Runy działają do końca wyprawy. Niektóre pary splatają się w Splot, czyli nową zasadę. Karta runy mówi, z czym się splata.'],
];
const TOUGH_BASIC = ['elite', 'Elita i strażnik', 'Jeden cios zabiera elicie najwyżej połowę życia, a strażnikowi ⅓. Przy połowie życia strażnik zmienia zasady walki.'];
const STORM_BASIC = ['bolt', 'Burza', 'Ładują ją linie, serie i słabe punkty. Pełną odpalasz, kiedy chcesz: dotknij przycisku i wybierz kolor, a wszystkie jego pola wybuchną.'];
// 2.2: obrona rośnie tylko od układu, a runy mają pas o ograniczonej liczbie miejsc.
const GUARD_BASIC = ['heart', 'Obrona', 'Pancerz i leczenie rosną od układu na planszy: kilku linii naraz, serii, krzyża i jednego koloru. Poziom, moce i większość run wzmacnia tylko cios.'];
const BELT_BASIC = ['belt', 'Pas na runy', `Zaczynasz z ${BELT.start} miejscami, a każdy pokonany strażnik dodaje jedno. Gdy pas jest pełny, nową runę bierzesz w zamian za jedną z noszonych.`];
// 2.3: czym domknąć linię, to wybór. Zaraz po zasadzie linii, bo od niej zależy sens kolorów.
const CLOSE_BASIC = ['drop', 'Zwornik', 'Element, który domyka linię, to zwornik: liczy się podwójnie. Domknij czerwonym, gdy chcesz mocniej uderzyć, a niebieskim, gdy wróg zaraz zaatakuje.'];
export const basics = (v21, v22 = false, v23 = false) => (v21 ? [...BASICS.slice(0, 2), ...(v23 ? [CLOSE_BASIC] : []), ...BASICS.slice(2, 4), ...(v22 ? [GUARD_BASIC] : []), BASICS[4], STORM_BASIC, TOUGH_BASIC, ...BASICS.slice(5), ...(v22 ? [BELT_BASIC] : [])] : BASICS);
const enemiesOf = (r) => (r === 0 ? [...new Set([...POOLS20.normal, ...POOLS20.late, 'golem', 'wiedzma', 'pozeracz'])] : [...POOLS20.region[r].filter((e) => (ENEMIES[e].region ?? 0) === r), POOLS20.elite[r], ...(r === 2 ? ['skarbnik'] : [])]);
function codexScreen(ctx) {
  const p = ctx.profile, tab = ctx.tab || 'swiat', a = p.atlas || {}, unl = a.unlocks || [], v21 = FLAGS.v21, nr = v21 ? nextRune(p) : null, open = new Set(v21 ? [...G.unlockedRunes(0, true), ...ensure(p).open] : G.unlockedRunes(p.shards, true)); let body = '';
  for (const id of Object.keys(RUNES)) if (RUNES[id].atlas && unl.includes(RUNES[id].atlas)) open.add(id);
  if (tab === 'swiat') body = REGIONS.map((R, r) => { const seen = r === 0 || a.regions?.[R.id], beat = a.bosses?.[R.boss], foes = enemiesOf(r), met = foes.filter((e) => p.met?.[e]).length;
    return `<div class="wrld sl" style="--ac:${R.accent}">${scene((c, w, h, t, dpr) => { drawArena3(c, R.id, 0, 0, w, h * 1.12, t, { cx: w * 0.72, dpr }); drawSprite(c, R.boss, w * 0.78, h * 0.97, h * 0.92, t, 0, seen ? {} : { mono: '#0c1519' }); }, 'pic low')}
      <h2>${esc(R.name)}</h2><p>${seen ? esc(R.desc) : 'Jeszcze nikt stąd nie wrócił. Pokonaj strażnika poprzedniego regionu.'}</p>
      <p class="chs">${chip(beat ? `${esc(ENEMIES[R.boss].name)}: ${beat}×` : seen ? `Strażnik: ${esc(ENEMIES[R.boss].name)}` : 'Strażnik: ???', beat ? 'ok' : '', beat ? 'trophy' : 'boss')}${chip(`Wrogowie ${met} z ${foes.length}`)}</p>
      <div class="foes">${foes.map((e) => `<span>${portrait(e, R.id, 'sm', p.met?.[e] ? null : '#0c1519')}<small>${p.met?.[e] ? esc(ENEMIES[e].name) : '???'}</small></span>`).join('')}</div></div>`; }).join('');
  if (tab === 'runy') body = `<p class="say">Odblokowane: <b>${open.size} z ${Object.keys(RUNES).length}</b>. ${v21 ? nr ? 'Jedna wyprawa odblokowuje najwyżej jedną runę, po kolei.' : 'Masz je wszystkie.' : 'Nowe runy przychodzą z odłamkami, które zbierasz w każdej wyprawie.'}</p>${Object.entries(RUNES).sort((x, y) => open.has(y[0]) - open.has(x[0]) || x[1].unlock - y[1].unlock || x[1].tier - y[1].tier).map(([id, r]) => `<div class="rw sl${open.has(id) ? '' : ' lock'}">${runeSVG(id, r.tier, 44)}<span><strong>${esc(r.name)}</strong><span>${open.has(id) ? esc(rdesc(id)) : r.atlas ? 'Pokonaj Mistrza Hutnika' : v21 ? (id !== nr?.id ? 'Przyjdzie po poprzednich' : nr.ready ? '<b>Następna.</b> Dostaniesz ją po najbliższej wyprawie' : `<b>Następna.</b> Jeszcze ${odl(nr.need)}`) : `Przy ${r.unlock} odłamkach (masz ${p.shards})`}</span></span></div>`).join('')}`;
  if (tab === 'sploty') { const s = p.sploty || {}, n = Object.keys(s).length; body = `<p class="say">Odkryte: <b>${n} z ${Object.keys(SPLOTY).length}</b>. Zbierz obie runy w jednej wyprawie, a splotą się w nową zasadę.</p>${Object.entries(SPLOTY).map(([k, q]) => `<div class="rw sl spr" style="--k:${q.col}"><i class="duo">${q.r.map((id) => runeSVG(id, RUNES[id].tier, 38)).join('')}</i><span><strong>${s[k] ? esc(q.name) : '???'}</strong><span>${s[k] ? esc(sdesc(k)) : `${esc(RUNES[q.r[0]].name)} + ${esc(RUNES[q.r[1]].name)}`}</span></span></div>`).join('')}`; }
  if (tab === 'moce') body = `${Object.entries(POWERS).map(([id, d]) => { const shut = d.locked && !unl.includes(id); return `<div class="rw sl${shut ? ' lock' : ''}">${shut ? `<i class="oi">${uiSVG(d.icon, 32)}</i>` : powerPic(id, 1)}<span><strong>${esc(d.name)}${shut ? '' : ` → ${esc(d.evo)}`}</strong><span>${shut ? `Pokonaj: ${esc(ENEMIES[d.locked].name)}` : `${esc(pdesc(id, 1))} <b>Po ewolucji: ${esc(pdesc(id, 2).replace(/^[^:]{1,18}: /, ''))}</b>`}</span></span></div>`; }).join('')}
    <h2>Relikty strażników</h2>${Object.entries(RELICS).map(([id, d]) => { const seen = a.relics?.[id], who = Object.keys(BOSS_RELICS).find((b) => BOSS_RELICS[b].includes(id)); return `<div class="rw sl${seen ? '' : ' lock'}"><i class="oi">${uiSVG(`relic_${id}`, 34)}</i><span><strong>${seen ? esc(d.name) : '???'}</strong><span>${seen ? esc(d.desc) : `Zostawia go ${esc(ENEMIES[who].name)}`}</span></span></div>`; }).join('')}`;
  if (tab === 'ciosy') { const s = p.combos || {}; body = `<p class="say">Mnożniki mnożą się przez siebie.${is22() ? ' Linie, seria, krzyż i jeden kolor wzmacniają też pancerz i leczenie, reszta tylko cios.' : ''} Nieodkryte ciosy mają tylko podpowiedź.</p>${COMBOS.map((c) => `<div class="rw sl${s[c.id] ? '' : ' lock'}"><i class="oi">${s[c.id] ? comboSVG(c.id) : uiSVG('help', 28)}</i><span><strong>${s[c.id] ? esc(c.name) : '???'} ${s[c.id] ? pips(c.pow, 3) : ''}</strong><span>${s[c.id] ? `${esc(is23() && c.how23 || is21() && c.how21 || c.how20 || c.how)} <b>${esc(is23() && c.eff23 || is21() && c.eff21 || c.eff20 || c.eff)}</b>` : esc(is23() && c.hint23 || is21() && c.hint21 || c.hint)}</span></span></div>`).join('')}`; }
  if (tab === 'rady') body = `${basics(is21(), is22(), is23()).map(([ic, t, d]) => `<div class="rw sl"><i class="oi">${uiSVG(ic, 30)}</i><span><strong>${t}</strong><span>${d}</span></span></div>`).join('')}<h2>Spotkane w walce</h2>${lessonIds(is21(), p.seen, is23()).map((id) => `<div class="rw sl"><i class="oi">${uiSVG(LESSONS[id].icon, 28)}</i><span><strong>${esc(LESSONS[id].title)}</strong><span>${esc(lessonText(id, is23()))}</span></span></div>`).join('') || '<p class="say">Tu trafią wskazówki, które zobaczysz podczas walk.</p>'}`;
  return `<section class="s20 list20 codex20">${back('Kodeks', ctx.from || 'home')}
    <div class="tabs" role="tablist">${TABS.map(([id, t]) => `<button role="tab" aria-selected="${id === tab}" class="${id === tab ? 'on' : ''}" data-act="tab" data-t="${id}">${t}</button>`).join('')}</div>
    <div class="rows" role="tabpanel">${body}</div></section>`;
}

// ---------- wymiana runy (2.2) ----------
// Pas pełny, a gracz chce nową runę. Lista mówi przy każdej runie, co przepadnie razem z nią. Jedno źródło dla okna (nagroda, kram) i ekranu (runa z wydarzenia).
export function swapBody(run, id, drop) {
  const f = cardFace(run, { k: 'rune', id }), pair = G.wouldSplot(run, id), n = G.beltSize(run);
  const names = (l) => esc(l.map((k) => SPLOTY[k].name).join(', '));
  return `<div class="kard sl t${f.tier} nw"><span class="ci">${f.icon}</span><span class="cx"><small>${f.kind}</small><strong>${esc(f.name)}</strong><span>${f.body}</span>${pair.length ? f.foot : ''}</span></div>
    <h2 class="xh">${uiSVG('belt', 24)}Pas pełny: ${run.runes.length} z ${n}. Którą runę oddajesz?</h2>
    <div class="rows">${run.runes.map((w) => { const lost = G.swapEffect(run, w, id).lost, half = pair.filter((k) => SPLOTY[k].r.includes(w));
    return `<button class="rw sl${drop === w ? ' on' : ''}" aria-pressed="${drop === w}" data-act="swappick" data-v="${w}">${runeSVG(w, RUNES[w].tier, 42)}<span><strong>${esc(RUNES[w].name)}</strong><span>${esc(rdesc(w, run))}</span>${lost.length ? `<em class="bad">Stracisz Splot: ${names(lost)}</em>` : ''}${half.length ? `<em>Zostaw ją, a z nową utworzy Splot: ${names(half)}</em>` : ''}</span></button>`; }).join('')}</div>`;
}
function swapScreen({ run, drop }) {
  return `<section class="s20 swap20">
    ${top(run, 'Znaleziona runa', `${esc(regionOf(run).name)}, piętro ${run.floor - regionOf(run).from + 1}`)}
    ${swapBody(run, run.swap.id, drop)}
    <div class="foot">${btn('swapok', drop ? `Oddaj: ${esc(RUNES[drop].name)}` : 'Wybierz runę do oddania', { cls: 'go', dis: !drop })}${btn('swapleave', 'Zostaw znalezioną', { cls: 'sm', sub: `+${FOUND_LEFT} złota` })}</div>
  </section>`;
}

const SCREENS = { swap: swapScreen, title: titleScreen, map: mapScreen, reward: rewardScreen, shop: shopScreen, rest: restScreen, event: eventScreen, end: endScreen, warsztat: warsztatScreen, zlecenia: zleceniaScreen, codex: codexScreen, atlas: codexScreen };
export const hasScreen = (name) => !!SCREENS[name];
// Nic ważnego pod stopką: gdy treść jest za wysoka, najpierw znikają dodatki (data-spare, od najmniej ważnych),
// potem niższy robi się obrazek, na końcu karty dostają ciaśniejsze odstępy. Gdy i to nie pomoże, ekran się przewija.
function fitScreen(el) {
  const over = () => el.scrollHeight - el.clientHeight, sec = el.querySelector('.s20'); if (over() <= 1 || !sec) return;
  for (const n of [...el.querySelectorAll('[data-spare]')].sort((a, b) => a.dataset.spare - b.dataset.spare)) { n.remove(); if (over() <= 1) return; }
  const pic = sec.querySelector('.pic,.rd'), h = pic?.clientHeight || 0, low = Math.min(h, pic?.classList.contains('rd') ? 128 : 78), cut = () => { if (pic) pic.style.height = `${Math.max(low, h - Math.max(0, over()))}px`; };
  cut(); if (over() <= 1) return;
  const was = over(); sec.classList.add('fit'); if (pic) pic.style.height = ''; if (over() > 1) cut();
  if (over() > Math.max(1, was / 2)) { sec.classList.remove('fit'); if (pic) pic.style.height = ''; } // i tak trzeba sporo przewijać, więc niech wygląda normalnie
}
export function renderScreen20(el, name, ctx, html = null) {
  clearCues(ctx.lag); hooks = [];
  el.style.setProperty('--lag', `${Math.round(ctx.lag || 0)}ms`);
  el.innerHTML = html || SCREENS[name](ctx);
  hydrate(el); fitScreen(el); if (!ctx.still) countUps(el); // najpierw miejsce na pełne liczby: wiersz, który rósł w trakcie odliczania, spychał kartę pod stopkę (B-144)
  el.querySelectorAll('.b,.sl').forEach((n) => { if (n.scrollWidth > n.clientWidth + 1) n.dataset.over = '1'; }); // ślad dla testów: coś się nie mieści
  tickScenes(performance.now() + 100);
}
export { heroOf, heroFace, portrait, odl };
