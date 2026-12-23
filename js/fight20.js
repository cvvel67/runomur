// Scena walki 2.0 — stan, dotyk i animacja zdarzeń. Reguły liczy core.js, obraz rysuje fightview.js.
// Core oddaje listę zdarzeń ruchu; tu każde dostaje swoją chwilę na ekranie. Dotknięcie w trakcie
// kończy animacje od razu (flush), więc gracz nigdy nie czeka.
import * as G from './core.js';
import { BOARD, TRAY, ENEMIES, POWERS, GOALS, COMBOS, T21, regionOf, powerDesc } from './data.js';
import { drawSprite } from './art.js';
import { cellColor, cellLight } from './tiles.js';
import { createFx, clamp } from './fx.js';
import { createView, COL, pwName, fmtN } from './fightview.js';
import { intent20, ruchy, colorName, LESSONS, capText, bigHit, cellText, guardText } from './texts20.js';
import { sfx, buzz } from './audio.js';

// Każda z tych dróg kończy walkę. Nowe zakończenie musi się tu znaleźć, inaczej gra zostanie na scenie (B-89).
const ENDS = { enemyDead: 'enemyDead', flee: 'enemyDead', fly: 'enemyDead', playerDead: 'playerDead' };
const TIERS = [[120, 'MOCNY CIOS', '#ffe29a'], [250, 'POTĘŻNY CIOS', '#ffb347'], [500, 'MIAŻDŻĄCY CIOS', '#ff8a5c'], [1000, 'NISZCZYCIELSKI CIOS', '#ff8adf']];
const cap = (t) => t.replace(/^./, (x) => x.toUpperCase());
const PULSE = { r: 'zar', b: 'mroz', g: 'zywica', y: 'skapiec', x: 'kamieniarz' }; // runa gracza „odpowiada”, gdy pęka jej kolor
const SAME = ['c', 's', 'ice', 'hot', 'safe', 'slag', 'perm', 'pil', 'heart', 'seal', 'spore', 'fuse'];
const HIT_NAME = { ciernie: 'Ciernie', taran: 'Taran', rytual: 'Rytuał', crack: 'odprysk', fuse: 'ładunek', kolos: 'Kolos', heart: 'Serce', forge: 'Kucie' };
const PHASE = {
  murarz: ['MUR PĘKA', 'Teraz stawia pieczęcie i szykuje Zawalenie', '#ffb3a0'], szronowiec: ['SERCE LODU', 'Rozbij Serce: 2 linie przez nie albo Młot', '#9fe8ff'],
  hutnik: ['WYLEW', 'Leje lawę w kolumnę słabego punktu', '#ff9a5a'], pierwszy: ['OSTATNI MUR', 'Plansza zamyka się od góry', '#c9bcff'],
};

export function createFight20(canvas, hooks) {
  const ctx = canvas.getContext('2d'), fx = createFx(ctx), calm = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let queue = [], timers = [], wait = 0, freeze = 0, end = null, lessons = [], notes = [], fast = false, sounds = 0, lanes = [], tags = [], sums = {}, last = null, lastTry = 0;
  const S = { ctx, fx, hooks, run: null, view: null, L: null, W: 0, H: 0, dpr: 1, time: 0, reduced: false, busy: () => queue.length > 0 || wait > 0 };
  const V = createView(S);

  // ---------- czas gry ----------
  // Opóźnienia liczą się w czasie gry, więc zatrzymanie kadru (freeze) wstrzymuje wszystko naraz. Po flush nie są potrzebne: sync ustawia stan końcowy.
  const later = (sec, fn) => { if (!fast) timers.push({ t: S.time + sec, fn }); };
  const play = (name, ...a) => { if (fast && ++sounds > 3) return; sfx[name](...a); };
  const hold = (sec) => { if (!S.reduced && !fast) freeze = Math.max(freeze, sec); };
  const quake = (p) => { S.shake = Math.max(S.shake, p); };
  const has = (id) => G.has(S.run, id);

  function enter(run) {
    const f = run.fight, def = ENEMIES[f.enemy.id], fresh = f.moves === 0;
    queue = []; timers = []; wait = 0; freeze = 0; end = null; lessons = []; notes = []; lanes = []; tags = []; sums = {}; last = null; fx.clear();
    Object.assign(S, { run, reduced: !!calm?.matches, drag: null, preview: null, sel: null, pressed: null, aim: null, stuck: !!f.stuck, badTap: null, rerollArm: -9, trayBorn: {},
      toast: null, lesson: null, common: null, again: null, plate: null, big: null, intro: null, count: null, bolts: [], shake: 0, flash: 0, red: 0 });
    V.layout();
    S.view = {
      board: f.board.map((c) => (c ? { ...c, born: -1 } : null)), ehp: f.enemy.hp, ehpShow: f.enemy.hp, eblock: f.enemy.block, hp: run.hp, hpShow: run.hp, block: f.block,
      gold: run.gold, goldShow: run.gold, streak: f.streak, miss: f.miss, intent: G.currentIntent(run), timer: f.enemy.timer, weak: f.weak, moc: f.moc || 0, mocShow: f.moc || 0,
      eFlash: 0, eLunge: 0, eShake: 0, pose: 0, strike: false, hitT: -9, blockFlash: 0, dead: 0, enterT: S.time, phase2: f.enemy.phase === 2, pw: run.powers.map((p) => p.ch), pwFlash: {}, runePulse: {}, slide: null, crumble: false,
      runBest: (run.hist || []).reduce((m, h) => Math.max(m, h.best || 0), 0), record: false,
    };
    if (fresh && def.boss && !f.introSeen) S.intro = { t: 0, id: f.enemy.id };
    else if (fresh && !f.guide) { S.plate = plate(run, f, def); dropIn(0.2); }
    if (f.retry && fresh) notes.push({ title: 'Drugie podejście', text: 'Ta sama walka od początku, z życiem sprzed niej. Kolejna przegrana kończy wyprawę.', life: 4.5 });
    // 2.1: zasada wroga i regionu ma pierwszeństwo przed kartami ogólnymi (patrz teach).
    const common = () => { if (f.enemy.aff && !def.boss && !f.guide) teach('aff'); if (f.ch) teach('goal'); };
    if (!run.v21) common();
    if (f.wind) teach('wind');
    announce(S.view.intent);
    if (f.board.some((c) => c?.ice)) teach('ice');
    if (f.board.some((c) => c?.hot)) teach('heat');
    if (run.v21) common();
  }
  function plate(run, f, def) {
    const R = V.region(), g = f.ch && GOALS[f.ch.id], kind = f.gap ? 'Elita ze Szczeliny' : f.chief ? 'Herszt' : { elite: 'Elita', vault: 'Skarbiec', boss: 'Strażnik' }[f.kind] || 'Walka';
    const o = f.open && intent20(f.open.k === 'mirror' ? { k: 'gruz', v: 2 } : f.open, run); // 2.3: co wróg zdążył zrobić, zanim zaczniesz
    return { t: 0, life: (g ? 1.8 : 1.3) + (o ? 0.4 : 0), k: `${R.name} ${run.floor - R.from + 1}/6 · ${kind}`, title: V.placeName(f) || def.name, goal: g?.desc, gold: f.ch?.gold, open: o && { icon: o.icon, col: o.col, t: `Wróg zaczął pierwszy: ${o.label}` } };
  }
  // Układ placu wpada na planszę rzędami od dołu.
  function dropIn(delay) {
    if (S.reduced) return;
    const n = S.view.board.filter(Boolean).length; if (!n) return;
    S.view.board.forEach((c, i) => { if (c) Object.assign(c, { drop: true, born: S.time + delay + (BOARD - 1 - Math.floor(i / BOARD)) * 0.05 + (i % BOARD) * 0.02 }); });
    for (let k = 0; k < Math.min(5, n); k++) later(delay + 0.2 + k * 0.08, () => sfx.land());
  }

  // ---------- podpowiedzi ----------
  // Karta przychodzi wtedy, gdy na planszy dzieje się to, o czym mówi. Karty ogólne (2.1) nie ustawiają się w kolejkę:
  // najwyżej jedna na walkę i nigdy zaraz po innej karcie. Pominięta wróci przy następnej okazji, bo nie jest jeszcze odhaczona.
  const COMMON = ['close', 'aff', 'goal', 'pil'];
  function teach(id) {
    if (!LESSONS[id] || lessons.includes(id) || S.lesson?.id === id) return;
    const common = S.run.v21 && COMMON.includes(id); if (common && (S.common || S.lesson || lessons.length)) return;
    if (!hooks.lesson?.(id)) return; lessons.push(id); if (common) S.common = id;
  }
  // Karta zamknięta ruchem w pierwszej chwili nie została przeczytana: wraca raz, po tym ruchu.
  const READ_T = 1;
  function closeLesson(byMove) {
    const l = S.lesson; S.lesson = null; if (!l) return;
    if (byMove && l.t < READ_T && !l.again) { lessons.unshift(l.id); S.again = l.id; return; }
    hooks.lesson(l.id, true, l.t); sfx.page();
  }
  const announce = (it) => { if (it && ['steal', 'mirror', 'eat'].includes(it.k)) teach(it.k); if (S.run.v21 && bigHit(S.run, it)) teach('big'); };
  const tell = (title, text, life = 4) => { S.toast = { t: 0, life, title, text }; };
  function discover(tags) {
    for (const id of hooks.combo?.(tags) || []) { const c = COMBOS.find((q) => q.id === id); if (c && id !== 'linia') { const t = (S.run.v21 && c.eff21) || c.how20 || c.how; notes.push({ title: `Nowe combo: ${c.name}`, text: t.length > 64 ? `${t.split('. ')[0].replace(/\.$/, '')}.` : t, life: 3 }); } }
  }

  // ---------- napisy ----------
  // Każdy napis ma swoje miejsce (2.1, audyt nr 9): komunikaty nad planszą stoją w pasach, liczba ciosu nad wrogiem,
  // dopiski pod nią wierszami, a przerwany zamiar jest stemplem na polu zamiaru. Dzięki temu nic nie leży na sobie.
  const LANE = 36, laneY = () => (S.big ? S.L.by + S.L.size * 0.34 + (S.big.text ? 59 : 46) + 24 : S.L.by + 26);
  const alive = (q) => !!q && q.t < q.life * 0.85;
  function free(arr, n) { // pierwszy wolny wiersz; gdy wszystkie zajęte, najstarszy napis ustępuje
    let k = 0; while (k < n && alive(arr[k])) k++; if (k < n) return k;
    k = arr.reduce((m, q, i) => (q.t > arr[m].t ? i : m), 0); arr[k].life = 0; return k;
  }
  function say(text, col = '#fff', size = 24, o = {}) {
    const k = free(lanes, 4); lanes[k] = fx.text(text, S.W / 2, laneY() + k * LANE, col, size, o.life || 1.15, -14, { ...o, max: S.L.size + 6, board: true });
  }
  function big(o) { fx.hush(); lanes = []; S.count = null; S.big = { t: 0, ...o }; }
  // Seria tego samego (trzy ciosy, złoto z linii i z celu) sumuje się w jednej rosnącej liczbie.
  function sum(key, n, fmt, make) {
    const s = sums[key]; if (s && alive(s.q) && Math.sign(s.n) === Math.sign(n)) { s.n += n; Object.assign(s.q, { text: fmt(s.n), t: Math.min(s.q.t, 0.06), y: s.q.y0 }); return s.q; }
    const q = make(fmt(n)); sums[key] = { n, q }; return q;
  }
  const signed = (n) => `${n > 0 ? '+' : '−'}${Math.abs(n)}`;
  const nearHp = (n, col, size = 22) => { const p = V.playerParts().hp; sum(n > 0 ? 'heal' : 'hurt', n, signed, (t) => fx.text(t, p.x + (n > 0 ? 84 : 30), p.y - 8, col, size, 0.95, -20, { max: 50 })); };
  const goldText = (n, o = {}) => { const g = V.goldPos(); sum('gold', n, signed, (t) => fx.text(t, g.x + 24, g.y + 16, COL.gold, 14, 1, -2, o)); };
  const tagBox = () => { const b = V.spriteBox(), x = S.L.col.x + 56, low = b.bottom - 4, y = b.cy + 10, r = Math.max(15, Math.min(21, (low - y) / 2)); return { x: (x + b.right + 5) / 2, w: b.right + 5 - x, y, r }; };
  const tag = (text, col, size) => { const b = tagBox(), k = free(tags, 3); return (tags[k] = fx.text(text, b.x, b.y + k * b.r, col, Math.min(size, b.r - 2, 19), 1.05, -4, { max: b.w })); };
  const overEnemy = (text, col, size = 18) => { tag(text, col, size); }; // dopisek pod liczbą ciosu, w kolumnie wroga
  const tagSum = (name, n, col, size = 18) => { sum(`tag:${name}`, n, (v) => `${name} ${signed(v)}`.trim(), (t) => tag(t, col, size)); };
  const pulse = (id) => { if (id && S.run.runes.includes(id)) S.view.runePulse[id] = S.time; };

  // ---------- licznik: runy → mnożniki → cios ----------
  // Najpierw pękają runy i nabijają bazę, potem wskakują mnożniki, a gotowa liczba leci w cel.
  const VAL = { dmg: 0, block: 1, heal: 2, gold: 3 };
  const mainKind = (e) => (e.dmg > 0 ? 'dmg' : e.block > 0 ? 'block' : e.heal > 0 ? 'heal' : e.gold > 0 ? 'gold' : null);
  function target(kind) { const p = V.playerParts(), m = V.enemyMid(), g = V.goldPos(); return kind === 'dmg' || kind === 'burza' ? m : kind === 'gold' ? g : { x: p[kind === 'heal' ? 'hp' : 'block'].x + 14, y: p.hp.y + 12 }; }
  function centre(ids) { let x = 0, y = 0; for (const i of ids) { const p = V.cellMid(i); x += p.x; y += p.y; } return { x: x / ids.length, y: y / ids.length }; }
  function counter(kind, c) {
    const L = S.L, t = target(kind), busy = lanes.reduce((m, q, k) => (alive(q) ? k : m), -1), top = busy < 0 ? L.by + 44 : Math.min(laneY() + busy * LANE + 52, L.by + L.size - 90); // licznik rośnie pod nagłówkami, nie na nich
    return { v: 0, raw: 0, kind, x: clamp(c.x, L.bx + 78, L.bx + L.size - 78), y: clamp(c.y - 6, top, L.by + L.size - 62), pop: -9, label: '', tx: t.x, ty: t.y };
  }
  function stepsFor(e, kind) {
    if (kind === 'gold') return e.lines > 1 ? [{ t: 'linie', x: e.lines, r: [] }] : [];
    const quiet = (q) => /^(poziom|Ryt|Łowczyni)/.test(q.t), out = [], guard = e.dmult != null && kind !== 'dmg'; // 2.2: pancerz i leczenie rosną tylko od układu
    let base = 1; for (const q of e.steps || []) { if (guard && !q.def) continue; if (quiet(q)) base *= q.x; else if (q.flat == null || kind === 'dmg') out.push(q); } // stałe premie wchodzą od razu w bazę
    out.base = base;
    if (out.length > 6) { const rest = out.splice(5); out.push(rest.reduce((a, q) => (q.x ? { ...a, x: a.x * q.x } : a), { t: 'razem', x: 1, r: rest.flatMap((q) => q.r || []) })); }
    return out;
  }
  const applyStep = (c, q) => { if (q.x) c.raw *= q.x; else if (q.flat != null) c.raw += q.flat; else if (q.add) c.raw += c.unit * q.add; c.v = Math.round(c.raw); };
  function spark(s, p) {
    const pp = V.playerParts(), to = { b: { x: pp.block.x + 12, y: pp.block.y + 12 }, g: { x: pp.hp.x + 12, y: pp.hp.y + 12 }, y: V.goldPos() }[s.c];
    if (to) fx.fly(p.x, p.y, to.x, to.y, cellColor(s), { life: 0.38, size: 5, k: s.c === 'y' ? 'coin' : 'spark' });
  }
  function popCells(list, Tp, vals, k, c, streak, stays) {
    const view = S.view, n = list.length;
    list.forEach((s, j) => {
      const d = n > 1 ? Tp * j / (n - 1) : 0, p = V.cellMid(s.i), keep = stays && s.c !== 'x';
      view.board[s.i] = { ...(view.board[s.i] || s), born: -1, [keep ? 'zap' : 'pop']: S.time + d };
      later(d, () => {
        fx.burst(p.x, p.y, cellLight(s), 3, 150, S.L.cell * 0.11); if (j % 2 === 0) spark(s, p);
        if (c) { c.raw += (vals?.[s.i]?.[k] || 0) * c.k0; c.v = Math.round(c.raw); c.pop = S.time - 0.07; }
        if (n < 14 || j % 2 === 0) sfx.pop(Math.floor(j * Math.min(1, 9 / n)), streak);
        pulse(PULSE[s.c]); if (s.s === 'bomb') pulse('saper');
      });
      if (!keep) later(d + 0.17, () => { const q = { ...s, born: S.time }; delete q.i; delete q.ice; view.board[s.i] = s.ice ? q : null; }); // skuta runa zostaje, pęka tylko lód
    });
  }
  function gains(e) { // pancerz i złoto dochodzą razem z końcem liczenia (życie ma własne zdarzenie)
    const view = S.view;
    if (e.block) { const n = Math.max(0, Math.min(G.blockCap(S.run) - view.block, e.block)); view.block += n; view.blockFlash = 1; play('armor'); view.blockD = { n, t: S.time }; } // pokazujemy, ile weszło: nadmiar ponad limit przepada
    if (e.gold) { view.gold += e.gold; view.goldPop = S.time; play('coin'); goldText(e.gold); }
  }
  function headline(e) {
    const t = e.empty ? 'CZYSTA PLANSZA!' : e.diag?.length ? 'WIELKI KRZYŻ!' : e.tags?.includes('krzyz') ? 'KRZYŻ!' : e.mixLines ? 'MOZAIKA!' : e.monoLines ? 'JEDNOLITA!' : e.lines >= 4 ? 'POCZWÓRNIE!' : e.lines === 3 ? 'POTRÓJNIE!' : e.lines === 2 ? 'PODWÓJNIE!' : null;
    if (t) say(t, e.empty ? COL.good : '#ffe9b8', e.lines >= 3 || e.empty ? 36 : 30, { head: true, life: 1.2 });
  }
  const pillarsIn = (e) => S.view.board.flatMap((c, i) => (c?.pil && (e.rows?.includes(Math.floor(i / BOARD)) || e.cols?.includes(i % BOARD)) ? [i] : []));
  function doClear(e) {
    const view = S.view, L = S.L, kind = mainKind(e), ids = e.snapshot.map((s) => s.i), c0 = e.by === 'move' && last ? last : centre(ids);
    const list = e.snapshot.map((s) => ({ s, d: Math.hypot(V.cellMid(s.i).x - c0.x, V.cellMid(s.i).y - c0.y) })).sort((a, b) => a.d - b.d).map((q) => q.s);
    view.streak = e.streak; view.miss = 0; view.streakPop = S.time; headline(e); if (e.tags) discover(e.tags);
    if (e.guarded && e.guardC && !kind) say(`${cap(colorName(e.guardC))} nic mu nie robi: ma odporność`, '#dbe5e4', 19, { delay: 0.1, life: 1.6 });
    else if (e.guarded) say(`odporność: ${guardText(S.run, e.guarded)}`, '#c3cfd0', 15, { delay: 0.25, life: 1 });
    if (e.freshN && e.by === 'move' && !S.run.fight.guide && S.run.stats.clears > 1) later(0.35, () => teach('close')); // 2.3: element domykający liczy się podwójnie
    if (e.snapshot.some((q) => q.seal)) say('PIECZĘĆ PĘKA!', COL.gold, 20, { delay: 0.2 });
    if (e.fist) pulse('lichwiarz');
    const held = pillarsIn(e); if (held.length) { held.forEach((i) => { if (view.board[i]) view.board[i].zap = S.time + 0.06; }); later(0.3, () => teach('pil')); } // filar mignie razem z linią i zostaje
    quake(2 + e.lines * 2); buzz(e.lines > 1 ? 26 : 12);
    if (fast || !kind) { popCells(list, 0.2, null, 0, null, e.streak); if (fast) for (const s of list) view.board[s.i] = null; gains(e); return 0.24; }
    const Tp = clamp(0.1 + 0.016 * list.length, 0.18, 0.36), steps = stepsFor(e, kind), c = counter(kind, centre(ids)); let t = Tp + 0.05;
    c.k0 = steps.base || 1; S.count = c; popCells(list, Tp, e.vals, VAL[kind], c, e.streak);
    later(Tp + 0.02, () => { c.raw = (e.base?.[kind] ?? c.raw) * c.k0; c.unit = c.raw; c.v = Math.round(c.raw); if (e.fist && kind === 'dmg') { c.label = `+${e.fist} Złota Pięść`; c.pop = S.time; } });
    steps.forEach((q, k) => {
      later(t, () => {
        if (q.x) c.unit = e.base[kind] * c.k0; // gwiazda dokłada całą bazę
        applyStep(c, q); c.label = `${q.x ? `×${fmtN(q.x)}` : `+${q.flat ?? q.add}`} ${q.t}`; c.labelCol = q.t === 'słaby punkt' ? COL.good : '#ffe08a'; c.pop = S.time; sfx.mult(k); (q.r || []).forEach(pulse); quake(2 + k); buzz(8);
      });
      t += k < 3 ? 0.125 : 0.085;
    });
    const big = steps.length > 2 || e.dmg / S.run.fight.enemy.maxHp > 0.35; t += big ? 0.13 : 0.05;
    later(t, () => { c.v = e[kind]; c.fly = S.time; c.label = ''; sfx.whoosh(); });
    t += 0.16; later(t - 0.02, () => { S.count = null; gains(e); });
    return t;
  }
  // Burza: pioruny, fala wybuchów przez całą planszę i jedna wielka liczba.
  function doStorm(e) {
    const view = S.view, L = S.L; discover(['burza']); view.moc = 0; S.flash = Math.max(S.flash, 0.3); quake(13); buzz([30, 30, 60, 30, 90]); play('storm', e.cells.length); hold(0.07);
    say(e.echo ? 'ECHO BURZY!' : 'RUNICZNA BURZA!', COL.storm, 34, { head: true, life: 1.4 }); if (e.echo) pulse('echo'); pulse('burzowiec');
    if (e.snapshot.some((q) => q.seal)) say('PIECZĘCIE PĘKAJĄ!', COL.gold, 20, { delay: 0.4 });
    if (fast) { for (const s of e.snapshot) if (!e.echo || s.c === 'x') view.board[s.i] = null; gains(e); return 0; }
    const list = [...e.snapshot].sort((a, b) => a.i % BOARD - b.i % BOARD || a.i - b.i), Tp = 0.34, base = e.dmg / e.mult, c = e.dmg > 0 ? counter('burza', { x: L.bx + L.size / 2, y: L.by + L.size * 0.55 }) : null;
    list.filter((_, k) => k % Math.ceil(list.length / 7) === 0).forEach((s, k) => {
      const p = V.cellMid(s.i), pts = [[p.x + (Math.random() - 0.5) * 90, L.by - 60]]; for (let q = 1; q < 6; q++) pts.push([pts[0][0] + (p.x - pts[0][0]) * q / 6 + (Math.random() - 0.5) * 34, L.by - 60 + (p.y - L.by + 60) * q / 6]); pts.push([p.x, p.y]);
      S.bolts.push({ t: S.time + k * 0.045, p: pts });
    });
    if (c) { c.k0 = 1; S.count = c; }
    popCells(list, Tp, Object.fromEntries(list.map((s) => [s.i, [base / list.length]])), 0, c, 3, e.echo); // Echo: runy biją, ale zostają na planszy
    let t = Tp + 0.06; if (!c) { later(t, () => gains(e)); return t; }
    later(t, () => { c.v = e.dmg; c.label = `×${fmtN(e.mult)} Burza`; c.pop = S.time; sfx.mult(4); quake(8); }); t += 0.3;
    later(t, () => { c.fly = S.time; c.label = ''; sfx.whoosh(); }); t += 0.16;
    later(t - 0.02, () => { S.count = null; gains(e); });
    return t;
  }

  function enemyHit(e) {
    const view = S.view, en = S.run.fight.enemy, m = V.enemyMid(), p = clamp(e.amount / en.maxHp, 0, 1), main = e.src === 'clear' || e.src === 'burza';
    view.ehp = e.hp; view.eblock = e.block;
    if (e.absorbed) { view.eblockPop = S.time; tagSum('pancerz', -e.absorbed, COL.block, 17); play('armor'); }
    if (e.stone) overEnemy(e.stone === 2 ? 'PĘKNIĘCIE ×1,5!' : 'kamień tłumi', e.stone === 2 ? '#ffe08a' : '#c9c2b4', e.stone === 2 ? 19 : 16);
    if (e.shield) overEnemy('Serce: ×½', '#9fe8ff', 16);
    if (e.gate > 0) teach(ENEMIES[en.id].boss ? 'gate' : 'egate');
    if (e.amount <= 0) { if (e.absorbed) view.eShake = 0.3; return 0.14; }
    view.eFlash = 1; view.hitT = S.time; view.eShake = Math.min(1, 0.3 + p); fx.burst(m.x, m.y, '#efe6d8', main ? 8 + Math.round(p * 12) : 5, 230, 5.5);
    if (main) fx.text(`−${e.amount}`, m.x, m.y - 14, e.src === 'burza' ? COL.storm : '#ffffff', clamp(26 + p * 44, 28, 60), 1.15, -40, { max: 144 });
    else tagSum(HIT_NAME[e.src] || '', -e.amount, '#ffd9a8', 19);
    play('impact', p); buzz(Math.round(12 + p * 60)); quake(3 + p * 15); hold(main ? 0.02 + Math.min(0.1, p * 0.2) : 0);
    if (main) {
      if (view.runBest > 0 && e.amount > view.runBest * 1.05 && !view.record) { view.record = true; say('REKORD WYPRAWY!', '#ffe08a', 20, { delay: 0.15, life: 1.1 }); }
      const t = e.gate > 0 && e.hp > 0 ? [0, 'PEŁNY CIOS!', '#ffe08a'] : TIERS.filter(([n]) => e.amount >= n).at(-1); if (t) { // strażnik nie odda więcej naraz: to najlepszy możliwy cios, a nie strata
        say(t[1], t[2], 28, { head: true, life: 1.1 }); S.flash = Math.max(S.flash, 0.1 + Math.max(1, TIERS.indexOf(t)) * 0.07); }
    }
    return 0.16;
  }

  // ---------- akcje wroga ----------
  // Pocisk leci po łuku od wroga do każdego pola; klocek pojawia się przy uderzeniu.
  function hurl(cells, col, make, o = {}) {
    const m = V.enemyMid(), gap = Math.min(0.05, 0.36 / Math.max(1, cells.length)), T = 0.25; if (!cells.length) return 0.1;
    if (fast) { for (const i of cells) S.view.board[i] = { ...make(i), born: -1 }; return 0; }
    play('throwIt');
    cells.forEach((i, k) => {
      const p = V.cellMid(i), d = k * gap;
      fx.fly(m.x, m.y, p.x, p.y, col, { k: 'shot', delay: d, life: T, size: o.size || 7, cx: (m.x + p.x) / 2 + (Math.random() - 0.5) * 40, cy: Math.min(m.y, p.y) - 34 - Math.random() * 30 });
      later(d + T, () => { S.view.board[i] = { ...make(i), born: S.time }; fx.burst(p.x, p.y, col, 4, 120, S.L.cell * 0.1); if (k < 6) (o.snd ? sfx[o.snd]() : sfx.land()); });
    });
    later((cells.length - 1) * gap + T, () => { quake(o.quake || 4); buzz(16); });
    return (cells.length - 1) * gap + T + 0.12;
  }
  function change(cells, fn, col, gap = 0.04) { // zmiana w miejscu (runa → gruz, lód na runie…)
    cells.forEach((i, k) => {
      const go = () => { const q = fn(S.view.board[i] || {}, i); S.view.board[i] = q && { ...q, born: S.time }; const p = V.cellMid(i); fx.burst(p.x, p.y, col, 5, 140, S.L.cell * 0.1); };
      if (fast) go(); else later(k * gap, go);
    });
    return cells.length * gap + 0.14;
  }
  const rowIds = (r) => [...Array(BOARD)].map((_, x) => G.idx(x, r));
  function playerHit(e) {
    if (S.run.v23 && e.src === 'atk' && S.view.eLunge < 0.2) S.view.eLunge = 0.8; // seria ciosów: każdy cios to osobny ruch
    const view = S.view, p = V.playerParts(), n = clamp(e.amount / S.run.maxHp, 0, 1); view.hp = e.hp; view.block = e.block;
    if (e.src !== 'burn') fx.slash(p.hp.x + p.hp.w * 0.62, p.hp.y + 12, S.L.col.w * 0.62, e.amount > 0 ? '#ff6a6a' : COL.block, 0, -0.16);
    if (e.blocked) { view.blockFlash = 1; view.blockD = { n: -e.blocked, t: S.time }; if (e.amount <= 0) say('Pancerz zatrzymał cios', COL.block, 20); play('armor'); }
    if (e.amount > 0) {
      nearHp(-e.amount, COL.danger, 28 + n * 16); play('hurt'); buzz(Math.round(40 + n * 90)); S.red = Math.min(1, 0.35 + n * 1.4); quake(5 + n * 18); hold(n > 0.2 ? 0.05 : 0);
      if (e.capped) { say('limit ciosu', '#ffd9a8', 15); teach('cap'); }
    } else quake(3);
    return 0.24;
  }
  function kill() {
    const view = S.view, f = S.run.fight, def = ENEMIES[f.enemy.id], sb = V.spriteBox(), size = V.spriteSize(), L = S.L, T = def.boss ? 2.1 : def.elite ? 1.35 : 1.05;
    view.ehp = 0; if (view.dead) return 0.4;
    if (!fast) {
      const cv = document.createElement('canvas'), w = size * 1.24, h = size * 1.08; cv.width = Math.ceil(w * S.dpr); cv.height = Math.ceil(h * S.dpr); const c = cv.getContext('2d'); c.scale(S.dpr, S.dpr);
      drawSprite(c, f.enemy.id, w / 2, h - 3, size, S.time, 0.16, V.spriteOpts()); fx.shatter(cv, sb.cx - w / 2, sb.bottom - h + 3, w, h, sb.bottom + 5, def.boss ? 1.5 : 1);
    }
    view.dead = S.time || 0.01; view.intent = null; view.weak = null; view.crumble = true; S.count = null;
    view.board.forEach((c, i) => { if (c && c.pop == null) { c.gone = S.time + 0.1 + (BOARD - 1 - Math.floor(i / BOARD)) * 0.045 + Math.random() * 0.14; c.vx = (Math.random() - 0.5) * 130; } });
    S.flash = def.boss ? 0.42 : 0.26; quake(def.boss ? 20 : 11); hold(def.boss ? 0.22 : 0.09); buzz(def.boss ? [60, 40, 60, 40, 160] : [30, 40, 60]); play('shatter', !!def.boss); later(0.22, () => (def.boss ? sfx.bossKill() : sfx.kill()));
    if (def.boss) big({ life: T, k: def.title.toUpperCase(), title: 'POKONANY!', col: COL.gold });
    payout(0.3); if (!def.boss) say(def.elite ? 'ELITA POKONANA!' : 'ZWYCIĘSTWO!', '#ffe9b8', 34, { head: true, delay: 0.12, life: T });
    return T;
  }
  function payout(delay) { // monety z wroga do sakiewki; licznik dochodzi do prawdziwej kwoty z core
    const view = S.view, sum = S.run.gold - view.gold; if (sum <= 0) return;
    const m = V.enemyMid(), g = V.goldPos(), n = clamp(Math.round(sum / 3), 4, 14);
    for (let k = 0; k < n; k++) fx.fly(m.x + (Math.random() - 0.5) * 60, m.y + (Math.random() - 0.5) * 50, g.x, g.y, COL.gold, { k: 'coin', delay: delay + k * 0.035, life: 0.45, size: 7, hit: () => { if (S.view === view) { view.goldPop = S.time; sfx.coinTick(k); } } });
    if (fast) view.gold = S.run.gold; else later(delay + 0.42, () => { view.gold = S.run.gold; });
    goldText(sum, { delay: delay + 0.45 });
  }
  function death(e) {
    const view = S.view; S.red = 1; quake(16); hold(0.16); buzz([80, 60, 160]); play('collapse'); view.weak = null;
    later(0.05, () => { view.crumble = true; });
    view.board.forEach((c, i) => { if (!c) return; const d = Math.hypot(i % BOARD - 3, Math.floor(i / BOARD) - 3) * 0.05; later(d, () => { view.board[i] = { c: 'x', born: -1, gone: S.time + 0.35 + Math.random() * 0.25, vx: (Math.random() - 0.5) * 90 }; }); });
    if (e.retry) { big({ life: 2, k: 'PRZEGRANA WALKA', title: 'DRUGIE PODEJŚCIE', text: 'Walka zacznie się od nowa, z życiem sprzed niej', col: COL.good }); return 2; }
    return 1.35;
  }

  // Poza wroga (2.3): −1 to zamach (po następnym ruchu padnie cios), 1 to cios, a ujemny gest towarzyszy pancerzowi, klątwie i reszcie.
  function posing(v, dt) {
    const goal = !S.run.v23 || S.run.fight.over ? 0 : v.eLunge > 0.25 ? (v.strike ? 1 : -0.7) : v.timer <= 1 && G.ATTACKS.includes(v.intent?.k) ? -1 : 0;
    v.pose = S.reduced ? goal : v.pose + (goal - v.pose) * Math.min(1, dt * (goal > 0 ? 26 : goal ? 9 : 7));
    if (Math.abs(v.pose - goal) < 0.01) v.pose = goal;
  }

  // ---------- zdarzenia ----------
  const ON = {
    place(e) {
      for (const c of e.cells) S.view.board[G.idx(c.x, c.y)] = { c: c.c, s: c.s, born: S.time };
      last = centre(e.cells.map((c) => G.idx(c.x, c.y))); play('place', e.cells.length); buzz(8);
      for (const c of e.cells) { const p = V.cellMid(G.idx(c.x, c.y)); fx.burst(p.x, p.y + S.L.cell * 0.4, 'rgba(214,226,222,.6)', 1, 60, 3); }
      return 0.03;
    },
    clear: doClear, burza: doStorm, enemyHit, playerHit, enemyDead: kill, playerDead: death,
    heal(e) { S.view.hp = e.hp; if (e.amount > 0) { play('heal'); nearHp(e.amount, COL.heal); } return 0; },
    intent(e) { const v = S.view, atk = G.ATTACKS.includes(e.intent.k); v.eLunge = 1; v.strike = atk; v.intentT = S.time; if (atk) play('lunge'); if (e.intent.k === 'curse') say('KLĄTWA: głaz w worku', '#d7ff7a', 20); return atk ? 0.17 : 0.14; },
    nextIntent(e) { Object.assign(S.view, { rodMoc: null, intent: e.intent, timer: e.timer, weak: e.weak, intentT: Math.max(S.time, V.brokeEnd()) }); announce(e.intent); if (S.run.fight.wind) teach('wind'); return 0; },
    timer(e) { S.view.timer = e.timer; if (e.timer === 1) play('warn'); return 0; },
    phase(e) {
      const [title, text, col] = PHASE[S.run.fight.enemy.id] || ['FAZA 2', '', COL.gold]; Object.assign(S.view, { was: { it: S.view.intent, n: S.batch }, intent: e.intent, timer: e.timer, weak: e.weak, phase2: true, intentT: S.time });
      const rage = S.run.v21 && T21.rage[regionOf(S.run.floor)] ? ', działa też szybciej' : '';
      big({ life: e.kept ? 2.6 : 2.3, k: 'DRUGA FAZA', title, text: e.kept ? 'Najpierw padnie cios, który już zapowiedział' : text + rage, col }); play('storm', 8); quake(16); hold(0.12); buzz([40, 30, 80]); return 1;
    },
    enrage(e) { if (e.intent) S.view.intent = e.intent; overEnemy('WŚCIEKŁY! +3', '#ff8d7d', 19); quake(7); play('gruz'); return 0.26; },
    enemyArm(e) {
      const v = S.view; v.eblock = e.block; v.eblockPop = S.time; tagSum(e.temper && e.n ? 'hartuje się' : 'pancerz', e.amount, COL.block); play('armor'); return 0.22;
    },
    enemyHeal(e) { S.view.ehp = e.hp; if (e.amount) tagSum('leczy się', e.amount, COL.heal); play('heal'); return 0.24; },
    gruz(e) {
      if (e.eat) { const m = V.enemyMid(); e.cells.forEach((i, k) => { const p = V.cellMid(i); fx.fly(p.x, p.y, m.x, m.y, cellColor({ c: e.eat }), { delay: k * 0.04, life: 0.3, size: 6 }); }); say(`Pożera: ${colorName(e.eat)}`, '#ff9ae0', 21); return change(e.cells, () => ({ c: 'x' }), '#9aa5a3'); }
      if (e.wall != null) { say('MUR!', '#e8c39a', 28); e.cells.forEach((i, k) => { S.view.board[i] = { c: 'x', born: fast ? -1 : S.time + k * 0.05, drop: true }; }); for (let k = 0; k < 4; k++) later(0.2 + k * 0.07, () => sfx.land()); later(0.3, () => quake(8)); return 0.5; }
      if (e.seal) say('PIECZĘCIE!', '#ff9a86', 24);
      return hurl(e.cells, e.seal ? '#ff8a78' : '#a9b3b0', () => ({ c: 'x', seal: !!e.seal }));
    },
    crush(e) { quake(20); hold(0.08); say('ZAWALENIE!', '#ff8a78', 34, { head: true }); play('shatter', true); return change(S.view.board.flatMap((c, i) => (c?.seal ? [i] : [])), (c) => ({ ...c, seal: undefined }), '#ff8a78', 0.02) + (e.seals ? 0.1 : 0); },
    heart(e) { teach('heart'); say('SERCE BIJE!', '#9fe8ff', 26, { head: true }); play('frost'); return hurl([e.i], '#9fe8ff', () => ({ c: 'x', heart: true, ice: true }), { size: 11, snd: 'frost' }); },
    heartBreak(e) {
      const m = V.enemyMid(); big({ life: 1.6, k: `CIOS ${e.dmg}`, title: 'SERCE PĘKA!', text: `Szronowiec ogłuszony: +${ruchy(e.stun)}`, col: '#ff9ab0' });
      fx.burst(m.x, m.y, '#9fe8ff', 26, 320, 7); hold(0.12); quake(17); buzz([40, 40, 120]); play('shatter', true); S.view.eShake = 1; S.view.eFlash = 1; return 0.7;
    },
    wave(e) {
      teach('ice'); say('LODOWA FALA!', '#9fe8ff', 28, { head: true }); play('frost');
      e.cells.forEach((i, k) => { S.view.board[i] = { c: 'x', ice: true, born: fast ? -1 : S.time + k * 0.04, drop: true }; }); later(0.3, () => quake(8));
      return Math.max(0.5, change(e.iced || [], (c) => ({ ...c, ice: true }), '#d8f6ff'));
    },
    freeze(e) { teach('ice'); say(e.frost ? 'ZAMIEĆ!' : 'MRÓZ!', '#bff0ff', 24); const m = V.enemyMid(); e.cells.forEach((i, k) => { const p = V.cellMid(i); fx.fly(m.x, m.y, p.x, p.y, '#c9f1ff', { k: 'shot', delay: k * 0.04, life: 0.22, size: 6 }); }); if (!fast) later(0.22, () => { sfx.frost(); change(e.cells, (c) => ({ ...c, ice: true }), '#d8f6ff'); }); return 0.3 + e.cells.length * 0.04; },
    heat(e) { if (!e.safe) teach('heat'); if (e.safe) { if (e.by ? e.by === 'tygiel' : S.run.relics?.includes('tygiel')) say('Tygiel rozgrzewa pola', '#ffd36b', 19); pulse('zar'); } play('sizzle'); return change(e.cells, (c) => ({ ...c, hot: 2, safe: e.safe || undefined }), e.safe ? '#ffd36b' : '#ff8a3d'); },
    cool() { return 0; },
    burn(e) { say(e.cells.length > 1 ? `WYPALENIE ×${e.cells.length}` : 'WYPALENIE', '#ff9a5a', 24); play('sizzle'); quake(5); return change(e.cells, () => ({ c: 'x', slag: true }), '#ff8a3d'); },
    mold() { teach('mold'); say('FORMA!', '#ffc98a', 26); play('armor'); return 0.25; },
    moldBroken() { say('Forma pęka', COL.good, 20); return 0; },
    pour(e) { if (e.hit.length) say(`ODLEW PĘKA ×${e.hit.length}!`, COL.good, 24); else say('ODLEW!', '#ff9a5a', 26); play('sizzle'); return hurl(e.slag, '#ff8a3d', () => ({ c: 'x', slag: true, hot: 2 }), { quake: 7, snd: 'sizzle' }); },
    lava(e) { say('WYLEW!', '#ff8a4a', 32, { head: true }); play('sizzle'); e.cells.forEach((i, k) => { S.view.board[i] = { c: 'x', slag: true, hot: 2, born: fast ? -1 : S.time + k * 0.06, drop: true }; }); later(0.3, () => quake(10)); buzz(30); return 0.5; },
    flee(e) {
      const v = S.view, m = V.enemyMid(); if (S.run.fight.enemy.hp <= 0) { kill(); say(`zadane: ${e.dmg}`, '#ffe08a', 18, { delay: 0.5 }); return 1.5; }
      Object.assign(v, { intent: null, weak: null, leave: { t: S.time, k: 'run' } }); fx.burst(m.x, m.y, COL.gold, 26, 260, 6); payout(0.25); play('coin'); play('kill'); big({ life: 1.9, k: 'SKARBIEC', title: 'SKARBNIK UCIEKA!', text: `Zadane obrażenia: ${e.dmg}`, col: COL.gold }); return 1.7;
    },
    wind(e) {
      const v = S.view; for (const q of rowIds(e.row)) v.board[q] = e.board[q] ? { ...e.board[q], born: -1 } : null;
      v.slide = { k: 'row', i: e.row, dir: e.dir, t0: S.time }; play('lunge'); const y = S.L.by + (e.row + 0.5) * S.L.cell; for (let k = 0; k < 6; k++) fx.fly(e.dir > 0 ? S.L.bx - 20 : S.L.bx + S.L.size + 20, y + (Math.random() - 0.5) * 20, e.dir > 0 ? S.L.bx + S.L.size + 20 : S.L.bx - 20, y + (Math.random() - 0.5) * 20, '#d5e6ff', { delay: k * 0.02, life: 0.24, size: 3, cx: S.W / 2, cy: y });
      return 0.24;
    },
    windClear(e) { say(e.by === 'wind' ? 'Wicher domknął linię!' : e.by === 'mirror' ? 'Odbicie domknęło linię!' : 'Wróg domknął ci linię!', '#d5e6ff', 20); return 0; },
    lock(e) { teach('lock'); const b = S.L.powerBtns[e.slot]; if (b) fx.text('RYGIEL!', b.x + b.w / 2, b.y - 6, '#d3b8ff', 20, 1.1, -20); play('slam'); return 0.22; },
    unlock() { return 0; },
    rod(e) { if (e.hit) { S.view.rodMoc = e.moc; S.view.moc = 0; S.flash = 0.25; say(`PIORUN! Traci się ${e.moc}% Burzy`, COL.storm, 21); play('storm', 6); quake(11); const p = V.playerParts().hp; S.bolts.push({ t: S.time, p: [[p.x + 90, 40], [p.x + 40, p.y * 0.4], [p.x + 80, p.y * 0.7], [p.x + 50, p.y + 10]] }); } else say('Iglica się zbroi', COL.dim, 18); return 0.28; },
    rise(e) { rowIds(e.row).forEach((i, x) => { if (!S.view.board[i]?.pil) S.view.board[i] = { c: 'x', perm: true, born: fast ? -1 : S.time + x * 0.04, drop: true }; }); say(e.rows > 1 ? `MUR ROŚNIE (${e.rows}/3)` : 'MUR SIĘ WZNOSI!', '#d6ccff', 28, { head: true }); later(0.28, () => { sfx.slam(); quake(14); }); buzz([30, 30, 60]); return 0.55; },
    breach(e) { const ids = rowIds(e.row); ids.forEach((i, x) => { if (S.view.board[i]?.pil) return; const p = V.cellMid(i), go = () => { S.view.board[i] = null; fx.burst(p.x, p.y, '#b9add6', 7, 220, 6); }; if (fast) go(); else later(x * 0.035, go); }); big({ life: 1.5, k: 'WYŁOM', title: 'MUR PADA!', text: e.rows ? `Zostało rzędów: ${e.rows}` : 'Plansza znów jest twoja', col: '#d6ccff' }); play('shatter', true); quake(15); hold(0.08); return 0.6; },
    curse() { play('slam'); return 0.12; },
    // Cios, który zaczął drugą fazę, przerwał jeszcze zamiar z pierwszej: skreślamy ten, na który patrzył gracz.
    broken() { const v = S.view; v.eShake = 1; v.eFlash = 1; v.weak = null; const it = v.was?.n === S.batch ? v.was.it : v.intent; v.broke = { t: S.time, was: it && intent20(it, S.run, v.moc).label }; play('armor'); play('shatter'); buzz([20, 30, 40]); quake(9); hold(0.05); return 0.24; },
    streakHold() { S.view.miss = S.run.fight.miss; return 0; },
    streakLost() { const v = S.view; if (v.streak > 1) v.streakEnd = S.time; v.streak = 0; v.miss = 0; return 0; },
    moc(e) { const v = S.view, was = v.moc; v.moc = e.v; if (e.v >= G.MOC_MAX && was < G.MOC_MAX && !S.run.fight.over) { teach(S.run.v21 ? 'storm21' : 'storm'); v.stormPop = S.time + 0.2; later(0.2, () => { sfx.charged(); buzz([15, 40, 15]); }); say('BURZA GOTOWA!', COL.storm, 24, { delay: 0.2 }); } return 0; },
    resist(e) { if (e.c && e.left >= 4) { overEnemy('OGNISTA SKÓRA', '#ffad5c', 18); play('sizzle'); } else if (!e.c) overEnemy('skóra stygnie', '#ffd0a0', 16); return 0; },
    drain(e) {
      const v = S.view, m = V.enemyMid(), p = V.playerParts().storm; v.moc = e.moc; v.eblock = e.block;
      if (e.amount > 0) { for (let k = 0; k < 6; k++) fx.fly(p.x + p.w / 2, p.y + 10, m.x, m.y, COL.storm, { delay: k * 0.04, life: 0.35 }); v.eblockPop = S.time; say(`Kradnie ${e.amount}% Burzy`, COL.storm, 21); tagSum('pancerz', e.arm, COL.block); play('lunge'); return 0.4; }
      say('Nie ma czego ukraść', COL.dim, 17); return 0.15;
    },
    challenge(e) {
      S.view.goalPop = S.time;
      if (e.done) { say('★ CEL SPEŁNIONY!', COL.good, 25, { delay: 0.1, life: 1.3 }); if (e.gold) { S.view.gold += e.gold; S.view.goldPop = S.time; goldText(e.gold); } play('goal'); }
      return 0;
    },
    collapse(e) { S.stuck = false; for (const s of e.snapshot) { const c = S.view.board[s.i]; if (c && !fast) { c.gone = S.time + Math.random() * 0.12; c.vx = (Math.random() - 0.5) * 120; later(0.6, () => { if (S.view.board[s.i] === c) S.view.board[s.i] = null; }); } else S.view.board[s.i] = null; } S.view.crumble = true; later(0.7, () => { S.view.crumble = false; }); play('shatter'); quake(12); return 0.4; },
    stuck() { teach('stuck'); play('warn'); later(0.1, () => { S.stuck = true; }); return 0.1; },
    unstuck() { S.stuck = false; say('Jest miejsce!', COL.good, 26); return 0; },
    reroll() { play('rotate'); return 0; }, draw() { return 0; }, freeMove(e) { if (!e.wind) say('Kieszeń: ruch za darmo', COL.good, 18); return 0; },
    // 2.3: rząd ze strzałką domknięty, zanim porwał go wiatr
    gale(e) { say('WIATR W PLECY: ruch za darmo!', '#d5e6ff', 21, { delay: 0.1 }); const y = S.L.by + (e.row + 0.5) * S.L.cell; for (let k = 0; k < 8; k++) fx.fly(S.L.bx - 14, y + (Math.random() - 0.5) * 26, S.L.bx + S.L.size + 14, y + (Math.random() - 0.5) * 26, '#d5e6ff', { delay: k * 0.03, life: 0.3, size: 3, cx: S.W / 2, cy: y - 10 }); play('goal'); return 0.1; },
    feniks(e) { S.view.hp = e.hp; pulse('feniks'); big({ life: 1.5, k: 'RUNA', title: 'FENIKS!', text: 'Wracasz do walki', col: '#ffb347' }); play('goal'); return 0.9; },
    charge(e) {
      const v = S.view, prev = v.pw, c = last || { x: S.W / 2, y: S.L.by + S.L.size / 2 }; v.pw = e.powers.slice();
      e.powers.forEach((ch, i) => {
        const p = S.run.powers[i], b = S.L.powerBtns[i]; if (!p || !b) return; const cost = G.powerCost(p), was = prev[i] ?? 0, col = POWERS[p.id].col;
        for (let k = 0; k < Math.min(4, ch - was); k++) fx.fly(c.x, c.y, b.x + b.w / 2, b.y + b.h / 2, col, { delay: k * 0.06, life: 0.36, size: 5 });
        if (ch >= cost && was < cost) { v.pwFlash[i] = S.time + 0.34; teach('power'); later(0.34, () => sfx.charged()); }
      });
      return 0;
    },
    power(e) { return powerFx(e); },
    // ---------- wrogowie i runy 2.0 ----------
    steal(e) { const v = S.view, m = V.enemyMid(), g = V.goldPos(), n = clamp(Math.round(e.amount / 3), 3, 9); for (let k = 0; k < n; k++) fx.fly(g.x, g.y, m.x, m.y, COL.gold, { k: 'coin', delay: k * 0.045, life: 0.4 }); v.gold = Math.max(0, v.gold - e.amount); say(`Kradnie ${e.amount} złota!`, COL.gold, 22); play('coin'); return 0.45; },
    loot(e) { say(`ŁUP ODZYSKANY: +${e.amount}`, COL.gold, 21, { delay: 0.25 }); return 0; },
    fly(e) {
      Object.assign(S.view, { intent: null, weak: null, leave: { t: S.time, k: 'fly' } });
      big({ life: 1.7, k: 'SROKA', title: 'UCIEKA Z ŁUPEM!', text: e.loot ? `Przepadło ${e.loot} złota` : 'Karta zostaje, złota nie ma', col: '#c9d6e0' }); play('lunge'); return 1.6;
    },
    spore(e) { teach('spore'); if (!e.grow) say('PLEŚŃ!', '#c6e08a', 24); return e.grow ? change(e.cells, () => ({ c: 'x', spore: true }), '#a8c86a') : hurl(e.cells, '#a8c86a', () => ({ c: 'x', spore: true })); },
    cocoon(e) { teach('cocoon'); const m = V.enemyMid(), s = S.L.tray.slots[Math.max(0, e.slot)]; if (e.slot >= 0) { for (let k = 0; k < 8; k++) fx.fly(m.x, m.y, s.x + s.w / 2, s.y + s.h / 2, '#f0eaff', { delay: k * 0.02, life: 0.3, size: 4 }); say('KOKON!', '#efe9ff', 24); } else say('Kokon czeka na nową tackę', '#efe9ff', 19); play('throwIt'); return 0.34; },
    cocoonOff(e) { for (const k of e.slots) { const s = S.L.tray.slots[k]; if (s) fx.burst(s.x + s.w / 2, s.y + s.h / 2, '#efe9ff', 12, 160, 5); } play('land'); return 0; },
    mirror(e) { say('LUSTRZANE ODBICIE!', '#bfeaf8', 23); return hurl(e.cells, '#bfeaf8', () => ({ c: 'x' }), { snd: 'frost' }); },
    mirrorCrack() { S.view.cracked = true; say('LUSTRO PĘKA!', '#bfeaf8', 28, { head: true }); play('shatter'); return 0.2; },
    fuse(e) { teach('fuse'); say('ŁADUNEK!', '#ffb347', 24); return hurl([e.i], '#ffb347', () => ({ c: 'x', fuse: e.left, fd: e.dmg }), { size: 10 }); },
    fuseTick(e) { const c = S.view.board[e.i]; if (c) c.fuse = e.left; play('tick'); return 0; },
    fuseBoom(e) { const p = V.cellMid(e.i); S.flash = 0.2; fx.burst(p.x, p.y, '#ffb347', 20, 300, 7); for (const s of e.snapshot || []) S.view.board[s.i] = null; S.view.board[e.i] = null; say('WYBUCH!', '#ff9a5a', 30, { head: true }); play('shatter', true); quake(15); hold(0.06); return 0.2; },
    fuseBack(e) { const m = V.enemyMid(); for (const i of e.cells) { const p = V.cellMid(i); fx.fly(p.x, p.y, m.x, m.y, '#ffb347', { k: 'shot', life: 0.25, size: 11 }); } say('Ładunek wraca do wroga!', COL.good, 21); play('throwIt'); return 0.26; },
    stone(e) { if (e.left) teach('stone'); if (e.crack) { say('SKORUPA PĘKA: uderz teraz!', '#ffe08a', 22); play('shatter'); S.view.eShake = 1; } else if (S.view.stoneWas !== true) { S.view.stoneWas = true; overEnemy('KAMIENIEJE', '#d8cdb9', 19); play('slam'); } if (!e.left) S.view.stoneWas = false; return e.crack ? 0.2 : 0; },
    parry(e) { teach('parry'); overEnemy(`garda: ${colorName(e.c)}`, cellLight({ c: e.c }), 18); play('armor'); return 0.1; },
    spark(e) { const p = V.cellMid(e.i), c = S.view.board[e.i]; if (c) S.view.board[e.i] = { ...c, s: 'bomb', born: S.time }; pulse('iskra'); fx.burst(p.x, p.y, '#ffcf4d', 8, 150, 4); return 0; },
    taran(e) { pulse('kolos'); pulse('kamieniarz'); for (const s of e.snapshot) { const p = V.cellMid(s.i); fx.burst(p.x, p.y, '#b9c2bf', 6, 220, 6); S.view.board[s.i] = null; } say('TARAN!', '#ffd9a8', 24); play('shatter'); quake(8); return 0.16; },
    fall(e) { return slideDown(e); },
  };
  function process(e) { const h = ON[e.t]; return h ? h(e) || 0 : 0; }

  // ---------- moce ----------
  function slideDown(e) { // Osunięcie: każda runa spada w dół swojej kolumny
    const v = S.view; v.board = e.board.map((c) => (c ? { ...c, born: -1 } : null));
    for (const [from, to] of e.moves) if (v.board[to]) v.board[to].fall = { t0: S.time, dy: Math.floor(from / BOARD) - Math.floor(to / BOARD) };
    later(0.24, () => { sfx.slam(); quake(9); }); return 0.32;
  }
  function powerFx(e) {
    const def = POWERS[e.id], p = S.run.powers[e.slot], b = S.L.powerBtns[e.slot], v = S.view; v.pw[e.slot] = 0;
    say(`${p ? pwName(p) : def.name}!`.toUpperCase(), def.col, 28, { head: true, life: 0.95 }); if (b) fx.burst(b.x + b.w / 2, b.y + b.h / 2, def.col, 10, 170, 4); pulse('rytual'); buzz(16);
    if (e.id === 'mlot') {
      if (e.forged) say('KUCIE ×3!', '#ff9a5a', 24, { delay: 0.1 }); const c = centre(e.cells);
      fx.slash(c.x, c.y, S.L.cell * 3, def.col, 0, -0.8); for (const s of e.snapshot) { const q = V.cellMid(s.i); fx.burst(q.x, q.y, s.ice ? '#d8f6ff' : '#e8d9c4', 9, 230, S.L.cell * 0.13); v.board[s.i] = null; }
      quake(9); hold(0.05); play('impact', 0.3); play('shatter'); return 0.2;
    }
    if (e.id === 'przes') { for (const q of V.lineIds(e.k, e.i)) v.board[q] = e.board[q] ? { ...e.board[q], born: -1 } : null; v.slide = { k: e.k, i: e.i, dir: e.dir, t0: S.time }; play('lunge'); return 0.24; }
    if (e.id === 'domk') { e.ghosts.forEach((q, k) => { v.board[q] = { c: 'x', ghost: true, born: fast ? -1 : S.time + k * 0.05 }; }); play('armor'); return 0.3; }
    if (e.id === 'kiel') { const q = V.cellMid(e.i); v.board[e.i] = { c: e.c, s: 'star', born: S.time }; fx.burst(q.x, q.y, def.col, 9, 150, 4); play('place', 1); return 0.24; }
    if (e.id === 'klep') { const m = V.enemyMid(); overEnemy(`czeka +${ruchy(e.add)}`, def.col, 18); if (b) for (let k = 0; k < 7; k++) fx.fly(b.x + b.w / 2, b.y + b.h / 2, m.x, m.y, def.col, { delay: k * 0.04 }); play('charged'); return 0.36; }
    if (e.id === 'osun') return slideDown(e);
    if (e.id === 'przem') { play('splot'); const src = V.cellMid(e.i); for (const i of e.cells) { const q = V.cellMid(i); fx.fly(src.x, src.y, q.x, q.y, cellColor({ c: e.c }), { life: 0.2, size: 5 }); } return change(e.cells, (c) => ({ ...c, c: e.c, slag: undefined, spore: undefined }), cellLight({ c: e.c }), 0.035); }
    return 0;
  }
  function tapPower(i, x, y) {
    const b = S.L.powerBtns[i]; if (!inR(b, x, y)) return;
    const run = S.run, p = run.powers[i]; if (!p) { sfx.ui(); tell('Wolne miejsce na moc', 'Moce dostajesz po elitach, w kramach i na początku wyprawy.', 3); return; }
    const def = POWERS[p.id], cost = G.powerCost(p);
    if (S.aim) { const same = S.aim.slot === i; stopAim(); sfx.back(); if (same) return; }
    if (G.powerLocked(run, i)) { sfx.invalid(); tell(`${pwName(p)}: rygiel`, 'Odźwierny zamknął tę moc do swojej następnej akcji.', 3); return; }
    if (!G.powerReady(run, i)) { sfx.invalid(); tell(`${pwName(p)}: ładunki ${p.ch}/${cost}`, `${powerDesc(p.id, p.lv, run.v23).replace(/^[^:]{1,12}: /, '')} Każda linia to 1 ładunek.`); hooks.track?.('powerinfo', { id: p.id }); return; }
    const tgs = G.powerTargets(run, i);
    if (!tgs.length) { sfx.invalid(); tell(`${pwName(p)}: nie ma celu`, { domk: `Potrzebna linia, w której zajęte są co najmniej ${def.need?.[p.lv - 1]} z 7 pól.`, osun: 'Wszystko już leży na dnie planszy.', przem: `Nie ma czego przebarwić: w żadnym rzędzie${p.lv >= 2 ? ' ani kolumnie' : ''} nie spotykają się dwa kolory.` }[p.id] || 'Na planszy nie ma czego ruszyć.', 3); return; }
    if (def.aim === 'none') { fire(i, {}); return; }
    S.sel = null; S.toast = null; S.aim = { slot: i, id: p.id, lv: p.lv, tgs, sel: null, arrows: null }; sfx.pick();
    if (p.id === 'kiel') S.aim.good = new Set(tgs.filter((t) => simClears(i, t)).map((t) => t.i));
  }
  // ---------- Burza pod palcem (2.1) ----------
  const stopAim = () => { if (S.aim) S.preview = null; S.aim = null; };
  function tapStorm(x, y) {
    if (!inR(S.L.stormBtn, x, y)) return;
    const run = S.run, was = S.aim?.storm; if (S.aim) { stopAim(); sfx.back(); if (was) return; }
    if (run.fight.moc < G.MOC_MAX) { sfx.invalid(); info('storm'); return; }
    const opts = G.stormOptions(run); if (!opts.length) { sfx.invalid(); tell('Burza nie ma w co uderzyć', 'Na planszy nie ma teraz żadnego kolorowego pola.', 3); return; }
    S.sel = null; S.toast = null; S.aim = { storm: true, sel: null, opts: opts.map((o) => ({ ...o, hit: G.previewHit(run, { dmg: o.dmg, stormDmg: o.dmg }) })) }; sfx.pick(); hooks.track?.('stormOpen', { n: opts.length });
  }
  const stormAt = (x, y) => { // karta koloru albo pole tego koloru na planszy
    const chip = V.stormChips().find((r) => inR(r, x, y)); if (chip) return chip.o;
    const c = onBoard(x, y) && cellAt(x, y), fit = c ? S.aim.opts.filter((o) => o.cells.includes(c.i)) : []; return fit.length === 1 ? fit[0] : null;
  };
  function pickStorm(x, y) { // przytrzymany kolor: jego pola na planszy i „teraz → potem” na pasku wroga
    const a = S.aim, o = stormAt(x, y); if ((o?.c ?? null) === a.sel) return; a.sel = o?.c ?? null; if (o) sfx.tick();
    S.preview = o ? { storm: true, pv: { cells: [], clear: { cells: [], rows: [], cols: [], lines: 0, steps: [], storm: o.cells, stormDmg: o.dmg, dmg: o.dmg, block: o.block, heal: o.heal, gold: o.gold } } } : null;
  }
  function fireStorm(o) {
    const f = S.run.fight, data = { c: o.c, n: o.cells.length, dmg: o.hit.dmg, kill: o.hit.lethal, streak: f.streak, moves: f.moves }, ev = G.castStorm(S.run, o.c); if (!ev) { sfx.invalid(); return; }
    stopAim(); S.stuck = false; last = null; hooks.track?.('storm', data); hooks.cast?.(); act(ev);
  }
  const simClears = (slot, tg) => !!G.usePower(structuredClone(S.run), slot, tg)?.some((e) => e.t === 'clear');
  // ---------- podgląd mocy (2.1) ----------
  // Moc mówi, co zrobi, tak samo jak element i Burza: przytrzymanie liczy skutek na kopii gry, puszczenie go wykonuje.
  function simPower(slot, tg) {
    const run = structuredClone(S.run), ev = G.usePower(run, slot, tg); if (!ev) return null;
    const cl = ev.filter((e) => e.t === 'clear'), hits = ev.filter((e) => e.t === 'enemyHit'), pw = ev.find((e) => e.t === 'power'), sum = (k) => cl.reduce((a, e) => a + (e[k] || 0), 0);
    const dmg = hits.reduce((a, e) => a + e.amount, 0), hp = hits.length ? hits.at(-1).hp : S.run.fight.enemy.hp, broke = ev.some((e) => e.t === 'broken');
    const clear = { cells: [...new Set(cl.flatMap((e) => e.snapshot.map((s) => s.i)))], rows: [], cols: [], lines: 0, steps: [], dmg, block: sum('block'), heal: sum('heal'), gold: sum('gold'), broke, hitPv: { dmg, hp, lethal: hp <= 0, gate: hits.some((e) => e.gate > 0) } };
    return { tg, cells: pw?.cells, board: pw?.board, preview: { power: true, moc: run.fight?.moc ?? S.run.fight.moc, pv: { cells: [], clear } }, score: (hp <= 0 ? 1e6 : 0) + dmg + (clear.block + clear.heal) * 0.7 + clear.gold + (broke ? S.run.fight.enemy.maxHp * 0.1 : 0) };
  }
  const aimKey = (t) => `${t.k || ''}${t.i ?? ''}${t.dir || ''}`;
  const simOf = (a, tg) => ((a.sims ||= {})[aimKey(tg)] ??= simPower(a.slot, tg));
  function aimAt(x, y) { // cel pod palcem; na skrzyżowaniu dwóch linii wygrywa ta o większym skutku
    const a = S.aim, c = cellAt(x, y);
    if (a.id === 'przes') { const h = a.arrows?.find((q) => Math.hypot(x - q.x, y - q.y) < q.r + 9); return h ? { k: h.k, i: h.i, dir: h.dir } : null; }
    if (!c) return null;
    if (a.id !== 'domk') return a.tgs.find((t) => t.i === c.i) || null;
    return a.tgs.filter((t) => (t.k === 'row' ? t.i === c.gy : t.i === c.gx)).sort((p, q) => (simOf(a, q)?.score ?? 0) - (simOf(a, p)?.score ?? 0))[0] || null;
  }
  function cellAt(x, y) { const L = S.L, gx = Math.floor((x - L.bx) / L.cell), gy = Math.floor((y - L.by) / L.cell); return gx < 0 || gy < 0 || gx >= BOARD || gy >= BOARD ? null : { gx, gy, i: G.idx(gx, gy) }; }
  function aimPress(x, y) {
    if (S.aim.storm) { pickStorm(x, y); return; } const c = cellAt(x, y), a = S.aim;
    if (a.id === 'przem') { a.sel = c && a.tgs.some((t) => t.i === c.i) ? c.i : null; return; }
    const tg = aimAt(x, y), key = tg && aimKey(tg); if (key === (a.tg && aimKey(a.tg))) return;
    a.tg = tg; a.sim = tg && simOf(a, tg); S.preview = a.sim?.preview || null; if (tg) { sfx.tick(); buzz(5); }
  }
  const badAim = (x, y) => { sfx.invalid(); if (onBoard(x, y)) S.badTap = { x, y, t: S.time }; }; // zły cel widać także bez dźwięku
  function tapAim(x, y) {
    if (S.aim.storm) { const o = stormAt(x, y); if (o) fireStorm(o); else { S.aim.sel = null; S.preview = null; badAim(x, y); } return; }
    const a = S.aim; if (a.id !== 'przem') { aimPress(x, y); if (a.tg) { const { k, i, dir } = a.tg; fire(a.slot, dir ? { k, i, dir } : k ? { k, i } : { i }); return; } }
    const c = cellAt(x, y); if (!c) { a.sel = null; return; }
    if (a.id === 'przem') { if (a.sel != null) fire(a.slot, { i: a.sel }); else badAim(x, y); return; }
    if (a.id !== 'przes') { badAim(x, y); return; }
    const L = S.L, s = L.cell, arrows = [], add = (k, i, dir, ax, ay) => arrows.push({ k, i, dir, x: ax, y: ay, r: Math.min(20, s * 0.44), good: simClears(a.slot, { k, i, dir }) });
    if (a.tgs.some((t) => t.k === 'row' && t.i === c.gy)) { add('row', c.gy, -1, L.bx + s / 2, L.by + (c.gy + 0.5) * s); add('row', c.gy, 1, L.bx + L.size - s / 2, L.by + (c.gy + 0.5) * s); }
    if (a.tgs.some((t) => t.k === 'col' && t.i === c.gx)) { add('col', c.gx, -1, L.bx + (c.gx + 0.5) * s, L.by + s / 2); add('col', c.gx, 1, L.bx + (c.gx + 0.5) * s, L.by + L.size - s / 2); }
    if (arrows.length) { a.arrows = arrows; sfx.ui(); } else badAim(x, y);
  }
  function fire(slot, tg) {
    const p = S.run.powers[slot], ev = G.usePower(S.run, slot, tg); if (!ev) { sfx.invalid(); return; }
    stopAim(); S.stuck = false; last = null; hooks.track?.('power', { id: p.id, lv: p.lv }); act(ev);
  }

  // ---------- kolejka ----------
  function act(ev) { if (!ev) return; S.batch = (S.batch || 0) + 1; queue.push(...ev); hooks.changed(); }
  function finish() { if (!end) return; const k = end.kind; end = null; hooks.over(k); }
  function sync() { // widok = stan gry; gotowe animacje pól zostają
    const { run, view } = S, f = run.fight; if (!f) return;
    view.board = f.board.map((c, i) => { const v = view.board[i]; return !c ? null : v && v.pop == null && v.gone == null && !v.ghost && SAME.every((k) => (v[k] || 0) === (c[k] || 0)) ? v : { ...c, born: -1 }; });
    Object.assign(view, { ehp: f.enemy.hp, eblock: f.enemy.block, hp: run.hp, block: f.block, gold: run.gold, streak: f.streak, miss: f.miss, intent: f.over ? null : G.currentIntent(run), timer: f.enemy.timer, weak: f.weak, moc: f.moc || 0, pw: run.powers.map((p) => p.ch), crumble: false, rodMoc: null });
    S.stuck = !!f.stuck && !f.over; if (S.sel !== null && !G.trayPiece(run, S.sel)) S.sel = null;
  }
  function flush() {
    if (!S.run?.fight) return;
    fast = true; sounds = 0; timers = []; S.count = null;
    while (queue.length) { const e = queue.shift(); process(e); if (ENDS[e.t]) end = { kind: ENDS[e.t], at: S.time }; }
    fast = false; wait = 0; freeze = 0; sync(); for (const c of S.view.board) if (c && c.born > S.time) c.born = -1;
    if (S.run.fight.over) finish();
  }
  function update(dt) {
    const v = S.view; if (!S.run?.fight || !v) return;
    S.shake = Math.max(0, S.shake - dt * 44); S.flash = Math.max(0, S.flash - dt * 2.6); S.red = Math.max(0, S.red - dt * 1.7);
    if (freeze > 0) { freeze -= dt; return; }
    S.time += dt;
    const due = timers.filter((q) => q.t <= S.time); if (due.length) { timers = timers.filter((q) => q.t > S.time); due.sort((a, b) => a.t - b.t).forEach((q) => q.fn()); }
    if (!S.intro) {
      if (wait > 0) wait -= dt;
      while (wait <= 0 && queue.length) { const e = queue.shift(); wait = Math.max(0, wait) + process(e); if (ENDS[e.t]) end = { kind: ENDS[e.t], at: S.time + wait, from: S.time }; }
    }
    if (end && S.time >= end.at) { finish(); return; }
    const idle = !queue.length && wait <= 0 && !timers.length;
    // Karta lekcji nie wchodzi w środek gestu (obrót, a zaraz potem przeciągnięcie).
    if (idle && !S.run.fight.over) { sync(); if (!S.intro && !S.plate && !S.lesson && !S.drag && !S.aim) { if (lessons.length && !S.pressed && S.time - (S.touched ?? -9) > 0.45 && !S.big?.text) { // karta zasady czeka, aż zejdzie napis o drugiej fazie (B-142)
      const id = lessons.shift(); S.lesson = { id, t: 0, again: S.again === id }; S.toast = null; sfx.page(); } else if (notes.length && !S.toast) { S.toast = { t: 0, auto: true, ...notes.shift() }; sfx.goal(); } } }
    const to = (k, a, q) => { const d = v[a] - v[k]; v[k] = Math.abs(d) < 0.4 ? v[a] : v[k] + d * Math.min(1, dt * q); };
    to('ehpShow', 'ehp', 7); to('hpShow', 'hp', 7); to('goldShow', 'gold', 9); to('mocShow', 'moc', 7);
    posing(v, dt);
    v.eFlash = Math.max(0, v.eFlash - dt * 5.5); v.eShake = Math.max(0, v.eShake - dt * 3); v.eLunge = Math.max(0, v.eLunge - dt * 3.6); v.blockFlash = Math.max(0, v.blockFlash - dt * 3.2);
    if (S.drag) S.drag.k = Math.min(1, S.drag.k + dt * 11);
    S.bolts = S.bolts.filter((b) => S.time - b.t < 0.22); fx.update(dt);
    for (const k of ['toast', 'big', 'plate']) if (S[k] && (S[k].t += dt) > S[k].life) S[k] = null;
    if (S.intro) S.intro.t += dt; if (S.lesson) S.lesson.t += dt;
  }

  // ---------- dotyk ----------
  const inR = (r, x, y) => r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  const slotNo = (k) => (S.L.tray.slots[k]?.hold ? TRAY : k);
  const slotAt = (x, y) => S.L.tray.slots.findIndex((r) => x >= r.x && x <= r.x + r.w && y >= r.y - 8 && y <= r.y + r.h + 10);
  const onBoard = (x, y) => { const L = S.L; return x >= L.bx && x <= L.bx + L.size && y >= L.by && y <= L.by + L.size; };
  // „Dotknij klocek, dotknij pole”: dotknięte pole ma zostać przykryte; z pasujących ustawień wygrywa to, którego środek jest najbliżej palca.
  function tapSpot(slot, x, y) {
    const t = G.trayPiece(S.run, slot), at = cellAt(x, y), L = S.L; if (!t || !at) return null;
    const cells = G.pieceCells(t.piece, t.rot), { w, h } = G.pieceSize(cells); let best = null;
    for (const c of cells) { const gx = at.gx - c.x, gy = at.gy - c.y, pv = G.previewPlace(S.run, slot, t.rot, gx, gy); if (!pv) continue; const d = Math.hypot(L.bx + (gx + w / 2) * L.cell - x, L.by + (gy + h / 2) * L.cell - y); if (!best || d < best.d) best = { gx, gy, d, pv, rot: t.rot }; }
    return best;
  }
  function findSnap() {
    const g = V.dragGeom(), L = S.L, fx0 = (g.left - L.bx) / L.cell, fy0 = (g.top - L.by) / L.cell; let best = null;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const gx = Math.round(fx0) + dx, gy = Math.round(fy0) + dy, d = Math.hypot(gx - fx0, gy - fy0); if (d > 0.55) continue; const pv = G.previewPlace(S.run, S.drag.slot, g.rot, gx, gy); if (pv && (!best || d < best.d)) best = { gx, gy, d, pv, rot: g.rot }; }
    return best;
  }
  function rotate(slot) { G.rotateSlot(S.run, slot); sfx.rotate(); buzz(5); S.preview = null; S.trayBorn['rot' + slot] = S.time; hooks.changed(); hooks.track?.('rotate', {}); }
  function startDrag(slot, x, y, touch) { S.drag = { slot, x, y, sx: x, sy: y, t0: S.time, moved: false, touch, k: 0 }; }
  function put(slot, pv, how) { S.sel = null; S.preview = null; act(G.place(S.run, slot, pv.rot, pv.gx, pv.gy)); hooks.placed?.(); if (how) hooks.track?.(how, {}); }

  function down(x, y, type) {
    const { run, L } = S; if (!run?.fight || !L) return; S.pressed = null; S.touched = S.time;
    if (S.intro) { if (S.intro.t > 0.45) { S.intro = null; run.fight.introSeen = true; hooks.changed(); sfx.slam(); S.view.enterT = S.time; dropIn(0.05); if (run.fight.enemy.aff) teach('aff'); } return; }
    if (S.lesson) { // dotknięcie zamyka kartę, ale palec w drodze do przycisku albo elementu nie ginie
      const k = slotAt(x, y), slot = slotNo(k), t = k >= 0 && !run.fight.over && !S.stuck && G.trayPiece(run, slot), id = S.lesson.id;
      const btn = !run.fight.over && [...L.powerBtns, L.stormBtn].some((r) => r && inR(r, x, y)), under = !!V.boxes().lesson && inR(V.boxes().lesson, x, y), about = btn && !under && ['power', 'storm21'].includes(id) && V.lessonSpots(id).some((r) => inR(r, x, y));
      if (!about && !(btn && S.lesson.t < (under ? 0.4 : READ_T))) { // przez pierwsze 0,4 s palec celował w to, co było tu przed kartą
        if (t && !t.coc) { S.pressed = 'card'; S.cardFrom = { slot, x, y, touch: type !== 'mouse' }; } else if (S.lesson.t > 0.4) closeLesson();
        return;
      }
      closeLesson(!about); // przycisk, o którym mówi karta, działa od razu; świeża karta o czymś innym wróci po tym ruchu
    }
    if (S.toast && inR(V.boxes().toast, x, y)) { S.toast.t = Math.max(S.toast.t, S.toast.life - 0.12); return; }
    if (S.plate) S.plate.t = Math.max(S.plate.t, S.plate.life - 0.14);
    if (queue.length || wait > 0 || timers.length) { if (run.fight.over) { if (end?.from != null && S.time - end.from > 0.45) finish(); return; } flush(); }
    if (run.fight.over) return;
    if (inR(L.pause, x, y)) { S.pressed = 'pause'; return; }
    const pw = L.powerBtns.findIndex((r) => inR(r, x, y)); if (pw >= 0) { S.pressed = 'pw' + pw; return; }
    if (inR(L.stormBtn, x, y)) { S.pressed = 'storm'; return; }
    if (S.aim) { if (onBoard(x, y) || S.aim.arrows?.some((a) => Math.hypot(x - a.x, y - a.y) < a.r + 9) || (S.aim.storm && V.stormChips().some((r) => inR(r, x, y)))) { S.pressed = 'aim'; aimPress(x, y); return; } stopAim(); sfx.back(); return; }
    if (S.stuck) { S.pressed = V.stuckButtons().find((r) => inR(r, x, y))?.id || null; return; }
    if (S.sel !== null && onBoard(x, y)) { S.pressed = 'board'; S.preview = tapSpot(S.sel, x, y); return; }
    if (onBoard(x, y)) { S.pressed = 'cell'; return; }
    if (y < L.top && x < L.pause.x) { S.pressed = 'build'; return; }
    const parts = V.playerParts(), part = Object.keys(parts).find((k) => inR({ ...parts[k], y: parts[k].y - 6, h: parts[k].h + 10 }, x, y)); if (part) { S.pressed = 'info:' + part; return; }
    if (inR(L.enemy, x, y)) { S.pressed = 'enemy'; return; }
    if (inR(L.rerollBtn, x, y)) { S.pressed = 'reroll'; return; }
    const rb = L.tray.slots.findIndex((r, k) => inR(V.rotBtn(r), x, y) && V.canRot(G.trayPiece(run, slotNo(k))));
    if (rb >= 0) { S.pressed = 'rot' + slotNo(rb); S.rotFrom = { x, y, touch: type !== 'mouse' }; return; }
    const k = slotAt(x, y); if (k < 0) { S.sel = null; return; }
    const slot = slotNo(k), t = G.trayPiece(run, slot); if (!t) { if (slot === TRAY) S.pressed = 'stash'; return; }
    if (t.coc) { sfx.invalid(); tell('Kokon', `Tego elementu nie położysz jeszcze przez ${ruchy(t.coc)}. Przerwij zamiar wroga, a kokon pęknie od razu.`, 3); return; }
    startDrag(slot, x, y, type !== 'mouse'); sfx.pick(); buzz(4);
  }
  function move(x, y) {
    if (S.pressed === 'card' && Math.hypot(x - S.cardFrom.x, y - S.cardFrom.y) > 10) { const q = S.cardFrom; S.pressed = null; closeLesson(true); if (queue.length || wait > 0 || timers.length) flush(); startDrag(q.slot, q.x, q.y, q.touch); sfx.pick(); }
    if (S.pressed?.startsWith('rot') && S.rotFrom && Math.hypot(x - S.rotFrom.x, y - S.rotFrom.y) > 10) { const slot = +S.pressed.slice(3), q = S.rotFrom; S.pressed = null; S.rotFrom = null; if (!G.trayPiece(S.run, slot)?.coc) { startDrag(slot, q.x, q.y, q.touch); sfx.pick(); } }
    if (S.aim && (S.pressed === 'aim' || !S.pressed)) { aimPress(x, y); return; } // mysz nad celem też pokazuje skutek
    const d = S.drag;
    if (!d) { if (S.sel !== null && !S.aim && !S.lesson && !S.intro && (S.pressed === 'board' || !S.pressed)) S.preview = G.trayPiece(S.run, S.sel) && onBoard(x, y) ? tapSpot(S.sel, x, y) : null; return; }
    d.x = x; d.y = y; if (!d.moved && Math.hypot(x - d.sx, y - d.sy) > 10) d.moved = true;
    const was = S.preview; S.preview = d.moved ? findSnap() : null;
    if (S.preview?.pv.clear && (was?.gx !== S.preview.gx || was?.gy !== S.preview.gy) && S.time - lastTry > 0.12) { lastTry = S.time; sfx.tick(); buzz(6); } // element trafił w miejsce, które domyka linię
  }
  function info(part) {
    const { run } = S, f = run.fight, it = G.currentIntent(run); sfx.ui(); hooks.track?.(part + 'Info', {});
    if (part === 'hp') tell(`Życie: ${run.hp} z ${run.maxHp}`, `Leczą mech, ognisko i niektóre runy. Na elicie rośnie maksimum. ${capText(run)}`);
    else if (part === 'block') tell(`Pancerz: ${f.block} (limit ${G.blockCap(run)})`, `Dają go niebieskie pola. Zatrzymuje obrażenia, a po ataku wroga ${G.blockLeft(run, 100) >= 100 ? 'zostaje w całości' : G.blockLeft(run, 100) > 0 ? 'zostaje połowa' : 'znika'}.${intent20(it, run).label ? ` Teraz: ${intent20(it, run).label.toLowerCase()} za ${ruchy(f.enemy.timer)}.` : ''}`);
    else if (part === 'storm' && run.v21) tell(`Burza: ${Math.floor(f.moc)}%`, 'Ładują ją linie, serie i słabe punkty. Pełną odpalasz, kiedy chcesz: wybierasz kolor, a wszystkie jego pola wybuchają.');
    else if (part === 'storm') tell(f.moc >= G.MOC_MAX ? 'Burza gotowa: odpali się sama' : `Burza: ${Math.floor(f.moc)}%`, 'Ładują ją linie, serie i słabe punkty. Gdy jest pełna, następna linia wysadza wszystkie pola w swoich kolorach.');
    else tell(f.streak ? `Seria ${f.streak}: następna linia ×${fmtN(V.streakMult(f.streak + 1))}` : 'Seria', `Linia po linii bije coraz mocniej. Seria przeżyje ${ruchy(G.MISS_LIMIT + (has('ped') ? 1 : 0))} bez linii.`);
  }
  function askReroll() {
    const { run } = S, f = run.fight;
    if (f.rerolls <= 0) { sfx.invalid(); tell('Odrzucenie zużyte', 'W tej walce tacka była już wymieniona.', 2.6); return; }
    if (S.time - S.rerollArm < 3) { doReroll(false); return; }
    S.rerollArm = S.time; sfx.ui(); hooks.track?.('rerollAsk', {}); const it = intent20(G.currentIntent(run), run), lost = f.streak > 0 ? ' Seria przepadnie.' : '';
    tell(f.enemy.timer <= 1 ? 'Wróg zadziała od razu!' : 'Odrzucenie kosztuje ruch', `Nowa tacka, a wróg krok bliżej (${it.label.toLowerCase()}).${lost} Dotknij jeszcze raz, by potwierdzić.`, 3);
  }
  function doReroll(stuck) { S.rerollArm = -9; S.stuck = false; S.toast = null; const ev = G.reroll(S.run); if (ev) hooks.track?.('reroll', { stuck }); act(ev); }
  function up(x, y) {
    const { L } = S, p = S.pressed; S.pressed = null; S.rotFrom = null; S.touched = S.time;
    if (p) {
      if (p === 'card') { if (S.lesson?.t > 0.4) closeLesson(); }
      else if (p.startsWith('pw')) tapPower(+p.slice(2), x, y);
      else if (p === 'storm') tapStorm(x, y);
      else if (p === 'aim') { if (S.aim) tapAim(x, y); }
      else if (p === 'pause') { if (inR(L.pause, x, y)) hooks.pause(); }
      else if (p === 'build') { if (y < L.top + 10) hooks.build(); }
      else if (p.startsWith('info:')) info(p.slice(5));
      else if (p === 'enemy') { if (inR(L.enemy, x, y)) hooks.enemyInfo(); }
      else if (p.startsWith('rot')) { const s = +p.slice(3); rotate(s); S.sel = s; }
      else if (p === 'board') { S.preview = null; if (S.sel === null || !onBoard(x, y)) return; const sp = tapSpot(S.sel, x, y); if (sp) put(S.sel, sp, 'tapPlace'); else { sfx.invalid(); S.badTap = { x, y, t: S.time }; hooks.track?.('misdrop', { overBoard: true, tap: true }); } }
      else if (p === 'cell') { const c = onBoard(x, y) && cellAt(x, y), q = c && cellText(S.run.fight.board[c.i], S.run.v23); if (q) { sfx.ui(); tell(q[0], q[1], 3.6); hooks.track?.('cellInfo', {}); } }
      else if (p === 'stash') { // pusta Kieszeń: przyjmuje wybrany element, a bez wyboru mówi, do czego służy
        const k = slotAt(x, y); if (k < 0 || !L.tray.slots[k].hold) return;
        if (S.sel === null || S.sel === TRAY) { sfx.ui(); tell('Kieszeń', `Schowaj tu element na później: przeciągnij go albo dotknij najpierw jego, potem Kieszeni.${G.splot(S.run, 'dlonie') ? ' Raz na akcję wroga element stąd kładziesz za darmo.' : ''}`, 3.6); return; }
        const s = S.sel; S.sel = null; act(G.holdSlot(S.run, s)); sfx.ui(); hooks.track?.('hold', { tap: true });
      }
      else if (p === 'reroll') { if (S.stuck) doReroll(true); else if (inR(L.rerollBtn, x, y)) askReroll(); }
      else if (p === 'collapse') { S.stuck = false; const ev = G.resolveStuck(S.run); if (ev) hooks.track?.('collapse', {}); act(ev); }
      return;
    }
    const d = S.drag; if (!d) return; S.drag = null;
    if (!d.moved) { // dotknięcie: pierwsze wybiera element, drugie go obraca
      if (S.sel === d.slot && V.canRot(G.trayPiece(S.run, d.slot))) rotate(d.slot); else { S.sel = d.slot; sfx.ui(); hooks.track?.('select', {}); }
      return;
    }
    S.sel = null; const k = slotAt(x, y);
    if (k >= 0 && L.tray.slots[k].hold && d.slot !== TRAY) { S.preview = null; act(G.holdSlot(S.run, d.slot)); sfx.ui(); hooks.track?.('hold', {}); return; }
    if (S.preview) put(d.slot, S.preview); else { sfx.back(); hooks.track?.('misdrop', { overBoard: onBoard(x, y) }); }
  }

  return {
    enter, update, draw: V.draw, down, move, up, flush, relayout: V.layout, busy: () => queue.length > 0,
    resize(w, h, r) { Object.assign(S, { W: w, H: h, dpr: r }); V.layout(); },
    cancelDrag() { S.drag = null; S.preview = null; S.pressed = null; if (S.aim) Object.assign(S.aim, { sel: null, tg: null, sim: null }); },
    // pomocnicze dla testów automatycznych
    state: S, debugAct: act, debugLayout: () => S.L, debugSel: () => S.sel, debugHintBox: () => V.boxes().hint, debugToastBox: () => V.boxes().toast,
    debugStormChips: () => V.stormChips(),
    debugFixed: () => V.fixed(), debugLessonSpots: (id) => V.lessonSpots(id), debugBoxes: () => { const h = S.big?.text ? 118 : 92; return { ...V.boxes(), big: S.big && { x: 0, y: S.L.by + S.L.size * 0.34 - h / 2, w: S.W, h } }; },
    debugRotBtn(i) { const r = V.rotBtn(S.L.tray.slots[i]); return { x: r.cx, y: r.cy }; }, debugStuckButtons: () => (S.run?.fight ? V.stuckButtons() : []),
    debugDropPoint(slot, gx, gy, touch = true) { const t = G.trayPiece(S.run, slot), { w, h } = G.pieceSize(G.pieceCells(t.piece, t.rot)), c = S.L.cell; return { x: S.L.bx + gx * c + (w * c) / 2, y: S.L.by + gy * c + h * c + (touch ? V.lift(c) : (-h * c) / 2) }; },
  };
}
