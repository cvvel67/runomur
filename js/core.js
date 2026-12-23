// Runomur — logika gry. Bez DOM, bez czasu rzeczywistego: każda akcja gracza zmienia
// stan biegu (czysty JSON) i zwraca listę zdarzeń, które warstwa grafiki odtwarza.
import { LATE_TRAITS, EASY_CHALLENGES,
  BOARD, TRAY, SHAPES, COLORS, START_HP, START_BAG, RUNES, ENEMIES,
  NORMAL_POOL, ELITE_POOL, ELITE_POOL_V10, ACT1, FLOOR_SCALE, ECON, ENEMY_HP, ENEMY_ATK, KREGI, UPGRADES, EVENTS,
  LATE_POOL, FLOOR_SCALE_V8, SAW, SAW9, POWERS, POWER_SLOTS, ACT1_V9, SAFE_HEAL, ELITE_HP, ICE_FROM_FLOOR, ICE_PER_ACT, TRAITS, LEVEL_MAX, CHALLENGES,
  REGIONS, regionOf, ACT_V10, SECRET_FLOOR, REGION_HEAL, SAW10, RELICS, BOSS_RELICS, KRYPTY_POOL, PLAYABLE_REGIONS, COLOR_NAME,
  REGION_POOL, REGION_FIRST, REGION_ELITE, WYPRAWA_REGIONS, RELIC_PICK, HEAT_LIFE, HEAT_BURN, HEAT_BURN_K, HIT_CAP, SLAG_DMG, MOLD_N, WALL_MAX, SHORTCUT,
  RYTY, RYT_FROM_REGION, CHECKPOINTS, RETRIES, WARSZTAT, CLASSES, KAPRYSY, KAPRYS_NAGRODA,
  SPLOTY, GOALS, GOAL_GOLD, POOLS20, TRAITS20, SAW20, FOE20, ECON20, T21, T22, T23, FRESH, STAR_X, BOMB23, FLAT23, FOE23, OPEN23, SMITH23, SZLAKI, GAP, GAP_ELITE, BELT, TRAIN, FOUND_LEFT, CHECKPOINTS22,
  SPORE_DMG, SPORE_SPREAD, SPORE_LIMIT, FUSE_TURNS, FUSE_HIT, MIRROR_CRACK, LOOT_BACK, STONE_CUT, STONE_CRACK, TARAN_DMG, RYTUAL_DMG, BOMB_DMG,
} from './data.js';
import { PLACE, placBoard, placesFor, bossPlace, symCount } from './boards.js';

// ---------- losowość z ziarna (mulberry32) ----------
export function rnd(run) {
  run.rng = (run.rng + 0x6D2B79F5) >>> 0;
  let t = run.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const ri = (run, a, b) => a + Math.floor(rnd(run) * (b - a + 1));
export const pick = (run, arr) => arr[Math.floor(rnd(run) * arr.length)];
export function shuffle(run, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd(run) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
function weighted(run, entries) { // [[value, weight], ...]
  let sum = 0; for (const [, w] of entries) sum += w;
  let r = rnd(run) * sum;
  for (const [v, w] of entries) { if ((r -= w) < 0) return v; }
  return entries[entries.length - 1][0];
}

export const has = (run, id) => run.runes.includes(id);
// 2.0: Splot działa, gdy gracz ma obie runy pary (SPLOTY w data.js).
export const splot = (run, id) => !!run.v20 && SPLOTY[id].r.every((x) => run.runes.includes(x));
export const activeSploty = (run) => (run?.v20 ? Object.keys(SPLOTY).filter((id) => splot(run, id)) : []);
// Które Sploty obudzi ta runa, gdy ją weźmiesz (partner już jest w biegu).
export const wouldSplot = (run, id) => (run?.v20 && !run.runes.includes(id) ? Object.keys(SPLOTY).filter((k) => SPLOTY[k].r.includes(id) && SPLOTY[k].r.some((x) => x !== id && run.runes.includes(x))) : []);
export const ryt = (run, id) => run.ryty?.[id] || 0; // 1.3: stos Rytu

// ---------- elementy ----------
export function makePiece(run, sh, colors) {
  const n = SHAPES[sh].length;
  const cells = [];
  for (let i = 0; i < n; i++) {
    const spec = Array.isArray(colors) ? colors[i] : colors;
    cells.push(typeof spec === 'string' ? { c: spec } : { ...spec });
  }
  return { uid: run.nextUid++, sh, cells };
}

// Komórki elementu po obrocie (0–3 × 90° zgodnie z zegarem), znormalizowane do (0,0).
export function pieceCells(piece, rot = 0) {
  let pts = SHAPES[piece.sh].map(([x, y], i) => ({ x, y, ...piece.cells[i] }));
  for (let r = 0; r < (rot & 3); r++) pts = pts.map((p) => ({ ...p, x: -p.y, y: p.x }));
  const mx = Math.min(...pts.map((p) => p.x)), my = Math.min(...pts.map((p) => p.y));
  return pts.map((p) => ({ ...p, x: p.x - mx, y: p.y - my }));
}
export function pieceSize(cells) {
  return { w: Math.max(...cells.map((c) => c.x)) + 1, h: Math.max(...cells.map((c) => c.y)) + 1 };
}

export const idx = (x, y) => y * BOARD + x;

export function canPlace(board, cells, x, y) {
  for (const c of cells) {
    const cx = x + c.x, cy = y + c.y;
    if (cx < 0 || cy < 0 || cx >= BOARD || cy >= BOARD) return false;
    if (board[idx(cx, cy)]) return false;
  }
  return true;
}

export function fitsAnywhere(board, piece) {
  for (let rot = 0; rot < 4; rot++) {
    const cells = pieceCells(piece, rot);
    const { w, h } = pieceSize(cells);
    for (let y = 0; y <= BOARD - h; y++) for (let x = 0; x <= BOARD - w; x++) {
      if (canPlace(board, cells, x, y)) return true;
    }
  }
  return false;
}

// ---------- nowy bieg ----------
export function unlockedRunes(shards, v20 = false) {
  return Object.keys(RUNES).filter((id) => !RUNES[id].atlas && RUNES[id].unlock <= shards && (v20 || !RUNES[id].v20));
}

// Mnożniki kręgu (sumują się z niższymi kręgami).
export function kragMods(k = 0) {
  return {
    hp: (k >= 1 ? 1.15 : 1) * (k >= 8 ? 1.15 : 1),
    atk: (k >= 2 ? 1.15 : 1) * (k >= 7 ? 1.15 : 1),
    startHp: k >= 3 ? 42 : START_HP,
    bossHp: k >= 4 ? 1.2 : 1,
    curse: k >= 5,
    rest: k >= 6 ? 0.2 : ECON.restHealPct,
  };
}
export const MAX_KRAG = KREGI.length - 1;

export function newRun(seed, shards = 0, intro = false, krag = 0, daily = null, opts = {}) {
  const km = kragMods(krag);
  const run = {
    intro, krag, daily, boss2: opts.boss2 !== false, stuck2: opts.stuck2 !== false, saw: opts.saw !== false,
    // 0.8: progresja (mistrzostwo kolorów, nagrody-karty, wyzwania, późni wrogowie, combosy bazowe)
    v8: opts.v8 !== false, lv: { r: 0, b: 0, g: 0, y: 0 }, hero: 1,
    v9: opts.v9 === true || opts.v10 === true || opts.v20 === true, powers: [], // 0.9: moce na planszy
    // 1.0: wyprawa przez regiony, relikty bossów, trwałe odblokowania z Atlasu
    v10: opts.v10 === true || opts.v20 === true, aff: opts.aff !== false, unlocks: (opts.unlocks || []).slice(), slots: POWER_SLOTS, relics: [], elites: [], path: [], ryty: {},
    v: 1, seed: seed >>> 0, rng: seed >>> 0, nextUid: 1,
    hp: km.startHp, maxHp: km.startHp, gold: 0,
    bag: [], runes: [], pool: opts.open ? [...unlockedRunes(0, true), ...opts.open] : unlockedRunes(shards, opts.v20 === true), // 2.1: lista odblokowanych run z profilu, nie z progu odłamków
    floor: 0, stage: 'map', doors: [], fight: null, reward: null, shop: null,
    removeCost: ECON.removeBase, feniksUsed: false,
    stats: { dmg: 0, bestHit: 0, bestCombo: 0, clears: 0, fights: 0, moves: 0 },
    hist: [], // 0.8: przebieg walk do podsumowania biegu
  };
  if (opts.v20 === true) run.v20 = true; // 2.0: place, cele ★, Sploty, nowi wrogowie i zdarzenia (starsze zapisy grają po staremu)
  if (run.v20 && opts.v21 === true) run.v21 = true; // 2.1: Burzę odpala gracz (docs/AUDIT_8.md)
  if (run.v21 && opts.v22 === true) run.v22 = true; // 2.2: pas na runy, poziom do końca wyprawy, obrona z układu (docs/AUDYT_KONCOWY.md)
  if (run.v22 && opts.v23 === true) { run.v23 = true; run.need = 23; } // 2.3: naprawy z raportu końcowego; need: starsza gra odmówi wczytania takiej wyprawy (guard.js)
  if (run.v10 && !daily && opts.beaten?.length) run.beaten = opts.beaten.slice(); // 1.6: znani strażnicy wracają z kaprysem
  // 1.6: postać (tylko 1.x, poza wyzwaniem dnia); brak pola = Runołamacz, stare zapisy bez zmian
  if (run.v23 && Object.hasOwn(SZLAKI, opts.szlak || '')) run.szlak = opts.szlak; // 2.3: Szlak, czyli wyprawa z jedną zmienioną zasadą
  const cls = run.v10 && !daily && CLASSES[opts.cls] && opts.cls !== 'runolamacz' ? opts.cls : null;
  if (cls) { run.cls = cls; run.maxHp += CLASSES[cls].hp; run.hp = run.maxHp; }
  if (cls && CLASSES[cls].bag) for (const [sh, c] of CLASSES[cls].bag) run.bag.push(makePiece(run, sh, c));
  else for (const p of START_BAG) run.bag.push(makePiece(run, p.sh, p.c));
  if (szlak(run)?.powder) run.bag.forEach((p, i) => p.cells.forEach((c) => { c.s = i % 2 ? 'star' : 'bomb'; })); // Prochowy: na zmianę bomby i gwiazdy
  if (km.curse) run.bag.push({ ...makePiece(run, 'I3', 'x'), curse: true });
  // 1.2: runy z Atlasu (odblokowane bossem, nie odłamkami)
  for (const id of Object.keys(RUNES)) if (RUNES[id].atlas && run.unlocks.includes(RUNES[id].atlas)) run.pool.push(id);
  if (run.v21 && opts.debut?.length) run.debut = opts.debut.slice(); // 2.1: świeżo odblokowana runa albo moc na pewno pokaże się w tym biegu
  if (run.v21 && opts.q) run.q = opts.q.slice(); // 2.1: zlecenia otwarte na starcie tego biegu
  if (run.v10 && opts.meta) applyMeta(run, opts.meta);
  if (szlak(run)?.hp) run.hp = run.maxHp = Math.ceil(run.maxHp * szlak(run).hp);
  if (run.v10 && (opts.shortcut || opts.start)) return startCheckpoint(run, opts.start || 2);
  makeDoors(run);
  // Szlak Spleciony: gotowy Splot na start, a potem (gdy odblokowana) moc startowa.
  if (szlak(run)?.belt) {
    run.kit = [{ k: 'splot', n: 3 }, ...(run.unlocks.includes('startPower') ? [{ k: 'powers', n: 3, picks: 1 }] : [])]; run.kitN = run.kit.length;
    run.stage = 'reward'; nextKit(run); return run;
  }
  // 1.0, odblokowanie „Start z mocą” (Szronowiec): wybór mocy przed pierwszą walką.
  if (run.v10 && run.unlocks.includes('startPower') && !intro && !noPowers(run)) {
    run.reward = { kind: 'start', gold: 0, cards: debutFirst(run, shuffle(run, powerPool(run))).slice(0, 3).map((id) => ({ k: 'power', id })), picks: 1, pieces: [], runes: [], upgrade: null };
    run.stage = 'reward';
  }
  return run;
}

// ---------- Szlaki (2.3) ----------
export const szlak = (run) => (run.szlak && SZLAKI[run.szlak]) || null;
export const noPowers = (run) => run.szlak === 'burzowy';
// Kamienny: dodatkowe filary, każdy w rzędzie i kolumnie bez innego filaru. Żaden nie domyka linii, zanim gracz zrobi ruch.
function addPillars(run, f, n) {
  const rows = new Set(), cols = new Set(), full = (y, x) => [...Array(BOARD).keys()].every((k) => k === x || f.board[idx(k, y)]) || [...Array(BOARD).keys()].every((k) => k === y || f.board[idx(x, k)]);
  f.board.forEach((c, i) => { if (c?.pil) { rows.add(Math.floor(i / BOARD)); cols.add(i % BOARD); } });
  for (const i of shuffle(run, f.board.map((_, k) => k))) {
    if (n <= 0) break;
    const y = Math.floor(i / BOARD), x = i % BOARD;
    if (rows.has(y) || cols.has(x) || f.board[i]?.s || full(y, x)) continue;
    f.board[i] = { c: 'x', perm: true, pil: true }; rows.add(y); cols.add(x); n--;
  }
}
// ---------- Szczelina w murze (2.3) ----------
// Jedne zakryte drzwi w regionie. Zawartość losuje się z ziarna wyprawy przy tworzeniu mapy, dokładnie w takich proporcjach, jakie widzi gracz.
function addGap(run, r, floors) {
  if (run.intro && r === 0) return; // pierwsza wyprawa w życiu: mapa bez niewiadomych
  const from = REGIONS[r].from, fl = pick(run, GAP.floors[r]), x = rnd(run), { skarb, elita } = GAP.odds;
  const d = { type: 'gap', v: x < skarb ? 'skarb' : x < skarb + elita ? 'elita' : 'kret' };
  if (d.v === 'elita') { d.enemy = pickElite20(run, r); d.plac = pickPlac(run, r, 'elite', Math.max(2, fl)); d.goal = goalOf(run, d.plac); }
  floors[fl - from].push(d);
}
function openGap(run, d) {
  run.gap = { v: d.v, fl: run.floor }; if (run.v21) count(run, 'gaps');
  if (d.v === 'elita') { startFight(run, d.enemy, 'elite', { ...d, type: 'elite', gap: true }); return; }
  if (d.v === 'kret') { openShop(run, GAP.sale); return; }
  const cards = powerCards(run, 1); cards.push(...genRunes(run, 3 - cards.length).map((id) => ({ k: 'rune', id })));
  while (cards.length < 3) cards.push({ k: 'piece', p: rewardPiece(run) });
  run.reward = { kind: 'find', gold: GAP.gold, cards, picks: 1, pieces: [], runes: [], upgrade: null };
  run.gold += GAP.gold; run.stage = 'reward';
}

const sawOf = (run) => (run.v20 ? SAW20 : run.v10 ? SAW10 : run.v9 ? SAW9 : SAW);
const byRegion = (v, run) => (Array.isArray(v) ? v[regionOf(run.floor)] ?? v[v.length - 1] : v);
export function actPlan(run) { return run.v10 ? ACT_V10 : run.v9 ? ACT1_V9 : ACT1; }
export const regionIndex = (run) => (run.v10 ? regionOf(run.floor) : 0);
// 1.0: cały region generowany z góry — gracz widzi na mapie, co go czeka, i planuje trasę.
function genRegion(run, r) {
  const from = REGIONS[r].from, n = REGIONS[r + 1] && r + 1 < PLAYABLE_REGIONS ? REGIONS[r + 1].from - from : ACT_V10.length - from;
  const floors = [];
  for (let k = 0; k < n; k++) floors.push(genDoors(run, from + k));
  if (run.v23) addGap(run, r, floors);
  run.map = { region: r, floors };
}
// 1.6: kaprys strażnika regionu — z ziarna biegu, bez ruszania losowości (piętra bez zmian)
export function kaprysOf(run, r = regionIndex(run)) {
  if (!run.beaten?.includes(REGIONS[r]?.boss)) return null;
  const ids = Object.keys(KAPRYSY);
  let h = (run.seed ^ Math.imul(r + 1, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0; h = (h ^ (h >>> 13)) >>> 0;
  return ids[h % ids.length];
}
export function secretOpen(run) { return !!run.elites?.includes(SECRET_FLOOR - 1); }
function makeDoors(run) {
  if (run.v10) {
    const r = regionOf(run.floor);
    if (!run.map || run.map.region !== r) genRegion(run, r);
    run.doors = run.map.floors[run.floor - REGIONS[r].from];
    run.stage = 'map';
    return;
  }
  run.doors = genDoors(run, run.floor);
  run.stage = 'map';
}
// Zdarzenie na drzwi: bez powtórek w biegu, w głębi czasem własne zdarzenie regionu.
function pickEvent(run, reg) {
  run.seenEvents ||= [];
  const ids = Object.keys(EVENTS).filter((k) => run.v20 || !EVENTS[k].v20);
  const fits = (k) => !(k === 'runolamacz' && noPowers(run)) && (EVENTS[k].region === undefined ? true : run.v10 && EVENTS[k].region === reg);
  const planned = run.v10 ? (run.map?.floors || []).flat().filter((d) => d.event).map((d) => d.event).concat(run.plannedEv || []) : [];
  // Krypty: najpierw ich własne zdarzenie (historia świata), potem reszta.
  const own = ids.filter((k) => run.v10 && fits(k) && EVENTS[k].region === reg && !run.seenEvents.includes(k) && !planned.includes(k));
  const pool = ids.filter((k) => fits(k) && !run.seenEvents.includes(k) && !planned.includes(k));
  // 1.2.1 (audyt): w Kuźniach i Koronie jedyny „?” był zawsze tym samym zdarzeniem — teraz w połowie przypadków ogólne.
  const base = pool.length ? pool : ids.filter(fits), generic = base.filter((k) => EVENTS[k].region === undefined);
  const useOwn = own.length && (reg < (run.v20 ? 1 : 2) || !generic.length || rnd(run) < 0.5); // 2.0: także w Kryptach pół na pół — jest z czego losować
  const ev = useOwn ? own[0] : pick(run, reg >= (run.v20 ? 1 : 2) && generic.length ? generic : base);
  if (run.v10) (run.plannedEv ||= []).push(ev);
  return ev;
}
// ---------- 2.0: drzwi z placem, celem ★ i pulami regionów ----------
// Szlak Prochowy: bomby i gwiazdy są wszędzie, więc cel „wysadź 2 bomby” zaliczałby się sam (w symulacji 100%). Zamiast niego: dwie linie naraz.
const goalOf = (run, plac) => { const g = PLACE[plac.id].goal; return szlak(run)?.powder && (g === 'bomba' || g === 'gwiazda') ? 'multi' : g; };
function pickPlac(run, reg, kind, floor) {
  const all = placesFor(reg, kind).filter((id) => floor > 1 || PLACE[id].lvl === 1);
  let pool = all.filter((id) => !run.placUsed?.includes(id));
  if (!pool.length) { run.placUsed = []; pool = all; }
  // elita: place „dla elit” trzy razy częściej; pierwsze piętra regionu 1: tylko łagodne
  const id = weighted(run, pool.map((k) => [k, kind === 'elite' && PLACE[k].lvl === 3 ? 3 : 1]));
  (run.placUsed ||= []).push(id);
  return makePlac(run, id);
}
function makePlac(run, id) {
  const pref = PLACE[id].col || COLORS, W = { r: 4, b: 3, g: 1.8, y: 1.6 };
  const c1 = weighted(run, pref.map((c) => [c, W[c]])), c2 = weighted(run, pref.filter((c) => c !== c1).map((c) => [c, W[c]]));
  const c3 = pick(run, COLORS.filter((c) => c !== c1 && c !== c2));
  return { id, s: ri(run, 0, symCount(id) - 1), c: [c1, c2, c3], ...(run.v21 && T21.pil && PLACE[id].pil ? { p: 1 } : {}) };
}
function pickElite20(run, reg) {
  run.eliteUsed ||= [];
  const own = POOLS20.elite[reg], all = [...ELITE_POOL_V10, ...POOLS20.elite.slice(1, reg + 1)];
  let pool = own && !run.eliteUsed.includes(own) ? [own] : all.filter((e) => !run.eliteUsed.includes(e));
  if (!pool.length) pool = all.filter((e) => e !== run.eliteUsed[run.eliteUsed.length - 1]);
  const e = pick(run, pool); run.eliteUsed.push(e);
  return e;
}
function genDoors20(run, floor) {
  const plan = ACT_V10[floor], reg = regionOf(floor), lf = floor - REGIONS[reg].from, used = new Set();
  run.foesUsed ||= [];
  const doors = plan.map((type) => {
    if (type === 'boss') return { type, enemy: REGIONS[reg].boss, plac: makePlac(run, bossPlace(REGIONS[reg].boss)) };
    if (type === 'vault') return { type, enemy: 'skarbnik', plac: pickPlac(run, reg, 'fight', floor) };
    if (type === 'event') return { type, event: pickEvent(run, reg) };
    if (type !== 'fight' && type !== 'elite') return { type };
    const elite = type === 'elite', late = reg === 0 && lf >= 4, chief = !elite && floor > 0 && run.szlak === 'lowiecki';
    const door = { type };
    if (elite) door.enemy = pickElite20(run, reg);
    else if (floor === 0) door.enemy = 'szczur';
    else if (reg >= 1 && lf === 0) door.enemy = REGION_FIRST[reg];
    else {
      const base = (reg ? POOLS20.region[reg] : late ? POOLS20.late : POOLS20.normal).filter((e) => !used.has(e));
      // najpierw wrogowie, których w tym biegu jeszcze nie było
      const fresh = base.filter((e) => !run.foesUsed.includes(e));
      door.enemy = pick(run, fresh.length ? fresh : base);
    }
    used.add(door.enemy); if (!elite) run.foesUsed.push(door.enemy);
    if (floor > 0 || !run.intro) { // samouczek ma własną planszę
      door.plac = pickPlac(run, reg, type, floor);
      door.goal = goalOf(run, door.plac);
      if (!elite) {
        if (reg === 0 && lf === 2) { if (rnd(run) < 0.5) door.trait = 'wsciekly'; }
        else if ((late || (reg >= 1 && lf >= 2)) && rnd(run) < 0.5) door.trait = pick(run, TRAITS20);
      }
    }
    if (chief) { door.type = 'elite'; door.chief = true; if (!door.trait) door.trait = pick(run, TRAITS20); return door; } // Szlak Łowiecki: zwykły wróg jako herszt
    if (!elite && plan.includes('elite')) door.rest = SAFE_HEAL;
    return door;
  });
  if (floor === SECRET_FLOOR) doors.push({ type: 'secret' });
  return doors;
}
function genDoors(run, floor) {
  if (run.v20) return genDoors20(run, floor);
  const plan = actPlan(run)[floor];
  const used = new Set();
  const reg = run.v10 ? regionOf(floor) : 0, lf = run.v10 ? floor - REGIONS[reg].from : floor;
  const doors = plan.map((type) => {
    if (type === 'fight' || type === 'elite') {
      const late = run.v8 && type === 'fight' && (run.v10 ? reg === 0 && lf >= 4 : floor >= 4);
      const base = run.v10 && reg >= 1 ? REGION_POOL[reg] : late ? LATE_POOL : NORMAL_POOL;
      let pool = (type === 'fight' ? base : ELITE_POOL).filter((e) => !used.has(e));
      if (run.v10 && type === 'elite') {
        // 1.0.2: ta sama elita nie wraca w biegu, dopóki są inne (gracz: „ta sama elita dwa razy w regionie”).
        run.eliteUsed ||= [];
        pool = ELITE_POOL_V10.filter((e) => !run.eliteUsed.includes(e));
        if (!pool.length) pool = ELITE_POOL_V10.filter((e) => e !== run.eliteUsed[run.eliteUsed.length - 1]);
        // 1.2: w Kuźniach i Koronie najpierw elita regionu (nowe zachowanie), potem stare, których jeszcze nie było.
        const own = REGION_ELITE[reg];
        if (own && !run.eliteUsed.includes(own)) pool = [own];
        else if (reg >= 2) { const all = [...ELITE_POOL_V10, ...REGION_ELITE.filter(Boolean)]; pool = all.filter((e) => !run.eliteUsed.includes(e)); if (!pool.length) pool = all.filter((e) => e !== run.eliteUsed[run.eliteUsed.length - 1]); }
      }
      // Pierwsze piętro: zawsze najłagodniejszy wróg (nauka); w Kryptach pierwsza walka to Upiór (lód).
      const enemy = floor === 0 ? 'szczur' : run.v10 && reg >= 1 && lf === 0 && type === 'fight' ? REGION_FIRST[reg] : pick(run, pool);
      used.add(enemy);
      if (run.v10 && type === 'elite') run.eliteUsed.push(enemy);
      const door = { type, enemy };
      if (run.v10) {
        if (late && rnd(run) < 0.5) door.trait = pick(run, LATE_TRAITS);
        else if (reg === 0 && lf === 2 && type === 'fight' && rnd(run) < 0.5) door.trait = 'wsciekly';
        else if (reg >= 1 && type === 'fight' && lf >= 3 && rnd(run) < 0.4) door.trait = pick(run, LATE_TRAITS);
        if (type === 'fight' && plan.includes('elite')) door.rest = SAFE_HEAL;
      } else if (run.v8 && floor > 0) {
        // Cechy wrogów: piętro 3 — łagodna (Wściekły) w co drugiej walce; piętro 5 — co druga walka, piętro 7 — zawsze.
        if (late && (floor >= 6 || rnd(run) < 0.5)) door.trait = pick(run, LATE_TRAITS);
        else if (floor === 2 && type === 'fight' && rnd(run) < 0.5) door.trait = 'wsciekly';
        if (!run.v9) door.challenge = pick(run, Object.keys(CHALLENGES));
        // 0.9: zwykła walka obok elity = bezpieczna droga z odpoczynkiem po walce
        else if (type === 'fight' && plan.includes('elite')) door.rest = SAFE_HEAL;
      } else if (run.v8 && !run.v9 && floor === 0 && !run.intro) {
        // Piętro 1 (poza pierwszą walką w życiu): łatwe wyzwanie od razu — cel od pierwszej minuty.
        door.challenge = pick(run, EASY_CHALLENGES);
      }
      return door;
    }
    if (type === 'boss') return { type, enemy: run.v10 ? REGIONS[reg].boss : 'murarz' };
    if (type === 'vault') return { type, enemy: 'skarbnik' };
    if (type === 'event') return { type, event: pickEvent(run, reg) };
    return { type };
  });
  if (run.v10 && floor === SECRET_FLOOR) doors.push({ type: 'secret' });
  return doors;
}

export function chooseDoor(run, i) {
  if (run.stage !== 'map') return false;
  const d = run.doors[i];
  if (!d) return false;
  if (d.type === 'secret') {
    if (!secretOpen(run)) return false;
    run.path.push({ floor: run.floor, i });
    // Ukryta Komnata: pewna moc albo ewolucja + runa, bez walki.
    const cards = [...powerCards(run, 2), ...genRunes(run, 1).map((id) => ({ k: 'rune', id }))];
    run.reward = { kind: 'secret', gold: 20, cards, picks: 1, pieces: [], runes: [], upgrade: null };
    run.gold += 20; run.stage = 'reward'; if (run.v21) run.secret = true;
    return true;
  }
  if (run.v10) run.path.push({ floor: run.floor, i });
  if (d.type === 'gap') { openGap(run, d); return true; }
  if (d.type === 'fight' || d.type === 'elite' || d.type === 'boss' || d.type === 'vault') startFight(run, d.enemy, d.type, d);
  else if (d.type === 'shop') openShop(run);
  else if (d.type === 'rest') run.stage = 'rest';
  else if (d.type === 'event') { run.event = { id: d.event }; (run.seenEvents ||= []).push(d.event); run.stage = 'event'; }
  return true;
}

function nextFloor(run) {
  run.floor++;
  run.reward = null; run.shop = null; run.fight = null; run.event = null;
  if (run.floor >= actPlan(run).length) { run.stage = 'won'; return; }
  makeDoors(run);
}

// ---------- walka ----------
function intentTime(run, intent) {
  const e = run.fight?.enemy, rage = run.v21 && e?.phase === 2 && ENEMIES[e.id].boss ? T21.rage[regionOf(run.floor)] || 0 : 0; // 2.1: późni bossowie po połowie życia działają szybciej
  return (rage ? Math.max(2, intent.t - rage) : intent.t) + (has(run, 'klepsydra') && (intent.k === 'atk' || intent.k === 'multi') ? 1 : 0);
}

// 1.4: punkt kontrolny walki — stan biegu sprzed każdej walki (1.x, poza wyzwaniem dnia).
export const canRetry = (run) => !!run.v10 && !run.daily && !!run.snap && (run.retryLeft ?? RETRIES) > 0;
export function retryFight(run) {
  if (run.stage !== 'retry' || !run.snap) return false;
  const left = (run.retryLeft ?? RETRIES) - 1, n = (run.retried || 0) + 1, [id, kind, door] = run.snapArgs, snap = JSON.parse(run.snap);
  const seen = Object.fromEntries(Object.keys(run).filter((k) => /^[a-z]+Seen$/.test(k)).map((k) => [k, run[k]])); // podpowiedzi już pokazane nie wracają
  for (const k of Object.keys(run)) delete run[k];
  Object.assign(run, snap, seen);
  run.retryLeft = left; run.retried = n;
  run.rng = (run.rng ^ 0x5bd1e995) >>> 0; // inna kolejność elementów niż za pierwszym razem
  startFight(run, id, kind, door);
  run.fight.retry = true;
  return true;
}
// Mnożniki oporu wroga: 2.2 ma własną tabelę, 2.1 swoją, starsze wersje żadnej.
const toughOf = (run) => (run.v23 ? T23 : run.v22 ? T22 : run.v21 ? T21 : null);
export function startFight(run, enemyId, kind = 'fight', door = null) {
  if (run.v10 && !run.daily) { run.snap = JSON.stringify({ ...run, fight: null, snap: null, snapArgs: null }); run.snapArgs = [enemyId, kind, door]; }
  const def = ENEMIES[enemyId];
  const scale = !run.v8 ? FLOOR_SCALE[run.floor] ?? 1
    : run.saw === false ? FLOOR_SCALE_V8[run.floor] ?? 1
      : kind === 'boss' ? byRegion(sawOf(run).boss, run) : door?.chief ? sawOf(run).fight[run.floor] * SZLAKI.lowiecki.foe.hp : (door?.gap && GAP_ELITE[run.floor]) || ((sawOf(run)[kind] || sawOf(run).fight)[run.floor] ?? 1);
  const km = kragMods(run.krag || 0), tk = door?.chief ? 'fight' : kind;
  const hp = def.vault ? def.hp : Math.round(def.hp * scale * ENEMY_HP * km.hp * (kind === 'fight' ? 1 : km.bossHp) * (run.v20 ? FOE20[enemyId] || 1 : 1) * (run.v23 ? FOE23[enemyId]?.hp ?? 1 : 1) * (toughOf(run)?.hp[tk]?.[regionOf(run.floor)] ?? 1) * (szlak(run)?.powder ? szlak(run).foe.hp : 1));
  const f = {
    kind, board: run.v20 && door?.plac ? placBoard(door.plac) : new Array(BOARD * BOARD).fill(null),
    draw: shuffle(run, run.bag.map((p) => p.uid)), discard: [],
    tray: new Array(TRAY).fill(null), hold: null,
    block: has(run, 'bastion') ? 6 + (run.v20 ? 4 * regionOf(run.floor) : 0) : 0, streak: 0, miss: 0, weak: null, broke: false, moc: Math.min(MOC_MAX, Math.max(run.v21 ? Math.min(STORM_KEEP, run.moc || 0) : run.moc || 0, run.mocStart || 0)),
    rerolls: 1 + (run.rzut || 0), moves: 0, firstClear: true, stuck: false, over: false,
    enemy: {
      id: enemyId, hp, maxHp: hp, block: 0, phase: 1, ii: 0,
      // piła: życie wg SAW, siła ataku nadal rośnie z piętrem — późne walki krótkie, ale groźne
      timer: 0, scale: (run.v8 && run.saw !== false ? (kind === 'boss' ? byRegion(sawOf(run).bossAtk, run) : sawOf(run).atk[run.floor]) ?? 1 : scale) * ENEMY_ATK * km.atk * (toughOf(run)?.atk[tk]?.[regionOf(run.floor)] ?? 1) * (run.v23 ? FOE23[enemyId]?.atk ?? 1 : 1) * (door?.chief ? SZLAKI.lowiecki.foe.atk : 1),
    },
  };
  f.enemy.timer = intentTime(run, def.intents[0]) + (run.relics?.includes('okowy') ? 1 : 0); // Okowy Zimy
  if (run.v10) f.reg = regionOf(run.floor);
  if (run.heraldMoc) { f.moc = MOC_MAX; run.heraldMoc = false; } // zdarzenie Herold: Burza gotowa
  if (f.reg === 3 && kind !== 'boss') f.wind = pickWind(run, f);
  if (door?.trait) { f.trait = door.trait; if (door.trait === 'pancerny') f.enemy.block = Math.round(hp * 0.25); }
  if (door?.challenge) f.ch = { id: door.challenge, prog: 0, done: false };
  if (run.v20) {
    if (door?.plac) f.plac = door.plac.id;
    if (door?.goal) f.ch = { id: door.goal, prog: 0, done: false, gold: GOAL_GOLD[regionOf(run.floor)] + (kind === 'elite' ? 8 : 0) };
    if (f.trait === 'bogaty') f.enemy.hp = f.enemy.maxHp = Math.round(hp * 1.25);
    if (f.trait === 'zwinny') { f.enemy.hp = f.enemy.maxHp = Math.round(hp * 0.85); f.enemy.timer = Math.max(1, f.enemy.timer - 1); }
    // zdarzenia: Tunel pod Murem (zawalony plac, bez odrzucania) i rada Starego mistrza
    if (run.nextFight?.zawal && kind !== 'boss' && kind !== 'vault') { f.board = placBoard(makePlac(run, 'zawal')); f.plac = 'zawal'; f.rerolls = 0; f.ch = null; }
    if (run.nextFight?.rada) { for (const p of run.powers) p.ch = powerCost(p); f.moc = Math.max(f.moc, 50); }
    if (run.nextFight && !(run.nextFight.zawal && (kind === 'boss' || kind === 'vault'))) run.nextFight = null;
  }
  if (door?.rest) f.rest = door.rest;
  if (door?.gap) f.gap = GAP.gold; // elita ze Szczeliny: dodatkowe złoto po walce
  if (door?.chief) f.chief = true; // Szlak Łowiecki: zwykły wróg w roli elity
  if (szlak(run)?.pil) addPillars(run, f, szlak(run).pil);
  const kap = kind === 'boss' ? kaprysOf(run) : null;
  if (kap) {
    f.kap = kap;
    if (kap === 'mur') f.enemy.block = Math.round(hp * 0.2);
    if (kap === 'gruz') for (const [x, y] of [[0, 0], [BOARD - 1, 0], [0, BOARD - 1], [BOARD - 1, BOARD - 1], [BOARD >> 1, BOARD >> 1]]) f.board[y * BOARD + x] ||= { c: 'x' };
    if (kap === 'reka') f.rerolls = 0;
    if (kap === 'moce') for (const p of run.powers) p.ch = 0; // Kamień Runiczny i Ryt Kowala ładują je mimo to
    if (kap === 'pospiech') { f.enemy.timer = Math.max(1, f.enemy.timer - 1); f.enemy.hp = f.enemy.maxHp = Math.round(hp * 0.9); }
  }
  if (run.relics?.includes('kamien')) for (const p of run.powers) p.ch = powerCost(p); // Kamień Runiczny
  if (ryt(run, 'kowal')) for (const p of run.powers) p.ch = Math.min(powerCost(p), p.ch + ryt(run, 'kowal'));
  if (ryt(run, 'tarcza')) f.block = Math.min(blockCap(run), f.block + 5 * ryt(run, 'tarcza'));
  f.hpStart = run.hp;
  run.fight = f;
  run.stage = 'fight';
  const lesson = run.intro && run.floor === 0;
  if (lesson) setupIntro(run);
  else if (!run.v23) { drawTray(run); chooseWeak(run); }
  f.affOff = run.floor === 0; if (rollAff(run)) f.enemy.scale *= AFF_ATK; // odporność zabiera część obrony gracza — wróg bije nieco słabiej
  if (run.v23 && !lesson) {
    if (OPEN23.kinds.includes(kind) && regionOf(run.floor) >= OPEN23.from) opening(run);
    else drawTray(run);
    chooseWeak(run);
  }
  return f;
}
// 2.3, od Krypt w dół: wróg zdążył już zrobić swoje, zanim zaczniesz, a jego pierwszy zapowiedziany zamiar to atak.
// Wcześniej walka kończyła się, zanim w ogóle uderzył (planista bez draśnięcia w 91% walk w Kuźniach, B-126).
export const ATTACKS = ['atk', 'multi', 'crush'];
const kindOf = (run) => run.fight.kind;
const SEEDS = { stoke: 1, frost: 1, eat: 1, temper: 1 }; // te zasady działają na pola gracza, więc pierwsze trzy leżą na planszy od razu
const NO_OPEN = ['gust', 'curse', 'drain']; // wiatr nie ma jeszcze czego przesuwać, a Głaz do worka i kradzież Burzy muszą być zapowiedziane: tylko atak przesuwa się na początek
const lineOf = (k, n) => [...Array(BOARD).keys()].map((j) => (k === 'row' ? idx(j, n) : idx(n, j)));
function opening(run) {
  const f = run.fight, e = f.enemy, list = enemyIntents(run), it = currentIntent(run), k = list.findIndex((q) => ATTACKS.includes(q.k));
  if (k <= 0 || it.k === 'rod') { drawTray(run); return; }
  const clean = f.board.map((c) => (c ? { ...c } : null)), late = e.timer - intentTime(run, list[0]); // Zwinny, Okowy Zimy: przesunięcie zegara zostaje
  if (SEEDS[it.k]) for (const i of shuffle(run, emptyCells(f.board)).slice(0, 3)) f.board[i] = { c: it.k === 'temper' && e.aff ? e.aff.guard : pick(run, COLORS) };
  if (it.k === 'cocoon') f.cocNext = it.v - 1; // kokon spada na pierwszą tackę
  else if (!NO_OPEN.includes(it.k)) doIntent(run, it, []);
  e.ii = it.k === 'mold' ? 1 : k; // Odlewnik: forma stoi, więc zaraz zalewa
  e.timer = Math.max(1, intentTime(run, list[e.ii]) + late - (kindOf(run) === 'fight' && regionOf(run.floor) >= OPEN23.hurry && intentTime(run, list[e.ii]) > 2 ? 1 : 0)); // w Kuźniach i Koronie pierwszy atak zwykłego wroga pada o ruch wcześniej
  if (!NO_OPEN.includes(it.k)) f.open = { k: it.k, v: it.v }; // tabliczka na wejściu mówi, co już zrobił (it jest już po skalowaniu, B-141)
  // Linia domknięta przez otwarcie wisiałaby pełna aż do pierwszego ruchu gracza: znika z niej jedno świeżo dołożone pole (B-129).
  for (let k = 0; k < BOARD; k++) for (const ids of [lineOf('row', k), lineOf('col', k)]) if (ids.every((i) => f.board[i]) && ids.some((i) => !f.board[i].perm)) { const add = ids.filter((i) => !clean[i]), c = (i) => f.board[i]; f.board[add.find((i) => !c(i).fuse && !c(i).spore && !c(i).seal && !c(i).heart) ?? add[0]] = null; }
  drawTray(run);
  if (noFit(run, [])) { f.board = clean; f.mold = null; delete f.open; for (let i = 0; i < TRAY; i++) if (f.tray[i]) { f.draw.unshift(f.tray[i].uid); f.tray[i] = null; } drawTray(run); } // walka nigdy nie zaczyna się od zatoru
}

// Pierwsza walka pierwszego biegu: dwa rzędy gruzu z luką 2×2 i kwadrat ognia na start.
// Pierwszy ruch gracza od razu czyści dwie linie (efekt „wow” w 5 sekund).
export const INTRO_GAP = { x: 3, y: BOARD - 2, w: 2, h: 2 };
function setupIntro(run) {
  const f = run.fight, g = INTRO_GAP;
  for (let y = g.y; y < g.y + g.h; y++) for (let x = 0; x < BOARD; x++) {
    if (x >= g.x && x < g.x + g.w) continue;
    f.board[y * BOARD + x] = { c: 'x' };
  }
  const sq = run.bag.find((p) => p.sh === 'O4');
  if (sq) { f.draw = f.draw.filter((u) => u !== sq.uid); f.tray[0] = { uid: sq.uid, rot: 0 }; }
  drawTray(run);
  f.guide = { ...g };
  f.weak = null;
  // Pierwsza walka w życiu: łagodniejszy wróg (nowy gracz nie może przegrać na starcie).
  f.enemy.hp = f.enemy.maxHp = Math.round(f.enemy.maxHp * 0.75);
  run.intro = false;
}

function phaseIntents(run) {
  const e = run.fight.enemy, d0 = ENEMIES[e.id], def = run.boss2 && d0.v2 ? d0.v2 : d0;
  return e.phase === 2 && def.phase2 ? def.phase2 : def.intents;
}
// 2.3: atak zapowiedziany przed zmianą fazy (carry) musi najpierw paść, dopiero potem idzie lista drugiej fazy.
export const enemyIntents = (run) => (run.fight.enemy.carry ? [run.fight.enemy.carry] : phaseIntents(run));
// Cała kolejka do okna wroga i numer tego, co zrobi teraz.
export function intentPlan(run) {
  const e = run.fight.enemy, list = phaseIntents(run);
  return e.carry ? { list: [e.carry, ...list], cur: 0 } : { list, cur: e.ii % list.length };
}
export function currentIntent(run) {
  const list = enemyIntents(run);
  const it = list[run.fight.enemy.ii % list.length];
  return { ...it, v: scaledValue(run, it) };
}
// Wartość zamiaru po skalowaniu (też dla listy zamiarów w oknie wroga).
export const hitCap = (run) => Math.ceil(run.maxHp * (run.v21 ? T21.cap[run.fight?.kind] ?? HIT_CAP : HIT_CAP));
export function scaledValue(run, it) {
  const v = rawValue(run, it); // 2.1: limit ciosu działa przed pancerzem, więc liczba przy zamiarze to naprawdę tyle, ile trzeba zatrzymać
  if (!run.v21 || !['atk', 'multi', 'crush', 'rod', 'fuse'].includes(it.k)) return v;
  return Math.min(v, Math.floor(hitCap(run) / (it.k === 'multi' ? it.n : 1))); // seria ciosów ma wspólny limit, inaczej 3×80% zabijałoby z pełnego życia
}
function rawValue(run, it) {
  const s = run.fight.enemy.scale;
  if (it.k === 'atk' || it.k === 'multi') return Math.round(it.v * s) + (run.fight.enraged ? 3 : 0); // Wściekły: +3 do ataków
  if (it.k === 'arm' || it.k === 'heal' || it.k === 'lock') return Math.round(it.v * s);
  if (it.k === 'rod' || it.k === 'fuse') return Math.round(it.v * s);
  if (it.k === 'fly') return run.fight.enemy.loot || 0;
  if (it.k === 'crush') return Math.round((it.base + it.per * sealCount(run.fight.board)) * s);
  if (it.k === 'drain') return Math.min(it.v, run.fight.moc);
  return it.v;
}
// Piorun Iglicy: ile uderzy przy danej Burzy (0 = Iglica tylko się zbroi). Tej samej liczby używa zapowiedź w interfejsie.
export const rodHit = (run, it, moc = run.fight.moc) => (moc >= 50 ? Math.round(it.v * Math.min(MOC_MAX, moc) / MOC_MAX * chill(run)) : 0);
export const rodArm = (it) => Math.round(it.v * 0.8);
export const sealCount = (board) => board.reduce((n, c) => n + (c && c.seal ? 1 : 0), 0);

function bagPiece(run, uid) { return run.bag.find((p) => p.uid === uid); }

function drawOne(run) {
  const f = run.fight;
  if (!f.draw.length) {
    if (!f.discard.length) return null;
    f.draw = shuffle(run, f.discard); f.discard = [];
  }
  const uid = f.draw.pop();
  return bagPiece(run, uid) ? { uid, rot: 0 } : drawOne(run);
}

function drawTray(run) {
  const f = run.fight;
  const fresh = f.tray.every((t) => !t);
  for (let i = 0; i < TRAY; i++) if (!f.tray[i]) f.tray[i] = drawOne(run);
  // Łaska losowania: nowa tacka, z której nic nie pasuje, wraca pod spód stosu, a gracz
  // dostaje kolejne elementy (do 4 prób). Zawał zostaje tylko przy naprawdę pełnej planszy.
  for (let k = 0; fresh && k < 4 && f.draw.length >= TRAY && !anyFits(run); k++) {
    f.draw.unshift(...f.tray.filter(Boolean).map((t) => t.uid));
    for (let i = 0; i < TRAY; i++) f.tray[i] = drawOne(run);
  }
  // Łagodne losowanie (0.7, wariant B): jeśli świeżej tacki nie da się ułożyć w całości nawet
  // idealnie, jedna wymiana na kolejne elementy. Tylko jedna — ryzyko i planowanie zostają.
  if (fresh && run.stuck2 && f.draw.length >= TRAY && anyFits(run) && traySolvable(f.board, f.tray.map((t) => t && bagPiece(run, t.uid))) === false) {
    const oldTray = f.tray.slice(), oldDraw = f.draw.slice(), oldDiscard = f.discard.slice();
    f.draw.unshift(...f.tray.filter(Boolean).map((t) => t.uid));
    for (let i = 0; i < TRAY; i++) f.tray[i] = drawOne(run);
    // Wymiana tylko wtedy, gdy nowa tacka jest naprawdę lepsza; inaczej zostaje stara.
    if (traySolvable(f.board, f.tray.map((t) => t && bagPiece(run, t.uid))) === false) { f.tray = oldTray; f.draw = oldDraw; f.discard = oldDiscard; }
    else f.gentle = (f.gentle || 0) + 1;
  }
  if (fresh && f.cocNext) { // Ćma, gdy na tacce nie było czego owinąć: kokon spada na następną
    const free = f.tray.map((t, i) => (t ? i : -1)).filter((i) => i >= 0);
    if (free.length > 1) f.tray[pick(run, free)].coc = f.cocNext + 1;
    f.cocNext = 0;
  }
  if (fresh) snapTray(run);
}

export function trayPiece(run, slot) {
  const f = run.fight;
  const t = slot === TRAY ? f.hold : f.tray[slot];
  return t ? { ...t, piece: bagPiece(run, t.uid) } : null;
}

// ---------- czy tackę da się ułożyć w całości? ----------
// Przeszukiwanie wszystkich kolejności, obrotów i pozycji z czyszczeniem pełnych linii.
// Budżet węzłów chroni telefon: wynik null = nie rozstrzygnięto (traktujemy jak „da się”).
function clearFull(b) {
  const rows = [], cols = [];
  for (let y = 0; y < BOARD; y++) { let f = true; for (let x = 0; x < BOARD; x++) if (!b[idx(x, y)]) { f = false; break; } if (f) rows.push(y); }
  for (let x = 0; x < BOARD; x++) { let f = true; for (let y = 0; y < BOARD; y++) if (!b[idx(x, y)]) { f = false; break; } if (f) cols.push(x); }
  for (const y of rows) for (let x = 0; x < BOARD; x++) b[idx(x, y)] = 0;
  for (const x of cols) for (let y = 0; y < BOARD; y++) b[idx(x, y)] = 0;
}
function rotsOf(piece) {
  const out = [], seen = new Set();
  for (let r = 0; r < 4; r++) {
    const cells = pieceCells(piece, r), key = cells.map((c) => c.x + ',' + c.y).sort().join('|');
    if (seen.has(key)) continue; seen.add(key); out.push({ cells, ...pieceSize(cells) });
  }
  return out;
}
function solveDfs(b, pieces, budget) {
  if (!pieces.length) return true;
  if (--budget.n < 0) return null;
  for (let k = 0; k < pieces.length; k++) {
    const rest = pieces.filter((_, j) => j !== k);
    for (const r of pieces[k]) for (let y = 0; y <= BOARD - r.h; y++) for (let x = 0; x <= BOARD - r.w; x++) {
      let ok = true; for (const c of r.cells) if (b[idx(x + c.x, y + c.y)]) { ok = false; break; }
      if (!ok) continue;
      const nb = b.slice(); for (const c of r.cells) nb[idx(x + c.x, y + c.y)] = 1;
      clearFull(nb);
      const res = solveDfs(nb, rest, budget);
      if (res !== false) return res;
    }
  }
  return false;
}
export function traySolvable(board, pieces, budget = 20000) {
  return solveDfs(board.map((c) => (c ? 1 : 0)), pieces.filter(Boolean).map(rotsOf), { n: budget });
}
function snapTray(run) {
  const f = run.fight;
  f.traySnap = { board: f.board.map((c) => (c ? 1 : 0)), uids: f.tray.filter(Boolean).map((t) => t.uid) };
  f.trayDebris = false;
}
// Dlaczego zator? 'enemy' – wróg dołożył coś w trakcie tej tacki; 'luck' – tej tacki nie dało się
// ułożyć nawet idealnie; 'choice' – dało się, ale kolejność/miejsca zamknęły planszę.
function stuckReason(run) {
  const f = run.fight;
  if (f.trayDebris) return 'enemy';
  const sn = f.traySnap;
  if (!sn) return 'luck';
  const r = solveDfs(sn.board.slice(), sn.uids.map((u) => bagPiece(run, u)).filter(Boolean).map(rotsOf), { n: 20000 });
  return r === false ? 'luck' : 'choice';
}

function anyFits(run) {
  const f = run.fight;
  const slots = [...f.tray, f.hold].filter((t) => t && !t.coc);
  return slots.some((t) => fitsAnywhere(f.board, bagPiece(run, t.uid)));
}
// Zator: nic nie pasuje. Kokony Ćmy pękają, zanim gra uzna zator (żaden element nie blokuje ruchu na stałe).
function noFit(run, events) {
  if (anyFits(run)) return false;
  return !(freeCocoons(run, events) && anyFits(run));
}
function freeCocoons(run, events) {
  const f = run.fight, slots = [];
  [...f.tray, f.hold].forEach((t, i) => { if (t?.coc) { delete t.coc; slots.push(i); } });
  if (slots.length) events?.push({ t: 'cocoonOff', slots });
  return slots.length > 0;
}

// Słaby punkt: każdy zamiar wroga zaznacza jedną linię. Wyczyszczenie jej przed akcją wroga
// przerywa zamiar i podwaja efekt czyszczenia. Wybieramy linię, którą da się realnie domknąć.
export const MISS_LIMIT = 2; // tyle ruchów bez czyszczenia przeżywa seria (Rozpęd: +1)
function lineFill(board, w) {
  let n = 0;
  for (let k = 0; k < BOARD; k++) if (board[w.k === 'row' ? idx(k, w.i) : idx(w.i, k)]) n++;
  return n;
}
// 2.1: czy jeden element z tacki domknie tę linię od razu? Taki słaby punkt to prezent, a nie plan.
function oneMoveFill(run, w) {
  const f = run.fight, miss = [];
  for (let k = 0; k < BOARD; k++) { const x = w.k === 'row' ? k : w.i, y = w.k === 'row' ? w.i : k; if (!f.board[idx(x, y)]) miss.push([x, y]); }
  if (!miss.length || miss.length > 5) return false;
  for (let s = 0; s <= TRAY; s++) {
    const t = trayPiece(run, s); if (!t || t.coc) continue;
    for (let r = 0; r < 4; r++) {
      const cs = pieceCells(t.piece, r); if (cs.length < miss.length) break;
      for (const a of cs) {
        const ox = miss[0][0] - a.x, oy = miss[0][1] - a.y; if (!canPlace(f.board, cs, ox, oy)) continue;
        if (miss.every(([x, y]) => cs.some((c) => c.x + ox === x && c.y + oy === y))) return true;
      }
    }
  }
  return false;
}
export function chooseWeak(run) {
  const f = run.fight;
  const list = enemyIntents(run);
  if (list[f.enemy.ii % list.length].fixed) { f.weak = null; return null; } // zamiar nie do przerwania
  const lines = [];
  const ck = list[f.enemy.ii % list.length].k, rowsOnly = ck === 'wave' || ck === 'rise', colsOnly = ck === 'lava';
  for (let i = 0; i < BOARD; i++) { if (!colsOnly && !isWallRow(f.board, i)) lines.push({ k: 'row', i }); if (!rowsOnly) lines.push({ k: 'col', i }); }
  const scored = lines.map((w) => {
    const n = lineFill(f.board, w);
    const same = f.weak && f.weak.k === w.k && f.weak.i === w.i;
    // najlepiej 3–6 pól zajętych: osiągalne, ale wymaga planu; pełnych linii nie ma
    const plan = run.v21 && T21.weak; // 2.1: słaby punkt nigdy nie leży na linii, którą domknie jeden element (chyba że wróg działa już za chwilę)
    const score = n >= BOARD ? -99 : -Math.abs(n - (plan ? 3.5 : 4.5)) + rnd(run) * (plan ? 1.6 : 2.5) - (same ? 3 : 0) - (plan && f.enemy.timer > 1 && oneMoveFill(run, w) ? 8 : 0);
    return { w, score };
  }).sort((a, b) => b.score - a.score);
  f.weak = scored[0].w;
  return f.weak;
}

// Policz, co da czyszczenie przy danej planszy. Nie zmienia stanu (używane też do podglądu).
// ---------- Runiczna Burza ----------
// Wybuchy ładują Moc. Pełna Moc: następne czyszczenie odpala Burzę — wybucha każda komórka
// na planszy w kolorach z wyczyszczonych linii, z tym samym mnożnikiem co cios.
export const MOC_MAX = 100;
export function mocGain(run, res) {
  let g = 22 * res.lines + 10 * (res.streak - 1) + (res.broke ? 25 : 0);
  if (has(run, 'iskra')) g += 35 * res.bombs.length;
  if (has(run, 'burzowiec')) g *= 1.5;
  if (ryt(run, 'nawalnica')) g *= 1 + 0.15 * ryt(run, 'nawalnica');
  if (run.cls === 'burzownik') g *= 2;
  if (szlak(run)?.moc) g *= szlak(run).moc;
  if (run.fight?.kap === 'cisza') g *= 0.6;
  return Math.round(g);
}
// 1.1.1: słabość i odporność na kolory (gracz: „daję byle jakie kolory i i tak wygrywam”; boty: ślepy na kolory
// wygrywał tak samo). Wróg przy każdym nowym zamiarze jest słaby na jeden kolor (każda jego komórka rani dodatkowo)
// i odporny na inny (komórki tego koloru nic nie dają). Tylko 1.0 (v10), od drugiej walki biegu; nie u Salamandry (ma własną skórę).
export const AFF_WEAK_BONUS = +(globalThis.process?.env?.AFF_W || 5);
const AFF_GUARD = +(globalThis.process?.env?.AFF_G ?? 0); // 0 = komórki odporności nic nie dają
const AFF_COLORS = ['r', 'b', 'g', 'y'];
const AFF_RW = +(globalThis.process?.env?.AFF_RW ?? 1);
const AFF_ATK = +(globalThis.process?.env?.AFF_A || 0.9);
export const AFF_EVERY = +(globalThis.process?.env?.AFF_E || 2); // co ile akcji wroga zmienia się para
export function tickAff(run) { const e = run.fight?.enemy; if (!e?.aff) return; e.affN = (e.affN || 0) + 1; if (e.affN >= AFF_EVERY) { e.affN = 0; rollAff(run); } }
export function rollAff(run) {
  const f = run.fight, e = f?.enemy; if (!e) return null;
  if (!run.v10 || run.aff === false || f.affOff || ENEMIES[e.id].intents.some((i) => i.k === 'resist')) { e.aff = null; return null; }
  const prev = e.aff;
  // Odporność na ogień rzadziej (ogień to główne obrażenia; inaczej walka staje): wagi r:1, reszta:2.
  const gw = AFF_COLORS.filter((c) => c !== prev?.guard).flatMap((c) => (c === 'r' ? [c] : [c, c]).slice(0, c === 'r' ? AFF_RW : 2));
  const guard = gw[Math.floor(rnd(run) * gw.length)], weak = shuffle(run, AFF_COLORS.filter((c) => c !== guard && c !== prev?.weak))[0];
  e.aff = { weak, guard };
  return e.aff;
}
// 1.2: rozżarzona runa (Żar) liczy się ×2 — cały jej efekt, z bonusem słabości (Kowal Żaru: ×3).
export const heatMult = (run) => (has(run, 'kowalzar') ? 3 : 2);
function cellValue(run, c, base, mult = 1, prism = false) {
  if (c.perm) return; // 1.2: stały Mur Pierwszego Murarza nic nie daje
  if (c.hot && mult === 1) {
    const t = { dmg: 0, block: 0, heal: 0, gold: 0 };
    cellValue(run, c, t, heatMult(run), prism);
    for (const k of ['dmg', 'block', 'heal', 'gold']) base[k] += t[k];
    for (const k of ['guarded', 'weakN']) if (t[k]) base[k] = (base[k] || 0) + t[k];
    base.hotN = (base.hotN || 0) + 1;
    return;
  }
  const t = { dmg: 0, block: 0, heal: 0, gold: 0 };
  if (c.seal) t.dmg += 6; // rozbita pieczęć bossa
  if (c.s === 'bomb') t.dmg += run.v23 ? BOMB23 * (has(run, 'saper') ? 2 : 1) : run.v20 ? (has(run, 'saper') ? BOMB_DMG * 3 : BOMB_DMG) : has(run, 'saper') ? 8 : 0; // 2.0: każda bomba rani
  if (c.spore) t.dmg += SPORE_DMG; // 2.0: pleśń w czyszczonej linii rani Pleśniaka
  const aff = run.fight?.enemy?.aff, rune = c.c !== 'x';
  if (prism && rune) { // Splot Pryzmat: każda runa wielobarwnej linii liczy się jak słabość
    cellValueRaw(run, c, t); t.dmg += AFF_WEAK_BONUS + 2 * ryt(run, 'barwa'); base.weakN = (base.weakN || 0) + 1;
  } else if (aff && c.c === aff.guard) {
    base.guarded = (base.guarded || 0) + 1;
    const gf = run.relics?.includes('skora') ? 0.5 : AFF_GUARD; // Hartowana Skóra: połowa efektu
    if (gf) { const g = { dmg: 0, block: 0, heal: 0, gold: 0 }; cellValueRaw(run, c, g); for (const k in g) t[k] += g[k] * gf; }
  } else {
    cellValueRaw(run, c, t);
    if (aff && c.c === aff.weak) { t.dmg += AFF_WEAK_BONUS + 2 * ryt(run, 'barwa'); base.weakN = (base.weakN || 0) + 1; }
  }
  for (const k in t) base[k] += t[k] * mult;
}
function cellValueRaw(run, c, base) {
  const lv = run.v8 && run.lv ? run.lv : { r: 0, b: 0, g: 0, y: 0 };
  const rs = run.fight?.enemy?.resist; // Salamandra: ogień ×½, lód rani
  const k = run.v23 ? FLAT23.cell : run.v20 ? 2 : 1; // 2.0: runy podstawowe dwa razy mocniejsze (pomiar: +1 na komórkę nic nie zmieniało); 2.3: jeszcze o połowę, bo wrogowie mają więcej życia
  const fire = (2 + (has(run, 'zar') ? k : 0) + lv.r) * (rs?.c === 'r' ? 0.5 : 1);
  if (c.c === 'r') base.dmg += fire;
  else if (c.c === 'b') { base.block += 2 + (has(run, 'mroz') ? Math.min(2, k) : 0) + lv.b; if (rs?.c === 'r') base.dmg += 2; }
  else if (c.c === 'g') { base.heal += 1 + (has(run, 'zywica') ? 1 : 0) + lv.g; if (run.v20 && splot(run, 'pochodnia')) base.dmg += fire; }
  else if (c.c === 'y') { base.gold += 1 + lv.y; base.dmg += lv.y; if (has(run, 'skapiec')) base.dmg += 2 * k; }
  else if (c.c === 'x' && !c.ghost && has(run, 'kamieniarz')) base.dmg += 2 * k;
  if (c.slag) base.dmg += SLAG_DMG; // 1.2: żużel w linii rani
}
// after = plansza po zwykłym czyszczeniu; res = wynik computeClear.
// 1.0.2: Burza i pancerz bez sufitu dawały „żmudnie → jeden cios” (gracz: boss 360 HP w 14 ruchów,
// pancerz 57; boty: Burza do 256% życia bossa, pancerz do 1617). W 1.0 (v10) mnożnik Burzy ×1,5
// zamiast ×2, pancerz do połowy maks. życia, boss nie spada poniżej progu fazy jednym ciosem.
export const BOSS_HIT_CAP = 1 / 3;
// Ile życia (część maksimum) może zabrać wrogowi jeden cios; 0 = bez limitu.
export const foeCap = (run) => { const f = run.fight; return !run.v10 || !f ? 0 : ENEMIES[f.enemy.id].boss ? BOSS_HIT_CAP : run.v21 && f.kind === 'elite' ? T21.eliteHit || 0 : 0; };
// 2.0: znów ×2 — walki są szybsze, a pomiar pokazał, że Burza ×1,5 z runami burzy była gorsza niż ich brak (kasowała planszę).
export const stormMult = (run, mult) => Math.max(2, mult) * (run.v10 && !run.v20 ? 1.5 : 2);
export const blockCap = (run) => (run.v10 ? Math.max(10, Math.round(run.maxHp * (run.cls === 'straznik' ? 0.75 : 0.5))) : Infinity);
// pancerz po ataku wroga: znika, Strażnikowi Lodu zostaje połowa
export const blockLeft = (run, block) => (splot(run, 'twierdza') ? block : run.cls === 'straznik' ? Math.floor(block / 2) : 0); // 2.0: Splot Twierdza — zostaje cały
function gainBlock(run, n) {
  const f = run.fight; if (!f || n <= 0) return 0;
  const before = f.block; f.block = Math.min(blockCap(run), f.block + n);
  return f.block - before;
}
export function burzaOf(run, after, res, board) {
  const colors = new Set(res.cells.map((i) => board[i].c).filter((c) => c !== 'x'));
  const cells = [];
  const all = splot(run, 'cyklon'); // 2.0: Oko cyklonu — wszystkie kolory
  if (all) for (const c of after) if (c && c.c !== 'x') colors.add(c.c);
  for (let i = 0; i < after.length; i++) if (after[i] && (colors.has(after[i].c) || after[i].seal)) cells.push(i);
  const base = { dmg: 0, block: 0, heal: 0, gold: 0 };
  for (const i of cells) cellValue(run, after[i], base);
  const m = stormMult(run, res.mult);
  let block = Math.round(base.block * m);
  if (has(run, 'piorunochron')) block += cells.length * 3;
  return { cells, colors: [...colors], dmg: Math.round(base.dmg * m), block, heal: Math.round(base.heal * m), gold: Math.round(base.gold * 2) };
}

export const LAYOUT = ['linie', 'seria', 'krzyż', 'jednolita']; // mnożniki z samego układania
export function computeClear(run, board, streak, firstClear, weak = null, fresh = null) { // fresh: pola właśnie położonego elementu (2.3)
  const rows = [], cols = [];
  for (let y = 0; y < BOARD; y++) {
    let full = true, perm = true; for (let x = 0; x < BOARD; x++) { const c = board[idx(x, y)]; if (!c) { full = false; break; } if (!c.perm) perm = false; }
    if (full && !perm) rows.push(y); // rząd samego Muru nie wybucha
  }
  for (let x = 0; x < BOARD; x++) {
    let full = true; for (let y = 0; y < BOARD; y++) if (!board[idx(x, y)]) { full = false; break; }
    if (full) cols.push(x);
  }
  const lines = rows.length + cols.length;
  if (!lines) return null;
  const set = new Set();
  for (const y of rows) for (let x = 0; x < BOARD; x++) set.add(idx(x, y));
  for (const x of cols) for (let y = 0; y < BOARD; y++) set.add(idx(x, y));
  for (const i of [...set]) if (board[i].perm) set.delete(i); // stały Mur zostaje
  // 2.0, Splot Róża wiatrów: krzyż wysadza też obie przekątne przez punkt przecięcia.
  const diag = [];
  if (rows.length && cols.length && splot(run, 'roza')) for (const y of rows) for (const x of cols) for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    for (let k = 1; x + dx * k >= 0 && x + dx * k < BOARD && y + dy * k >= 0 && y + dy * k < BOARD; k++) {
      const j = idx(x + dx * k, y + dy * k);
      if (board[j] && !board[j].perm && !set.has(j)) { set.add(j); diag.push(j); }
    }
  }
  // Bomby rozsadzają sąsiadów 3×3 (łańcuchowo).
  const queue = [...set].filter((i) => board[i].s === 'bomb');
  const bombs = [];
  while (queue.length) {
    const i = queue.pop(); bombs.push(i);
    const bx = i % BOARD, by = Math.floor(i / BOARD);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = bx + dx, y = by + dy;
      if (x < 0 || y < 0 || x >= BOARD || y >= BOARD) continue;
      const j = idx(x, y);
      if (board[j] && !board[j].perm && !set.has(j)) { set.add(j); if (board[j].s === 'bomb') queue.push(j); }
    }
  }
  // 2.0, Splot Rozbiórka: do 4 ostatnich pól znika razem z linią i plansza liczy się jako pusta.
  let sweep = [];
  if (splot(run, 'rozbiorka') && !(run.v22 && run.fight?.swept)) { const rest = []; for (let i = 0; i < board.length; i++) if (board[i] && !board[i].perm && !set.has(i)) rest.push(i); if (rest.length && rest.length <= 4) { sweep = rest; for (const i of rest) set.add(i); } }
  const base = { dmg: 0, block: 0, heal: 0, gold: 0 };
  let stars = 0, freshN = 0;
  const lineCells = [
    ...rows.map((y) => [...Array(BOARD)].map((_, x) => board[idx(x, y)])),
    ...cols.map((x) => [...Array(BOARD)].map((_, y) => board[idx(x, y)])),
  ];
  let monoLines = 0, mixLines = 0, mono = 0;
  const prism = new Set(), mozaika = run.v20 && has(run, 'mozaika'), pryzmat = splot(run, 'pryzmat');
  lineCells.forEach((lc0, li) => {
    const lc = lc0.filter((c) => !c.perm);
    if (lc.length && lc[0].c !== 'x' && lc.every((c) => c.c === lc[0].c)) monoLines++;
    if (mozaika && new Set(lc.filter((c) => c.c !== 'x').map((c) => c.c)).size >= 3) {
      mixLines++;
      if (pryzmat) for (let k = 0; k < BOARD; k++) prism.add(li < rows.length ? idx(k, rows[li]) : idx(cols[li - rows.length], k));
    }
  });
  const vals = run.v20 ? {} : null; // 2.0: wkład każdej komórki — licznik ciosu w UI
  for (const i of set) {
    const c = board[i], d0 = base.dmg, b0 = base.block, h0 = base.heal, g0 = base.gold;
    cellValue(run, c, base, 1, prism.has(i));
    if (fresh && run.v23 && fresh.includes(i)) { // 2.3: element, który domyka linię, działa podwójnie: czym zamknąć, to wybór między ciosem, pancerzem, leczeniem i złotem
      const g = { dmg: 0, block: 0, heal: 0, gold: 0 }; cellValue(run, c, g, 1, prism.has(i)); for (const k of ['dmg', 'block', 'heal', 'gold']) base[k] += g[k] * (FRESH - 1);
      if (g.dmg || g.block || g.heal || g.gold) freshN++;
    }
    if (vals) vals[i] = [base.dmg - d0, base.block - b0, base.heal - h0, base.gold - g0];
    if (c.s === 'star') stars++;
  }
  const fist = splot(run, 'piesc') ? Math.min(20, Math.floor(run.gold / 10)) : 0; // Splot Złota pięść
  base.dmg += fist;
  if (has(run, 'rezonans')) mono = monoLines;
  const newStreak = streak + 1;
  const step = has(run, 'gwiazda') ? 1 : 0.5;
  const parts = [], steps = []; // steps (2.0): te same mnożniki jako dane { t: etykieta, x: ×, r: runy, które to dały }
  let mult = 1, dmult = 1; // dmult: mnożnik pancerza i leczenia. Od 2.2 tylko z układu (linie, seria, krzyż, jednolita): poziom, runy i moce wzmacniają sam cios
  const times = (x, label, r = []) => { mult *= x; parts.push(`${label} ×${fmt(x)}`); const def = !run.v22 || LAYOUT.includes(label); if (def) dmult *= x; steps.push({ t: label, x, r, ...(run.v22 && def ? { def } : {}) }); };
  if (lines + mono > 1) times(lines + mono, 'linie', mono ? ['rezonans'] : []);
  const combo = 1 + step * (newStreak - 1);
  if (newStreak > 1) times(combo, 'seria', [...(step === 1 ? ['gwiazda'] : []), ...(run.fight?.miss && has(run, 'ped') ? ['ped'] : [])]);
  const cross = rows.length > 0 && cols.length > 0;
  if (run.v8 && cross) times(1.5, 'krzyż', diag.length ? ['krzyz', 'rezonans'] : []);
  if (run.v8 && monoLines) times(1.5, 'jednolita');
  if (mixLines) times(1.5, 'mozaika', ['mozaika']);
  if (has(run, 'krzyz') && cross) times(2, run.v8 ? 'Krzyżownica' : 'krzyż', ['krzyz']);
  if (has(run, 'pierwszy') && firstClear) times(3, 'pierwszy cios', ['pierwszy']);
  else if (run.fight?.again && splot(run, 'zasadzka')) times(2, 'zasadzka', ['klepsydra', 'pierwszy']);
  if (run.fight?.powerMult) times(run.fight.powerMult, 'Grom');
  const hm = levelMult(run);
  if (hm > 1) times(hm, `poziom ${run.hero}`);
  if (glass(run) > 1) times(glass(run), 'szklany szlak');
  const ro = ryt(run, 'ostrze');
  if (ro) times(Math.round((1 + 0.06 * ro) * 100) / 100, 'Ryt Ostrza');
  const broke = !!weak && (weak.k === 'row' ? rows.includes(weak.i) : cols.includes(weak.i));
  const wm = 2 + 0.5 * ryt(run, 'przelom') + (run.cls === 'lowczyni' ? 1 : 0);
  if (broke) times(wm, 'słaby punkt');
  else if (run.cls === 'lowczyni') times(0.9, 'Łowczyni');
  if (stars && run.v23) times(1 + STAR_X * stars, stars > 1 ? 'gwiazdy' : 'gwiazda'); // 2.3: gwiazda mnoży, więc jest tyle samo warta na 2. i na 22. piętrze
  else if (stars) { mult += stars; if (!run.v22) dmult += stars; parts.push(`gwiazdy +${stars}`); steps.push({ t: stars > 1 ? 'gwiazdy' : 'gwiazda', add: stars, r: [] }); }
  const after = board.slice();
  // Skuta lodem komórka przetrwa czyszczenie, więc plansza nie jest wtedy pusta (B-84: dawało to darmową Czystą planszę).
  for (const i of set) after[i] = run.v9 && board[i].ice ? board[i] : null;
  // Ruch-samouczek czyści całą planszę „za darmo”: nie liczy się jako Czysta plansza (inaczej zabija 1. wroga jednym ruchem).
  const empty = !run.fight?.introMove && after.every((c) => !c || c.pil); // filary (2.1) nie psują pustej planszy
  let dmg = Math.round(base.dmg * mult), block = Math.round(base.block * dmult);
  let heal = Math.round(base.heal * dmult);
  const gold = Math.round(base.gold * lines); // Hartowana Skóra daje połówki (B-86: ułamki złota)
  if (empty) {
    parts.push(run.v8 ? 'czysta plansza +20' : 'pusta plansza');
    if (run.v8) dmg += 20;
    const e = run.fight?.enemy, wipe = run.v20 && e ? Math.max(35, Math.round(e.maxHp * (ENEMIES[e.id].boss || ENEMIES[e.id].vault ? 0.1 : 0.25))) : 35;
    if (has(run, 'pustka')) { dmg += wipe; heal += 8; if (run.v20) parts.push(`Czysta karta +${wipe}`); }
    steps.push({ t: 'czysta plansza', flat: (run.v8 ? 20 : 0) + (has(run, 'pustka') ? wipe : 0), r: has(run, 'pustka') ? (sweep.length ? ['pustka', 'kamieniarz'] : ['pustka']) : [] });
  }
  if (run.fight?.enemy?.resist?.c === 'r' && (run.v23 ? [...set].some((i) => board[i].c === 'r') : set.size)) parts.push('ogień ×½'); // B-135: bez ognia w linii nie ma o czym mówić
  const aff = run.fight?.enemy?.aff;
  if (base.hotN) parts.push(`żar ×${heatMult(run)} (${base.hotN})`);
  if (aff && base.weakN) parts.push(`słabość: ${COLOR_NAME[aff.weak].toLowerCase()} +${base.weakN * (AFF_WEAK_BONUS + 2 * ryt(run, 'barwa'))}`);
  if (aff && base.guarded) parts.push(`odporność: ${COLOR_NAME[aff.guard].toLowerCase()}, ${base.guarded} ${run.relics?.includes('skora') ? 'z połową efektu' : 'bez efektu'}`);
  const tags = ['linia'];
  if (newStreak > 1) tags.push('seria');
  if (lines > 1) tags.push('multi');
  if (cross) tags.push('krzyz');
  if (monoLines) tags.push('jedno');
  if (broke) tags.push('slaby');
  if (empty) tags.push('pusta');
  if (bombs.length) tags.push('bomba');
  if (stars) tags.push('gwiazda');
  const out = { rows, cols, cells: [...set], bombs, lines, mult, parts, dmg, block, heal, gold, streak: newStreak, empty, broke, tags, monoLines, weakN: base.weakN || 0, guarded: base.guarded || 0, baseDmg: Math.round(base.dmg * 2) / 2, bonusDmg: dmg - Math.round(base.dmg * mult) };
  if (run.v22) out.dmult = dmult;
  if (run.v23) { out.freshN = freshN; if (base.guarded) out.guardC = run.fight.enemy.aff.guard; }
  if (run.v20) Object.assign(out, { steps, vals, fist, diag, sweep, mixLines, base: { dmg: base.dmg, block: base.block, heal: base.heal, gold: base.gold } });
  return out;
}
const fmt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ','));

// Podgląd dla interfejsu: co się stanie po położeniu elementu w (x, y).
export function previewPlace(run, slot, rot, x, y) {
  const f = run.fight; const t = trayPiece(run, slot);
  if (!t || t.coc) return null;
  const cells = pieceCells(t.piece, rot);
  if (!canPlace(f.board, cells, x, y)) return null;
  const board = f.board.slice();
  for (const c of cells) board[idx(x + c.x, y + c.y)] = { c: c.c, s: c.s };
  f.introMove = !!f.guide;
  const clear = computeClear(run, board, f.streak, f.firstClear, f.weak, cells.map((c) => idx(x + c.x, y + c.y)));
  delete f.introMove;
  if (clear && run.v23 && f.wind && clear.rows.includes(f.wind.row)) clear.gale = true;
  if (clear && f.moc >= MOC_MAX && !run.v21) {
    // Podgląd Burzy: które komórki wybuchną i ile to doda.
    const after = board.slice(); for (const i of clear.cells) after[i] = run.v20 && board[i].ice ? { ...board[i], ice: false } : null;
    const bz = burzaOf(run, after, clear, board);
    clear.storm = bz.cells; clear.stormDmg = bz.dmg; clear.dmg += bz.dmg; clear.block += bz.block; clear.heal += bz.heal; clear.gold += bz.gold;
  }
  // Splot Taran: podgląd pokazuje, które pola skruszy ten element (gruz bywa częścią szykowanej linii).
  let crush = null;
  if (cells.length >= 5 && has(run, 'kolos') && splot(run, 'taran')) {
    const left = board.slice(); for (const i of clear?.cells || []) left[i] = board[i].ice ? { ...board[i], ice: false } : null;
    crush = [...taranHits(left, cells.map((c) => idx(x + c.x, y + c.y)))];
  }
  return { cells, clear, crush };
}

// Co cios zrobi wrogowi: tarcza Serca, kamień Gargulca, pancerz, bramka fazy i limit strażnika. Nie zmienia stanu —
// tę samą funkcję wołają prawdziwy cios i podgląd w interfejsie, więc obie liczby zawsze się zgadzają.
function strike(run, e, amount, src) {
  const f = run.fight;
  if (f.heartOn && src !== 'heart') amount = Math.ceil(amount / 2); // Serce Lodu: tarcza
  let stone = 0; // 2.0 Gargulec: kamień tłumi ciosy, a pęknięta skorupa wzmacnia pierwszy po przebudzeniu
  if (e.stone > 0) { amount = Math.max(1, Math.round(amount * STONE_CUT)); stone = 1; }
  else if (e.crack && (src === 'clear' || src === 'burza')) { amount = Math.round(amount * STONE_CRACK); stone = 2; }
  const absorbed = Math.min(e.block, amount);
  let dmg = amount - absorbed, gate = 0;
  // 1.0.2: bramka fazy — boss w fazie 1 nie spadnie jednym ciosem poniżej połowy życia; nadmiar przepada.
  const d0 = ENEMIES[e.id];
  if (run.v10 && d0.boss && d0.phase2 && e.phase === 1) {
    const floor = Math.floor(e.maxHp / 2); // ≤ maxHp/2, żeby faza 2 zawsze się włączyła
    if (e.hp > floor && e.hp - dmg < floor) { gate = dmg - (e.hp - floor); dmg = e.hp - floor; }
  }
  // 1.0.2: strażnik traci jednym ciosem najwyżej ⅓ życia (Burza nadal najmocniejsza, ale nie kończy walki sama).
  const most = foeCap(run), cap = Math.ceil(e.maxHp * most); if (most && dmg > cap) { gate += dmg - cap; dmg = cap; } // 2.1: elita połowę
  return { amount, absorbed, dmg, gate, stone };
}
// Podgląd ciosu (z Burzą jako osobnym uderzeniem): ile życia straci wróg i czy padnie.
export function previewHit(run, clear) {
  const e = { ...run.fight.enemy }, out = { dmg: 0, absorbed: 0, gate: 0 }, storm = clear.stormDmg || 0;
  for (const [n, src] of [[clear.dmg - storm, 'clear'], [storm, 'burza']]) {
    if (n <= 0 || e.hp <= 0) continue;
    const s = strike(run, e, n, src);
    e.block -= s.absorbed; e.hp = Math.max(0, e.hp - s.dmg); if (s.stone === 2) e.crack = false;
    if (ENEMIES[e.id].phase2 && e.phase === 1 && e.hp <= e.maxHp / 2) e.phase = 2;
    out.dmg += s.dmg; out.absorbed += s.absorbed; out.gate += s.gate;
  }
  return { ...out, hp: e.hp, block: e.block, lethal: e.hp <= 0 };
}
function hitEnemy(run, amount0, events, src) {
  const f = run.fight, e = f.enemy;
  if (amount0 <= 0 || e.hp <= 0) return;
  const { amount, absorbed, dmg, gate, stone } = strike(run, e, amount0, src);
  if (stone === 2) e.crack = false;
  e.block -= absorbed;
  e.hp = Math.max(0, e.hp - dmg);
  run.stats.dmg += dmg;
  run.stats.bestHit = Math.max(run.stats.bestHit, amount);
  events.push({ t: 'enemyHit', amount: dmg, absorbed, src, hp: e.hp, block: e.block, shield: !!f.heartOn, gate, ...(stone ? { stone } : {}) });
  if (f.trait === 'wsciekly' && !f.enraged && e.hp > 0 && e.hp <= e.maxHp / 2) {
    f.enraged = true; events.push({ t: 'enrage', intent: currentIntent(run) });
  }
  const def = ENEMIES[e.id];
  if (def.phase2 && e.phase === 1 && e.hp > 0 && e.hp <= e.maxHp / 2) {
    // 2.3: atak, który strażnik już zapowiedział, nie przepada razem z pierwszą fazą (chyba że ten sam cios go przerwał).
    // Do 2.2 trafienie w połowę życia kasowało nawet cios za 61 i cała walka mijała bez jednego uderzenia (B-125).
    const list1 = run.v23 && !f.cut ? enemyIntents(run) : null, pend = list1 ? list1[e.ii % list1.length] : null, keep = pend && ATTACKS.includes(pend.k);
    e.phase = 2; e.ii = 0;
    if (!keep && run.v23 && !def.wall) e.ii = Math.max(0, enemyIntents(run).findIndex((q) => ATTACKS.includes(q.k))); // 2.3: ranny strażnik odpowiada ciosem (Pierwszy Murarz najpierw stawia Mur)
    if (keep) e.carry = pend; else { e.timer = intentTime(run, enemyIntents(run)[e.ii]); f.broke = false; }
    rollAff(run); if (!keep) chooseWeak(run);
    events.push({ t: 'phase', intent: currentIntent(run), timer: e.timer, weak: f.weak, boss: !!def.boss, ...(keep ? { kept: true } : {}) });
    if (def.heart) placeHeart(run, events);
  }
}

// ---------- Serce Lodu (1.0, Szronowiec faza 2) ----------
// Dopóki serce bije na planszy, boss przyjmuje połowę obrażeń. Serce to skuty gruz: dwa
// czyszczenia linii przez nie (lód + gruz) albo Młot. Rozbite: duży cios i ogłuszenie.
export const HEART_CD = 3, HEART_STUN = 2, HEART_HIT = 0.08;
export const heartAt = (board) => board.findIndex((c) => c && c.heart);
function placeHeart(run, events) {
  const f = run.fight;
  const mid = (i) => Math.abs((i % BOARD) - 3) + Math.abs(Math.floor(i / BOARD) - 3);
  let cand = emptyCells(f.board).filter((i) => mid(i) <= 3);
  if (!cand.length) cand = emptyCells(f.board);
  if (!cand.length) cand = f.board.map((c, i) => (c && c.c !== 'x' ? i : -1)).filter((i) => i >= 0);
  if (!cand.length) return;
  const i = pick(run, cand);
  f.board[i] = { c: 'x', heart: true, ice: true };
  f.heartOn = true; f.heartCd = 0; f.trayDebris = true;
  events.push({ t: 'heart', i });
}
function checkHeart(run, events) {
  const f = run.fight;
  if (!f?.heartOn || heartAt(f.board) >= 0) return;
  f.heartOn = false; f.heartCd = HEART_CD;
  run.stats.hearts = (run.stats.hearts || 0) + 1;
  const e = f.enemy, dmg = Math.round(e.maxHp * HEART_HIT);
  events.push({ t: 'heartBreak', dmg, stun: HEART_STUN });
  hitEnemy(run, dmg, events, 'heart');
  if (e.hp > 0) { e.timer += HEART_STUN; events.push({ t: 'timer', timer: e.timer }); }
}

function hurtPlayer(run, amount, events, opts = {}) {
  const f = run.fight;
  let blocked = 0;
  if (!opts.pierce) { blocked = Math.min(f.block, amount); f.block -= blocked; }
  let dmg = amount - blocked, capped = false;
  if (run.v10 && !opts.pierce && dmg > hitCap(run)) { dmg = hitCap(run); capped = true; } // 1.2.1: limit jednego ciosu
  if (run.v21) { (f.hits ||= []).push({ s: opts.src === 'atk' ? currentIntent(run).k : opts.src, v: Math.min(dmg, run.hp), d: dmg, b: blocked, m: f.moves }); if (blocked) count(run, 'blocked', blocked); } // dziennik ciosów (d = siła po pancerzu, v = życie naprawdę stracone): z niego ekran końca mówi, co zatrzymało bieg
  run.hp = Math.max(0, run.hp - dmg);
  if (run.v23) run.low = Math.min(run.low ?? 1, Math.round(1000 * run.hp / run.maxHp) / 1000); // najniższy poziom życia w walkach tej wyprawy (skok o dwa Kręgi, js/progress.js)
  events.push({ t: 'playerHit', amount: dmg, blocked, hp: run.hp, block: f.block, src: opts.src, capped });
  // 2.0: Ciernie oddają wszystko, co zatrzymał pancerz (Splot Kolce lodu: podwójnie)
  if (blocked > 0 && has(run, 'ciernie') && !opts.pierce) hitEnemy(run, run.v23 ? Math.max(FLAT23.thornMin, Math.round(blocked * (splot(run, 'kolce') ? 2 : 1) * FLAT23.thorn)) : run.v20 ? Math.max(4, Math.round(blocked * (splot(run, 'kolce') ? 2 : 1))) : 4, events, 'ciernie');
  if (run.hp <= 0) {
    if (has(run, 'feniks') && !run.feniksUsed) {
      run.feniksUsed = true; run.hp = Math.ceil(run.maxHp * (splot(run, 'drzewo') ? 0.6 : 0.3));
      events.push({ t: 'feniks', hp: run.hp });
    } else if (canRetry(run)) {
      // 1.4: Drugie podejście — walka przegrana, ale bieg trwa: retryFight wczyta stan sprzed walki
      f.over = true; run.stage = 'retry';
      events.push({ t: 'playerDead', retry: true });
    } else {
      f.over = true; run.stage = 'lost';
      recordFight(run, false);
      events.push({ t: 'playerDead' });
    }
  }
}

function healPlayer(run, amount) {
  const room = run.maxHp - run.hp;
  const healed = Math.min(room, amount);
  run.hp += healed;
  const over = amount - healed;
  if (over > 0 && has(run, 'zywica') && run.fight) gainBlock(run, over);
  return healed;
}

function emptyCells(board) {
  const out = []; for (let i = 0; i < board.length; i++) if (!board[i]) out.push(i);
  return out;
}

export function dominantColor(board) {
  const n = {}; for (const c of board) if (c && c.c !== 'x' && c.c) n[c.c] = (n[c.c] || 0) + 1;
  let best = null; for (const k of Object.keys(n)) if (!best || n[k] > n[best]) best = k;
  return best;
}
// ---------- 1.2: Żar (Kuźnie), Wicher (Korona), stały Mur (finał) ----------
const fixedRow = (board, y) => { for (let x = 0; x < BOARD; x++) if (board[idx(x, y)]?.perm) return true; return false; }; // Mur albo filar: wiatr nie ruszy takiego rzędu
export const isWallRow = (board, y) => { for (let x = 0; x < BOARD; x++) if (!board[idx(x, y)]?.perm) return false; return true; };
const runeCells = (board) => { const out = []; for (let i = 0; i < board.length; i++) { const c = board[i]; if (c && c.c !== 'x' && !c.ice && !c.hot && !c.heart) out.push(i); } return out; };
function heatCells(run, n, events, safe = false, by = '') {
  const f = run.fight, cells = shuffle(run, runeCells(f.board)).slice(0, n);
  for (const i of cells) { f.board[i].hot = HEAT_LIFE; if (safe) f.board[i].safe = true; }
  if (cells.length) { events.push({ t: 'heat', cells, safe, first: !run.heatSeen, burn: burnDmg(run), ...(run.v23 && by ? { by } : {}) }); run.heatSeen = true; }
  return cells;
}
// Przy każdej akcji wroga: gorące runy stygną o 1; przy 0 wypalają się w żużel i parzą (żar gracza z Tygla gaśnie bez kary).
export const chill = (run) => 1 - 0.25 * ryt(run, 'chlod'); // 1.3: Ryt Chłodu
export const burnDmg = (run) => Math.max(1, Math.round(Math.max(HEAT_BURN, Math.round(HEAT_BURN_K * (run.fight?.enemy?.scale || 1))) * chill(run))); // 1.2.1
function tickHeat(run, events) {
  const f = run.fight; let burnt = [], out = [];
  for (let i = 0; i < f.board.length; i++) {
    const c = f.board[i]; if (!c?.hot) continue;
    if (--c.hot > 0) continue;
    if (c.safe || splot(run, 'bialyzar')) { delete c.hot; delete c.safe; out.push(i); continue; }
    f.board[i] = { c: 'x', slag: true }; burnt.push(i);
  }
  if (out.length) events.push({ t: 'cool', cells: out });
  if (burnt.length) {
    f.trayDebris = true;
    events.push({ t: 'burn', cells: burnt });
    hurtPlayer(run, burnDmg(run) * burnt.length, events, { src: 'burn' });
  }
}
// Wicher: zapowiedziany rząd i kierunek (strzałka przy planszy). Najchętniej rząd z kilkoma runami.
function pickWind(run, f) {
  const rows = [];
  for (let y = 0; y < BOARD; y++) { if (fixedRow(f.board, y)) continue; const n = lineFill(f.board, { k: 'row', i: y }); rows.push({ y, s: (n >= 2 && n <= 6 ? 3 : n ? 1 : 0) + rnd(run) * 2.5 }); }
  rows.sort((a, b) => b.s - a.s);
  return rows.length ? { row: rows[0].y, dir: rnd(run) < 0.5 ? -1 : 1 } : null;
}
function shiftRow(run, y, dir, events, src) {
  const f = run.fight, ids = [...Array(BOARD)].map((_, x) => idx(x, y));
  if (!ids.some((q) => f.board[q]) || ids.some((q) => f.board[q]?.perm)) return false;
  const vals = ids.map((q) => f.board[q]);
  ids.forEach((q, j) => { f.board[q] = vals[(j - dir + BOARD) % BOARD]; });
  events.push({ t: 'wind', row: y, dir, src, board: f.board.map((c) => (c ? { ...c } : null)) });
  return true;
}
// Po przesunięciu wiatr może domknąć kolumnę: wybucha normalnie (bez słabego punktu — ten zostaje dla gracza).
function windClear(run, events, by = 'wind') {
  for (let k = 0; k < (run.v21 ? 3 : 1); k++) { // 2.1: rząd w całości skuty lodem pęka dwa razy pod rząd, zamiast wisieć pełny do następnego ruchu (B-100)
    const res = resolveClear(run, events, 'wind'); if (!res) return;
    events.push({ t: 'windClear', lines: res.lines, by }); if (run.fight.enemy.hp <= 0) return;
  }
}
// Skarbiec: Skarbnik ucieka. Złoto rośnie z zadanymi obrażeniami.
export const vaultGold = (dmg) => Math.min(90, 12 + Math.round(dmg / 5));
function vaultEnd(run, events) {
  const f = run.fight, e = f.enemy, dmg = e.maxHp - e.hp;
  f.over = true;
  events.push({ t: 'flee', dmg });
  recordFight(run, true); keepStorm(run);
  run.stats.fights++;
  const gold = vaultGold(dmg); run.gold += gold;
  run.reward = { kind: 'vault', dmgDealt: dmg, gold, up: 0, healed: 0, hpUp: 0, cards: cardsFor(run, f).slice(0, 2), picks: 1, best: f.best || null, pieces: [], runes: [], upgrade: null };
  run.stage = 'reward';
}
export function powerLocked(run, slot) { return run.fight?.lock?.slot === slot; }

function enemyAct(run, events) {
  const f = run.fight, e = f.enemy;
  const it = currentIntent(run);
  events.push({ t: 'intent', intent: it });
  if (f.lock) { f.lock = null; events.push({ t: 'unlock' }); } // Rygiel puszcza przy następnej akcji Odźwiernego
  if (f.board.some((c) => c?.hot)) { tickHeat(run, events); if (f.over) return; }
  doIntent(run, it, events);
  if (f.over || e.hp <= 0) return;
  afterIntent(run, it, events);
}
// Sam skutek zamiaru (bez cech, regionu i następnej zapowiedzi). Osobno, bo od 2.3 wróg w głębi zaczyna walkę od swojej zasady (opening).
function doIntent(run, it, events) {
  const f = run.fight, e = f.enemy;
  if (it.k === 'atk') { hurtPlayer(run, it.v, events, { src: 'atk' }); f.block = blockLeft(run, f.block); }
  else if (it.k === 'multi') {
    for (let i = 0; i < it.n && !f.over && e.hp > 0; i++) hurtPlayer(run, it.v, events, { src: 'atk' });
    f.block = blockLeft(run, f.block);
  } else if (it.k === 'arm') { e.block += it.v; events.push({ t: 'enemyArm', block: e.block, amount: it.v }); }
  else if (it.k === 'heal') {
    const before = e.hp; e.hp = Math.min(e.maxHp, e.hp + it.v);
    events.push({ t: 'enemyHeal', amount: e.hp - before, hp: e.hp });
  } else if (it.k === 'gruz') {
    const empty = shuffle(run, emptyCells(f.board)).slice(0, it.v);
    for (const i of empty) f.board[i] = { c: 'x' };
    f.trayDebris = true;
    events.push({ t: 'gruz', cells: empty });
  } else if (it.k === 'wall') {
    let row = -1;
    for (let y = BOARD - 1; y >= 0; y--) {
      let n = 0; for (let x = 0; x < BOARD; x++) if (!f.board[idx(x, y)]) n++;
      if (n >= 2) { row = y; break; }
    }
    if (row >= 0) {
      const empties = []; for (let x = 0; x < BOARD; x++) if (!f.board[idx(x, row)]) empties.push(idx(x, row));
      const gap = pick(run, empties);
      const filled = empties.filter((i) => i !== gap);
      for (const i of filled) f.board[i] = { c: 'x' };
      f.trayDebris = true; events.push({ t: 'gruz', cells: filled, wall: row, gap });
    }
  } else if (it.k === 'seal') {
    const empty = shuffle(run, emptyCells(f.board)).slice(0, it.v);
    for (const i of empty) f.board[i] = { c: 'x', seal: true };
    f.trayDebris = true; events.push({ t: 'gruz', cells: empty, seal: true });
  } else if (it.k === 'crush') {
    const n = sealCount(f.board);
    hurtPlayer(run, it.v, events, { src: 'atk' }); f.block = blockLeft(run, f.block);
    // Zawalenie zużywa pieczęcie: zostaje zwykły gruz.
    for (const c of f.board) if (c && c.seal) delete c.seal;
    events.push({ t: 'crush', seals: n });
  } else if (it.k === 'eat') {
    // Pożarcie: v run koloru, którego na planszy jest najwięcej, zmienia się w gruz; +2 pancerza wroga za każdą.
    const col = dominantColor(f.board);
    const cand = col ? f.board.map((c, i) => (c && c.c === col && !c.heart ? i : -1)).filter((i) => i >= 0) : [];
    const cells = shuffle(run, cand).slice(0, it.v);
    for (const i of cells) f.board[i] = { c: 'x' };
    const arm = cells.length * 2; e.block += arm;
    if (cells.length) { f.trayDebris = true; events.push({ t: 'gruz', cells, eat: col }); }
    events.push({ t: 'enemyArm', block: e.block, amount: arm, eat: col, n: cells.length });
  } else if (it.k === 'resist') {
    e.resist = { c: it.c, left: it.v };
    events.push({ t: 'resist', c: it.c, left: it.v });
  } else if (it.k === 'drain') {
    const n = Math.min(f.moc, it.v);
    f.moc -= n; run.moc = f.moc;
    const arm = Math.round(n / 2); e.block += arm;
    events.push({ t: 'drain', amount: n, moc: f.moc, block: e.block, arm });
    events.push({ t: 'moc', v: f.moc });
  } else if (it.k === 'frost') {
    // Zamieć (Szronowiec): skuwa runy lodem.
    const cand = [];
    for (let i = 0; i < f.board.length; i++) { const c = f.board[i]; if (c && c.c !== 'x' && !c.ice) cand.push(i); }
    const cells = shuffle(run, cand).slice(0, it.v);
    for (const i of cells) f.board[i].ice = true;
    events.push({ t: 'freeze', cells, first: !run.iceSeen, frost: true }); run.iceSeen = true;
  } else if (it.k === 'wave') {
    // Lodowa Fala: zamraża cały rząd słabego punktu (zostaje jedna luka). Przerwij ją czyszcząc ten rząd.
    let row = f.weak?.k === 'row' ? f.weak.i : -1;
    if (row < 0) {
      let best = -1;
      for (let y = 0; y < BOARD; y++) { const n = lineFill(f.board, { k: 'row', i: y }); if (n < BOARD && n > best) { best = n; row = y; } }
    }
    if (row >= 0) {
      const ids = [...Array(BOARD)].map((_, x) => idx(x, row));
      const empties = ids.filter((i) => !f.board[i]);
      const gap = empties.length ? pick(run, empties) : -1;
      const filled = empties.filter((i) => i !== gap);
      for (const i of filled) f.board[i] = { c: 'x', ice: true };
      const iced = ids.filter((i) => f.board[i] && !filled.includes(i) && !f.board[i].ice && !f.board[i].perm);
      for (const i of iced) f.board[i].ice = true;
      f.trayDebris = true;
      events.push({ t: 'wave', row, cells: filled, iced, gap });
    }
  } else if (it.k === 'stoke') {
    heatCells(run, it.v, events);
  } else if (it.k === 'mold') {
    // Forma: 3 puste pola w jednej linii, kolor = słabość wroga (bez słabości: losowy).
    const lines = [];
    for (let i = 0; i < BOARD; i++) for (const k of ['row', 'col']) {
      const ids = [...Array(BOARD)].map((_, j) => (k === 'row' ? idx(j, i) : idx(i, j))).filter((q) => !f.board[q]);
      if (ids.length >= MOLD_N) lines.push(ids);
    }
    if (lines.length) {
      const ids = pick(run, lines), s = ri(run, 0, ids.length - MOLD_N);
      f.mold = { cells: ids.slice(s, s + MOLD_N), c: e.aff?.weak || pick(run, COLORS) };
      events.push({ t: 'mold', ...f.mold });
    }
  } else if (it.k === 'pour') {
    if (f.mold) {
      const m = f.mold, slag = [], hit = [];
      for (const i of m.cells) { const c = f.board[i]; if (!c) { f.board[i] = { c: 'x', slag: true, hot: HEAT_LIFE }; slag.push(i); } else if (c.c === m.c) hit.push(i); }
      f.mold = null;
      if (slag.length) f.trayDebris = true;
      events.push({ t: 'pour', slag, hit, c: m.c });
      if (hit.length) hitEnemy(run, it.v * hit.length, events, 'mold');
    }
  } else if (it.k === 'temper') {
    const col = e.aff?.guard || dominantColor(f.board);
    const n = col ? f.board.filter((c) => c && c.c === col && !c.perm).length : 0;
    const arm = it.v * n;
    if (arm) e.block += arm;
    events.push({ t: 'enemyArm', block: e.block, amount: arm, temper: col, n });
  } else if (it.k === 'lava') {
    // Wylew: kolumna słabego punktu od dołu zalewa się gorącym żużlem (do v pól).
    const x = f.weak?.k === 'col' ? f.weak.i : ri(run, 0, BOARD - 1), cells = [];
    for (let y = BOARD - 1; y >= 0 && cells.length < it.v; y--) { const q = idx(x, y); if (!f.board[q]) { f.board[q] = { c: 'x', slag: true, hot: HEAT_LIFE }; cells.push(q); } }
    if (cells.length) f.trayDebris = true;
    events.push({ t: 'lava', col: x, cells });
  } else if (it.k === 'flee') {
    vaultEnd(run, events); return;
  } else if (it.k === 'gust') {
    // Poryw: przesuwa od razu v rzędów (najpierw zapowiedziany rząd Wichru, jeśli jest).
    const rows = shuffle(run, [...Array(BOARD).keys()].filter((y) => !fixedRow(f.board, y) && lineFill(f.board, { k: 'row', i: y }) > 0));
    if (f.wind) rows.unshift(...rows.splice(rows.indexOf(f.wind.row), rows.includes(f.wind.row) ? 1 : 0));
    for (const y of rows.slice(0, it.v)) shiftRow(run, y, f.wind?.row === y ? f.wind.dir : (rnd(run) < 0.5 ? -1 : 1), events, 'gust');
    windClear(run, events);
    if (f.over || e.hp <= 0) return;
  } else if (it.k === 'lock') {
    // Rygiel: najbardziej naładowana moc zablokowana do następnej akcji Odźwiernego.
    const slots = (run.powers || []).map((p, s) => ({ s, ch: p.ch / powerCost(p) })).sort((a, b) => b.ch - a.ch);
    if (slots.length) { f.lock = { slot: slots[0].s }; events.push({ t: 'lock', slot: slots[0].s, id: run.powers[slots[0].s].id }); }
    const arm = slots.length ? it.v : it.v * 2; e.block += arm;
    events.push({ t: 'enemyArm', block: e.block, amount: arm });
  } else if (it.k === 'rod') {
    // Piorunochron: trzymana Burza (Moc ≥ 50) ściąga piorun na gracza; inaczej Iglica się zbroi.
    if (f.moc >= 50) {
      const lost = f.moc; f.moc = 0; run.moc = 0;
      events.push({ t: 'rod', hit: true, moc: lost });
      events.push({ t: 'moc', v: 0 });
      hurtPlayer(run, rodHit(run, it, lost), events, { src: 'atk' }); f.block = blockLeft(run, f.block); // 1.2.1: im więcej Mocy, tym mocniej
    } else {
      const arm = rodArm(it); e.block += arm;
      events.push({ t: 'rod', hit: false });
      events.push({ t: 'enemyArm', block: e.block, amount: arm });
    }
  } else if (it.k === 'rise') {
    // Ostatni Mur: kolejny rząd od góry zamienia się w stały Mur (runy w nim przepadają).
    const y = f.wallRows || 0;
    if (y < WALL_MAX) {
      const ids = [...Array(BOARD)].map((_, x) => idx(x, y));
      if (f.mold) f.mold = null;
      for (const q of ids) if (!f.board[q]?.pil) f.board[q] = { c: 'x', perm: true }; // filar (Szlak Kamienny) zostaje w Murze i zostaje po Wyłomie
      f.wallRows = y + 1; f.trayDebris = true;
      events.push({ t: 'rise', row: y, rows: f.wallRows });
    }
  } else if (it.k === 'curse') {
    const p = makePiece(run, 'I3', 'x');
    p.curse = true;
    run.bag.push(p);
    f.draw.splice(ri(run, 0, f.draw.length), 0, p.uid);
    f.trayDebris = true; events.push({ t: 'curse', uid: p.uid });
  } else if (ACT20[it.k]) ACT20[it.k](run, it, events);
}
function afterIntent(run, it, events) {
  const f = run.fight, e = f.enemy;
  // Cechy (0.8): działają po każdej akcji wroga.
  if (f.trait === 'pancerny') { e.block += 4; events.push({ t: 'enemyArm', block: e.block, amount: 4 }); }
  if (f.trait === 'gruzowy') {
    const empty = shuffle(run, emptyCells(f.board)).slice(0, 2);
    for (const i of empty) f.board[i] = { c: 'x' };
    if (empty.length) { f.trayDebris = true; events.push({ t: 'gruz', cells: empty }); }
  }
  if (run.v20) {
    if (e.id === 'plesniak') growSpores(run, events);
    windClear(run, events, it.k === 'mirror' ? 'mirror' : 'enemy');
    if (f.over || e.hp <= 0) return;
  }
  // 1.2 Żar: w Kuźniach po każdej akcji zwykłego wroga, elity i Skarbnika jedna runa się rozżarza.
  if (f.reg === 2 && f.kind !== 'boss') heatCells(run, 1, events);
  // 1.2 Wicher: w Koronie zapowiedziany rząd przesuwa się o 1 pole.
  if (f.reg === 3 && f.kind !== 'boss' && f.wind) {
    if (shiftRow(run, f.wind.row, f.wind.dir, events, 'wind')) windClear(run, events);
    if (f.over || e.hp <= 0) return;
    f.wind = pickWind(run, f);
  }
  // Serce Lodu odrasta po kilku akcjach bossa.
  if (ENEMIES[e.id].heart && e.phase === 2 && !f.heartOn && --f.heartCd <= 0) placeHeart(run, events);
  // Lód (0.9, Krypty i wyżej; 1.0: cały region Krypt, poza bossem, który ma własną Zamieć).
  if (run.v9 && (run.v10 ? regionOf(run.floor) === 1 && f.kind !== 'boss' : run.floor >= ICE_FROM_FLOOR)) {
    const cand = [];
    for (let i = 0; i < f.board.length; i++) { const c = f.board[i]; if (c && c.c !== 'x' && !c.ice) cand.push(i); }
    const cells = shuffle(run, cand).slice(0, ICE_PER_ACT);
    for (const i of cells) f.board[i].ice = true;
    if (cells.length) { events.push({ t: 'freeze', cells, first: !run.iceSeen }); run.iceSeen = true; }
  }
  if (run.v20) { windClear(run, events, 'enemy'); if (f.over || e.hp <= 0) return; } // Serce Lodu też może domknąć linię
  nextIntentOf(run);
  chooseWeak(run); tickAff(run);
  if (run.v20) { f.handUsed = false; if (run.v22) f.swept = false; if (splot(run, 'zasadzka')) f.again = true; }
  events.push({ t: 'nextIntent', intent: currentIntent(run), timer: e.timer, weak: run.fight.weak, aff: e.aff, wind: f.wind || null });
}

// Przejście do następnego zamiaru z listy. Atak przeniesiony z pierwszej fazy (2.3) pada raz, a potem lista drugiej fazy idzie od początku.
function nextIntentOf(run) {
  const e = run.fight.enemy;
  if (e.carry) { delete e.carry; e.ii = 0; } else e.ii = (e.ii + 1) % enemyIntents(run).length;
  e.timer = intentTime(run, enemyIntents(run)[e.ii]);
}

// ---------- 2.0: zamiary nowych wrogów ----------
const ACT20 = {
  // Sroka: bierze złoto. Pusta sakiewka = dziobie.
  steal(run, it, events) {
    const f = run.fight, e = f.enemy, n = Math.min(run.gold, it.v);
    if (!n) { hurtPlayer(run, Math.round(4 * e.scale), events, { src: 'atk' }); f.block = blockLeft(run, f.block); return; }
    run.gold -= n; e.loot = (e.loot || 0) + n;
    events.push({ t: 'steal', amount: n, loot: e.loot, gold: run.gold });
  },
  // Sroka odlatuje: walka się kończy, karta zostaje, ale złoto (łup i nagroda) przepada.
  fly(run, it, events) {
    const f = run.fight;
    f.over = true; f.fled = true;
    events.push({ t: 'fly', loot: f.enemy.loot || 0 });
    winFight(run);
  },
  spore(run, it, events) {
    const f = run.fight, cells = shuffle(run, emptyCells(f.board)).slice(0, it.v);
    for (const i of cells) f.board[i] = { c: 'x', spore: true };
    if (cells.length) { f.trayDebris = true; events.push({ t: 'spore', cells }); }
  },
  cocoon(run, it, events) {
    const f = run.fight, free = f.tray.map((t, i) => (t && !t.coc ? i : -1)).filter((i) => i >= 0);
    if (free.length > 1) { const slot = pick(run, free); f.tray[slot].coc = it.v; events.push({ t: 'cocoon', slot, n: it.v }); }
    else { f.cocNext = it.v; events.push({ t: 'cocoon', slot: -1, n: it.v }); }
  },
  mirror(run, it, events) {
    const f = run.fight, e = f.enemy, cells = f.last ? mirrorCells(run) : shuffle(run, emptyCells(f.board)).slice(0, 2);
    if (!cells.length) {
      const dmg = Math.round(e.maxHp * MIRROR_CRACK);
      events.push({ t: 'mirrorCrack', dmg }); hitEnemy(run, dmg, events, 'crack');
      return;
    }
    for (const i of cells) f.board[i] = { c: 'x' };
    f.trayDebris = true; events.push({ t: 'mirror', cells });
  },
  // Ładunek ląduje tam, gdzie da się go domknąć: im pełniejsza linia, tym chętniej.
  fuse(run, it, events) {
    const f = run.fight, empty = emptyCells(f.board); if (!empty.length) return;
    const i = weighted(run, empty.map((q) => {
      const n = Math.max(lineFill(f.board, { k: 'row', i: Math.floor(q / BOARD) }), lineFill(f.board, { k: 'col', i: q % BOARD }));
      return [q, n >= BOARD - 1 ? 1 : 1 + n * n];
    }));
    f.board[i] = { c: 'x', fuse: FUSE_TURNS, fd: it.v }; f.trayDebris = true;
    events.push({ t: 'fuse', i, left: FUSE_TURNS, dmg: it.v });
  },
  stone(run, it, events) {
    const e = run.fight.enemy; e.stone = it.v; e.crack = false;
    events.push({ t: 'stone', left: e.stone });
  },
};
// Zwierciadło: odbicie lewo–prawo ostatnio położonego elementu. Zwraca pola, na które spadnie gruz (puste = lustro pęknie).
export function mirrorCells(run) {
  const f = run.fight;
  return (f?.last || []).map((i) => Math.floor(i / BOARD) * BOARD + (BOARD - 1 - (i % BOARD))).filter((i) => !f.board[i]);
}
function growSpores(run, events) {
  const f = run.fight, all = f.board.map((c, i) => (c?.spore ? i : -1)).filter((i) => i >= 0);
  const room = Math.min(SPORE_SPREAD, SPORE_LIMIT - all.length); if (!all.length || room <= 0) return;
  const near = new Set();
  for (const i of all) {
    const x = i % BOARD, y = Math.floor(i / BOARD);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < BOARD && ny < BOARD && !f.board[idx(nx, ny)]) near.add(idx(nx, ny)); }
  }
  const cells = shuffle(run, [...near]).slice(0, room);
  for (const i of cells) f.board[i] = { c: 'x', spore: true };
  if (cells.length) { f.trayDebris = true; events.push({ t: 'spore', cells, grow: true }); }
}
// Ładunek usunięty przez gracza (linią, mocą albo Taranem) wybucha wrogowi.
function defuse(run, cells, events) {
  const n = cells.filter((c) => c.fuse).length, e = run.fight.enemy; if (!n || e.hp <= 0) return;
  const dmg = Math.round(e.maxHp * FUSE_HIT) * n;
  events.push({ t: 'fuseBack', cells: cells.filter((c) => c.fuse).map((c) => c.i), dmg });
  hitEnemy(run, dmg, events, 'fuse');
}
// Co ruch gracza: kokony i kamień słabną, lonty się palą. Linia domknięta przez wroga (gruz, pleśń, serce) wybucha
// dla gracza od razu — nie wisi pełna do następnego ruchu.
function tick20(run, events) {
  const f = run.fight, e = f.enemy, slots = [];
  windClear(run, events, 'enemy'); if (f.over || e.hp <= 0) return;
  [...f.tray, f.hold].forEach((t, i) => { if (t?.coc && --t.coc <= 0) { delete t.coc; slots.push(i); } });
  if (slots.length) events.push({ t: 'cocoonOff', slots });
  if (e.stone > 0) { e.stone--; if (!e.stone) e.crack = true; events.push({ t: 'stone', left: e.stone, crack: !!e.crack }); }
  for (let i = 0; i < f.board.length && !f.over; i++) {
    const c = f.board[i]; if (!c?.fuse) continue;
    if (--c.fuse > 0) { events.push({ t: 'fuseTick', i, left: c.fuse }); continue; }
    const bx = i % BOARD, by = Math.floor(i / BOARD), cells = [];
    for (let y = Math.max(0, by - 1); y <= Math.min(BOARD - 1, by + 1); y++) for (let x = Math.max(0, bx - 1); x <= Math.min(BOARD - 1, bx + 1); x++) {
      const q = idx(x, y); if (f.board[q] && !f.board[q].perm && !f.board[q].heart) cells.push(q);
    }
    const snapshot = cells.map((q) => ({ i: q, ...f.board[q] }));
    for (const q of cells) f.board[q] = null;
    events.push({ t: 'fuseBoom', i, snapshot, dmg: c.fd });
    hurtPlayer(run, c.fd, events, { src: 'fuse' });
  }
}

// Upływ jednego ruchu: wróg odlicza, ewentualnie działa; potem sprawdzamy zator.
function tick(run, events) {
  const f = run.fight;
  if (f.over) return;
  f.moves++; run.stats.moves++;
  const e0 = f.enemy;
  if (run.v20) { tick20(run, events); if (f.over || checkEnd(run, events)) return; }
  if (e0.resist && --e0.resist.left <= 0) { e0.resist = null; events.push({ t: 'resist', c: null, left: 0 }); }
  else if (e0.resist) events.push({ t: 'resist', c: e0.resist.c, left: e0.resist.left });
  const newPhase = run.v23 && f.enemy.timer <= 2 && events.some((e) => e.t === 'phase' && !e.kept); // 2.3: na nowy zamiar po zmianie fazy zostają co najmniej 2 ruchy (B-140)
  if (f.broke || newPhase) { f.broke = false; events.push({ t: 'timer', timer: f.enemy.timer }); }
  else {
    f.enemy.timer--;
    if (f.enemy.timer <= 0) enemyAct(run, events);
    else events.push({ t: 'timer', timer: f.enemy.timer });
  }
  checkEnd(run, events);
  if (f.over) return;
  if (noFit(run, events)) setStuck(run, events);
}
function setStuck(run, events, why = stuckReason(run)) {
  const f = run.fight;
  f.stuck = true; f.stuckWhy = why; events.push({ t: 'stuck', why });
}

function checkEnd(run, events) {
  const f = run.fight;
  if (f.over) return true;
  if (f.enemy.hp <= 0) {
    f.over = true;
    const ch = f.ch;
    if (ch && !ch.done) {
      if (ch.id === 'szybko' && f.moves + 1 <= CHALLENGES.szybko.n) { ch.done = true; ch.prog = f.moves + 1; }
      if (ch.id === 'cierpl' && run.hp >= f.hpStart) ch.done = true;
      if (ch.done) events.push({ t: 'challenge', id: ch.id, done: true });
    }
    if (ENEMIES[f.enemy.id].vault) { f.over = false; vaultEnd(run, events); return true; }
    if (f.enemy.loot) { f.lootBack = Math.round(f.enemy.loot * LOOT_BACK); run.gold += f.lootBack; events.push({ t: 'loot', amount: f.lootBack }); }
    events.push({ t: 'enemyDead' });
    winFight(run);
    return true;
  }
  return false;
}

export function place(run, slot, rot, x, y) {
  const f = run.fight;
  if (run.stage !== 'fight' || f.over || f.stuck) return null;
  const t = trayPiece(run, slot);
  if (!t || t.coc) return null; // kokon Ćmy: element chwilowo zablokowany
  const cells = pieceCells(t.piece, rot);
  if (!canPlace(f.board, cells, x, y)) return null;
  // Splot Zręczne dłonie: element z Kieszeni nie zabiera ruchu (raz na zamiar wroga). W 2.1 rozstrzyga stan sprzed ruchu, czyli to, co mówi podpis Kieszeni.
  const handFree = () => slot === TRAY && !f.handUsed && splot(run, 'dlonie'), free = !!run.v21 && handFree(), events = [];
  for (const c of cells) f.board[idx(x + c.x, y + c.y)] = { c: c.c, ...(c.s ? { s: c.s } : {}) };
  events.push({ t: 'place', slot, cells: cells.map((c) => ({ x: x + c.x, y: y + c.y, c: c.c, s: c.s })) });
  if (slot === TRAY) f.hold = null; else f.tray[slot] = null;
  f.introMove = !!f.guide;
  f.guide = null;
  f.discard.push(t.uid);

  const big = has(run, 'kolos') && cells.length >= 5;
  if (big && !run.v20) hitEnemy(run, cells.length * 2, events, 'kolos');
  const spots = cells.map((c) => idx(x + c.x, y + c.y));
  if (run.v20) f.last = spots; // Zwierciadło odbija ostatni element

  const gale = run.v23 && f.wind ? f.wind.row : -1; // 2.3: rząd, który porwie wiatr
  const res = resolveClear(run, events, 'move', spots);
  if (big && run.v20) hitEnemy(run, Math.round(cells.length * (run.v23 ? FLAT23.kolos : 3) * heroMult(run)), events, 'kolos'); // po czyszczeniu: nie zmienia mu fazy ani słabości w locie
  if (big && splot(run, 'taran')) taran(run, spots, events);
  if (!res && f.streak > 0 && !splot(run, 'wieczny') && !free) { // 2.1: „bez straty ruchu” znaczy też bez straty serii (B-107)
    f.miss++;
    const lim = MISS_LIMIT + (has(run, 'ped') ? 1 : 0);
    if (f.miss > lim) { f.streak = 0; f.miss = 0; events.push({ t: 'streakLost' }); }
    else events.push({ t: 'streakHold', left: lim - f.miss });
  }
  if (checkEnd(run, events)) return events;
  if (f.tray.every((s) => !s)) { drawTray(run); events.push({ t: 'draw' }); }
  const caught = gale >= 0 && !!res?.rows.includes(gale); // „Wiatr w plecy”: domknięty rząd ze strzałką daje ruch za darmo
  if (caught) { f.wind = pickWind(run, f); run.stats.gales = (run.stats.gales || 0) + 1; events.push({ t: 'gale', row: gale, wind: f.wind }); }
  if (caught || (run.v21 ? free : handFree())) {
    if (!caught) f.handUsed = true;
    f.broke = false; events.push({ t: 'freeMove', ...(caught ? { wind: true } : {}) }, { t: 'timer', timer: f.enemy.timer });
    if (noFit(run, events)) setStuck(run, events);
    return events;
  }
  tick(run, events);
  return events;
}
// Splot Taran: element z 5+ komórek kruszy sąsiedni gruz i lód, każdy okruch rani.
function taranHits(board, spots) {
  const hit = new Set();
  for (const i of spots) {
    const x = i % BOARD, y = Math.floor(i / BOARD);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, c = nx >= 0 && ny >= 0 && nx < BOARD && ny < BOARD ? board[idx(nx, ny)] : null;
      if (c && !c.perm && (c.c === 'x' || c.ice)) hit.add(idx(nx, ny));
    }
  }
  return hit;
}
function taran(run, spots, events) {
  const f = run.fight, hit = taranHits(f.board, spots);
  if (!hit.size || f.enemy.hp <= 0) return;
  const snapshot = [...hit].map((i) => ({ i, ...f.board[i] }));
  for (const i of hit) { if (f.board[i].ice) delete f.board[i].ice; else f.board[i] = null; }
  events.push({ t: 'taran', snapshot, board: f.board.map((c) => (c ? { ...c } : null)) });
  if (run.v21) chProgress(run, { snapshot }, events); // „Porządki” i „Odmrażanie” liczą też to, co skruszył Taran
  checkHeart(run, events);
  defuse(run, snapshot.filter((c) => !f.board[c.i]), events);
  hitEnemy(run, Math.round(TARAN_DMG * hit.size * heroMult(run)), events, 'taran');
}

// Liczniki biegu dla Zleceń i ekranu końca (2.1). Starsze zasady ich nie zapisują.
const count = (run, k, n = 1) => { run.stats[k] = (run.stats[k] || 0) + n; };
const top = (run, k, n) => { run.stats[k] = Math.max(run.stats[k] || 0, n); };
// Czyszczenie linii i wszystko, co z niego wynika (obrażenia, seria, Burza, słaby punkt).
// Wspólne dla ruchu i mocy (0.9). src === 'power': czyszczenie z mocy nie ładuje mocy.
function resolveClear(run, events, src, fresh = null) {
  const f = run.fight, again = f.again;
  if (src === 'wind') f.again = false; // Zasadzka czeka na cios gracza
  const res = computeClear(run, f.board, f.streak, f.firstClear, src === 'wind' ? null : f.weak, fresh);
  f.again = src === 'wind' || !res ? again : false;
  delete f.introMove; delete f.powerMult;
  if (res) {
    const snapshot = res.cells.map((i) => ({ i, ...f.board[i] }));
    // Lód (0.9): skuta komórka przetrwa czyszczenie — pęka i zostaje jako zwykła.
    const iced = [];
    for (const i of res.cells) { if (f.board[i]?.ice) { delete f.board[i].ice; iced.push(i); } else f.board[i] = null; }
    if (iced.length) res.iced = iced;
    checkHeart(run, events);
    if (run.v9 && src !== 'power') for (const p of run.powers) p.ch = Math.min(powerCost(p), p.ch + res.lines);
    f.streak = res.streak; f.firstClear = false; f.miss = 0;
    run.stats.clears++; run.stats.bestCombo = Math.max(run.stats.bestCombo, res.streak);
    if (run.v21) { count(run, 'lines', res.lines); top(run, 'maxLines', res.lines); if (res.tags.includes('krzyz')) count(run, 'cross'); if (res.broke) count(run, 'weak'); if (res.empty) count(run, 'empty'); }
    events.push({ t: 'clear', ...res, snapshot, ...(run.v20 ? { by: src } : {}) });
    chProgress(run, { ...res, snapshot }, events);
    if (!f.best || res.dmg > f.best.dmg) f.best = { dmg: res.dmg, parts: res.parts.slice() };
    f.hitSum = (f.hitSum || 0) + res.dmg; f.hitN = (f.hitN || 0) + 1;
    // Tygiel Hutnika: co 3. czyszczenie rozżarza 2 runy gracza (bez kary za wygaśnięcie).
    if (run.relics?.includes('tygiel') && src !== 'wind') { f.clearN = (f.clearN || 0) + 1; if (f.clearN % 3 === 0) res.tygiel = true; }
    if (res.block) gainBlock(run, res.block);
    if (res.heal) events.push({ t: 'heal', amount: healPlayer(run, res.heal), hp: run.hp });
    if (res.gold) run.gold += res.gold;
    // 2.0: Burza liczona, zanim cios zmieni fazę strażnika i jego słabość — tyle, ile pokazał podgląd (B-87)
    const auto = f.moc >= MOC_MAX && !run.v21; // 2.1: linia tylko ładuje, Burzę odpala gracz (castStorm)
    const bz0 = run.v20 && auto ? burzaOf(run, f.board, res, f.board.map((c, i) => c || snapshot.find((q) => q.i === i))) : null;
    const it0 = run.v23 ? currentIntent(run) : null, ph0 = f.enemy.phase;
    if (run.v23 && res.broke) f.cut = true; // przerwany atak nie przejdzie do drugiej fazy
    hitEnemy(run, res.dmg, events, 'clear');
    delete f.cut;
    if (res.broke && it0 && f.enemy.phase !== ph0) res.cutOld = it0; // ten sam cios przerwał zamiar i zmienił fazę
    if (run.v20) defuse(run, snapshot.filter((c) => !c.ice), events);
    if (auto && f.enemy.hp > 0) {
      // RUNICZNA BURZA
      const bz = bz0 || burzaOf(run, f.board, res, f.board.map((c, i) => c || snapshot.find((q) => q.i === i)));
      const bsnap = bz.cells.map((i) => ({ i, ...f.board[i] }));
      const echo = run.v20 && has(run, 'echo'); // 2.0 Echo burzy: trafione runy zostają na planszy
      for (const i of bz.cells) if (!echo || f.board[i].c === 'x') f.board[i] = null;
      run.stats.storms = (run.stats.storms || 0) + 1;
      events.push({ t: 'burza', ...bz, snapshot: bsnap, mult: stormMult(run, res.mult), tags: ['burza'], ...(echo ? { echo } : {}) });
      chProgress(run, { storm: true }, events);
      if (bz.block) gainBlock(run, bz.block);
      if (bz.heal) events.push({ t: 'heal', amount: healPlayer(run, bz.heal), hp: run.hp });
      if (bz.gold) run.gold += bz.gold;
      hitEnemy(run, bz.dmg, events, 'burza');
      if (!f.best || bz.dmg > f.best.dmg) f.best = { dmg: bz.dmg, parts: ['Runiczna Burza'] };
      f.hitSum = (f.hitSum || 0) + bz.dmg; f.hitN = (f.hitN || 0) + 1;
      f.moc = !run.v20 && has(run, 'echo') ? 50 : 0;
      if (splot(run, 'przewod')) for (const p of run.powers) p.ch = powerCost(p); // Splot Przewód: Burza ładuje moce
    } else f.moc = Math.min(MOC_MAX, f.moc + mocGain(run, res));
    run.moc = f.moc; // Moc przechodzi na następną walkę: naładowana Burza nie przepada
    events.push({ t: 'moc', v: f.moc });
    if (run.v20 && f.enemy.hp > 0) afterClear20(run, res, snapshot, src, events);
  }
  // Przerwanie zamiaru: wróg traci akcję, odliczanie zaczyna się od następnego zamiaru.
  if (res?.tygiel && !f.over) heatCells(run, 2, events, true, 'tygiel');
  if (res?.broke && f.enemy.hp > 0) {
    if (run.v21) f.brokeN = (f.brokeN || 0) + 1;
    const e = f.enemy;
    events.push({ t: 'broken', intent: res.cutOld || currentIntent(run) });
    if (currentIntent(run).k === 'pour') { f.mold = null; events.push({ t: 'moldBroken' }); } // przerwany Odlew: forma pęka
    // Wyłom (finał, faza 2): przerwany słaby punkt zrzuca najniższy rząd Muru.
    if (ENEMIES[e.id].wall && e.phase === 2 && f.wallRows > 0) {
      const y = --f.wallRows;
      for (let x = 0; x < BOARD; x++) if (!f.board[idx(x, y)]?.pil) f.board[idx(x, y)] = null;
      events.push({ t: 'breach', row: y, rows: f.wallRows });
    }
    if (!res.cutOld) nextIntentOf(run); // nowa faza ma już swój pierwszy zamiar
    f.broke = !(run.v21 && src === 'power'); // flaga zjada najbliższe odliczanie w tym samym ruchu; moc ruchu nie zabiera, więc do 2.0 wróg stał potem o ruch za długo (B-104)
    if (!res.cutOld) { chooseWeak(run); tickAff(run); }
    if (run.v20) { f.handUsed = false; if (run.v22) f.swept = false; freeCocoons(run, events); }
    events.push({ t: 'nextIntent', intent: currentIntent(run), timer: e.timer, weak: f.weak, aff: e.aff });
  }
  if (res && run.v9 && src !== 'power') events.push({ t: 'charge', powers: run.powers.map((p) => p.ch) });
  return res;
}
// ---------- Burza pod palcem gracza (2.1) ----------
// Do 2.0 pełny pasek odpalał się sam przy następnej linii: 38% Burz szło w pierwszym ruchu walki, a 32% trafiało w prawie pustą planszę.
// Teraz gracz wybiera chwilę i kolor. Burza nie zabiera ruchu, nie rusza serii i nie przerywa zamiaru: to osobne uderzenie, nie premia do linii.
export const STORM_KEEP = 50; // tyle paska najwyżej przechodzi na następną walkę
export const STORM_K = 1.5; // strojone botem na udział Burzy w obrażeniach 15–25% (docs/balance-m8.txt)
// Ten sam mnożnik serii, z którym uderzyłaby następna linia (widać go na pasku gracza).
export const stormPower = (run) => Math.round(STORM_K * (1 + (has(run, 'gwiazda') ? 1 : 0.5) * run.fight.streak) * heroMult(run) * (1 + 0.06 * ryt(run, 'ostrze')) * 100) / 100;
// 2.2: pancerz i leczenie z Burzy rosną tylko z serią, tak samo jak przy linii.
export const stormGuard = (run) => (run.v22 ? Math.round(STORM_K * (1 + (has(run, 'gwiazda') ? 1 : 0.5) * run.fight.streak) * 100) / 100 : stormPower(run));
export const stormReady = (run) => !!run.v21 && run.stage === 'fight' && !!run.fight && !run.fight.over && run.fight.moc >= MOC_MAX && stormOptions(run).length > 0;
// Po jednym wyborze na każdy kolor na planszy (Oko cyklonu: wszystkie naraz). Pieczęcie pękają zawsze.
export function stormOptions(run) {
  const f = run.fight; if (!run.v21 || !f) return [];
  const by = {}, seals = [];
  f.board.forEach((c, i) => { if (!c || c.perm) return; if (c.seal) seals.push(i); else if (c.c !== 'x') (by[c.c] ||= []).push(i); });
  const cols = COLORS.filter((c) => by[c]);
  const sets = !cols.length ? (seals.length ? [['x', []]] : []) : splot(run, 'cyklon') ? [['*', cols]] : cols.map((c) => [c, [c]]);
  return sets.map(([c, colors]) => {
    const cells = [...colors.flatMap((q) => by[q]), ...seals].sort((a, b) => a - b), base = { dmg: 0, block: 0, heal: 0, gold: 0 }, m = stormPower(run), g = stormGuard(run);
    for (const i of cells) cellValue(run, f.board[i], base);
    return { c, colors, cells, mult: m, dmg: Math.round(base.dmg * m), block: Math.round(base.block * g) + (has(run, 'piorunochron') ? cells.length * 3 : 0), heal: Math.round(base.heal * g), gold: Math.round(base.gold * 3), weakN: base.weakN || 0, guarded: base.guarded || 0 };
  });
}
export function castStorm(run, c) {
  const f = run.fight, o = stormReady(run) ? stormOptions(run).find((q) => q.c === c) : null; if (!o) return null;
  const events = [], snapshot = o.cells.map((i) => ({ i, ...f.board[i] })), echo = has(run, 'echo'); // Echo burzy: trafione pola zostają
  for (const i of o.cells) if (!echo || f.board[i].c === 'x') f.board[i] = null;
  run.stats.storms = (run.stats.storms || 0) + 1;
  events.push({ t: 'burza', ...o, snapshot, tags: ['burza'], cast: true, ...(echo ? { echo } : {}) });
  chProgress(run, { storm: true, snapshot, bombs: snapshot.filter((q) => q.s === 'bomb') }, events);
  if (o.block) gainBlock(run, o.block);
  if (o.heal) events.push({ t: 'heal', amount: healPlayer(run, o.heal), hp: run.hp });
  if (o.gold) run.gold += o.gold;
  hitEnemy(run, o.dmg, events, 'burza');
  if (!f.best || o.dmg > f.best.dmg) f.best = { dmg: o.dmg, parts: ['Runiczna Burza'] };
  f.hitSum = (f.hitSum || 0) + o.dmg; f.hitN = (f.hitN || 0) + 1;
  f.moc = run.moc = 0; events.push({ t: 'moc', v: 0 });
  if (splot(run, 'przewod')) { for (const p of run.powers) p.ch = powerCost(p); events.push({ t: 'charge', powers: run.powers.map((p) => p.ch) }); }
  if (f.enemy.hp > 0) { parry(run, snapshot, events); windClear(run, events, 'enemy'); } // Serce Lodu z drugiej fazy mogło domknąć linię
  if (checkEnd(run, events)) return events;
  if (f.stuck && anyFits(run)) { f.stuck = false; events.push({ t: 'unstuck' }); } // Burza też ratuje z zatoru
  else if (!f.stuck && noFit(run, events)) setStuck(run, events);
  return events;
}
// Garda Rycerza: po ciosie zasłania się przed kolorem, którego było w nim najwięcej.
function parry(run, snapshot, events) {
  const e = run.fight.enemy; if (!ENEMIES[e.id].parry || !e.aff) return;
  const c = dominantColor(snapshot);
  if (c && c !== e.aff.guard) {
    if (e.aff.weak === c) e.aff.weak = pick(run, COLORS.filter((q) => q !== c && q !== e.aff.guard));
    e.aff.guard = c; events.push({ t: 'parry', c, aff: { ...e.aff } });
  }
}

// 2.0: to, co dzieje się z planszą i wrogiem po ciosie (Sploty Proch i Biały żar, garda Rycerza).
function afterClear20(run, res, snapshot, src, events) {
  const f = run.fight;
  if (src !== 'wind' && splot(run, 'proch')) {
    f.prochN = (f.prochN || 0) + 1;
    const free = f.board.map((c, i) => (c && c.c !== 'x' && !c.s ? i : -1)).filter((i) => i >= 0);
    if (f.prochN % 2 === 0 && free.length) { const i = pick(run, free); f.board[i].s = 'bomb'; events.push({ t: 'spark', i }); }
  }
  if (src !== 'wind' && splot(run, 'bialyzar')) heatCells(run, 1, events, true, 'bialyzar');
  if (run.v22 && res.sweep?.length) f.swept = true; // 2.2: Rozbiórka działa raz na zamiar wroga
  parry(run, snapshot, events);
}

// ---------- moce na planszy (0.9) ----------
export function powerCost(p) { return POWERS[p.id].cost[p.lv - 1]; }
export function powerReady(run, slot) { const p = run.powers?.[slot]; return !!p && p.ch >= powerCost(p) && !powerLocked(run, slot); }
// Komórki, w które moc może trafić (dla podświetlenia w UI i dla bota). Zwraca listę celów.
export function powerTargets(run, slot) {
  const f = run.fight, p = run.powers?.[slot]; if (!f || !p) return [];
  const def = POWERS[p.id], out = [];
  const lineCells = (k, i) => [...Array(BOARD)].map((_, j) => (k === 'row' ? idx(j, i) : idx(i, j)));
  if (def.aim === 'cell') { for (let i = 0; i < f.board.length; i++) if (smashCells(f.board, i, p.lv, run.v23).length) out.push({ i }); }
  else if (def.aim === 'line') {
    for (const k of p.lv >= 2 ? ['row', 'col'] : ['row']) for (let i = 0; i < BOARD; i++) {
      if (lineCells(k, i).some((q) => f.board[q]?.perm)) continue; // stałego Muru nie da się przesunąć
      const n = lineCells(k, i).filter((q) => f.board[q]).length;
      if (n > 0 && n < BOARD) for (const dir of [-1, 1]) out.push({ k, i, dir });
    }
  } else if (def.aim === 'near') {
    const need = def.need[p.lv - 1];
    for (const k of ['row', 'col']) for (let i = 0; i < BOARD; i++) {
      const n = lineCells(k, i).filter((q) => f.board[q]).length;
      if (n >= need && n < BOARD) out.push({ k, i, n });
    }
  } else if (def.aim === 'empty') { for (let i = 0; i < f.board.length; i++) if (!f.board[i]) out.push({ i }); }
  else if (def.aim === 'rune') { for (let i = 0; i < f.board.length; i++) if (dyeCells(f.board, i, p.lv).length) out.push({ i }); }
  else if (p.id !== 'osun' || fallMap(f.board).moves.length || (run.v23 && p.lv >= 2 && gapCells(f.board).length)) out.push({}); // Osunięcie: tylko gdy coś spadnie (Lawina 2.3: albo gdy rząd czeka na 1 pole)
  return out;
}
// 2.0, Osunięcie: plansza po opadnięciu i lista ruchów [skąd, dokąd]. Stały Mur trzyma wszystko, co nad nim.
export function fallMap(board) {
  const out = new Array(board.length).fill(null), moves = [];
  for (let x = 0; x < BOARD; x++) {
    let floor = BOARD - 1;
    for (let y = BOARD - 1; y >= 0; y--) {
      const i = idx(x, y), c = board[i];
      if (!c) continue;
      if (c.perm) { out[i] = c; floor = y - 1; continue; }
      const j = idx(x, floor--); out[j] = c;
      if (j !== i) moves.push([i, j]);
    }
  }
  return { board: out, moves };
}
// 2.3, Lawina: puste pola, których brakuje po jednym w rzędzie.
const gapCells = (board) => [...Array(BOARD).keys()].flatMap((y) => { const hole = [...Array(BOARD).keys()].map((x) => idx(x, y)).filter((i) => !board[i]); return hole.length === 1 ? hole : []; });
// Młot rozbija wskazane pole, Kruszarka także 4 sąsiednie. 2.3: środkiem krzyżyka może być puste pole, jeśli obok jest co rozbić (B-139).
export function smashCells(board, i, lv = 1, v23 = false) {
  if (board[i] ? board[i].perm : !v23 || lv < 2) return [];
  const x = i % BOARD, y = Math.floor(i / BOARD), out = board[i] ? [i] : [];
  if (lv >= 2) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx, ny = y + dy, q = idx(nx, ny);
    if (nx >= 0 && ny >= 0 && nx < BOARD && ny < BOARD && board[q] && !board[q].perm) out.push(q);
  }
  return out;
}
// 2.0, Przemiana: pola rzędu (Zorza: i kolumny), które przejmą kolor wskazanej runy.
export function dyeCells(board, i, lv = 1) {
  const src = board[i]; if (!src || src.c === 'x') return [];
  const x0 = i % BOARD, y0 = Math.floor(i / BOARD), out = new Set();
  for (let k = 0; k < BOARD; k++) { out.add(idx(k, y0)); if (lv >= 2) out.add(idx(x0, k)); }
  return [...out].filter((q) => { const c = board[q]; return c && c.c !== src.c && !c.perm && !c.heart && !c.seal && !c.fuse; });
}
// Kielnia: kolor większości run w rzędzie (potem w kolumnie), inaczej czerwień.
export function trowelColor(board, i) {
  const x = i % BOARD, y = Math.floor(i / BOARD);
  for (const ids of [[...Array(BOARD)].map((_, k) => idx(k, y)), [...Array(BOARD)].map((_, k) => idx(x, k))]) {
    const cnt = {};
    for (const q of ids) { const c = board[q]; if (c && c.c !== 'x') cnt[c.c] = (cnt[c.c] || 0) + 1; }
    const best = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    if (best) return best[0];
  }
  return 'r';
}
export function usePower(run, slot, tg = {}) {
  const f = run.fight;
  if (!run.v9 || run.stage !== 'fight' || !f || f.over || !powerReady(run, slot)) return null;
  const p = run.powers[slot], def = POWERS[p.id];
  const events = [];
  const lineCells = (k, i) => [...Array(BOARD)].map((_, j) => (k === 'row' ? idx(j, i) : idx(i, j)));
  if (p.id === 'mlot') {
    const cells = tg.i >= 0 && tg.i < f.board.length ? smashCells(f.board, tg.i, p.lv, run.v23) : [];
    if (!cells.length) return null;
    const snap = cells.map((i) => ({ i, ...f.board[i] }));
    // 1.2 Kucie: Młot na rozżarzonej runie wyzwala jej efekt ×3 (zamiast samego rozbicia).
    const forged = { dmg: 0, block: 0, heal: 0, gold: 0 }; let forgedN = 0;
    for (const i of cells) if (f.board[i].hot) { const c = { ...f.board[i] }; delete c.hot; cellValue(run, c, forged, 3); forgedN++; }
    for (const i of cells) f.board[i] = null;
    p.ch = 0;
    events.push({ t: 'power', id: p.id, slot, cells, snapshot: snap, forged: forgedN ? { ...forged, n: forgedN } : null });
    checkHeart(run, events);
    if (run.v20) defuse(run, snap, events);
    if (forgedN) {
      if (forged.block) gainBlock(run, Math.round(forged.block));
      if (forged.heal) events.push({ t: 'heal', amount: healPlayer(run, Math.round(forged.heal)), hp: run.hp });
      if (forged.gold) run.gold += Math.round(forged.gold);
      if (forged.dmg) hitEnemy(run, Math.round(forged.dmg), events, 'forge');
    }
  } else if (p.id === 'przes') {
    if (!['row', 'col'].includes(tg.k) || (tg.k === 'col' && p.lv < 2) || ![-1, 1].includes(tg.dir)) return null;
    const ids = lineCells(tg.k, tg.i);
    if (!ids.some((q) => f.board[q]) || ids.some((q) => f.board[q]?.perm)) return null;
    const vals = ids.map((q) => f.board[q]);
    const moved = ids.map((_, j) => vals[(j - tg.dir + BOARD) % BOARD]);
    ids.forEach((q, j) => { f.board[q] = moved[j]; });
    p.ch = 0;
    events.push({ t: 'power', id: p.id, slot, k: tg.k, i: tg.i, dir: tg.dir, board: f.board.map((c) => (c ? { ...c } : null)) });
    resolveClear(run, events, 'power');
  } else if (p.id === 'domk') {
    const ids = lineCells(tg.k, tg.i);
    const n = ids.filter((q) => f.board[q]).length;
    if (!['row', 'col'].includes(tg.k) || n < def.need[p.lv - 1] || n >= BOARD) return null;
    const ghosts = ids.filter((q) => !f.board[q]);
    for (const q of ghosts) f.board[q] = { c: 'x', ghost: true };
    if (p.lv >= 2) f.powerMult = 1.5;
    p.ch = 0;
    events.push({ t: 'power', id: p.id, slot, k: tg.k, i: tg.i, ghosts });
    resolveClear(run, events, 'power');
    for (let i = 0; i < f.board.length; i++) if (f.board[i]?.ghost) f.board[i] = null; // na wszelki wypadek
  } else if (p.id === 'kiel') {
    if (tg.i == null || tg.i < 0 || tg.i >= f.board.length || f.board[tg.i]) return null;
    const c = trowelColor(f.board, tg.i);
    f.board[tg.i] = { c, s: 'star' }; // gwiazda: +1 do mnożnika ciosu, gdy linia wybuchnie
    p.ch = 0;
    events.push({ t: 'power', id: p.id, slot, i: tg.i, c });
    resolveClear(run, events, 'power');
  } else if (p.id === 'klep') {
    f.enemy.timer += def.add[p.lv - 1];
    p.ch = 0;
    events.push({ t: 'power', id: p.id, slot, add: def.add[p.lv - 1] });
    events.push({ t: 'timer', timer: f.enemy.timer });
  } else if (p.id === 'osun') {
    // 2.3, Lawina: rząd, w którym brakuje 1 pola, też wybucha. Do 2.2 obiecywała dalsze fale, a po pierwszej prawie nigdy nie zostawał pełny rząd (B-128: druga fala w 2–3% użyć).
    const near = (b) => (run.v23 && p.lv >= 2 ? gapCells(b) : []);
    let fall = fallMap(f.board); if (!fall.moves.length && !near(f.board).length) return null;
    p.ch = 0;
    for (let wave = 0; wave < (p.lv >= 2 ? 6 : 1); wave++) {
      f.board = fall.board; const ghosts = near(f.board); if (wave && !fall.moves.length && !ghosts.length) break;
      for (const q of ghosts) f.board[q] = { c: 'x', ghost: true };
      events.push({ t: wave ? 'fall' : 'power', id: p.id, slot, wave, moves: fall.moves, board: f.board.map((c) => (c ? { ...c } : null)), ...(ghosts.length ? { ghosts } : {}) });
      if (!resolveClear(run, events, 'power') || f.enemy.hp <= 0) break;
      fall = fallMap(f.board);
    }
    for (let i = 0; i < f.board.length; i++) if (f.board[i]?.ghost) f.board[i] = null; // na wszelki wypadek
  } else if (p.id === 'przem') {
    const cells = dyeCells(f.board, tg.i, p.lv); if (!cells.length) return null;
    const c = f.board[tg.i].c;
    for (const i of cells) { const q = f.board[i]; q.c = c; delete q.slag; delete q.spore; }
    p.ch = 0;
    events.push({ t: 'power', id: p.id, slot, i: tg.i, c, cells });
  } else return null;
  run.stats.powers = (run.stats.powers || 0) + 1;
  if (has(run, 'rytual')) { f.miss = 0; hitEnemy(run, Math.round(RYTUAL_DMG * heroMult(run)), events, 'rytual'); }
  if (splot(run, 'przewod')) { f.moc = Math.min(MOC_MAX, f.moc + 20); run.moc = f.moc; events.push({ t: 'moc', v: f.moc }); }
  if (run.v21 && f.enemy.hp > 0) windClear(run, events, 'enemy'); // 2.1: linia domknięta przez Serce Lodu nie wisi do następnego ruchu (B-100)
  if (checkEnd(run, events)) return events;
  // moc może uratować z zatoru albo (rzadko) do niego doprowadzić
  if (f.stuck && anyFits(run)) { f.stuck = false; events.push({ t: 'unstuck' }); }
  else if (!f.stuck && noFit(run, events)) setStuck(run, events);
  events.push({ t: 'charge', powers: run.powers.map((q) => q.ch) });
  return events;
}

export function rotateSlot(run, slot) {
  const f = run.fight;
  const t = slot === TRAY ? f.hold : f.tray[slot];
  if (!t) return false;
  t.rot = (t.rot + 1) & 3;
  return true;
}

// Kieszeń: zamiana elementu z tacki ze schowkiem (bez kosztu ruchu).
export function holdSlot(run, slot) {
  const f = run.fight;
  if (!has(run, 'schowek') || f.over || slot === TRAY) return false;
  const cur = f.tray[slot];
  if (!cur) return false;
  f.tray[slot] = f.hold; f.hold = cur;
  const events = [];
  if (f.tray.every((s) => !s)) { drawTray(run); events.push({ t: 'draw' }); }
  if (f.stuck && anyFits(run)) f.stuck = false;
  else if (!f.stuck && noFit(run, events)) setStuck(run, events);
  return events;
}

// Odrzucenie tacki: raz na walkę, kosztuje ruch.
export function reroll(run) {
  const f = run.fight;
  if (run.stage !== 'fight' || f.over || f.rerolls <= 0) return null;
  f.rerolls--;
  const events = [{ t: 'reroll' }];
  for (let i = 0; i < TRAY; i++) if (f.tray[i]) { f.discard.push(f.tray[i].uid); f.tray[i] = null; }
  drawTray(run); events.push({ t: 'draw' });
  f.stuck = false;
  if (f.streak > 0) { f.streak = 0; events.push({ t: 'streakLost' }); }
  tick(run, events);
  return events;
}

// Zawał: brak miejsca na żaden element. Gracz traci życie, najgęstszy obszar 3×3 się
// zapada (bez nagród), tacka się wymienia. Zawsze daje postęp.
export function resolveStuck(run) {
  const f = run.fight;
  if (!f.stuck || f.over) return null;
  const events = [];
  let best = -1, bx = 0, by = 0;
  for (let y = 0; y <= BOARD - 3; y++) for (let x = 0; x <= BOARD - 3; x++) {
    let n = 0;
    for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) { const c = f.board[idx(x + dx, y + dy)]; if (c && !c.pil) n++; }
    if (n > best) { best = n; bx = x; by = y; }
  }
  const cells = [];
  for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) {
    const i = idx(bx + dx, by + dy);
    if (f.board[i] && !f.board[i].pil) { cells.push({ i, ...f.board[i] }); f.board[i] = null; }
  }
  events.push({ t: 'collapse', snapshot: cells });
  f.stuck = false; f.streak = 0;
  // Zator z czystego pecha (tacki nie dało się ułożyć nawet idealnie) kosztuje połowę (wariant B).
  hurtPlayer(run, stuckCost(run), events, { pierce: true, src: 'stuck' });
  f.stuckWhy = null;
  if (f.over) return events;
  for (let i = 0; i < TRAY; i++) if (f.tray[i]) { f.discard.push(f.tray[i].uid); f.tray[i] = null; }
  drawTray(run); events.push({ t: 'draw' });
  if (noFit(run, events)) setStuck(run, events, 'luck');
  return events;
}
export function stuckCost(run) {
  const f = run.fight;
  return run.stuck2 && f && f.stuckWhy === 'luck' ? Math.ceil(ECON.stuckDamage / 2) : ECON.stuckDamage;
}

// ---------- nagrody ----------
const SHAPE_WEIGHTS = [
  ['dot', 2], ['I2', 4], ['I3', 5], ['L3', 5], ['I4', 4], ['O4', 4], ['T4', 4], ['L4', 4], ['S4', 3],
  ['I5', 2], ['P5', 1.5], ['V5', 2], ['U5', 1.5], ['O6', 1],
];
const COLOR_WEIGHTS = [['r', 4], ['b', 3], ['g', 1.6], ['y', 1.4]];

export function genPiece(run, luck = 0) {
  const sh = weighted(run, SHAPE_WEIGHTS);
  const n = SHAPES[sh].length;
  let colors;
  const roll = rnd(run);
  if (roll < 0.68 - luck * 0.2) colors = weighted(run, COLOR_WEIGHTS);
  else {
    const a = weighted(run, COLOR_WEIGHTS);
    let b = weighted(run, COLOR_WEIGHTS);
    if (b === a) b = a === 'r' ? 'b' : 'r';
    colors = [...Array(n)].map((_, i) => (i < Math.ceil(n / 2) ? a : b));
  }
  const p = makePiece(run, sh, colors);
  if (n >= 2 && rnd(run) < 0.16 + luck * 0.2) {
    const cell = p.cells[ri(run, 0, n - 1)];
    cell.s = rnd(run) < 0.5 ? 'bomb' : 'star';
  }
  return p;
}

// Element z nagrody: w 2.0 zawsze ma bombę albo gwiazdę — zwykły klocek nie był nagrodą (worek rósł z 10 do 11,5 na bieg).
function rewardPiece(run) {
  const p = genPiece(run, 0.3);
  if (run.v23) { const s = p.cells.find((c) => c.s)?.s || (rnd(run) < 0.5 ? 'bomb' : 'star'); if (p.cells.length < 3) return rewardPiece(run); for (const c of p.cells) c.s = s; return p; } // 2.3: element z nagrody jest cały kuty i ma co najmniej 3 pola
  if (run.v20 && !p.cells.some((c) => c.s)) p.cells[ri(run, 0, p.cells.length - 1)].s = rnd(run) < 0.5 ? 'bomb' : 'star';
  return p;
}
export function pieceValue(p, v23 = false) { // 2.3: element cały z bomb albo gwiazd kosztuje tyle, co zwykła runa, a nie trzy razy tyle co jedno kute pole
  let v = 22 + p.cells.length * 3, n = 0;
  for (const c of p.cells) { if (c.s) v += v23 && n++ ? 5 : 14; if (c.c === 'y') v += 2; }
  return v;
}

export const SPLOT_WEIGHT = 2;
// 2.1: debiut. Nowo odblokowana rzecz wchodzi do pierwszej nagrody, w której może się pojawić. Potem losuje się jak każda inna.
function debutTake(run, ids) {
  const got = (run.debut || []).filter((id) => ids.includes(id)).slice(0, 1);
  if (got.length) { run.debut = run.debut.filter((id) => !got.includes(id)); (run.fresh ||= []).push(...got); }
  return got;
}
const debutFirst = (run, ids) => { const d = debutTake(run, ids); return d.length ? [...d, ...ids.filter((id) => !d.includes(id))] : ids; };
// 2.1: Kowal Żaru potrzebuje rozżarzonych pól, a te są dopiero w Kuźniach. Wcześniej wchodzi do losowania tylko obok Żaru, bo ich Splot sam rozżarza planszę.
const idleRune = (run, id) => !!run.v21 && id === 'kowalzar' && regionIndex(run) < 2 && !run.runes.includes('zar');
const freeRunes = (run) => run.pool.filter((id) => !run.runes.includes(id) && !idleRune(run, id) && !(run.v22 && run.lastDrop === id)); // 2.2: runa oddana przed chwilą nie wraca w następnej nagrodzie
// ---------- pas na runy (2.2) ----------
// Nosisz tyle run, ile masz miejsc: 4 na starcie, jedno więcej w każdym następnym regionie i jedno do kupienia. Nowa runa przy pełnym pasie = wymiana.
export const beltGrows = (run) => !!run.v22 && !szlak(run)?.belt; // Szlak Spleciony: pas nie rośnie
export const beltSize = (run) => (szlak(run)?.belt ? szlak(run).belt : run.v22 ? Math.min(BELT.max, BELT.start + regionIndex(run) + (run.belt || 0)) : Infinity);
export const beltFull = (run) => run.runes.length >= beltSize(run);
// Sploty, które przepadną po oddaniu runy, i te, które obudzi wymiana (podgląd w oknie wymiany).
export function swapEffect(run, drop, id) {
  const now = activeSploty(run), then = activeSploty({ ...run, runes: [...run.runes.filter((x) => x !== drop), ...(id ? [id] : [])] });
  return { lost: now.filter((k) => !then.includes(k)), woke: then.filter((k) => !now.includes(k)) };
}
function dropRune(run, id) { run.runes.splice(run.runes.indexOf(id), 1); run.lastDrop = id; run.drops = (run.drops || 0) + 1; }
// Bierze runę do pasa. Zwraca 'swap', gdy trzeba najpierw wybrać runę do oddania (nic się wtedy nie zmienia).
function wearRune(run, id, drop) {
  if (!beltFull(run)) { gainRune(run, id); return true; }
  if (drop === undefined || drop === null) return 'swap';
  if (!run.runes.includes(drop)) return false;
  dropRune(run, drop); gainRune(run, id); return true;
}
// Runa z wydarzenia przychodzi sama: przy pełnym pasie czeka na decyzję w osobnym kroku biegu (przeżywa wczytanie zapisu).
function findRune(run, id) { if (beltFull(run)) { run.swap = { id }; return false; } gainRune(run, id); return true; }
export function swapRune(run, drop = null) {
  if (run.stage !== 'swap' || !run.swap) return false;
  const id = run.swap.id;
  if (drop === null) run.gold += FOUND_LEFT; // zostawiasz znalezioną runę: dostajesz za nią trochę złota
  else if (wearRune(run, id, drop) !== true) return false;
  run.swap = null; nextFloor(run);
  return true;
}
function genRunes(run, n, maxTier = 3) {
  const avail = freeRunes(run).filter((id) => RUNES[id].tier <= maxTier);
  const out = debutTake(run, avail).slice(0, n);
  for (const id of out) avail.splice(avail.indexOf(id), 1);
  while (out.length < n && avail.length) {
    // 2.0: runa, która dopełnia Splot, wypada częściej — build da się świadomie dokończyć
    const id = weighted(run, avail.map((r) => [r, { 1: 6, 2: 3, 3: 1 }[RUNES[r].tier] * (wouldSplot(run, r).length ? SPLOT_WEIGHT : 1)]));
    out.push(id); avail.splice(avail.indexOf(id), 1);
  }
  return out;
}

// Każda zdobyta runa przechodzi tędy: efekty „od razu” (bomby Sapera i Iskrownika) i przebudzone Sploty (run.woke czyta UI).
export function gainRune(run, id) {
  const before = activeSploty(run);
  run.runes.push(id);
  const again = run.v22 && run.had?.includes(id); if (run.v22 && !again) (run.had ||= []).push(id); // had: wszystkie runy tej wyprawy; bomby „od razu” dostajesz tylko raz
  if (run.v20 && !again && (id === 'saper' || id === 'iskra')) {
    const free = run.bag.filter((p) => canUpgrade(p, 'bomb') && !p.cells.some((c) => c.s === 'bomb'));
    for (const p of shuffle(run, free).slice(0, id === 'saper' ? 3 : 2)) applyUpgrade(p, 'bomb');
  }
  const woke = activeSploty(run).filter((k) => !before.includes(k));
  if (woke.length) (run.woke ||= []).push(...woke);
  if (run.v21 && woke.length) (run.spl ||= []).push(...woke.filter((k) => !run.spl?.includes(k)));
}

// ---------- wyzwania walk (0.8) ----------
function chProgress(run, res, events) {
  const ch = run.fight?.ch;
  if (!ch || ch.done) return;
  const before = ch.prog, snap = res.snapshot || [];
  if (ch.id === 'krzyz' && res.rows?.length && res.cols?.length) ch.prog = 1;
  else if (ch.id === 'multi' && res.lines >= 2) ch.prog = 1;
  else if (ch.id === 'multi3' && res.lines >= 3) ch.prog = 1;
  else if (ch.id === 'bomba') ch.prog += res.bombs?.length || 0;
  else if (ch.id === 'gwiazda') ch.prog += snap.filter((c) => c.s === 'star').length;
  else if (ch.id === 'gruz') ch.prog += snap.filter((c) => c.c === 'x' && !c.ice).length;
  else if (ch.id === 'lod') ch.prog += snap.filter((c) => c.ice).length;
  else if (ch.id === 'zloto') ch.prog += snap.filter((c) => c.c === 'y').length;
  else if (ch.id === 'zar') ch.prog += snap.filter((c) => c.hot).length;
  else if (ch.id === 'seria') ch.prog = Math.max(ch.prog, Math.min(4, res.streak || 0));
  else if (ch.id === 'przerw' && res.broke) ch.prog++;
  else if (ch.id === 'jedno' && res.monoLines) ch.prog = 1;
  else if (ch.id === 'burza' && res.storm) ch.prog = 1;
  const need = (run.v20 ? GOALS : CHALLENGES)[ch.id].n;
  if (['szybko', 'cierpl'].includes(ch.id)) return;
  if (ch.prog >= need) {
    ch.prog = Math.min(ch.prog, need); ch.done = true;
    if (ch.gold) run.gold += ch.gold; // 2.0: cel ★ placu płaci od ręki
    if (run.v21) count(run, 'goals');
    events.push({ t: 'challenge', id: ch.id, done: true, ...(ch.gold ? { gold: ch.gold } : {}) });
  }
  else if (ch.prog !== before) events.push({ t: 'challenge', id: ch.id, prog: ch.prog, need });
}

// Poziom bohatera (0.8.2): stały, widoczny wzrost w biegu. Każda wygrana walka = awans (elita: 2).
export const HERO_MAX = 8, HERO_STEP = 0.1, HERO_HP = 0;
const levelMult = (run) => { const n = (run.hero || 1) - 1 + (run.train || 0); return run.v8 && n > 0 ? Math.round((1 + HERO_STEP * n) * 100) / 100 : 1; }; // train: Stary mistrz (2.0)
const glass = (run) => szlak(run)?.hit || 1; // Szlak Szklany
export const heroMult = (run) => levelMult(run) * glass(run); // tyle razy mocniej biją linie, Burza, moce i runy z własnym ciosem
function heroUp(run, n) {
  const from = run.hero || 1, to = run.v22 ? from + n : Math.min(HERO_MAX, from + n); // 2.2: poziom rośnie do końca wyprawy
  if (to === from) return null;
  run.hero = to; run.maxHp += HERO_HP * (to - from); run.hp += HERO_HP * (to - from);
  return { from, to };
}
// Podsumowanie biegu (0.8): najmocniejszy cios każdej walki — wzrost siły widoczny na końcu.
function recordFight(run, won) {
  const f = run.fight; if (!f) return;
  (run.hist ||= []).push({ fl: run.floor, e: f.enemy.id, kind: f.kind, best: f.best?.dmg || 0, parts: f.best?.parts || [], won, ch: !!f.ch?.done, avg: f.hitN ? Math.round(f.hitSum / f.hitN) : 0, mv: f.moves + 1, hl: Math.max(0, (f.hpStart ?? run.hp) - run.hp) });
}

// ---------- nagrody-karty (0.8) ----------
// Po walce: karty do wyboru (mistrzostwo koloru, element, Kuźnia, runa). Liczba wyborów rośnie
// za elitę i za spełnione wyzwanie — trudniejsze decyzje dają więcej.
function levelCards(run, n) {
  const inBag = new Set(run.bag.filter((p) => !p.curse).flatMap((p) => p.cells.map((c) => c.c)));
  const open = COLORS.filter((c) => run.lv[c] < LEVEL_MAX);
  // kolory z worka mają pierwszeństwo, ale czasem pojawi się nowy kierunek
  const pref = shuffle(run, open.filter((c) => inBag.has(c)));
  const other = shuffle(run, open.filter((c) => !inBag.has(c)));
  const order = rnd(run) < 0.25 ? [...other, ...pref] : [...pref, ...other];
  return order.slice(0, n).map((c) => ({ k: 'level', c }));
}
// Moce zablokowane (np. Kielnia) wchodzą do puli dopiero po odblokowaniu w Atlasie.
export function powerPool(run) { return noPowers(run) ? [] : Object.keys(POWERS).filter((id) => (run.v20 || !POWERS[id].v20) && (!POWERS[id].locked || run.unlocks?.includes(id))); }
const slotsOf = (run) => run.slots || POWER_SLOTS;
function powerCards(run, n) {
  const owned = new Set(run.powers.map((p) => p.id));
  const fresh = run.powers.length < slotsOf(run) ? powerPool(run).filter((id) => !owned.has(id)).map((id) => ({ k: 'power', id })) : [];
  const evo = run.powers.filter((p) => p.lv < 2).map((p) => ({ k: 'evo', id: p.id }));
  return shuffle(run, [...fresh, ...evo]).slice(0, n);
}
// 1.3: karty Rytów w głębi (Kuźnie i Korona).
export function rytCards(run, n) {
  const ids = Object.keys(RYTY).filter((id) => ryt(run, id) < RYTY[id].max);
  return shuffle(run, ids).slice(0, n).map((id) => ({ k: 'ryt', id }));
}
export const rytZone = (run) => !!run.v10 && regionOf(run.floor) >= RYT_FROM_REGION;
// 2.0: elita daje dwa osobne wybory — moc (gdy wszystkie po ewolucji: Ryt) i runę. Wcześniej „2 z 4” kończyło się
// dwiema mocami i build z run ruszał dopiero w Kryptach (pomiar botem: 1,8 runy po regionie 1).
function eliteCards20(run) {
  let a = powerCards(run, 2), title = 'Moc';
  if (!a.length && rytZone(run)) { a = rytCards(run, 2); title = 'Ryt'; }
  const b = genRunes(run, a.length ? 3 : 4).map((id) => ({ k: 'rune', id }));
  const groups = [];
  if (run.v21 && !b.length && rytZone(run)) { a = [...a, ...rytCards(run, 4).filter((c) => !a.some((q) => q.id === c.id))].slice(0, 4); return { groups: [{ title: a.every((c) => c.k === 'ryt') ? 'Ryt' : 'Nagroda', n: Math.min(2, a.length) }], cards: a.map((c) => ({ ...c, g: 0 })) }; } // pula run pusta: elita dalej daje dwie rzeczy (B-108)
  if (a.length) groups.push({ title, n: 1 });
  if (b.length) groups.push({ title: 'Runa', n: a.length ? 1 : Math.min(2, b.length) });
  return { groups, cards: [...a.map((c) => ({ ...c, g: 0 })), ...b.map((c) => ({ ...c, g: a.length ? 1 : 0 }))] };
}
function cardsForV9(run, f) {
  const cards = cardsForV9Base(run, f);
  if (!rytZone(run) || (f.kind !== 'fight' && f.kind !== 'elite')) return cards;
  const yc = rytCards(run, f.kind === 'elite' ? 2 : 1);
  if (run.v21 && cards.length < 3) { // B-108: świeży profil zbiera w głębi całą pulę run; wtedy zostawała jedna karta „do wyboru”
    const out = [...cards, ...yc]; for (const c of rytCards(run, 3)) if (out.length < 3 && !out.some((q) => q.k === 'ryt' && q.id === c.id)) out.push(c);
    while (out.length < 3) out.push({ k: 'piece', p: rewardPiece(run) });
    return out;
  }
  return [...cards.slice(0, cards.length - yc.length), ...yc]; // Ryt zastępuje ostatnie karty — wybór: Ryt albo zwykła nagroda
}
function cardsForV9Base(run, f) {
  if (run.floor === 0 && noPowers(run)) return genRunes(run, 3).map((id) => ({ k: 'rune', id }));
  if (run.floor === 0) return debutFirst(run, shuffle(run, powerPool(run).filter((id) => !run.powers.some((p) => p.id === id)))).slice(0, 3).map((id) => ({ k: 'power', id }));
  if (f.kind === 'elite') {
    const pc = powerCards(run, 2);
    return [...pc, ...genRunes(run, 4 - pc.length).map((id) => ({ k: 'rune', id }))];
  }
  // zwykła walka: zwykle jedna karta mocy, element i runa (bez gwarancji mocy — to przywilej elity)
  const pc = rnd(run) < 0.5 ? powerCards(run, 1) : [];
  const cards = [...pc, { k: 'piece', p: rewardPiece(run) }];
  cards.push(...genRunes(run, 3 - cards.length).map((id) => ({ k: 'rune', id })));
  return cards.slice(0, 3);
}
function cardsFor(run, f) {
  if (run.v9) return cardsForV9(run, f);
  if (run.floor === 0) return genRunes(run, 3, 1).map((id) => ({ k: 'rune', id }));
  if (f.kind === 'elite') return [...genRunes(run, 3).map((id) => ({ k: 'rune', id })), ...levelCards(run, 1)];
  const cards = [...levelCards(run, 1), { k: 'piece', p: genPiece(run, 0.3) }];
  const up = upgradeOffer(run);
  if (up) cards.push({ k: 'forge', up });
  if (cards.length < 3 || rnd(run) < 0.5) cards.push(...levelCards(run, 2).filter((c) => !cards.some((q) => q.k === 'level' && q.c === c.c)).slice(0, 1));
  return cards;
}
function gainPower(run, c) {
  if (c.k === 'power') {
    if (run.powers.length >= slotsOf(run) || run.powers.some((p) => p.id === c.id)) return false;
    run.powers.push({ id: c.id, lv: 1, ch: POWERS[c.id].cost[0] });
    return true;
  }
  const p = run.powers.find((q) => q.id === c.id); if (!p || p.lv >= 2) return false;
  p.lv = 2; p.ch = Math.max(p.ch, powerCost(p));
  return true;
}
export function takeCard(run, i, drop) { // drop: runa oddawana przy pełnym pasie (2.2); bez niej wynik 'swap' = trzeba wybrać
  const r = run.reward;
  if (run.stage !== 'reward' || !r?.cards) return false;
  const c = r.cards[i];
  if (!c || c.taken || r.picks <= 0 || (r.groups && !(r.groups[c.g]?.n > 0))) return false;
  if (c.k === 'forge') { r.upgrade = c.up; r.forgeCard = i; return 'pick'; }
  if (c.k === 'level') { if (run.lv[c.c] >= LEVEL_MAX) return false; run.lv[c.c]++; }
  else if (c.k === 'power' || c.k === 'evo') { if (!gainPower(run, c)) return false; }
  else if (c.k === 'piece') run.bag.push(c.p);
  else if (c.k === 'rune') { const w = wearRune(run, c.id, drop); if (w !== true) return w; }
  else if (c.k === 'splot') { for (const id of SPLOTY[c.id].r) if (!run.runes.includes(id)) gainRune(run, id); }
  else if (c.k === 'ryt') {
    const n = ryt(run, c.id); if (!RYTY[c.id] || n >= RYTY[c.id].max) return false;
    (run.ryty ||= {})[c.id] = n + 1;
    if (c.id === 'kamien') { run.maxHp += 8; run.hp += 8; }
  }
  else if (c.k === 'relic') {
    if (run.relics.includes(c.id)) return false;
    run.relics.push(c.id);
    if (c.id === 'korona') {
      run.slots = slotsOf(run) + 1;
      const free = shuffle(run, powerPool(run).filter((id) => !run.powers.some((p) => p.id === id)));
      if (free.length) { run.powers.push({ id: free[0], lv: 1, ch: POWERS[free[0]].cost[0] }); r.relicPower = free[0]; }
    }
  }
  cardTaken(run, i);
  return true;
}
function cardTaken(run, i) {
  const r = run.reward;
  r.cards[i].taken = true; r.picks--; r.took = (r.took || 0) + 1;
  if (r.groups) r.groups[r.cards[i].g].n--;
  if (r.kind === 'boss' && r.picks <= 0) { r.done = true; return; } // ekran zwycięstwa zostaje — gracz klika „dalej”
  if (r.picks <= 0 || r.cards.every((c) => c.taken)) leaveReward(run);
}
// 1.4: Warsztat — trwałe ulepszenia kupione odłamkami (meta = { id: poziom }).
export function applyMeta(run, meta) {
  const n = (id) => Math.max(0, Math.min(WARSZTAT[id].cost.length, meta[id] | 0));
  run.meta = { ...meta };
  run.maxHp += 3 * n('hart'); run.hp = run.maxHp;
  run.gold += 20 * n('sakwa');
  run.moc = Math.min(MOC_MAX, 15 * n('iskra'));
  run.rzut = n('rzut');
  run.retryLeft = meta.podejscie < 0 ? 0 : RETRIES + n('podejscie'); // < 0: tylko do symulacji „bez powtórki”
}
export const metaCost = (id, lv) => WARSZTAT[id]?.cost[lv] ?? null; // koszt następnego poziomu (null = maks.)
// 1.2 Skrót / 1.4 punkty kontrolne: start od regionu z zestawem (moce, runy, relikty, Ryty). Bez awansu kręgu.
function startCheckpoint(run, reg) {
  const S = { ...(CHECKPOINTS[reg] || CHECKPOINTS[2]), ...(run.v22 ? CHECKPOINTS22[reg] : {}) };
  run.shortcut = true; run.start = reg; run.floor = S.floor; run.maxHp += S.hp; run.hp = run.maxHp; run.gold += S.gold; run.hero = S.hero;
  for (const id of genRunes(run, S.runes, 1)) gainRune(run, id);
  makeDoors(run);
  run.kit = S.kit.map((k) => ({ ...k })); run.kitN = run.kit.length;
  nextKit(run);
  run.stage = 'reward';
  return run;
}
function nextKit(run) {
  const k = run.kit.shift();
  if (k && typeof k === 'object') { // 1.4: zestaw z CHECKPOINTS
    if (run.kitEvo) { for (const p of run.powers) { p.lv = 2; p.ch = powerCost(p); } run.kitEvo = false; }
    const step = run.kitN - run.kit.length, base = { kind: 'start', kit: k.k, step, steps: run.kitN, gold: 0, pieces: [], runes: [], upgrade: null };
    if (k.k === 'powers') { run.kitEvo = !!k.evo; run.reward = { ...base, cards: shuffle(run, powerPool(run).filter((id) => !run.powers.some((p) => p.id === id))).slice(0, k.n).map((id) => ({ k: 'power', id })), picks: k.picks }; }
    else if (k.k === 'splot') run.reward = { ...base, cards: shuffle(run, Object.keys(SPLOTY).filter((s) => SPLOTY[s].r.every((id) => run.pool.includes(id) && !idleRune(run, id)))).slice(0, k.n).map((id) => ({ k: 'splot', id })), picks: 1 };
    else if (k.k === 'runes') run.reward = { ...base, cards: genRunes(run, k.n).map((id) => ({ k: 'rune', id })), picks: k.picks };
    else if (k.k === 'ryty') run.reward = { ...base, cards: rytCards(run, k.n), picks: k.picks };
    else { const ids = k.ids.filter((id) => !run.relics.includes(id)); run.reward = { ...base, cards: ids.map((id) => ({ k: 'relic', id })), picks: ids.length ? 1 : 0 }; }
    if (!run.reward.cards.length || !run.reward.picks) { if (run.kit.length) return nextKit(run); run.reward = null; run.stage = 'map'; delete run.kit; }
    return;
  }
  if (k === 'runes') {
    for (const p of run.powers) { p.lv = 2; p.ch = powerCost(p); } // weteran: moce od razu po ewolucji
    run.reward = { kind: 'start', kit: 'runes', gold: 0, cards: genRunes(run, 4).map((id) => ({ k: 'rune', id })), picks: 2, pieces: [], runes: [], upgrade: null };
  } else run.reward = { kind: 'start', kit: 'relic', gold: 0, cards: ['korona', 'kamien'].map((id) => ({ k: 'relic', id })), picks: 1, pieces: [], runes: [], upgrade: null };
}
function leaveReward(run) {
  if (run.reward?.kind === 'start' && run.kit?.length) { nextKit(run); return; }
  if (run.reward?.kind === 'start') { if (run.kitEvo) { for (const p of run.powers) { p.lv = 2; p.ch = powerCost(p); } run.kitEvo = false; } run.reward = null; run.stage = 'map'; delete run.kit; return; } // wybór startowy: bez zmiany piętra
  nextFloor(run);
}

const keepStorm = (run) => { if (run.v21) run.moc = Math.min(STORM_KEEP, run.moc || 0); }; // 2.1: niewykorzystana Burza słabnie po walce
function winFight(run) {
  const f = run.fight;
  recordFight(run, true); keepStorm(run);
  run.stats.fights++;
  if (run.v21 && !f.fled && !f.hits?.some((h) => h.v > 0)) { count(run, 'clean'); if (f.kind === 'boss') count(run, 'cleanBoss'); }
  const lich = has(run, 'lichwiarz') ? Math.min(20, Math.floor(run.gold / 10)) : 0; // Lichwiarz: odsetki po każdej wygranej
  if (lich) { run.gold += lich; f.lich = lich; }
  if (f.kind === 'boss' && run.v10) { bossReward(run, f); return; }
  if (f.kind === 'elite' && run.v10) run.elites.push(run.floor);
  if (f.kind === 'boss') { run.stage = 'won'; return; }
  if (run.v8) {
    const [a, b] = f.kind === 'elite' ? ECON.eliteGold : ECON.fightGold;
    const gold = (f.fled ? 0 : ri(run, a, b) + (f.trait === 'bogaty' ? ECON20.bogaty : 0)) + (f.gap || 0); // Sroka uciekła: karta zostaje, złota brak
    run.gold += gold;
    const chDone = !!f.ch?.done;
    run.stats.challenges = (run.stats.challenges || 0) + (chDone ? 1 : 0);
    const up = f.fled ? null : heroUp(run, f.kind === 'elite' ? 2 : 1);
    let healed = 0;
    if (run.v9 && f.rest) healed = healPlayer(run, f.rest); // bezpieczna droga: odpoczynek po walce
    const rytHeal = ryt(run, 'serce') ? healPlayer(run, 4 * ryt(run, 'serce')) : 0; // 1.3: Ryt Serca
    let hpUp = 0;
    if (run.v9 && f.kind === 'elite') { hpUp = ELITE_HP; run.maxHp += hpUp; run.hp += hpUp; } // elita: trwale silniejszy
    run.reward = { up, healed, hpUp, rytHeal, gold, cards: run.v20 && f.kind === 'elite' ? [] : cardsFor(run, f), picks: 1 + (f.kind === 'elite' ? 1 : 0) + (chDone && !run.v20 ? 1 : 0), ch: f.ch || null, best: f.best || null, kind: f.kind, pieces: [], runes: [], upgrade: null };
    if (run.v20) {
      Object.assign(run.reward, { fled: !!f.fled, lich, loot: f.lootBack || 0, enemy: f.enemy.id, ...(f.gap ? { gap: f.gap } : {}) });
      if (f.kind === 'elite') { const e = eliteCards20(run); Object.assign(run.reward, e, { picks: e.groups.reduce((s, g) => s + g.n, 0) }); }
    }
    run.stage = 'reward';
    return;
  }
  const [a, b] = f.kind === 'elite' ? ECON.eliteGold : ECON.fightGold;
  const gold = ri(run, a, b);
  run.gold += gold;
  run.reward = {
    gold,
    // Piętro 1: wybór pierwszej runy (build od pierwszych minut), dalej elementy z walk i runy z elit.
    pieces: f.kind === 'fight' && run.floor > 0 ? [genPiece(run), genPiece(run, 0.3)] : [],
    upgrade: f.kind === 'fight' && run.floor > 0 ? upgradeOffer(run) : null,
    runes: f.kind === 'elite' ? genRunes(run, 3) : run.floor === 0 ? genRunes(run, 3, 1) : [],
  };
  run.stage = 'reward';
}

// 1.0: pokonany boss regionu. Osobny ekran zwycięstwa, relikt do wyboru, leczenie przed nowym regionem.
function bossReward(run, f) {
  const r = regionOf(run.floor), boss = f.enemy.id;
  const final = r >= PLAYABLE_REGIONS - 1;
  // 1.2: po Szronowcu Wyprawa jest wygrana (zapis wygranej jak w 1.0–1.1), a gracz wybiera: koniec albo głębiej.
  const choice = r === WYPRAWA_REGIONS - 1 && !final;
  if (choice) run.wyprawa = true; // 1.4: także z punktu kontrolnego Krypt (krąg nadal awansuje tylko pełny bieg)
  const gold = ri(run, 40, 55) + (f.kap ? KAPRYS_NAGRODA.gold : 0); run.gold += gold;
  if (f.kap) run.kaprysy = (run.kaprysy || 0) + 1;
  const up = heroUp(run, 2);
  const healed = final ? 0 : healPlayer(run, Math.round(run.maxHp * REGION_HEAL));
  (run.bosses ||= []).push(boss);
  if (splot(run, 'drzewo')) run.feniksUsed = false; // Splot Drzewo życia: Feniks odrasta po strażniku
  const relics = (noPowers(run) && boss !== 'pierwszy' ? ['okowy', 'skora', 'tygiel'] : BOSS_RELICS[boss] || []).filter((id) => !run.relics.includes(id)).slice(0, RELIC_PICK).map((id) => ({ k: 'relic', id }));
  const fights = (run.hist || []).filter((h) => h.won && regionOf(h.fl) === r);
  run.reward = {
    kind: 'boss', boss, region: r, final, choice, kap: f.kap || null, gold, up, healed, cards: relics, picks: relics.length ? 1 : 0,
    stats: { fights: fights.length, best: Math.max(0, ...fights.map((h) => h.best)), moves: f.moves + 1, hearts: run.stats.hearts || 0 },
    best: f.best || null, pieces: [], runes: [], upgrade: null, done: !relics.length,
  };
  run.stage = 'reward';
}
// Dalej z ekranu zwycięstwa nad bossem (po wyborze reliktu albo gdy go nie ma).
export function bossContinue(run, deeper = true) {
  if (run.stage !== 'reward' || run.reward?.kind !== 'boss') return false;
  if (run.reward.choice && !deeper) { run.reward = null; run.stage = 'won'; return true; } // „Zakończ wyprawę”
  if (!run.reward.done) return false;
  if (run.reward.choice) run.deep = true;
  nextFloor(run);
  return true;
}
// 1.2: zapis z 1.0–1.1 stojący na ekranie zwycięstwa nad Szronowcem (wtedy „final”) dostaje wybór: koniec albo głębiej.
export function migrateRun(run) {
  const r = run?.reward;
  if (run?.v10 && r?.kind === 'boss' && r.final && r.region === WYPRAWA_REGIONS - 1) { r.final = false; r.choice = true; run.wyprawa = true; }
  return run;
}
// Wygrana do profilu: Wyprawa (Szronowiec) albo cała Głęboka wyprawa (Pierwszy Murarz).
export const runWon = (run) => run.stage === 'won' || !!run.wyprawa;
export const runCrown = (run) => run.stage === 'won' && run.floor >= ACT_V10.length;

// ---------- Kuźnia ----------
// Tylko ulepszenia, które mają cel w worku (bez martwych przycisków).
function upgradeOffer(run) {
  const ok = Object.keys(UPGRADES).filter((k) => !UPGRADES[k].v20 && run.bag.some((p) => canUpgrade(p, k)));
  return ok.length ? pick(run, ok) : null;
}
export function canUpgrade(p, k, whole = false) { // whole (2.3): kuje się cały element, więc bomby da się przekuć w gwiazdy i odwrotnie
  if (k === 'scrap') return !!p; // rozłupać można też Głaz
  if (!p || p.curse) return false;
  if (k === 'copy') return true;
  if (k === 'mono') return new Set(p.cells.map((c) => c.c)).size > 1;
  return p.cells.some((c) => (whole ? c.s !== k : !c.s));
}
export function applyUpgrade(p, k, whole = false) {
  if (!canUpgrade(p, k, whole)) return false;
  if (k === 'mono') {
    const cnt = {}; for (const c of p.cells) cnt[c.c] = (cnt[c.c] || 0) + 1;
    const col = Object.entries(cnt).sort((a, b) => b[1] - a[1] || (a[0] === 'r' ? -1 : 1))[0][0];
    for (const c of p.cells) c.c = col;
  } else {
    if (whole) for (const c of p.cells) c.s = k; // 2.3: cały element w bombach albo w gwiazdach (jedno pole nie zmieniało gry)
    else { const free = p.cells.filter((c) => !c.s); free[Math.floor(free.length / 2)].s = k; }
  }
  return true;
}
// Ulepszenie z nagrody (stage reward) albo od kowala (stage event).
export function forge(run, uid) {
  const src = run.stage === 'reward' ? run.reward : run.stage === 'event' ? run.event : null;
  if (!src?.upgrade) return false;
  const p = run.bag.find((q) => q.uid === uid);
  if (src.upgrade === 'copy') { if (!canUpgrade(p, 'copy')) return false; run.bag.push({ ...p, uid: run.nextUid++, cells: p.cells.map((c) => ({ ...c })) }); }
  else if (src.upgrade === 'scrap') { if (!p || run.bag.length <= BAG_MIN) return false; run.bag.splice(run.bag.indexOf(p), 1); run.gold += SCRAP_GOLD; }
  else if (!applyUpgrade(p, src.upgrade, !!run.v23)) return false;
  if (run.stage === 'reward' && src.cards && src.forgeCard != null) { const i = src.forgeCard; src.forgeCard = null; src.upgrade = null; cardTaken(run, i); return true; }
  if (run.stage === 'reward') { leaveReward(run); return true; }
  if (src.cost) loseHp(run, src.cost);
  nextFloor(run);
  return true;
}

// ---------- zdarzenia ----------
export const BAG_MIN = 5, SCRAP_GOLD = 25;
// Czy opcję zdarzenia da się wybrać (UI wyszarza, core pilnuje).
export function optOpen(run, o) {
  if (o.gold && run.gold < o.gold) return false;
  if (o.need === 'rune' && !run.runes.length) return false;
  if (o.pick === 'scrap' && run.bag.length <= BAG_MIN) return false;
  if (run.v23 && o.up && !o.up.some((k) => run.bag.some((p) => canUpgrade(p, k, true)))) return false; // kowal bez pracy: wszystko już przekute
  return true;
}
const loseHp = (run, n) => { run.hp = Math.max(1, run.hp - n); };
const rockPiece = (run) => ({ ...makePiece(run, 'I3', 'x'), curse: true });
// arg: kolor (Źródło barw) albo runa do oddania (Wędrowny runiarz).
export function eventChoice(run, opt, arg) {
  if (run.stage !== 'event' || !run.event) return false;
  const id = run.event.id, o = EVENTS[id].opts.find((q) => q.id === opt);
  if (!o || !optOpen(run, o)) return false;
  if (id === 'oltarz' && opt === 'a') {
    run.hp = Math.max(1, run.hp - 10);
    const rare = freeRunes(run).filter((x) => RUNES[x].tier >= 2);
    const r = rare.length ? pick(run, rare) : genRunes(run, 1)[0];
    if (r) { if (findRune(run, r)) run.event.gotRune = r; }
  } else if (id === 'bliznieta') {
    run.event.upgrade = o.pick; return 'pick';
  } else if (id === 'runiarz') {
    if (opt === 'a') {
      if (!run.runes.includes(arg)) return 'rune'; // najpierw wybór runy do oddania
      const at = run.runes.indexOf(arg); run.runes.splice(at, 1); if (run.v22) run.lastDrop = arg;
      const fresh = freeRunes(run).filter((x) => x !== arg), better = fresh.filter((x) => RUNES[x].tier >= Math.max(2, Math.min(3, RUNES[arg].tier)));
      if (!fresh.length) { run.runes.splice(at, 0, arg); return false; }
      const got = pick(run, better.length ? better : fresh);
      gainRune(run, got); run.found = { rune: got, gave: arg };
    } else if (opt === 'b') { const r = genRunes(run, 1)[0]; if (!r) return false; run.gold -= o.gold; if (findRune(run, r)) run.found = { rune: r }; }
    else run.gold += 12;
  } else if (id === 'krag') {
    if (opt === 'a') {
      const free = freeRunes(run), leg = free.filter((x) => RUNES[x].tier === 3), rare = free.filter((x) => RUNES[x].tier === 2);
      const r = leg.length ? pick(run, leg) : rare.length ? pick(run, rare) : free[0];
      if (r && findRune(run, r)) run.found = { rune: r };
      run.bag.push(rockPiece(run), rockPiece(run));
    } else healPlayer(run, 8);
  } else if (id === 'ksiega') {
    if (opt === 'a') {
      loseHp(run, 8);
      const c = rytCards(run, 1)[0];
      if (c) { (run.ryty ||= {})[c.id] = ryt(run, c.id) + 1; if (c.id === 'kamien') { run.maxHp += 8; run.hp += 8; } run.found = { ryt: c.id }; } else run.gold += 40;
    } else run.gold += 25;
  } else if (id === 'tunel') {
    if (opt === 'a') { run.gold += 60; run.nextFight = { ...(run.nextFight || {}), zawal: true }; } else healPlayer(run, 6);
  } else if (id === 'zrodlo') {
    if (opt === 'a') {
      if (!COLORS.includes(arg)) return 'color';
      const free = run.bag.filter((p) => !p.curse && p.cells.some((c) => c.c !== arg));
      for (const p of shuffle(run, free).slice(0, 3)) for (const c of p.cells) c.c = arg;
    } else healPlayer(run, 8);
  } else if (id === 'mistrz') {
    if (opt === 'a') { loseHp(run, 6); run.train = (run.train || 0) + 1; } else run.nextFight = { ...(run.nextFight || {}), rada: true };
  } else if (id === 'skrzynia') {
    if (opt === 'a') { run.gold += 45; run.bag.push({ ...makePiece(run, 'I3', 'x'), curse: true }); } else run.gold += 10;
  } else if (id === 'kowal') {
    if (opt === 'a') { run.event.upgrade = 'bomb'; return 'pick'; }
    run.maxHp += 6; run.hp += 6;
  } else if (id === 'posag') {
    if (opt === 'a') run.mocStart = Math.max(run.mocStart || 0, 40); else run.gold += 25;
  } else if (id === 'runolamacz') {
    if (opt === 'a') {
      run.hp = Math.max(1, run.hp - 8);
      const c = powerCards(run, 1)[0];
      if (c?.k === 'power') run.powers.push({ id: c.id, lv: 1, ch: POWERS[c.id].cost[0] });
      else if (c?.k === 'evo') { const p = run.powers.find((q) => q.id === c.id); p.lv = 2; p.ch = Math.max(p.ch, powerCost(p)); }
      else run.maxHp += 4; // wszystko już masz: jego hart ducha
      run.event.got = c || { k: 'hp' };
    } else run.gold += 30;
  } else if (id === 'kuznia') {
    if (opt === 'a') { run.event.cost = 6; run.event.upgrade = run.bag.some((p) => canUpgrade(p, 'mono')) ? 'mono' : 'star'; return 'pick'; } // B-90: życie schodzi przy zatwierdzeniu, nie przy otwarciu okna
    run.gold += 35;
  } else if (id === 'herold') {
    if (opt === 'a') run.heraldMoc = true; else { run.maxHp += 6; run.hp += 6; }
  } else if (id === 'studnia') {
    if (opt === 'a') { run.gold -= 30; healPlayer(run, 20); } else healPlayer(run, 6);
  }
  if (run.swap) { run.stage = 'swap'; return true; } // 2.2: znaleziona runa i pełny pas
  nextFloor(run);
  return true;
}

export function takeReward(run, kind, i) {
  if (run.stage !== 'reward') return false;
  const r = run.reward;
  if (r.kind === 'boss') { if (kind !== 'skip') return false; r.done = true; return bossContinue(run); }
  if (kind === 'piece' && r.pieces[i]) run.bag.push(r.pieces[i]);
  else if (kind === 'rune' && r.runes[i]) gainRune(run, r.runes[i]);
  else if (kind === 'skip') { if (!['start', 'secret', 'find'].includes(r.kind) && (r.pieces.length || (r.cards && !r.took && run.floor > 0))) run.gold += ECON.skipPieceGold; }
  else return false;
  leaveReward(run);
  return true;
}

// ---------- sklep i odpoczynek ----------
function openShop20(run, sale = 1) { // sale: Kret z przeceną w Szczelinie (2.3)
  const cut = (n) => (sale === 1 ? n : Math.round(n * sale));
  const s = run.shop = { v20: true, removed: false, refresh: cut(ECON20.refresh), pieces: [], runes: [], smith: { price: cut(run.v23 ? SMITH23 : ECON20.smith), sold: false }, heal: { price: cut(ECON20.heal.price), sold: false }, ...(sale === 1 ? {} : { sale }) };
  const c = powerCards(run, 1)[0];
  if (c) s.power = { ...c, price: cut(c.k === 'evo' ? ECON20.evo : ECON20.power), sold: false };
  if (run.v22) { // złoto ma cel do końca wyprawy: miejsce w pasie (raz) i Trening (zawsze)
    if (!run.belt && beltGrows(run)) s.belt = { price: cut(BELT.price), sold: false };
    s.train = { price: cut(TRAIN.price + TRAIN.step * (run.trained || 0)), sold: false };
  }
  stockShop(run);
  run.stage = 'shop';
}
function stockShop(run) {
  const s = run.shop;
  s.pieces = [rewardPiece(run), rewardPiece(run), genPiece(run, 0.5)].map((p) => ({ p, price: Math.round(pieceValue(p, run.v23) * (0.9 + rnd(run) * 0.3) * (s.sale || 1)), sold: false }));
  s.runes = genRunes(run, 3).map((id) => ({ id, price: Math.round(ECON.shopRune[RUNES[id].tier] * (s.sale || 1)), sold: false }));
}
// Nowa dostawa: świeże runy i elementy (usługi bez zmian). Każda kolejna droższa.
export function refreshShop(run) {
  const s = run.shop;
  if (run.stage !== 'shop' || !s.v20 || run.gold < s.refresh) return false;
  run.gold -= s.refresh; if (run.v21) count(run, 'spent', s.refresh);
  s.refresh += Math.round(ECON20.refreshStep * (s.sale || 1));
  stockShop(run);
  return true;
}
// Kowal w sklepie: bomba albo gwiazda w wybranym elemencie, raz na wizytę.
export function shopSmith(run, uid, up) {
  const s = run.shop;
  if (run.stage !== 'shop' || !s?.smith || s.smith.sold || run.gold < s.smith.price || !['bomb', 'star'].includes(up)) return false;
  if (!applyUpgrade(run.bag.find((q) => q.uid === uid), up, !!run.v23)) return false;
  run.gold -= s.smith.price; s.smith.sold = true; if (run.v21) count(run, 'spent', s.smith.price);
  return true;
}
function openShop(run, sale = 1) {
  if (run.v20) return openShop20(run, sale);
  const pieces = [genPiece(run), genPiece(run), genPiece(run, 0.5)].map((p) => ({
    p, price: Math.round(pieceValue(p) * (0.9 + rnd(run) * 0.3)), sold: false,
  }));
  const runes = genRunes(run, 2).map((id) => ({ id, price: ECON.shopRune[RUNES[id].tier], sold: false }));
  run.shop = { pieces, runes, removed: false };
  run.stage = 'shop';
}

export function buy(run, kind, i, drop) {
  const s = run.shop;
  if (run.stage !== 'shop') return false;
  const item = kind === 'piece' ? s.pieces[i] : kind === 'rune' ? s.runes[i] : s[kind];
  if (!item || item.sold || run.gold < item.price) return false;
  if (kind === 'heal' && run.hp >= run.maxHp) return false;
  if (kind === 'power' && !gainPower(run, item)) return false;
  if (kind === 'rune') { const w = wearRune(run, item.id, drop); if (w !== true) return w; }
  if (kind === 'belt') run.belt = (run.belt || 0) + 1;
  if (kind === 'train') { heroUp(run, 1); run.trained = (run.trained || 0) + 1; }
  run.gold -= item.price; item.sold = kind !== 'train';
  if (run.v21) count(run, 'spent', item.price);
  if (kind === 'train') item.price += Math.round(TRAIN.step * (s.sale || 1)); // można trenować dalej, coraz drożej
  if (kind === 'piece') run.bag.push(item.p);
  else if (kind === 'heal') healPlayer(run, Math.round(run.maxHp * ECON20.heal.pct));
  return true;
}

export const removePrice = (run) => Math.round(run.removeCost * (run.shop?.sale || 1));
export function removePiece(run, uid) {
  const cost = removePrice(run);
  if (run.stage !== 'shop' || run.shop.removed || run.gold < cost || run.bag.length <= 5) return false;
  const k = run.bag.findIndex((p) => p.uid === uid);
  if (k < 0) return false;
  run.gold -= cost; if (run.v21) count(run, 'spent', cost);
  run.removeCost += ECON.removeStep;
  run.bag.splice(k, 1); run.shop.removed = true;
  return true;
}

export function leaveShop(run) { if (run.stage === 'shop') nextFloor(run); }

export function restHeal(run) {
  if (run.stage !== 'rest') return 0;
  const before = run.hp;
  run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * kragMods(run.krag || 0).rest));
  nextFloor(run);
  return run.hp - before;
}

export function restRecolor(run, uid, color) {
  if (run.stage !== 'rest' || !COLORS.includes(color)) return false;
  const p = run.bag.find((q) => q.uid === uid);
  if (!p || p.curse) return false;
  for (const c of p.cells) c.c = color;
  nextFloor(run);
  return true;
}

// 2.0: trzecia możliwość przy ognisku — przekuj element (bomba albo gwiazda).
export function restForge(run, uid, up) {
  if (run.stage !== 'rest' || !run.v20 || !['bomb', 'star'].includes(up)) return false;
  if (!applyUpgrade(run.bag.find((q) => q.uid === uid), up, !!run.v23)) return false;
  nextFloor(run);
  return true;
}

// ---------- meta ----------
// 1.6: bieg z punktu kontrolnego liczy tylko przebyte piętra (wcześniej start od Korony dawał +18 odłamków za nic)
export const floorsDone = (run) => Math.max(0, run.floor - (run.shortcut ? CHECKPOINTS[run.start || 2].floor : 0));
export function runShards(run) {
  return floorsDone(run) + (runWon(run) ? 10 + 2 * (run.krag || 0) : 0) + (runCrown(run) ? 15 : 0) + KAPRYS_NAGRODA.shards * (run.kaprysy || 0);
}

// Wynik biegu (rekord do pobicia): obrażenia + piętra + zwycięstwo, premia za krąg.
export function runScore(run) {
  const base = run.stats.dmg + floorsDone(run) * 100 + (runWon(run) ? 500 : 0) + (runCrown(run) ? 1000 : 0);
  return Math.round(base * (1 + 0.25 * (run.krag || 0)));
}
