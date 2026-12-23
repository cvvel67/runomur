// Runomur — scena walki na canvasie: układ, animacje zdarzeń, przeciąganie elementów.
import * as G from './core.js';
import { BOARD, TRAY, ENEMIES, ECON, ACT1, COMBOS, CHALLENGES, TRAITS, ZONES, zoneOf, POWERS, POWER_SLOTS, REGIONS, COLOR_NAME, KAPRYSY } from './data.js';
import { PAL, rr, drawCell, drawSprite, icon, getArtVersion } from './art.js';
import { drawArena3 } from './arena3.js';
import { FLAGS } from './flags.js';
const artV2 = () => FLAGS.art2;
const art3 = () => getArtVersion() >= 3;
import { sfx, buzz } from './audio.js';
const STUCK_WHY = {
  luck: 'Pech: tej tacki nie dało się ułożyć. Zawał jest tańszy.',
  choice: 'Dało się ułożyć inaczej: duże kształty kładź najpierw.',
  enemy: 'Wróg zasypał planszę gruzem.',
};

const FONT = '"Baloo 2", system-ui, sans-serif';
const font = (px, w = 700) => `${w} ${px}px ${FONT}`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => 1 - (1 - t) ** 3;

export function intentInfo(it) {
  switch (it.k) {
    case 'atk': return { icon: 'sword', col: PAL.danger, label: `Atak ${it.v}`, desc: `Zada ${it.v} obrażeń. Pancerz przyjmie cios, a potem zniknie.` };
    case 'multi': return { icon: 'sword', col: PAL.danger, label: `Atak ${it.v}×${it.n}`, desc: `${it.n} ciosy po ${it.v}. Pancerz zatrzymuje każdy z nich.` };
    case 'gruz': return { icon: 'rock', col: '#b9b2ac', label: `Gruz ×${it.v}`, desc: `Zrzuci ${it.v} kamieni gruzu na wolne pola planszy.` };
    case 'arm': return { icon: 'shield', col: PAL.block, label: `Pancerz +${it.v}`, desc: `Zyska ${it.v} pancerza, który pochłonie twoje obrażenia.` };
    case 'heal': return { icon: 'heart', col: PAL.heal, label: `Leczy ${it.v}`, desc: `Odzyska ${it.v} życia.` };
    case 'curse': return { icon: 'skull', col: '#c8ff4f', label: 'Klątwa', desc: 'Dorzuci do twojego worka głaz z gruzu (zostaje do końca biegu, chyba że usuniesz go w sklepie).' };
    case 'wall': return { icon: 'wall', col: '#d49a6a', label: 'Mur', desc: 'Zasypie gruzem najniższy wolny wiersz, zostawiając jedną lukę.' };
    case 'seal': return { icon: 'rock', col: '#ff5a4f', label: `Pieczęć ×${it.v}`, desc: `Postawi ${it.v} pieczęcie na planszy. Każda wzmacnia Zawalenie. Rozbijesz je linią (+6 obrażeń za każdą) albo Burzą.` };
    case 'crush': return { icon: 'wall', col: PAL.danger, label: `Zawalenie ${it.v}`, desc: `Potężny cios: rośnie o ${it.per} za każdą pieczęć na planszy. Słaby punkt go nie przerwie — rozbij pieczęcie linią albo Burzą!` };
    case 'resist': return { icon: 'shield', col: '#ff8a3d', label: 'Ognista skóra', desc: `Przez ${it.v} ruchy ogień zada tylko połowę obrażeń, a lód zacznie ranić (2 za komórkę). Przerwij to słabym punktem albo zmień plan.` };
    case 'frost': return { icon: 'snow', col: '#bff0ff', label: `Zamieć ×${it.v}`, desc: `Skuje lodem ${it.v} run na planszy. Skuta przetrwa jedno czyszczenie. Zamieci nie da się przerwać.` };
    case 'wave': return { icon: 'snow', col: '#7be0ff', label: 'Lodowa Fala', desc: 'Zamrozi cały rząd w ramce (zostawi jedną lukę). Wyczyść ten rząd wcześniej, a przerwiesz Falę i zadasz ×2.' };
    case 'eat': return { icon: 'skull', col: '#ff7ad9', label: `Pożarcie ×${it.v}`, desc: `Zje ${it.v} runy w kolorze, którego masz na planszy najwięcej (zamieni je w gruz), i zyska 2 pancerza za każdą. Nie zbieraj wszystkiego w jednym kolorze — albo zużyj go wcześniej.` };
    case 'drain': return { icon: 'skull', col: '#ffd36b', label: `Kradzież Mocy ${it.v}`, desc: `Ukradnie ${it.v} Mocy z twojego paska i zamieni połowę w pancerz. Odpal Burzę wcześniej albo przerwij zamiar.` };
    // 1.2: Kuźnie Żaru i Korona Muru
    case 'stoke': return { icon: 'flame', col: '#ff7a2e', label: `Żar ×${it.v}`, desc: `Rozżarzy ${it.v} twoje runy. Gorąca runa liczy się podwójnie, ale po 2 akcjach wroga wypali się w żużel i zada ci 2 obrażenia. Wyczyść gorące, zanim ostygną.` };
    case 'mold': return { icon: 'mold', col: '#ffb04d', label: 'Forma', desc: 'Zaznaczy 3 puste pola formy w kolorze swojej słabości. Wypełnij je tym kolorem przed Odlewem.' };
    case 'pour': return { icon: 'mold', col: '#ff7a2e', label: `Odlew ${it.v}`, desc: `Puste pola formy zaleje gorącym żużlem. Każde pole wypełnione kolorem formy zrani go za ${it.v}. Słaby punkt przerywa Odlew.` };
    case 'temper': return { icon: 'shield', col: '#e0b884', label: 'Hartowanie', desc: `Zyska ${it.v} pancerza za każdą runę koloru swojej odporności na planszy. Czyść ten kolor, zanim się zahartuje.` };
    case 'lava': return { icon: 'flame', col: '#ff5a2e', label: `Wylew ×${it.v}`, desc: `Zaleje kolumnę w ramce gorącym żużlem (do ${it.v} pól od dołu). Wyczyść tę kolumnę wcześniej, a przerwiesz Wylew. Żużel w linii też rani.` };
    case 'flee': return { icon: 'coin', col: PAL.gold, label: 'Ucieczka', desc: 'Nie atakuje. Po tylu ruchach ucieknie. Im więcej mu zadasz, tym więcej złota zabierzesz.' };
    case 'gust': return { icon: 'wind', col: '#cfe3ff', label: `Poryw ×${it.v}`, desc: `Przesunie od razu ${it.v} rzędy planszy o 1 pole (z zawinięciem). Zapowiedziany rząd idzie pierwszy.` };
    case 'lock': return { icon: 'lock', col: '#c9a6ff', label: `Rygiel +${it.v}`, desc: `Zablokuje twoją najbardziej naładowaną moc do swojej następnej akcji i zyska ${it.v} pancerza. Użyj mocy wcześniej.` };
    case 'rod': return { icon: 'rod', col: '#ffd36b', label: `Piorun ≤${it.v}`, desc: `Jeśli masz co najmniej 50 Mocy, piorun zabierze całą Moc i uderzy tym mocniej, im więcej jej było (pełna Moc = ${it.v}). Przerwij słaby punkt albo odpal Burzę, gdy jest gotowa. Przy Mocy poniżej 50 Iglica tylko się zbroi.` };
    case 'rise': return { icon: 'wall', col: '#a99cc8', label: 'Wzniesienie', desc: 'Zamieni górny wolny rząd planszy w stały Mur (runy w nim przepadną). Przerwij to słabym punktem: każde przerwanie w tej fazie zrzuca jeden rząd Muru (Wyłom).' };
    default: return { icon: 'sword', col: PAL.ink, label: it.k, desc: '' };
  }
}

export function createFight(canvas, hooks) {
  const ctx = canvas.getContext('2d');
  let run = null, L = null, W = 0, H = 0, dpr = 1;
  let time = 0, shake = 0, hitStop = 0, redFlash = 0, tierFlash = 0;
  // 0.8.2: stopnie ciosu — im mocniejszy cios, tym wyższy stopień, większy napis i mocniejszy efekt.
  // Wyższe stopnie pojawiają się dopiero, gdy gracz urośnie: wzrost siły widać i czuć.
  const HIT_TIERS = [[40, 'MOCNY', '#ffe29a'], [80, 'POTĘŻNY', '#ffb347'], [150, 'MIAŻDŻĄCY', '#ff7a4d'], [300, 'NISZCZYCIELSKI', '#ff5fd2']];
  const tierOf = (v) => { let t = -1; HIT_TIERS.forEach(([n], i) => { if (v >= n) t = i; }); return t; };
  const queue = []; let wait = 0;
  let view = null;
  const parts = [], texts = [];
  let drag = null, preview = null, banner = null, sel = null, badTap = null, rerollArm = -9;
  const trayBorn = {}; // uid → czas pojawienia się
  let pressed = null; // przycisk pod palcem
  let toast = null; // odkrycie combo
  let comboCard = null; // karta combo po czyszczeniu (0.8)
  // 0.9: moce na planszy. aim = tryb celowania {slot, id, tgs, sel, arrows}
  let aim = null;
  const PW_SHORT = { mlot: 'Młot', przes: 'Przesuń', domk: 'Domknij', klep: 'Klepsydra', kiel: 'Kielnia' };
  // 1.0: wielkie chwile walki z bossem — wejście (przedstawienie) i zmiana fazy.
  let bossIntro = null, bigBanner = null;
  const pwName = (p) => (p.lv >= 2 ? POWERS[p.id].evo : PW_SHORT[p.id]);
  const fmtN = (n) => String(+n.toFixed(2)).replace('.', ',');

  function resize(w, h, ratio) {
    W = w; H = h; dpr = ratio;
    layout();
  }

  function layout() {
    if (!W) return;
    const pad = 12;
    const top = 46;
    const pbarH = 34;
    const v9 = !!run?.v9;
    const ctrlH = v9 ? 54 : 40;
    const trayH = clamp(H * 0.15, 96, 140);
    // Plansza ma pierwszeństwo: jak największa, ale wróg dostaje co najmniej 120 px.
    const fixed = top + pbarH + ctrlH + trayH + 16;
    let size = Math.max(BOARD * 14, Math.floor(Math.min(W - pad * 2, 560, H - fixed - 120) / BOARD) * BOARD);
    let enemyH = H - fixed - size;
    if (enemyH > 250) enemyH = 250;
    const cell = size / BOARD;
    const slack = Math.max(0, H - fixed - size - enemyH);
    const ey = top + slack * 0.3;
    const by = ey + enemyH + pbarH + slack * 0.2;
    const bx = Math.round((W - size) / 2);
    const cy = by + size + 6 + slack * 0.2;
    const ty = cy + ctrlH;
    const hold = run && G.has(run, 'schowek');
    const n = hold ? TRAY + 1 : TRAY;
    const tw = Math.min(W - pad * 2, size + 40);
    const tx = (W - tw) / 2;
    const slots = [];
    if (hold) {
      const sw = tw * 0.27, hw = tw - sw * 3;
      for (let i = 0; i < TRAY; i++) slots.push({ x: tx + i * sw, y: ty, w: sw, h: trayH });
      slots.push({ x: tx + sw * 3 + 6, y: ty + 10, w: hw - 6, h: trayH - 20, hold: true });
    } else for (let i = 0; i < n; i++) slots.push({ x: tx + i * (tw / n), y: ty, w: tw / n, h: trayH });
    L = {
      pad, top, cell, size, bx, by,
      enemy: { x: 0, y: ey, w: W, h: enemyH },
      pbar: { y: ey + enemyH + 4, h: pbarH - 8 },
      ctrl: { y: cy, h: ctrlH },
      tray: { y: ty, h: trayH, slots },
      pause: { x: W - 46, y: 4, w: 40, h: 38 },
      bagBtn: { x: bx, y: cy + 3, w: Math.min(140, (size - 10) / 2), h: ctrlH - 8 },
      rerollBtn: { x: bx + size - Math.min(140, (size - 10) / 2), y: cy + 3, w: Math.min(140, (size - 10) / 2), h: ctrlH - 8 },
    };
    if (v9) {
      // 0.9: rząd mocy zamiast „Worek / Odrzuć”. Worek jest w pauzie, odrzucenie tacki to mała ikona po prawej.
      const bw0 = Math.min(W - 16, size + 60), x0 = (W - bw0) / 2;
      const NS = run.slots || POWER_SLOTS;
      const rw = 42, gap = 6, bw = (bw0 - rw - gap * NS) / NS;
      L.powerBtns = [...Array(NS)].map((_, i) => ({ x: x0 + i * (bw + gap), y: cy + 2, w: bw, h: ctrlH - 6 }));
      L.rerollBtn = { x: x0 + bw0 - rw, y: cy + 2, w: rw, h: ctrlH - 6 };
      L.bagBtn = null;
    }
  }

  function enter(r) {
    run = r;
    layout();
    const f = run.fight;
    view = {
      board: f.board.map((c) => (c ? { ...c, born: -1 } : null)),
      ehp: f.enemy.hp, ehpShow: f.enemy.hp, eblock: f.enemy.block,
      hp: run.hp, hpShow: run.hp, block: f.block, gold: run.gold, streak: f.streak,
      intent: G.currentIntent(run), timer: f.enemy.timer,
      eFlash: 0, eLunge: 0, eShake: 0, dead: 0, enterT: time, phase2: f.enemy.phase === 2,
      blockFlash: 0, weak: f.weak, miss: f.miss, broken: 0,
      moc: f.moc || 0, mocShow: f.moc || 0, storm: 0,
      pw: (run.powers || []).map((p) => p.ch), pwFlash: {}, slide: null,
      // rekord biegu sprzed tej walki (od 2. walki): pobicie go to osobny moment
      runBest: (run.hist || []).reduce((m, h) => Math.max(m, h.best || 0), 0), recordShown: false,
    };
    queue.length = 0; wait = 0; endKind = null; clearTimeout(endTimer); parts.length = 0; texts.length = 0; drag = null; preview = null; banner = null; sel = null; toast = null; comboCard = null; aim = null;
    if (f.stuck) banner = 'stuck';
    bigBanner = null; bossIntro = null;
    const def = ENEMIES[f.enemy.id];
    if (run.v10 && def.boss && f.moves === 0 && !f.introSeen) bossIntro = { t: 0, id: f.enemy.id };
    if (f.enemy.aff && !run.affSeen && !bossIntro) { run.affSeen = true; toast = { t: 0, life: 6, title: 'Słabość i odporność', text: `Wróg jest słaby na jeden kolor (każda jego komórka w linii rani +${G.AFF_WEAK_BONUS}) i odporny na inny (te komórki nic nie dają). Para zmienia się co ${G.AFF_EVERY} akcje wroga — patrz plakietki nad wrogiem.` }; }
    if (f.retry && f.moves === 0) toast = { t: 0, life: 5, title: 'Drugie podejście', text: `Ta sama walka od początku, z życiem sprzed niej. Kolejna przegrana kończy bieg.` };
  }

  // ---------- zdarzenia ----------
  function push(events) { if (events) for (const e of events) queue.push(e); }

  function cellXY(i) { return { x: L.bx + (i % BOARD) * L.cell, y: L.by + Math.floor(i / BOARD) * L.cell }; }
  function enemyCenter() { const b = spriteBox(); return { x: b.cx, y: b.cy }; }
  function playerBarPos() { return { x: W * 0.3, y: L.pbar.y + L.pbar.h / 2 }; }

  // Odkrycie combo (0.8): pierwszy raz w życiu gracza — nazwa i jedno zdanie „jak”.
  function discover(tags) {
    const fresh = hooks.combo?.(tags) || [];
    fresh.forEach((id, k) => {
      const c = COMBOS.find((q) => q.id === id); if (!c) return;
      setTimeout(() => {
        if (!run?.fight || run.fight.over) return; // po walce pokaże je ekran nagrody
        toast = { t: 0, life: 2.4, title: `NOWE COMBO: ${c.name}`, text: c.how };
        sfx.charged();
      }, 3100 + k * 2500);
    });
  }
  function floatText(text, x, y, col, size = 26, life = 1.0, vy = -40) {
    texts.push({ text, x, y, col, size, life, t: 0, vy });
  }
  function burst(x, y, col, n = 8, speed = 160, size = 5) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.8);
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 520, s: size * (0.6 + Math.random() * 0.8), col, life: 0.5 + Math.random() * 0.4, t: 0 });
    }
  }
  function homing(x, y, tx, ty, col, delay = 0) {
    parts.push({ x, y, sx: x, sy: y, tx, ty, col, life: 0.42, t: -delay, home: true, s: 6, cx: x + (Math.random() - 0.5) * 160, cy: Math.min(y, ty) - 40 - Math.random() * 80 });
  }

  function process(e) {
    const f = run.fight;
    switch (e.t) {
      case 'place': {
        for (const c of e.cells) {
          view.board[G.idx(c.x, c.y)] = { c: c.c, s: c.s, born: time };
        }
        sfx.place(e.cells.length); buzz(8);
        const c0 = e.cells[0], p = cellXY(G.idx(c0.x, c0.y));
        burst(p.x + L.cell / 2, p.y + L.cell, 'rgba(200,230,225,.5)', 4, 70, 3);
        return 0;
      }
      case 'clear': {
        view.streak = e.streak;
        const center = { x: 0, y: 0 };
        for (const s of e.snapshot) { const p = cellXY(s.i); center.x += p.x; center.y += p.y; }
        center.x = center.x / e.snapshot.length + L.cell / 2; center.y = center.y / e.snapshot.length + L.cell / 2;
        const seals = e.snapshot.filter((q) => q.seal).length;
        if (seals) setTimeout(() => { floatText(seals > 1 ? `${seals} PIECZĘCIE PĘKAJĄ!` : 'PIECZĘĆ PĘKA!', W / 2, L.by + L.size * 0.3, '#ffc83d', 24, 1.2, -20); sfx.block(); }, 260);
        const ec = enemyCenter(), pb = playerBarPos();
        e.snapshot.forEach((s, k) => {
          const p = cellXY(s.i), x = p.x + L.cell / 2, y = p.y + L.cell / 2;
          const dist = Math.hypot(x - center.x, y - center.y) / L.cell;
          const delay = dist * 0.025;
          view.board[s.i] = { ...view.board[s.i], dying: time + delay };
          const col = PAL.cell[s.c][0];
          setTimeout(() => burst(x, y, col, 5, 180, L.cell * 0.12), delay * 1000);
          if (k % 2 === 0) {
            if (s.c === 'r' || (s.c === 'x' && G.has(run, 'kamieniarz'))) homing(x, y, ec.x, ec.y, col, 0.12 + delay);
            else if (s.c === 'b') homing(x, y, pb.x + 60, pb.y, col, 0.12 + delay);
            else if (s.c === 'g') homing(x, y, pb.x, pb.y, col, 0.12 + delay);
            else if (s.c === 'y') homing(x, y, 70, 22, col, 0.12 + delay);
          }
        });
        setTimeout(() => {
          // lód (0.9): skuta komórka pęka, ale zostaje na planszy jako zwykła
          for (const s of e.snapshot) if (view.board[s.i]?.dying) view.board[s.i] = s.ice ? { c: s.c, s: s.s, born: time } : null;
        }, 260);
        if (e.iced?.length) setTimeout(() => floatText(e.iced.length > 1 ? `LÓD PĘKA ×${e.iced.length}` : 'LÓD PĘKA', W / 2, L.by + L.size * 0.62, '#bff0ff', 20, 1.1, -20), 200);
        sfx.clear(e.lines, e.streak); buzz(e.lines > 1 ? 30 : 15);
        shake = Math.max(shake, 3 + e.lines * 2.5);
        const big = e.lines >= 2 || e.streak >= 3;
        const head = e.lines >= 3 ? 'WSPANIALE!' : e.lines === 2 ? 'PODWÓJNIE!' : e.streak >= 3 ? `SERIA ${e.streak}!` : null;
        if (run.v8) {
          // 0.8: jedna karta combo zamiast stosu napisów: nagłówek, combosy, rachunek „baza × mnożnik = cios”.
          const named = e.tags?.includes('krzyz') ? 'KRZYŻ!' : e.empty ? 'CZYSTA PLANSZA!' : head;
          if (named || e.parts.length) comboCard = { t: 0, life: 1.7, head: named, parts: e.parts, calc: e.dmg > 0 && e.mult > 1 ? calcText(e) : '', big };
          if (e.tags) discover(e.tags);
        } else {
          if (head) floatText(head, W / 2, L.by + L.size * 0.42, '#ffffff', big ? 40 : 32, 1.1, -30);
          if (e.parts.length) floatText(e.parts.join(' · '), W / 2, L.by + L.size * 0.42 + 40, '#ffe29a', 17, 1.2, -24);
        }
        if (e.empty && !run.v8) floatText('PUSTA PLANSZA!', W / 2, L.by + L.size * 0.78, '#9fffe0', 30, 1.3, -20);
        if (e.block) { setTimeout(() => { view.block += e.block; view.blockFlash = 1; sfx.block(); floatText(`+${e.block}`, pb.x + 60, pb.y - 14, PAL.block, 22); }, 260); }
        if (e.gold) { setTimeout(() => { view.gold += e.gold; sfx.coin(); floatText(`+${e.gold}`, 70, 40, PAL.gold, 20); }, 280); }
        return 0.26;
      }
      case 'heal': {
        if (e.amount > 0) { const pb = playerBarPos(); setTimeout(() => { view.hp = e.hp; sfx.heal(); floatText(`+${e.amount}`, pb.x, pb.y - 14, PAL.heal, 22); }, 260); }
        return 0;
      }
      case 'enemyHit': {
        view.ehp = e.hp; view.eblock = e.block;
        if (e.shield && e.amount > 0) { const c0 = enemyCenter(); floatText('×½ Serce', c0.x + 46, c0.y + 6, '#9fe8ff', 16, 1.0, -20); }
        view.eFlash = 1; view.eShake = Math.min(1, 0.3 + e.amount / 30);
        const ec = enemyCenter();
        if (e.absorbed) floatText(`${e.absorbed}`, ec.x - 50, ec.y - 10, PAL.block, 20, 0.9);
        if (e.gate > 0) {
          floatText(`odparte ${e.gate}`, ec.x - 40, ec.y + 54, '#c9d6d4', 16, 1.3, -14);
          if (!run.gateSeen) { run.gateSeen = true; toast = { t: 0, life: 4.5, title: 'Strażnik odparł część ciosu', text: 'Strażnik traci jednym ciosem najwyżej ⅓ życia, a przy połowie życia zatrzymuje się i zmienia fazę. Nadmiar przepada — rozłóż Burzę i serie na kilka ciosów.' }; }
        }
        if (e.amount > 0) {
          const big = e.amount >= 25;
          if (e.src === 'burza') floatText(`−${e.amount}`, ec.x + 20, ec.y + 30, '#ffd36b', clamp(34 + e.amount * 0.3, 44, 72), 1.4, -40);
          else floatText(`−${e.amount}`, ec.x + (Math.random() - 0.5) * 30, ec.y - 20, '#ffffff', clamp(24 + e.amount * 0.4, 26, 56), 1.0, -50);
          sfx.hit(big); buzz(big ? 40 : 20);
          if (big) { hitStop = 0.07; shake = Math.max(shake, 10); }
          if (run.v8 && (e.src === 'clear' || e.src === 'burza')) hitTier(e.amount + (e.absorbed || 0), ec);
          burst(ec.x, ec.y, '#e8e0d8', big ? 14 : 7, 220, 5);
        }
        return e.src === 'clear' ? 0.12 : 0.08;
      }
      case 'phase': {
        view.intent = e.intent; view.timer = e.timer; view.phase2 = true; view.weak = e.weak;
        if (f.enemy.id === 'szronowiec') { bigBanner = { t: 0, life: 2.6, k: 'FAZA 2', title: 'SERCE LODU', text: 'Rozbij Serce: 2 linie przez nie albo Młot. Póki bije — obrażenia ×½.', col: '#9fe8ff' }; sfx.storm(10); }
        else if (f.enemy.id === 'hutnik') { bigBanner = { t: 0, life: 2.6, k: 'FAZA 2', title: 'WYLEW', text: 'Hutnik leje lawę w kolumnę w ramce. Wyczyść ją, zanim zaleje.', col: '#ff9a5a' }; sfx.storm(10); }
        else if (f.enemy.id === 'pierwszy') { bigBanner = { t: 0, life: 2.8, k: 'FAZA 2', title: 'OSTATNI MUR', text: 'Plansza zamyka się od góry. Przerwij słaby punkt — zrobisz Wyłom.', col: '#c9bcff' }; sfx.storm(12); }
        else if (run.v10) { bigBanner = { t: 0, life: 2.4, k: 'FAZA 2', title: 'MUR PĘKA', text: 'Murarz wpada w szał: pieczęcie i Zawalenie.', col: '#ffb3a0' }; sfx.gruz(); }
        else { floatText('Mur pęka… Murarz wpada w szał!', W / 2, L.enemy.y + L.enemy.h + 10, '#ffb3a0', 20, 1.8, -10); sfx.gruz(); }
        shake = 14; buzz([40, 30, 80]);
        return run.v10 ? 1.1 : 0.7;
      }
      case 'intent': {
        view.eLunge = 1;
        const info = intentInfo(e.intent);
        if (e.intent.k === 'curse') { floatText('Klątwa! Głaz trafia do worka', W / 2, L.by + 40, '#c8ff4f', 20, 1.4, -15); sfx.gruz(); }
        if (e.intent.k === 'wall') { floatText('Mur!', W / 2, L.by + 40, '#d49a6a', 26, 1.0, -15); }
        if (e.intent.k === 'arm') sfx.block();
        void info;
        return 0.16;
      }
      case 'playerHit': {
        view.hp = e.hp; view.block = e.block;
        const pb = playerBarPos();
        if (e.blocked) { floatText(`${e.blocked}`, pb.x + 60, pb.y - 14, PAL.block, 20, 0.8); sfx.block(); view.blockFlash = 1; }
        if (e.amount > 0) {
          floatText(`−${e.amount}`, pb.x, pb.y - 18, PAL.danger, 30, 1.0, -40);
          if (e.capped) { floatText('limit ciosu', pb.x + 70, pb.y - 40, '#ffd36b', 16, 1.2, -20);
            if (!run.capSeen) { run.capSeen = true; toast = { t: 0, life: 5, title: 'Limit ciosu', text: 'Żaden pojedynczy cios wroga nie zabierze ci więcej niż 60% maksymalnego życia. Dwa ciosy pod rząd już mogą — pilnuj pancerza i słabego punktu.' }; } }
          sfx.hurt(); buzz(60); redFlash = Math.min(1, 0.35 + e.amount / 25); shake = Math.max(shake, 8);
        }
        return 0.2;
      }
      case 'enemyArm': view.eblock = e.block; { const c = enemyCenter(); floatText(`+${e.amount}`, c.x + 30, c.y - 20, PAL.block, 22); }; return 0.2;
      case 'enemyHeal': view.ehp = e.hp; { const c = enemyCenter(); floatText(`+${e.amount}`, c.x, c.y - 20, PAL.heal, 22); }; sfx.heal(); return 0.2;
      case 'gruz': {
        if (e.eat) {
          const c0 = enemyCenter(); floatText('Pożera barwę!', c0.x, c0.y - 70, '#ff7ad9', 20, 1.3, -20);
          if (!run.eatSeen) { run.eatSeen = true; toast = { t: 0, life: 4.5, title: 'Pożeracz Barw', text: 'Zjada runy koloru, którego masz najwięcej, i rośnie mu pancerz. Mieszaj kolory albo wyczyść zapas, zanim znów zaatakuje.' }; }
        }
        e.cells.forEach((i, k) => { view.board[i] = { c: 'x', seal: !!e.seal, born: time + k * 0.05, drop: true }; });
        if (e.seal) floatText('Pieczęcie!', W / 2, L.by + 40, '#ff5a4f', 24, 1.0, -15);
        setTimeout(() => { sfx.gruz(); shake = Math.max(shake, 5); buzz(25); }, 180);
        return 0.25;
      }
      case 'curse': return 0.1;
      case 'crush': { shake = Math.max(shake, 18); hitStop = 0.1; floatText(e.seals ? `ZAWALENIE! (${e.seals} piecz.)` : 'ZAWALENIE!', W / 2, L.by + L.size / 2, '#ff5a4f', 30, 1.2, -20); return 0.3; }
      case 'enrage': {
        // Wściekły (0.8.1): poniżej połowy życia ataki +3 — liczba zamiaru rośnie na oczach gracza.
        if (view.intent && e.intent) view.intent = e.intent;
        floatText('WŚCIEKŁY! Ataki +3', W / 2, L.enemy.y + L.enemy.h + 10, '#ff7a6b', 20, 1.6, -10);
        shake = Math.max(shake, 8); sfx.gruz();
        return 0.3;
      }
      case 'power': return powerAnim(e);
      case 'heart': {
        view.board[e.i] = { c: 'x', heart: true, ice: true, born: time + 0.3 };
        const q = cellXY(e.i);
        setTimeout(() => { burst(q.x + L.cell / 2, q.y + L.cell / 2, '#9fe8ff', 16, 200, 6); sfx.charged(); }, 300);
        if (!run.heartSeen) { run.heartSeen = true; toast = { t: 0, life: 6, title: 'SERCE LODU', text: 'Dopóki Serce bije na planszy, Szronowiec przyjmuje połowę obrażeń. Wyczyść 2 linie przez Serce (lód, potem kamień) albo rozbij je Młotem: duży cios i ogłuszenie.' }; }
        else floatText('Serce odrasta!', W / 2, L.by + L.size * 0.3, '#9fe8ff', 22, 1.2, -16);
        return 0.35;
      }
      case 'heartBreak': {
        const ec = enemyCenter();
        bigBanner = { t: 0, life: 1.6, k: `−${e.dmg}`, title: 'SERCE PĘKA!', text: `Szronowiec ogłuszony: +${e.stun} ruchy`, col: '#ff6b8a', short: true };
        hitStop = 0.14; shake = Math.max(shake, 18); buzz([40, 40, 120]); sfx.storm(14);
        for (let k = 0; k < 24; k++) burst(ec.x, ec.y, k % 2 ? '#9fe8ff' : '#ff6b8a', 1, 320, 7);
        view.eShake = 1; view.eFlash = 1;
        return 0.6;
      }
      case 'wave': {
        e.cells.forEach((i, k) => { view.board[i] = { c: 'x', ice: true, born: time + k * 0.04, drop: true }; });
        for (const i of e.iced) if (view.board[i]) view.board[i] = { ...view.board[i], ice: true, born: -1 };
        const y0 = L.by + e.row * L.cell + L.cell / 2;
        for (let x = 0; x < BOARD; x++) setTimeout(() => burst(L.bx + x * L.cell + L.cell / 2, y0, '#d8f6ff', 5, 140, 5), x * 40);
        floatText('LODOWA FALA!', W / 2, L.by + L.size * 0.3, '#7be0ff', 28, 1.3, -16);
        sfx.gruz(); shake = Math.max(shake, 8); buzz(30);
        return 0.4;
      }
      case 'charge': {
        const prev = view.pw || [];
        view.pw = e.powers.slice();
        e.powers.forEach((ch, i) => {
          const p = run.powers[i]; if (!p) return;
          const cost = G.powerCost(p), b = L.powerBtns?.[i];
          if (ch > (prev[i] ?? 0) && b) {
            for (let k = 0; k < ch - (prev[i] ?? 0); k++) homing(L.bx + L.size / 2, L.by + L.size / 2, b.x + b.w / 2, b.y + b.h / 2, POWERS[p.id].col, 0.15 + k * 0.08);
            if (ch >= cost && (prev[i] ?? 0) < cost) { view.pwFlash[i] = time + 0.55; setTimeout(() => { sfx.charged(); floatText(`${pwName(p)} gotowy!`, b.x + b.w / 2, b.y - 6, POWERS[p.id].col, 17, 1.1, -26); }, 550); }
          }
        });
        return 0;
      }
      case 'freeze': {
        for (const i of e.cells) {
          if (view.board[i]) view.board[i] = { ...view.board[i], ice: true, born: -1 };
          const q = cellXY(i); burst(q.x + L.cell / 2, q.y + L.cell / 2, '#d8f6ff', 7, 120, L.cell * 0.1);
        }
        sfx.block();
        floatText(e.frost ? `ZAMIEĆ! ${e.cells.length} skute` : e.cells.length > 1 ? 'MRÓZ! 2 komórki skute' : 'MRÓZ! komórka skuta', W / 2, L.by + L.size * 0.3, '#bff0ff', 22, 1.3, -18);
        if (e.first) toast = { t: 0, life: 5.5, title: 'LÓD — Krypty', text: 'Wróg skuwa komórki lodem. Skuta komórka przetrwa jedno wyczyszczenie linii (lód pęka, komórka zostaje). Młot rozbija ją od razu.' };
        return 0.35;
      }
      // ---------- 1.2 ----------
      case 'heat': {
        for (const i of e.cells) {
          if (view.board[i]) view.board[i] = { ...view.board[i], hot: 2, safe: e.safe || undefined };
          const q = cellXY(i); burst(q.x + L.cell / 2, q.y + L.cell / 2, e.safe ? '#ffd36b' : '#ff7a2e', 6, 120, L.cell * 0.1);
        }
        if (e.first) toast = { t: 0, life: 6, title: 'ŻAR — Kuźnie', text: `Rozżarzona runa (pomarańczowa obręcz) liczy się podwójnie. Kropki = ile akcji wroga zostało: potem runa wypali się w żużel i zada ci ${e.burn || 2} obrażeń. Wyczyść ją wcześniej — wtedy liczy się podwójnie. Młot na gorącej runie = Kucie (×3).` };
        else if (e.cells.length > 1) floatText(e.safe ? `Tygiel: ${e.cells.length} runy w żarze` : `ŻAR! ${e.cells.length} runy`, W / 2, L.by + L.size * 0.3, e.safe ? '#ffd36b' : '#ff9a5a', 22, 1.2, -18);
        sfx.charged();
        return 0.25;
      }
      case 'cool': return 0;
      case 'burn': {
        for (const i of e.cells) { view.board[i] = { c: 'x', slag: true, born: time }; const q = cellXY(i); burst(q.x + L.cell / 2, q.y + L.cell / 2, '#ff7a2e', 9, 170, L.cell * 0.12); }
        floatText(e.cells.length > 1 ? `WYPALENIE ×${e.cells.length}` : 'WYPALENIE', W / 2, L.by + L.size * 0.36, '#ff7a2e', 24, 1.2, -18);
        sfx.gruz(); shake = Math.max(shake, 6);
        return 0.3;
      }
      case 'mold': {
        floatText('FORMA!', W / 2, L.by + 40, '#ffb04d', 26, 1.0, -15);
        if (!run.moldSeen) { run.moldSeen = true; toast = { t: 0, life: 5.5, title: 'Odlewnik: forma', text: `Wypełnij zaznaczone pola runami w kolorze formy (${COLOR_NAME[e.c].toLowerCase()}), zanim Odlewnik wyleje metal. Każde trafione pole zrani go, a puste zamieni się w gorący żużel.` }; }
        sfx.block();
        return 0.2;
      }
      case 'pour': {
        e.slag.forEach((i, k) => { view.board[i] = { c: 'x', slag: true, hot: 2, born: time + k * 0.05, drop: true }; });
        if (e.hit.length) floatText(`ODLEW PĘKA ×${e.hit.length}!`, W / 2, L.by + L.size * 0.3, '#9fffe0', 24, 1.3, -18);
        else floatText('ODLEW!', W / 2, L.by + L.size * 0.3, '#ff7a2e', 24, 1.2, -18);
        sfx.gruz(); shake = Math.max(shake, 6);
        return 0.3;
      }
      case 'moldBroken': floatText('Forma pęka', W / 2, L.by + 40, '#9fffe0', 20, 1.0, -15); return 0;
      case 'lava': {
        e.cells.forEach((i, k) => { view.board[i] = { c: 'x', slag: true, hot: 2, born: time + k * 0.06, drop: true }; });
        floatText('WYLEW!', W / 2, L.by + L.size * 0.3, '#ff5a2e', 30, 1.3, -18);
        sfx.gruz(); shake = Math.max(shake, 10); buzz(30);
        return 0.4;
      }
      case 'flee': {
        const ec = enemyCenter();
        bigBanner = { t: 0, life: 2, k: 'SKARBIEC', title: 'SKARBNIK UCIEKA!', text: `Zadałeś ${e.dmg} obrażeń`, col: '#ffd36b', short: true };
        for (let i = 0; i < 24; i++) burst(ec.x, ec.y, PAL.gold, 1, 260, 6);
        view.dead = 0.0001; sfx.coin(); sfx.win();
        return 1.4;
      }
      case 'wind': {
        for (let x = 0; x < BOARD; x++) { const q = G.idx(x, e.row); view.board[q] = e.board[q] ? { ...e.board[q], born: -1 } : null; }
        view.slide = { k: 'row', i: e.row, dir: e.dir, t0: time };
        if (!run.windSeen && e.src === 'wind') { run.windSeen = true; toast = { t: 0, life: 6, title: 'WICHER — Korona', text: 'Po każdej akcji wroga rząd ze strzałką przesuwa się o 1 pole w jej stronę (z zawinięciem). Planuj z wyprzedzeniem — wiatr może też domknąć kolumnę za ciebie.' }; }
        sfx.rotate();
        return 0.22;
      }
      case 'windClear': floatText('Wicher domknął linię!', W / 2, L.by + 40, '#cfe3ff', 20, 1.2, -15); return 0;
      case 'lock': {
        const b = L.powerBtns?.[e.slot];
        if (b) floatText('RYGIEL!', b.x + b.w / 2, b.y - 6, '#c9a6ff', 20, 1.2, -20);
        if (!run.lockSeen) { run.lockSeen = true; toast = { t: 0, life: 5, title: 'Odźwierny: rygiel', text: 'Twoja najbardziej naładowana moc jest zablokowana do jego następnej akcji. Następnym razem użyj jej, zanim rygiel padnie (zapowiedź widać nad wrogiem).' }; }
        sfx.block();
        return 0.2;
      }
      case 'unlock': return 0;
      case 'rod': {
        if (e.hit) { view.moc = 0; floatText(`PIORUN! Iglica ściąga ${e.moc} Mocy`, W / 2, L.by + 40, '#ffd36b', 22, 1.5, -12); sfx.storm(8); shake = Math.max(shake, 12); }
        else floatText('Iglica się zbroi', W / 2, L.by + 40, PAL.dim, 18, 1.1, -12);
        return 0.25;
      }
      case 'rise': {
        for (let x = 0; x < BOARD; x++) view.board[G.idx(x, e.row)] = { c: 'x', perm: true, born: time + x * 0.04, drop: true };
        floatText(e.rows > 1 ? `MUR ROŚNIE (${e.rows}/3)` : 'MUR SIĘ WZNOSI!', W / 2, L.by + L.size * 0.4, '#c9bcff', 28, 1.4, -16);
        sfx.gruz(); shake = Math.max(shake, 14); buzz([30, 30, 60]);
        return 0.45;
      }
      case 'breach': {
        const y0 = L.by + e.row * L.cell + L.cell / 2;
        for (let x = 0; x < BOARD; x++) { view.board[G.idx(x, e.row)] = null; setTimeout(() => burst(L.bx + x * L.cell + L.cell / 2, y0, '#a99cc8', 7, 220, 6), x * 35); }
        bigBanner = { t: 0, life: 1.6, k: 'WYŁOM', title: 'MUR PADA!', text: e.rows ? `Zostało rzędów Muru: ${e.rows}` : 'Plansza znów jest twoja', col: '#c9bcff', short: true };
        sfx.storm(10); shake = Math.max(shake, 16); hitStop = 0.1;
        return 0.5;
      }
      case 'unstuck': banner = null; floatText('Jest miejsce!', W / 2, L.by + L.size / 2, '#9fffe0', 26, 1.1, -20); return 0;
      case 'nextIntent': view.intent = e.intent; view.timer = e.timer; view.weak = e.weak; return 0;
      case 'broken': {
        const ec = enemyCenter();
        view.eShake = 1; view.eFlash = 1; view.broken = 1; view.weak = null;
        floatText('PRZERWANE!', ec.x, ec.y - 30, '#9fffe0', 34, 1.2, -30);
        sfx.block(); sfx.hit(true); buzz([20, 30, 40]); shake = Math.max(shake, 9);
        return 0.2;
      }
      case 'streakHold': view.miss = run.fight.miss; return 0;
      case 'moc': {
        const was = view.moc; view.moc = e.v;
        if (e.v >= G.MOC_MAX && was < G.MOC_MAX) {
          setTimeout(() => { if (run?.fight?.over) return; sfx.charged(); buzz([15, 40, 15]); floatText('BURZA GOTOWA!', W / 2, L.by + 40, '#ffd36b', 26, 1.4, -18); }, 300);
        }
        return 0;
      }
      case 'resist': {
        const ec = enemyCenter();
        if (e.c && e.left >= 4) { floatText('Ognista skóra! Ogień ×½, lód rani', W / 2, L.by + 40, '#ff8a3d', 20, 1.6, -12); sfx.block(); }
        else if (!e.c) floatText('Skóra stygnie', ec.x, ec.y - 30, '#ffd0a0', 18, 1.0, -20);
        return 0;
      }
      case 'drain': {
        view.moc = e.moc; view.mocShow = e.moc; view.eblock = e.block;
        if (e.amount > 0) { floatText(run.v9 ? `Kruk kradnie ${e.amount} energii Burzy!` : `Kruk kradnie ${e.amount} Mocy!`, W / 2, L.by + 40, '#ffd36b', 20, 1.5, -12); const c = enemyCenter(); floatText(`+${e.arm}`, c.x + 30, c.y - 20, PAL.block, 22); sfx.gruz(); }
        else floatText('Kruk nic nie ukradł', W / 2, L.by + 40, PAL.dim, 18, 1.2, -12);
        return 0.2;
      }
      case 'challenge': {
        const c = CHALLENGES[e.id];
        // po karcie combo, żeby napisy się nie nakładały
        setTimeout(() => {
          if (e.done) { floatText('★ WYZWANIE SPEŁNIONE!', W / 2, L.by + L.size * 0.2, '#9fffe0', 24, 1.6, -12); floatText('+1 nagroda do wyboru', W / 2, L.by + L.size * 0.2 + 26, '#ffffff', 15, 1.6, -12); sfx.coin(); }
          else floatText(`★ ${c.name}: ${e.prog}/${e.need}`, W / 2, L.by + L.size * 0.2, '#9fffe0', 18, 1.1, -12);
        }, comboCard ? 1500 : 200);
        return 0;
      }
      case 'burza': {
        if (run.v8) discover(['burza']);
        if (e.snapshot.some((q) => q.seal)) setTimeout(() => floatText('Burza kruszy pieczęcie!', W / 2, L.by + L.size * 0.72, '#ffc83d', 20, 1.3, -14), 500);
        // Fala od środka wyczyszczonych linii: komórki znikają po kolei, plansza błyska.
        const cx = L.bx + L.size / 2, cy = L.by + L.size / 2;
        let maxD = 0;
        for (const s0 of e.snapshot) {
          const p = cellXY(s0.i); const d = Math.hypot(p.x - cx, p.y - cy); maxD = Math.max(maxD, d);
          const delay = d / (L.size * 1.6);
          if (view.board[s0.i]) view.board[s0.i].dying = time + 0.1 + delay;
          setTimeout(() => { burst(p.x + L.cell / 2, p.y + L.cell / 2, PAL.cell[s0.c]?.[0] || '#fff', 7, 260, 6); }, (0.1 + delay) * 1000);
        }
        setTimeout(() => { for (const s0 of e.snapshot) if (view.board[s0.i]?.dying) view.board[s0.i] = null; }, (0.45 + maxD / (L.size * 1.6)) * 1000);
        view.storm = 1; view.moc = 0;
        sfx.storm(e.cells.length); buzz([30, 30, 60, 30, 90]);
        shake = Math.max(shake, 16); hitStop = 0.12;
        floatText('RUNICZNA BURZA!', W / 2, L.by + L.size * 0.38, '#ffd36b', 42, 1.6, -26);
        floatText(`${e.cells.length} run × ${fmtN(e.mult)}`, W / 2, L.by + L.size * 0.38 + 78, '#fff3c4', 20, 1.5, -22);
        if (e.block) { setTimeout(() => { view.block += e.block; view.blockFlash = 1; sfx.block(); }, 500); }
        if (e.gold) { setTimeout(() => { view.gold += e.gold; sfx.coin(); }, 520); }
        return 0.55;
      }
      case 'timer': view.timer = e.timer; if (e.timer === 1) sfx.warn(); return 0;
      case 'streakLost': if (view.streak > 1) floatText('seria przerwana', W / 2, L.by - 8, PAL.dim, 16, 0.9, -10); view.streak = 0; return 0;
      case 'collapse': {
        for (const s of e.snapshot) {
          const p = cellXY(s.i); burst(p.x + L.cell / 2, p.y + L.cell / 2, PAL.cell[s.c][0], 4, 140, 5);
          view.board[s.i] = null;
        }
        sfx.gruz(); shake = 12; banner = null;
        return 0.3;
      }
      case 'stuck': banner = 'stuck'; sfx.warn(); return 0;
      case 'reroll': sfx.rotate(); return 0;
      case 'draw': return 0;
      case 'feniks': view.hp = e.hp; floatText('FENIKS!', W / 2, L.by + L.size / 2, '#ffb347', 44, 1.6, -20); sfx.win(); return 0.6;
      case 'enemyDead': {
        view.dead = 0.0001; view.ehp = 0;
        const ec = enemyCenter();
        for (let i = 0; i < 40; i++) burst(ec.x + (Math.random() - 0.5) * 120, ec.y + (Math.random() - 0.5) * 80, i % 3 ? '#9c958c' : '#ffd36b', 1, 260, 8);
        sfx.win(); shake = 12; buzz([30, 40, 60]);
        if (run.v10 && ENEMIES[f.enemy.id].boss) { bigBanner = { t: 0, life: 2.2, k: ENEMIES[f.enemy.id].title.toUpperCase(), title: 'POKONANY!', text: '', col: '#ffd36b' }; hitStop = 0.25; return 1.8; }
        return 0.9;
      }
      case 'playerDead': sfx.lose(); redFlash = 1; if (e.retry) { bigBanner = { t: 0, life: 2, k: 'PRZEGRANA WALKA', title: 'DRUGIE PODEJŚCIE', text: 'Walka zacznie się od nowa — tak, jak do niej wszedłeś.', col: '#9fffe0' }; return 2; } return 1.3;
      default: return 0;
    }
  }

  function sync() {
    const f = run.fight; if (!f) return;
    view.board = f.board.map((c, i) => {
      const v = view.board[i];
      if (!c) return v && v.dying ? v : null;
      return v && !v.dying && v.c === c.c && !!v.ice === !!c.ice && v.hot === c.hot && !!v.slag === !!c.slag && !!v.perm === !!c.perm && !v.ghost ? v : { ...c, born: -1 };
    });
    view.ehp = f.enemy.hp; view.eblock = f.enemy.block; view.hp = run.hp; view.block = f.block;
    view.gold = run.gold; view.streak = f.streak; view.intent = G.currentIntent(run); view.timer = f.enemy.timer;
    view.weak = f.weak; view.miss = f.miss;
    if (run.powers) view.pw = run.powers.map((p) => p.ch);
    if (f.stuck && !f.over) banner = 'stuck';
  }

  // Koniec walki zgłaszamy dokładnie raz. Skarbnik (flee) kończy ją bez „enemyDead” — do 1.6 gra zostawała wtedy
  // na ekranie walki (B-89), tak samo po schowaniu aplikacji w trakcie animacji końca (B-88).
  const ENDS = { enemyDead: 'enemyDead', flee: 'enemyDead', playerDead: 'playerDead' };
  let endTimer = 0, endKind = null;
  function finish() { if (!endKind) return; const k = endKind; endKind = null; clearTimeout(endTimer); hooks.over(k); }
  function flush() {
    while (queue.length) { const e = queue.shift(); process(e); if (ENDS[e.t]) endKind = ENDS[e.t]; }
    wait = 0;
    sync();
    if (run.fight?.over) finish();
  }

  function act(events) {
    if (!events) return;
    push(events);
    hooks.changed();
  }

  // ---------- wejście ----------
  function slotAt(x, y) {
    if (!L) return -1;
    const s = L.tray.slots.findIndex((r) => x >= r.x && x <= r.x + r.w && y >= r.y - 10 && y <= r.y + r.h);
    return s;
  }
  const inR = (r, x, y) => r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  const canRot = (t) => t && t.piece.sh !== 'O4' && t.piece.sh !== 'dot';
  // 1.0.1: duży przycisk obrotu w rogu slotu (strefa dotyku 44 px, nie 14 px ikonki).
  function rotBtn(s) { const r = 15; return { cx: s.x + s.w - r - 5, cy: s.y + r + 4, r, x: s.x + s.w - 46, y: s.y - 8, w: 46, h: 46 }; }
  const onBoard = (x, y) => x >= L.bx && x <= L.bx + L.size && y >= L.by && y <= L.by + L.size;
  // „Dotknij klocek, dotknij pole”: dotknięte pole ma zostać przykryte; z pasujących ustawień
  // bierzemy to, którego środek jest najbliżej palca. Nigdy nie kładziemy obok dotkniętego pola.
  function tapSpot(slot, x, y) {
    const t = G.trayPiece(run, slot); if (!t) return null;
    const cells = G.pieceCells(t.piece, t.rot), { w, h } = G.pieceSize(cells);
    const gx = Math.floor((x - L.bx) / L.cell), gy = Math.floor((y - L.by) / L.cell);
    let best = null;
    for (const c of cells) {
      const ox = gx - c.x, oy = gy - c.y;
      const pv = G.previewPlace(run, slot, t.rot, ox, oy);
      if (!pv) continue;
      const d = Math.hypot(L.bx + (ox + w / 2) * L.cell - x, L.by + (oy + h / 2) * L.cell - y);
      if (!best || d < best.d) best = { gx: ox, gy: oy, d, pv, rot: t.rot };
    }
    return best;
  }
  function rotate(slot) {
    G.rotateSlot(run, slot); sfx.rotate(); hooks.changed(); preview = null; hooks.track?.('rotate', {});
    trayBorn['rot' + slot] = time;
  }

  function stuckButtons() {
    const w = Math.min(L.size - 12, 320), x = (W - w) / 2, y = L.by + L.size / 2;
    const f = run.fight;
    const btns = [{ id: 'collapse', x, y: y + 6, w, h: 48, label: `Zawał: −${G.stuckCost(run)} życia, nowa tacka` }];
    if (f.rerolls > 0) btns.push({ id: 'reroll', x, y: y + 62, w, h: 44, label: f.enemy.timer <= 1 ? 'Odrzuć tackę — wróg uderzy!' : 'Odrzuć tackę (kosztuje ruch)' });
    return btns;
  }

  function down(x, y, type) {
    if (!run || !run.fight) return;
    if (bossIntro) { if (bossIntro.t > 0.5) { bossIntro = null; run.fight.introSeen = true; hooks.changed(); sfx.ui(); } return; }
    if (queue.length) {
      // Nie każ graczowi czekać: dokończ animacje logicznie od razu, chyba że to koniec walki.
      if (run.fight.over) return;
      flush();
    }
    // 1.0.1: karta combo nad planszą znika przy następnym dotknięciu — nie zasłania kolejnego ruchu
    if (comboCard) comboCard.t = Math.max(comboCard.t, comboCard.life - 0.12);
    if (inR(L.pause, x, y)) { pressed = 'pause'; return; }
    if (run.v9) {
      const k = (L.powerBtns || []).findIndex((r) => inR(r, x, y));
      if (k >= 0) { pressed = 'pw' + k; return; }
      if (aim) {
        const onBoard = x >= L.bx && x <= L.bx + L.size && y >= L.by && y <= L.by + L.size;
        if (onBoard || aim.arrows?.some((a) => Math.hypot(x - a.x, y - a.y) < a.r + 8)) { pressed = 'aim'; return; }
        aim = null; // dotknięcie poza planszą anuluje celowanie
      }
    }
    if (banner === 'stuck') {
      const b = stuckButtons().find((r) => inR(r, x, y));
      if (b) pressed = b.id;
      return;
    }
    if (sel !== null && onBoard(x, y)) { pressed = 'board'; preview = G.trayPiece(run, sel) ? tapSpot(sel, x, y) : null; return; }
    if (inR(L.mocBar, x, y)) { pressed = 'moc'; return; }
    if (inR(L.blockChip, x, y)) { pressed = 'block'; return; }
    if (inR(L.bagBtn, x, y)) { pressed = 'bag'; return; }
    if (inR(L.enemy, x, y)) { pressed = 'enemy'; return; }
    if (inR(L.rerollBtn, x, y) && run.fight.rerolls > 0) { pressed = 'reroll'; return; }
    const rb = L.tray.slots.findIndex((r) => inR(rotBtn(r), x, y) && canRot(G.trayPiece(run, r.hold ? TRAY : L.tray.slots.indexOf(r))));
    if (rb >= 0) { pressed = 'rot' + (L.tray.slots[rb].hold ? TRAY : rb); return; }
    const s = slotAt(x, y);
    if (s < 0) { if (sel !== null) { sel = null; hooks.changed(); } return; }
    const slot = L.tray.slots[s].hold ? TRAY : s;
    const t = G.trayPiece(run, slot);
    if (!t) return;
    drag = { slot, x, y, sx: x, sy: y, t0: time, moved: false, touch: type !== 'mouse', k: 0 };
    sfx.pick();
  }

  function move(x, y) {
    if (!drag) {
      // wybrany element: podgląd pod palcem/kursorem nad planszą (dotyk: dopiero gdy palec dotyka planszy)
      if (sel !== null && !aim && (pressed === 'board' || !pressed)) {
        if (!G.trayPiece(run, sel)) { sel = null; preview = null; return; }
        preview = onBoard(x, y) ? tapSpot(sel, x, y) : null;
      }
      return;
    }
    drag.x = x; drag.y = y;
    if (!drag.moved && Math.hypot(x - drag.sx, y - drag.sy) > 10) drag.moved = true;
    preview = drag.moved ? findSnap() : null;
  }

  function dragGeom() {
    const t = G.trayPiece(run, drag.slot);
    const cells = G.pieceCells(t.piece, t.rot);
    const { w, h } = G.pieceSize(cells);
    const c = L.cell;
    const lift = drag.touch ? LIFT(c) : -h * c / 2;
    return { cells, w, h, left: drag.x - (w * c) / 2, top: drag.y - h * c - lift, rot: t.rot };
  }

  // 1.0.1: palec tuż pod klockiem (było c·1,25+20 ≈ 1,7 pola — gracz celował palcem i chybiał).
  function LIFT(c) { return c * 0.6 + 10; }
  function findSnap() {
    const g = dragGeom();
    const fx = (g.left - L.bx) / L.cell, fy = (g.top - L.by) / L.cell;
    let best = null;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const gx = Math.round(fx) + dx, gy = Math.round(fy) + dy;
      const d = Math.hypot(gx - fx, gy - fy);
      if (d > 0.55) continue; // było 0.75: przy zajętym polu klocek „uciekał” na sąsiednie
      const pv = G.previewPlace(run, drag.slot, g.rot, gx, gy);
      if (pv && (!best || d < best.d)) best = { gx, gy, d, pv, rot: g.rot };
    }
    return best;
  }

  function up(x, y) {
    if (pressed) {
      const p = pressed; pressed = null;
      if (p.startsWith('pw')) tapPower(+p.slice(2), x, y);
      else if (p === 'aim') tapAim(x, y);
      else if (p === 'pause' && inR(L.pause, x, y)) hooks.pause();
      else if (p === 'block' && inR(L.blockChip, x, y)) {
        const f = run.fight, it = G.currentIntent(run), hits = it.k === 'atk' || it.k === 'multi' || it.k === 'crush';
        sfx.ui(); hooks.track?.('blockInfo', {});
        toast = { t: 0, life: 4, title: `Pancerz: ${f.block}`, text: `Lód (niebieskie runy) daje pancerz${run.v10 ? `, najwyżej ${G.blockCap(run)} (połowa maks. życia)` : ''}. Pancerz pochłania obrażenia z ciosu wroga, a po każdym jego ataku znika w całości — nie przechodzi na zapas.${hits ? ` Następna akcja wroga to atak (za ${f.enemy.timer} ${f.enemy.timer === 1 ? 'ruch' : 'ruchy'}).` : ''}` };
      }
      else if (p === 'moc' && inR(L.mocBar, x, y)) {
        const full = run.fight.moc >= G.MOC_MAX, nm = run.v9 ? 'Burza' : 'Moc';
        sfx.ui(); hooks.track?.('mocInfo', { full });
        toast = { t: 0, life: 4.2, title: full ? `${nm} gotowa — odpali się sama` : `${nm}: ${Math.floor(run.fight.moc)}%`,
          text: `To wskaźnik, nie przycisk. Ładujesz go, czyszcząc linie (serie i rozbicie słabego punktu ładują mocniej). Gdy jest pełny, następna wyczyszczona linia sama odpala ${run.v9 ? 'Burzę' : 'Moc'}: wybuchają wszystkie runy w kolorach tej linii.` };
      }
      else if (p === 'bag' && inR(L.bagBtn, x, y)) hooks.bag();
      else if (p === 'enemy' && inR(L.enemy, x, y)) hooks.enemyInfo();
      else if (p.startsWith('rot')) { const sl = +p.slice(3); const r = L.tray.slots[sl === TRAY ? L.tray.slots.length - 1 : sl]; if (inR(rotBtn(r), x, y)) { rotate(sl); sel = sl; } }
      else if (p === 'board') {
        preview = null;
        if (sel === null || !G.trayPiece(run, sel)) { sel = null; return; }
        if (!onBoard(x, y)) return;
        const sp = tapSpot(sel, x, y);
        if (sp) { const sl = sel; sel = null; act(G.place(run, sl, sp.rot, sp.gx, sp.gy)); hooks.placed?.(); hooks.track?.('tapPlace', {}); }
        else { sfx.invalid(); badTap = { x, y, t: time }; hooks.track?.('misdrop', { overBoard: true, tap: true }); }
      }
      else if (p === 'reroll' && banner !== 'stuck' && inR(L.rerollBtn, x, y) && time - rerollArm > 3) {
        // 1.0.1: odrzucenie kosztuje ruch — pierwsze dotknięcie mówi, co zrobi wróg; drugie odrzuca.
        rerollArm = time; sfx.ui(); hooks.track?.('rerollAsk', {});
        const f = run.fight, it = intentInfo(G.currentIntent(run)), lost = f.streak > 0 ? ' Seria przepadnie.' : '';
        toast = f.enemy.timer <= 1
          ? { t: 0, life: 3.2, title: `Uwaga: wróg zaraz uderzy (${it.label})`, text: `Odrzucenie tacki liczy się jak twój ruch, więc wróg wykona akcję od razu.${lost} Dotknij jeszcze raz, by odrzucić.` }
          : { t: 0, life: 3.2, title: 'Odrzucenie kosztuje ruch', text: `Dostaniesz nową tackę, ale wróg będzie o krok bliżej (${it.label} za ${f.enemy.timer - 1} ${f.enemy.timer - 1 === 1 ? 'ruch' : 'ruchy'}).${lost} Dotknij jeszcze raz, by odrzucić.` };
      }
      else if (p === 'reroll') { if (banner === 'stuck' || inR(L.rerollBtn, x, y)) { rerollArm = -9; const st = banner === 'stuck'; banner = null; const ev = G.reroll(run); if (ev) hooks.track?.('reroll', { stuck: st }); act(ev); } }
      else if (p === 'collapse') { banner = null; const ev = G.resolveStuck(run); if (ev) hooks.track?.('collapse', {}); act(ev); }
      return;
    }
    if (!drag) return;
    const d = drag; drag = null;
    if (!d.moved && time - d.t0 < 0.35) {
      // dotknięcie: pierwsze wybiera element (potem dotknij pola), drugie go obraca
      if (sel === d.slot && canRot(G.trayPiece(run, d.slot))) rotate(d.slot);
      else { sel = d.slot; sfx.ui(); hooks.changed(); hooks.track?.('select', {}); }
      return;
    }
    sel = null;
    // upuszczenie na Kieszeń
    const s = slotAt(x, y);
    if (s >= 0 && L.tray.slots[s].hold && d.slot !== TRAY) {
      act(G.holdSlot(run, d.slot)); sfx.ui(); preview = null; hooks.track?.('hold', {}); return;
    }
    if (preview) {
      const pv = preview; preview = null;
      act(G.place(run, d.slot, pv.rot, pv.gx, pv.gy));
      hooks.placed?.();
    } else { sfx.invalid(); preview = null; hooks.track?.('misdrop', { overBoard: x >= L.bx && x <= L.bx + L.size && y >= L.by - L.cell * 2 && y <= L.by + L.size }); }
  }

  // ---------- pętla ----------
  function update(dt) {
    if (!run || !view) return;
    time += dt;
    if (hitStop > 0) { hitStop -= dt; return; }
    if (wait > 0) wait -= dt;
    while (wait <= 0 && queue.length) {
      const e = queue.shift();
      wait += process(e);
      if (ENDS[e.t]) { endKind = ENDS[e.t]; endTimer = setTimeout(finish, wait * 1000); }
    }
    if (!queue.length && wait <= 0 && !run.fight?.over) sync();
    view.ehpShow += (view.ehp - view.ehpShow) * Math.min(1, dt * 8);
    view.hpShow += (view.hp - view.hpShow) * Math.min(1, dt * 8);
    view.eFlash = Math.max(0, view.eFlash - dt * 5);
    view.eShake = Math.max(0, view.eShake - dt * 3);
    view.eLunge = Math.max(0, view.eLunge - dt * 3.5);
    view.blockFlash = Math.max(0, view.blockFlash - dt * 3);
    view.storm = Math.max(0, view.storm - dt * 1.2);
    view.mocShow += (view.moc - view.mocShow) * Math.min(1, dt * 6);
    view.broken = Math.max(0, view.broken - dt * 2);
    if (view.dead) view.dead += dt;
    shake = Math.max(0, shake - dt * 40);
    redFlash = Math.max(0, redFlash - dt * 1.8);
    tierFlash = Math.max(0, tierFlash - dt * 2.5);
    if (drag) drag.k = Math.min(1, drag.k + dt * 10);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.t += dt;
      if (p.t > p.life) { parts.splice(i, 1); continue; }
      if (p.home) continue;
      if (p.t < 0) continue;
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (let i = texts.length - 1; i >= 0; i--) {
      const t = texts[i]; t.t += dt; t.y += t.vy * dt * (1 - t.t / t.life);
      if (t.t > t.life) texts.splice(i, 1);
    }
    if (toast) { toast.t += dt; if (toast.t > toast.life) toast = null; }
    if (bigBanner) { bigBanner.t += dt; if (bigBanner.t > bigBanner.life) bigBanner = null; }
    if (bossIntro) bossIntro.t += dt;
    if (comboCard) { comboCard.t += dt; if (comboCard.t > comboCard.life) comboCard = null; }
  }

  function draw() {
    if (!run || !view || !L) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = PAL.bg; ctx.fillRect(0, 0, W, H);
    const sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake;
    ctx.save(); ctx.translate(sx, sy);
    drawBackdrop();
    drawEnemy();
    drawPlayerBar();
    drawBoard();
    if (badTap && time - badTap.t < 0.45) {
      const a = 1 - (time - badTap.t) / 0.45, gx = Math.floor((badTap.x - L.bx) / L.cell), gy = Math.floor((badTap.y - L.by) / L.cell);
      ctx.strokeStyle = `rgba(255,90,70,${a})`; ctx.lineWidth = 3; rr(ctx, L.bx + gx * L.cell + 2, L.by + gy * L.cell + 2, L.cell - 4, L.cell - 4, L.cell * 0.16); ctx.stroke();
    }
    drawControls();
    drawTray();
    ctx.restore();
    drawTop();
    drawParticles();
    drawDrag();
    drawTexts();
    if (tierFlash > 0) { ctx.fillStyle = `rgba(255,236,190,${Math.min(0.35, tierFlash)})`; ctx.fillRect(0, 0, W, H); }
    if (run.v8) { drawComboCard(); drawComboPreview(); drawToast(); }
    if (aim) drawAim();
    if (banner === 'stuck' && !queue.length && !aim) drawStuck();
    const hint = hooks.hint?.();
    hintBox = null;
    if (hint && !drag && !banner && !aim && !toast) drawHint(hint);
    if (view?.storm > 0) {
      ctx.fillStyle = `rgba(255,236,170,${0.28 * view.storm * view.storm})`; ctx.fillRect(0, 0, W, H);
    }
    if (bigBanner) drawBigBanner();
    if (bossIntro) drawBossIntro();
    if (redFlash > 0) {
      const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7);
      g.addColorStop(0, 'rgba(255,40,60,0)'); g.addColorStop(1, `rgba(255,40,60,${0.45 * redFlash})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
  }

  function drawBackdrop() {
    // Kamienne tło areny: pasy cegieł za wrogiem.
    const e = L.enemy;
    const z = run.v10 ? REGIONS[G.regionIndex(run)] : run.v8 ? zoneOf(run.floor) : ZONES[0]; // strefa/region zmienia kolor areny
    if (art3() && run.v10) { // 3.0: arena regionu (niebo, sylwetka, ziemia, atmosfera, rekwizyt strażnika)
      drawArena3(ctx, z.id, 0, e.y - 6, W, e.h + 6, time, { dpr, boss: !!ENEMIES[run.fight.enemy.id]?.boss, phase2: view.phase2, cx: spriteBox().cx });
      return;
    }
    ctx.fillStyle = run.v8 ? z.band : PAL.bg2; ctx.fillRect(0, e.y - 6, W, e.h + 6);
    ctx.globalAlpha = run.v8 && z.from > 0 ? 0.45 : 0.25;
    const bw = 46, bh = 20;
    for (let y = e.y - 6, r = 0; y < e.y + e.h; y += bh, r++) for (let x = (r % 2) * -bw / 2; x < W; x += bw) {
      ctx.fillStyle = (x / bw + r) % 3 < 1 ? z.bricks[0] : z.bricks[1];
      rr(ctx, x + 2, y + 2, bw - 4, bh - 4, 4); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function floorTxt() {
    if (!run.v10) return `${run.floor + 1}/${G.actPlan(run).length}`;
    const R = REGIONS[G.regionIndex(run)];
    return `${R.name} ${run.floor - R.from + 1}/6`;
  }
  function drawTop() {
    ctx.fillStyle = PAL.ink; ctx.font = font(17); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const f = run.fight;
    const kind = f.kind === 'boss' ? 'Boss' : f.kind === 'elite' ? 'Elita' : 'Walka';
    icon(ctx, 'coin', 22, 23, 18, PAL.gold);
    ctx.fillText(String(view.gold), 36, 24);
    ctx.textAlign = 'center'; ctx.fillStyle = PAL.dim; ctx.font = font(15, 600);
    const ch = f.ch;
    // 0.8.2: poziom bohatera zawsze na górze (złoty), potem piętro i wyzwanie.
    const lvl = run.v8 && run.hero ? `Poz. ${run.hero}` : '';
    let mid;
    if (ch) {
      const c = CHALLENGES[ch.id];
      const prog = ch.done ? '✓' : ['szybko', 'cierpl'].includes(ch.id) ? '' : ` ${ch.prog}/${c.n}`;
      mid = { t: ` · ${floorTxt()} · ★ ${c.name}${prog}`, col: ch.done ? '#9fffe0' : PAL.dim };
    } else mid = { t: `${lvl ? ' · ' : ''}${run.v10 ? '' : 'Piętro '}${floorTxt()} · ${kind}`, col: PAL.dim };
    const maxW = L.pause.x - 80 - 20;
    ctx.font = font(15, 800); const lw = lvl ? ctx.measureText(lvl).width : 0;
    ctx.font = font(15, 600); const mw = ctx.measureText(mid.t).width;
    const k = Math.min(1, maxW / (lw + mw));
    ctx.save(); ctx.translate(W / 2, 24); ctx.scale(k, 1); ctx.textAlign = 'left';
    const x0 = -(lw + mw) / 2;
    if (lvl) { ctx.font = font(15, 800); ctx.fillStyle = PAL.gold; ctx.fillText(lvl, x0, 0); }
    ctx.font = font(15, 600); ctx.fillStyle = mid.col; ctx.fillText(mid.t, x0 + lw, 0);
    ctx.restore();
    ctx.fillStyle = pressed === 'pause' ? PAL.slotHi : PAL.slot; rr(ctx, L.pause.x, L.pause.y + 2, L.pause.w, L.pause.h - 4, 10); ctx.fill();
    icon(ctx, 'pause', L.pause.x + L.pause.w / 2, L.pause.y + L.pause.h / 2, 18, PAL.ink);
  }

  // Wróg po lewej (duży), informacje po prawej — lepiej wykorzystuje szerokość telefonu.
  function spriteBox() {
    const e = L.enemy;
    const colW = Math.min(W * 0.44, 250);
    const size = Math.max(60, Math.min(e.h - 14, colW - 12));
    // Wąski ekran: kolumny od krawędzi ekranu, nie planszy (inaczej prawa kolumna ma ~60 px).
    const cx = (W < 400 ? 8 : Math.max(L.bx, 8)) + colW / 2;
    return { cx, bottom: e.y + e.h - 6, cy: e.y + e.h / 2, size, right: cx + colW / 2 };
  }

  function drawEnemy() {
    const e = L.enemy, f = run.fight, def = ENEMIES[f.enemy.id];
    const sb = spriteBox();
    const size = sb.size * (def.boss ? 1.0 : def.elite ? 0.95 : 0.86);
    const lunge = Math.sin(view.eLunge * Math.PI);
    const shx = (Math.random() - 0.5) * view.eShake * 14;
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath(); ctx.ellipse(sb.cx, sb.bottom - 2, size * 0.42, Math.max(5, size * 0.05), 0, 0, Math.PI * 2); ctx.fill();
    if (view.dead) ctx.globalAlpha = Math.max(0, 1 - view.dead * 3);
    if (view.dead < 0.4) {
      ctx.save();
      // wypad do przodu przy ataku: lekkie powiększenie w stronę planszy
      ctx.translate(sb.cx + shx, sb.bottom); ctx.scale(1 + lunge * 0.12, 1 + lunge * 0.12); ctx.translate(-sb.cx, -sb.bottom);
      drawSprite(ctx, f.enemy.id, sb.cx, sb.bottom + lunge * 10, size, time, view.eFlash, { phase2: view.phase2 });
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // 0.8: cecha i stan wroga jako plakietki nad sylwetką
    const chips = [];
    if (f.trait) chips.push({ t: f.enraged ? 'Wściekły: ataki +3' : TRAITS[f.trait].name, col: f.trait === 'pancerny' ? PAL.block : f.trait === 'wsciekly' ? (f.enraged ? '#ff7a6b' : '#e0a090') : '#b9b2ac' });
    if (f.heartOn) chips.push({ t: 'Serce Lodu: obrażenia ×½', col: '#9fe8ff' });
    if (f.heartCd > 0 && !f.heartOn && f.enemy.phase === 2 && def.heart) chips.push({ t: `Serce odrośnie za ${f.heartCd} akcje`, col: '#7aa9b8' });
    if (f.enemy.resist) chips.push({ t: `Ognista skóra · ${f.enemy.resist.left}`, col: '#ff8a3d' });
    if (f.mold) chips.push({ t: 'forma', col: '#ffb04d', cell: f.mold.c });
    if (f.lock) chips.push({ t: 'Rygiel: moc zablokowana', col: '#c9a6ff' });
    if (f.wallRows) chips.push({ t: `Mur ${f.wallRows}/3 · Wyłom = słaby punkt`, col: '#c9bcff' });
    if (f.enemy.aff) { // 1.1.1: słabość i odporność na kolor (zmienia się co kilka akcji wroga)
      const a = f.enemy.aff;
      chips.push({ t: `słaby +${G.AFF_WEAK_BONUS}`, col: PAL.ink, cell: a.weak });
      chips.push({ t: 'odporny', col: '#b9b2ac', cell: a.guard, off: true });
    }
    let cyy = e.y + 4;
    ctx.font = font(11, 800); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    for (const c of chips) {
      const ic = c.cell ? 17 : 0, tw = ctx.measureText(c.t).width + 14 + ic, cx0 = 6;
      ctx.fillStyle = 'rgba(5,16,15,.88)'; rr(ctx, cx0, cyy, tw, 20, 10); ctx.fill();
      ctx.strokeStyle = c.col; ctx.lineWidth = 1.5; rr(ctx, cx0, cyy, tw, 20, 10); ctx.stroke();
      if (c.cell) {
        drawCell(ctx, cx0 + 4, cyy + 2, 16, { c: c.cell }, 1, c.off ? 0.55 : 1);
        if (c.off) { ctx.strokeStyle = '#14232a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(cx0 + 6, cyy + 16); ctx.lineTo(cx0 + 18, cyy + 4); ctx.stroke(); }
      }
      ctx.fillStyle = c.col; ctx.fillText(c.t, cx0 + 7 + ic, cyy + 10.5);
      cyy += 24;
    }
    // prawa kolumna
    const x0 = sb.right + 10, x1 = W < 400 ? W - 10 : W - Math.max(W - L.bx - L.size, 10);
    const compact = e.h < 150;
    const cw = x1 - x0;
    let y = e.y + 8;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    // niski pasek: pancerz stoi w wierszu nazwy — nazwa przesuwa się za plakietkę (wcześniej na nią nachodziła)
    ctx.font = font(15, 800);
    const bwid = compact && view.eblock > 0 ? 28 + ctx.measureText(String(view.eblock)).width : 0;
    ctx.font = font(cw < 170 ? 15 : 17, 800);
    ctx.fillStyle = def.boss ? '#ffd36b' : def.elite ? '#ffb3a0' : PAL.ink;
    ctx.fillText(def.name, x0 + bwid, y + 8, cw - bwid);
    y += 24;
    const hh = 16;
    ctx.fillStyle = '#05100f'; rr(ctx, x0, y, cw, hh, 8); ctx.fill();
    const frac = clamp(view.ehpShow / f.enemy.maxHp, 0, 1), fracT = clamp(view.ehp / f.enemy.maxHp, 0, 1);
    ctx.fillStyle = '#ffffff55'; rr(ctx, x0, y, cw * frac, hh, 8); ctx.fill();
    ctx.fillStyle = PAL.hp; rr(ctx, x0, y, Math.max(0, cw * fracT), hh, 8); ctx.fill();
    let lethal = false, dmgTxt = '';
    if (preview?.pv.clear && preview.pv.clear.dmg > 0) {
      let dmg = Math.max(0, preview.pv.clear.dmg - view.eblock);
      const ed = ENEMIES[f.enemy.id];
      if (run.v10 && ed.boss) { // te same limity co w core: ⅓ życia na cios, bramka fazy
        dmg = Math.min(dmg, Math.ceil(f.enemy.maxHp * G.BOSS_HIT_CAP));
        const half = Math.floor(f.enemy.maxHp / 2);
        if (ed.phase2 && f.enemy.phase === 1 && view.ehp > half) dmg = Math.min(dmg, view.ehp - half);
      }
      const after = clamp((view.ehp - dmg) / f.enemy.maxHp, 0, 1);
      const pulse = 0.55 + 0.45 * Math.sin(time * 10);
      ctx.fillStyle = `rgba(255,255,255,${pulse})`; rr(ctx, x0 + cw * after, y, cw * Math.max(0, fracT - after), hh, 5); ctx.fill();
      lethal = dmg >= view.ehp; dmgTxt = lethal ? 'ZABIJE!' : `−${dmg < preview.pv.clear.dmg - view.eblock ? dmg + ' (limit)' : preview.pv.clear.dmg}`;
    }
    ctx.font = font(13, 800); ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    ctx.fillText(`${Math.ceil(view.ehpShow)} / ${f.enemy.maxHp}`, x0 + cw / 2, y + hh / 2 + 1);
    y += hh + 6;
    // pancerz wroga i podgląd obrażeń w jednym wierszu (na niskim pasku: w wierszu nazwy)
    const ry = y;
    if (compact) y = e.y + 4;
    ctx.textAlign = 'left';
    if (view.eblock > 0) {
      const bx0 = x0;
      if (compact) { ctx.fillStyle = 'rgba(5,16,15,.85)'; rr(ctx, bx0 - 2, y, bwid - 2, 24, 8); ctx.fill(); }
      icon(ctx, 'shield', bx0 + 10, y + 11, 20, PAL.block);
      ctx.font = font(15, 800); ctx.fillStyle = PAL.block; ctx.fillText(String(view.eblock), bx0 + 21, y + 12);
    }
    if (dmgTxt) {
      ctx.font = font(lethal ? 18 : 20, 800); ctx.textAlign = 'right';
      if (compact) { const tw = ctx.measureText(dmgTxt).width; ctx.fillStyle = 'rgba(5,16,15,.92)'; rr(ctx, x1 - tw - 8, y, tw + 12, 26, 8); ctx.fill(); }
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(4,12,14,.9)'; ctx.strokeText(dmgTxt, x1, y + 12);
      ctx.fillStyle = lethal ? '#ffe29a' : '#fff'; ctx.fillText(dmgTxt, x1, y + 12);
    }
    y = ry;
    // zamiar wroga
    if (!view.dead && view.intent) {
      const info = intentInfo(view.intent);
      const warn = view.timer <= 1;
      const pulse = warn ? 0.5 + 0.5 * Math.sin(time * 9) : 0;
      ctx.font = font(15, 700);
      const lines = wrap(info.label, cw - 40);
      const ph = 14 + lines.length * 19 + 18;
      const iy = Math.max(y + (compact ? 2 : 26), e.y + e.h - ph - 4);
      ctx.fillStyle = warn ? `rgba(120,20,35,${0.85 + pulse * 0.15})` : 'rgba(5,16,15,.82)';
      rr(ctx, x0, iy, cw, ph, 14); ctx.fill();
      if (warn) { ctx.strokeStyle = `rgba(255,80,100,${0.5 + pulse * 0.5})`; ctx.lineWidth = 2; rr(ctx, x0, iy, cw, ph, 14); ctx.stroke(); }
      icon(ctx, info.icon, x0 + 19, iy + 17, 17, info.col);
      ctx.fillStyle = PAL.ink; ctx.textAlign = 'left';
      lines.forEach((l, i) => ctx.fillText(l, x0 + 34, iy + 17 + i * 19));
      const ty = iy + ph - 12;
      if (preview?.pv.clear?.broke) {
        ctx.font = font(14, 800); ctx.fillStyle = '#9fffe0'; ctx.fillText('PRZERWIESZ!', x0 + 12, ty);
      } else if (warn) {
        ctx.font = font(13, 800); ctx.fillStyle = '#ffb3b3'; ctx.fillText('po następnym ruchu!', x0 + 12, ty);
      } else {
        ctx.font = font(12, 700); ctx.fillStyle = PAL.dim;
        const tl = `za ${view.timer} ${view.timer < 5 ? 'ruchy' : 'ruchów'}`, tw = ctx.measureText(tl).width;
        const n = Math.max(0, Math.min(view.timer, 7, Math.floor((cw - 30 - tw) / 11))); // kropki nie wchodzą na napis (Skarbnik: 8 ruchów)
        ctx.fillText(tl, x0 + 12, ty);
        for (let i = 0; i < n; i++) {
          ctx.fillStyle = PAL.dim;
          ctx.beginPath(); ctx.arc(x0 + cw - 14 - i * 11, ty, 3.5, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
  }

  function drawPlayerBar() {
    const y = L.pbar.y, h = L.pbar.h;
    const x = L.bx, w = L.size;
    const hpW = w * (w < 300 ? 0.38 : 0.46);
    icon(ctx, 'heart', x + 10, y + h / 2, 20, PAL.hp);
    const bx = x + 24, bw = hpW - 24;
    ctx.fillStyle = '#05100f'; rr(ctx, bx, y + 3, bw, h - 6, (h - 6) / 2); ctx.fill();
    ctx.fillStyle = '#ffffff44'; rr(ctx, bx, y + 3, bw * clamp(view.hpShow / run.maxHp, 0, 1), h - 6, (h - 6) / 2); ctx.fill();
    ctx.fillStyle = PAL.hp; rr(ctx, bx, y + 3, bw * clamp(view.hp / run.maxHp, 0, 1), h - 6, (h - 6) / 2); ctx.fill();
    if (preview?.pv.clear?.heal) {
      const add = Math.min(run.maxHp - view.hp, preview.pv.clear.heal);
      ctx.fillStyle = `rgba(99,214,107,${0.5 + 0.4 * Math.sin(time * 10)})`;
      rr(ctx, bx + bw * (view.hp / run.maxHp), y + 3, bw * (add / run.maxHp), h - 6, 4); ctx.fill();
    }
    ctx.fillStyle = '#fff'; ctx.font = font(13, 800); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.ceil(view.hpShow)} / ${run.maxHp}`, bx + bw / 2, y + h / 2 + 1);
    // pancerz
    const sx = x + hpW + 22;
    const bf = view.blockFlash;
    icon(ctx, 'shield', sx, y + h / 2, 22 + bf * 6, view.block > 0 ? PAL.block : PAL.faint);
    const capped = view.block >= G.blockCap(run);
    ctx.fillStyle = capped ? '#ffd36b' : view.block > 0 ? PAL.ink : PAL.faint; ctx.font = font(17); ctx.textAlign = 'left';
    let bt = String(view.block);
    if (preview?.pv.clear?.block) bt += w < 300 ? `+${preview.pv.clear.block}` : `  +${preview.pv.clear.block}`;
    ctx.fillText(bt, sx + 16, y + h / 2 + 1);
    // 1.0.1: pancerz znika po ciosie wroga — pokaż to ZANIM cios padnie (gracz dowiadywał się po fakcie).
    const ik = view.intent?.k;
    if (view.block > 0 && !preview?.pv.clear?.block && (ik === 'atk' || ik === 'multi' || ik === 'crush')) {
      const bw2 = ctx.measureText(bt).width, soon = view.timer <= 1;
      ctx.font = font(11, 800); ctx.fillStyle = soon ? `rgba(255,120,90,${0.7 + 0.3 * Math.sin(time * 8)})` : 'rgba(255,170,120,.8)';
      const stay = G.blockLeft(run, Math.max(0, view.block - (view.intent.v || 0) * (view.intent.n || 1)));
      ctx.fillText(`→${stay}`, sx + 18 + bw2, y + h / 2 + 1);
      L.blockChip = { x: sx - 14, y: y - 4, w: bw2 + 50, h: h + 8 };
    } else L.blockChip = { x: sx - 14, y: y - 4, w: 50, h: h + 8 };
    // Moc (pasek Burzy) + seria. 1.0.1: wygląda jak wskaźnik, nie przycisk (gracz klikał „Burzę”
    // i „nic się nie działo”): ikona + cienki pasek + podpis; dotknięcie wyjaśnia, jak działa.
    const mx = sx + 54, mw = x + w - mx;
    L.mocBar = null;
    if (mw > 40) {
      L.mocBar = { x: mx, y: y - 4, w: mw, h: h + 8 };
      const fr = clamp(view.mocShow / G.MOC_MAX, 0, 1), full = view.moc >= G.MOC_MAX;
      const pv = preview?.pv.clear && !full ? clamp((view.moc + G.mocGain(run, preview.pv.clear)) / G.MOC_MAX, 0, 1) : 0;
      icon(ctx, 'bolt', mx + 7, y + h / 2, 16, full ? '#ffd36b' : fr > 0 ? '#ff9a4a' : PAL.faint);
      const tx = mx + 17, tw = mw - 17, ty = y + h - 9, th = 7;
      ctx.fillStyle = '#05100f'; rr(ctx, tx, ty, tw, th, th / 2); ctx.fill();
      if (pv > fr) { ctx.fillStyle = `rgba(255,211,107,${0.35 + 0.25 * Math.sin(time * 10)})`; rr(ctx, tx, ty, tw * pv, th, th / 2); ctx.fill(); }
      const g = ctx.createLinearGradient(tx, 0, tx + tw, 0);
      g.addColorStop(0, '#ff8a3d'); g.addColorStop(1, '#ffd36b');
      ctx.fillStyle = g; rr(ctx, tx, ty, Math.max(th, tw * fr), th, th / 2);
      if (fr > 0.02) ctx.fill();
      if (full) { ctx.save(); ctx.fillStyle = '#fff3c4'; rr(ctx, tx, ty, tw, th, th / 2); ctx.fill(); ctx.restore(); }
      ctx.textAlign = 'left'; ctx.font = font(11, 800); ctx.textBaseline = 'middle';
      const lim = G.MISS_LIMIT + (G.has(run, 'ped') ? 1 : 0), left = lim - view.miss;
      const nm = run.v9 ? 'Burza' : 'Moc';
      const label = full ? (tw >= 130 ? `${nm.toUpperCase()}: sama przy linii` : `${nm.toUpperCase()} gotowa`)
        : view.streak > 1 && tw < 110 ? `seria ${view.streak}`
        : (tw >= 80 ? `${nm} ${Math.floor(fr * 100)}%` : `${Math.floor(fr * 100)}%`) + (view.streak > 1 ? ` · seria ${view.streak}${left < lim && tw >= 140 ? ` (${left + 1})` : ''}` : '');
      ctx.fillStyle = full ? '#ffe29a' : PAL.dim;
      ctx.fillText(label, tx, y + 7);
    }
  }

  function drawBoard() {
    const { bx, by, cell, size } = L;
    ctx.fillStyle = PAL.well; rr(ctx, bx - 6, by - 6, size + 12, size + 12, 14); ctx.fill();
    for (let y = 0; y < BOARD; y++) for (let x = 0; x < BOARD; x++) {
      ctx.fillStyle = (x + y) % 2 ? '#10262d' : '#122a32';
      rr(ctx, bx + x * cell + 1.5, by + y * cell + 1.5, cell - 3, cell - 3, cell * 0.16); ctx.fill();
    }
    const armed = view.moc >= G.MOC_MAX && !view.dead;
    if (armed || view.storm > 0) {
      const a = view.storm > 0 ? view.storm : 0.45 + 0.35 * Math.sin(time * 5);
      ctx.save();
      ctx.strokeStyle = `rgba(255,211,107,${a})`; ctx.lineWidth = 3; rr(ctx, bx - 6, by - 6, size + 12, size + 12, 14); ctx.stroke(); ctx.restore();
    }
    const hl = new Set(preview?.pv.clear?.cells || []);
    const stormHl = new Set(preview?.pv.clear?.storm || []);
    const ghost = new Map();
    if (preview) for (const c of preview.pv.cells) ghost.set(G.idx(preview.gx + c.x, preview.gy + c.y), c);
    // podświetlenie linii do wyczyszczenia
    if (hl.size) {
      const pulse = 0.25 + 0.2 * Math.sin(time * 12);
      ctx.fillStyle = `rgba(255,255,255,${pulse})`;
      for (const i of hl) { const p = cellXY(i); rr(ctx, p.x + 1, p.y + 1, cell - 2, cell - 2, cell * 0.16); ctx.fill(); }
    }
    if (view.weak && !view.dead) drawWeak(false);
    for (let i = 0; i < BOARD * BOARD; i++) {
      const c = view.board[i];
      const p = cellXY(i);
      if (c) {
        let k = 1, a = 1, glow = hl.has(i) ? 0.3 + 0.2 * Math.sin(time * 12) : stormHl.has(i) ? 0.45 + 0.3 * Math.sin(time * 16 + i) : 0, oy = 0, ox = 0;
        const sl = view.slide;
        if (sl && time - sl.t0 < 0.2 && (sl.k === 'row' ? Math.floor(i / BOARD) === sl.i : i % BOARD === sl.i)) {
          const off = -(1 - ease((time - sl.t0) / 0.2)) * sl.dir * cell;
          if (sl.k === 'row') ox = off; else oy = off;
        }
        if (c.born >= 0) {
          const t = time - c.born;
          if (t < 0) continue;
          if (c.drop) { oy = -(1 - ease(clamp(t / 0.25, 0, 1))) * cell * 3; }
          else if (t < 0.18) k = 0.7 + 0.3 * ease(t / 0.18) + Math.sin(t / 0.18 * Math.PI) * 0.08;
        }
        if (c.dying) {
          const t = time - c.dying;
          if (t > 0) { k = 1 + t * 2.5; a = Math.max(0, 1 - t / 0.22); glow = 1; }
          else glow = 0.8;
        }
        drawCell(ctx, p.x + ox, p.y + oy, cell, c, k, a, glow);
      } else if (ghost.has(i)) {
        drawCell(ctx, p.x, p.y, cell, ghost.get(i), 0.94, 0.45);
      }
    }
    if (view.weak && !view.dead) drawWeak(true);
    drawMold(); drawWind();
    if (run.fight.guide && !queue.length) drawGuide(run.fight.guide);
  }

  // 1.2: forma Odlewnika — przerywane ramki w kolorze formy na pustych polach.
  function drawMold() {
    const m = run.fight.mold; if (!m || view.dead) return;
    const col = PAL.cell[m.c][0], pulse = 0.6 + 0.4 * Math.sin(time * 5);
    ctx.save(); ctx.setLineDash([5, 4]); ctx.lineDashOffset = -time * 12; ctx.lineWidth = 2.5;
    for (const i of m.cells) {
      if (view.board[i]) continue;
      const p = cellXY(i), s = L.cell;
      ctx.globalAlpha = 0.22; ctx.fillStyle = col; rr(ctx, p.x + 3, p.y + 3, s - 6, s - 6, s * 0.16); ctx.fill();
      ctx.globalAlpha = pulse; ctx.strokeStyle = col; rr(ctx, p.x + 3, p.y + 3, s - 6, s - 6, s * 0.16); ctx.stroke();
    }
    ctx.restore();
  }
  // 1.2: Wicher — strzałka przy rzędzie, który przesunie się po akcji wroga.
  function drawWind() {
    const w = run.fight.wind; if (!w || view.dead || run.fight.over) return;
    const { bx, by, cell, size } = L, y = by + w.row * cell + cell / 2;
    const right = W - (bx + size), m = Math.min(13, Math.max(7, right / 2 - 1));
    const x = right >= 14 ? bx + size + right / 2 : bx + size - m - 2;
    const warn = view.timer <= 1, a = warn ? 0.6 + 0.4 * Math.sin(time * 10) : 0.85;
    ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#cfe3ff'; ctx.strokeStyle = '#14232a'; ctx.lineWidth = 1.5;
    ctx.beginPath(); const d = w.dir;
    ctx.moveTo(x + d * m, y); ctx.lineTo(x - d * m * 0.6, y - m * 0.85); ctx.lineTo(x - d * m * 0.2, y); ctx.lineTo(x - d * m * 0.6, y + m * 0.85); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.globalAlpha = 0.18 * a; ctx.fillStyle = '#cfe3ff'; rr(ctx, bx, y - cell / 2, size, cell, 6); ctx.fill();
    ctx.restore();
  }

  // Samouczek pierwszego ruchu: pulsująca luka + duch elementu płynący z tacki do luki.
  function drawGuide(g) {
    const { bx, by, cell } = L;
    const pulse = 0.55 + 0.45 * Math.sin(time * 6);
    ctx.strokeStyle = `rgba(255,226,154,${pulse})`; ctx.lineWidth = 3; ctx.setLineDash([7, 5]);
    rr(ctx, bx + g.x * cell + 1, by + g.y * cell + 1, g.w * cell - 2, g.h * cell - 2, cell * 0.2); ctx.stroke();
    ctx.setLineDash([]);
    if (drag) return;
    const t = G.trayPiece(run, 0), s = L.tray.slots[0];
    if (!t || !s) return;
    const cyc = (time % 2.2) / 2.2;
    if (cyc > 0.8) return;
    const k = ease(clamp(cyc / 0.65, 0, 1));
    const sx = s.x + s.w / 2 - cell, sy = s.y + s.h / 2 - cell;
    const tx = bx + g.x * cell, ty = by + g.y * cell;
    const x = sx + (tx - sx) * k, y = sy + (ty - sy) * k;
    const a = cyc < 0.1 ? cyc / 0.1 : cyc > 0.7 ? (0.8 - cyc) / 0.1 : 1;
    for (const c of G.pieceCells(t.piece, t.rot)) drawCell(ctx, x + c.x * cell, y + c.y * cell, cell, c, 0.92, 0.5 * a);
    // „palec”
    ctx.fillStyle = `rgba(255,248,225,${0.85 * a})`;
    ctx.beginPath(); ctx.arc(x + cell * 1.3, y + cell * 1.5, cell * 0.28, 0, Math.PI * 2); ctx.fill();
  }

  // Słaby punkt: obramowanie linii w kolorze zamiaru + znacznik na krawędzi planszy.
  function weakRect() {
    const w = view.weak, { bx, by, cell, size } = L;
    return w.k === 'row' ? { x: bx - 3, y: by + w.i * cell - 1, w: size + 6, h: cell + 2 } : { x: bx + w.i * cell - 1, y: by - 3, w: cell + 2, h: size + 6 };
  }
  function drawWeak(top) {
    const r = weakRect(), info = intentInfo(view.intent || { k: 'atk' });
    const warn = view.timer <= 1, pulse = 0.5 + 0.5 * Math.sin(time * (warn ? 10 : 5));
    const hit = preview?.pv.clear?.broke;
    const frame = !run.v10; // 1.2.2: w 1.x bez podświetlenia linii — zostaje tylko znacznik przy krawędzi (prośba gracza: trudniej)
    if (!top) {
      if (!frame) return;
      ctx.fillStyle = hit ? `rgba(159,255,224,${0.18 + 0.12 * pulse})` : `rgba(255,59,92,${0.08 + 0.08 * pulse})`;
      rr(ctx, r.x, r.y, r.w, r.h, 8); ctx.fill();
      return;
    }
    if (frame) {
      ctx.save();
      ctx.strokeStyle = hit ? '#9fffe0' : info.col; ctx.globalAlpha = 0.55 + 0.45 * pulse; ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]); ctx.lineDashOffset = -time * 20;
      rr(ctx, r.x, r.y, r.w, r.h, 8); ctx.stroke(); ctx.restore();
    }
    // znacznik z ikoną zamiaru na początku linii
    const bxp = view.weak.k === 'row' ? r.x - 2 : r.x + r.w / 2, byp = view.weak.k === 'row' ? r.y + r.h / 2 : r.y + r.h + 2;
    ctx.fillStyle = hit ? '#9fffe0' : '#1a0a10'; ctx.beginPath(); ctx.arc(bxp, byp, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = hit ? '#9fffe0' : info.col; ctx.lineWidth = 2; ctx.stroke();
    icon(ctx, info.icon, bxp, byp, 12, hit ? '#0b2a22' : info.col);
  }


  // ---------- moce (0.9) ----------
  function tapPower(i, x, y) {
    const b = L.powerBtns?.[i]; if (!b || !inR(b, x, y) || run.fight.over) return;
    const p = run.powers[i];
    if (!p) { toast = { t: 0, life: 2.8, title: 'Pusty slot mocy', text: 'Nowe moce zdobywasz w nagrodach po walkach. Elita daje pewny wybór mocy albo jej ulepszenia.' }; sfx.ui(); return; }
    const def = POWERS[p.id], cost = G.powerCost(p);
    if (aim?.slot === i) { aim = null; sfx.ui(); return; }
    if (G.powerLocked(run, i)) { toast = { t: 0, life: 3.2, title: `${pwName(p)}: rygiel`, text: 'Odźwierny zablokował tę moc. Odblokuje się przy jego następnej akcji.' }; sfx.invalid(); return; }
    if (!G.powerReady(run, i)) {
      toast = { t: 0, life: 3.6, title: `${pwName(p)}: ładunki ${p.ch}/${cost}`, text: `${def.desc[p.lv - 1].replace(/^[^:]{1,12}: /, '')} Ładujesz, czyszcząc linie: każda linia to 1 ładunek.` };
      sfx.invalid(); hooks.track?.('powerinfo', { id: p.id }); return;
    }
    if (def.aim === 'none') { fire(i, {}); return; }
    const tgs = G.powerTargets(run, i);
    if (!tgs.length) {
      toast = { t: 0, life: 3, title: `${pwName(p)}: nie ma celu`, text: p.id === 'domk' ? `Potrzebujesz rzędu albo kolumny z co najmniej ${def.need[p.lv - 1]} z 7 zajętymi polami.` : 'Na planszy nie ma czego ruszyć.' };
      sfx.invalid(); return;
    }
    aim = { slot: i, id: p.id, lv: p.lv, tgs, sel: null, arrows: null }; toast = null; sfx.pick();
    if (p.id === 'kiel') aim.good = new Set(tgs.filter((t) => { const sim = structuredClone(run); return G.usePower(sim, i, t)?.some((e) => e.t === 'clear'); }).map((t) => t.i));
  }
  function lineIds(k, i) { return [...Array(BOARD)].map((_, j) => (k === 'row' ? G.idx(j, i) : G.idx(i, j))); }
  function tapAim(x, y) {
    const a0 = aim.arrows?.find((a) => Math.hypot(x - a.x, y - a.y) < a.r + 8);
    if (a0) { fire(aim.slot, { k: a0.k, i: a0.i, dir: a0.dir }); return; }
    const gx = Math.floor((x - L.bx) / L.cell), gy = Math.floor((y - L.by) / L.cell);
    if (gx < 0 || gy < 0 || gx >= BOARD || gy >= BOARD) return;
    const i = G.idx(gx, gy), f = run.fight;
    if (aim.id === 'mlot') { if (f.board[i]) fire(aim.slot, { i }); else sfx.invalid(); return; }
    if (aim.id === 'kiel') { if (!f.board[i]) fire(aim.slot, { i }); else sfx.invalid(); return; }
    if (aim.id === 'domk') {
      const c = aim.tgs.filter((t) => (t.k === 'row' && t.i === gy) || (t.k === 'col' && t.i === gx)).sort((a, b) => b.n - a.n)[0];
      if (c) fire(aim.slot, { k: c.k, i: c.i }); else sfx.invalid();
      return;
    }
    if (aim.id === 'przes') {
      const arrows = [], c = L.cell, r = c * 0.42;
      const mk = (k, li, dir, cx, cy) => {
        const sim = structuredClone(run);
        const ev = G.usePower(sim, aim.slot, { k, i: li, dir });
        arrows.push({ k, i: li, dir, x: cx, y: cy, r, good: !!ev?.some((e) => e.t === 'clear') });
      };
      if (aim.tgs.some((t) => t.k === 'row' && t.i === gy)) {
        mk('row', gy, -1, L.bx + c / 2, L.by + gy * c + c / 2);
        mk('row', gy, 1, L.bx + L.size - c / 2, L.by + gy * c + c / 2);
      }
      if (aim.tgs.some((t) => t.k === 'col' && t.i === gx)) {
        mk('col', gx, -1, L.bx + gx * c + c / 2, L.by + c / 2);
        mk('col', gx, 1, L.bx + gx * c + c / 2, L.by + L.size - c / 2);
      }
      if (!arrows.length) { sfx.invalid(); return; }
      aim.sel = { x: gx, y: gy }; aim.arrows = arrows; sfx.ui();
    }
  }
  function fire(slot, tg) {
    const p = run.powers[slot];
    const ev = G.usePower(run, slot, tg);
    if (!ev) { sfx.invalid(); return; }
    aim = null; banner = null;
    hooks.track?.('power', { id: p.id, lv: p.lv });
    act(ev);
  }
  function powerAnim(e) {
    const def = POWERS[e.id], p = run.powers[e.slot];
    const b = L.powerBtns?.[e.slot];
    if (view.pw) view.pw[e.slot] = 0;
    floatText(`${p ? pwName(p) : def.name}!`.toUpperCase(), W / 2, L.by + L.size * 0.2, def.col, 30, 1.0, -24);
    if (b) burst(b.x + b.w / 2, b.y + b.h / 2, def.col, 10, 160, 4);
    if (e.id === 'mlot') {
      if (e.forged) setTimeout(() => floatText(`KUCIE ×3!`, W / 2, L.by + L.size * 0.32, '#ff9a5a', 26, 1.2, -18), 120);
      for (const i of e.cells) {
        const q = cellXY(i), sn = e.snapshot.find((s) => s.i === i);
        view.board[i] = { ...(view.board[i] || sn), dying: time };
        burst(q.x + L.cell / 2, q.y + L.cell / 2, sn?.ice ? '#d8f6ff' : '#ffb36b', 9, 220, L.cell * 0.13);
      }
      setTimeout(() => { for (const i of e.cells) if (view.board[i]?.dying) view.board[i] = null; }, 240);
      shake = Math.max(shake, 9); hitStop = 0.05; sfx.gruz(); buzz(25);
      return 0.28;
    }
    if (e.id === 'przes') {
      for (const q of lineIds(e.k, e.i)) view.board[q] = e.board[q] ? { ...e.board[q], born: -1 } : null;
      view.slide = { k: e.k, i: e.i, dir: e.dir, t0: time };
      sfx.rotate(); buzz(10);
      return 0.22;
    }
    if (e.id === 'domk') {
      for (const q of e.ghosts) view.board[q] = { c: 'x', ghost: true, born: time };
      sfx.block(); buzz(15);
      return 0.3;
    }
    if (e.id === 'kiel') {
      view.board[e.i] = { c: e.c, s: 'star', born: time };
      const q = cellXY(e.i); burst(q.x + L.cell / 2, q.y + L.cell / 2, def.col, 8, 140, 4);
      sfx.place(1); buzz(12);
      return 0.22;
    }
    if (e.id === 'klep') {
      const c = enemyCenter();
      floatText(`Wróg czeka +${e.add}`, c.x, c.y - 30, def.col, 24, 1.5, -18);
      if (b) for (let k = 0; k < 6; k++) homing(b.x + b.w / 2, b.y + b.h / 2, c.x, c.y, def.col, k * 0.05);
      sfx.heal();
      return 0.35;
    }
    return 0;
  }
  function drawAim() {
    const { bx, by, cell } = L, f = run.fight, pulse = 0.5 + 0.5 * Math.sin(time * 7);
    const def = POWERS[aim.id];
    ctx.save();
    if (aim.id === 'mlot') {
      for (let i = 0; i < BOARD * BOARD; i++) {
        const c = f.board[i]; if (!c) continue;
        const q = cellXY(i), hot = c.ice || c.c === 'x';
        ctx.strokeStyle = hot ? `rgba(255,179,107,${0.6 + 0.4 * pulse})` : 'rgba(255,179,107,.45)';
        ctx.lineWidth = hot ? 3 : 1.5; rr(ctx, q.x + 2, q.y + 2, cell - 4, cell - 4, cell * 0.18); ctx.stroke();
      }
    } else if (aim.id === 'kiel') {
      for (const t of aim.tgs) {
        const q = cellXY(t.i), good = aim.good?.has(t.i);
        drawCell(ctx, q.x, q.y, cell, { c: G.trowelColor(f.board, t.i), s: 'star' }, 0.7, good ? 0.45 + 0.4 * pulse : 0.22);
        if (good) { ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 2.5; rr(ctx, q.x + 2, q.y + 2, cell - 4, cell - 4, cell * 0.18); ctx.stroke(); }
      }
    } else if (aim.id === 'domk') {
      for (const t of aim.tgs) {
        const ids = lineIds(t.k, t.i);
        for (const q of ids) if (!f.board[q]) drawCell(ctx, cellXY(q).x, cellXY(q).y, cell, { c: 'x', ghost: true }, 0.9, 0.35 + 0.4 * pulse);
        const r0 = cellXY(ids[0]), r1 = cellXY(ids[BOARD - 1]);
        ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.5 + 0.5 * pulse;
        rr(ctx, r0.x - 1, r0.y - 1, r1.x - r0.x + cell + 2, r1.y - r0.y + cell + 2, 8); ctx.stroke(); ctx.globalAlpha = 1;
      }
    } else if (aim.id === 'przes') {
      const lines = new Set(aim.tgs.map((t) => t.k + t.i));
      for (const key of lines) {
        const k = key.startsWith('row') ? 'row' : 'col', i = +key.slice(3);
        const sel = aim.sel && ((k === 'row' && aim.sel.y === i && aim.arrows.some((a) => a.k === 'row')) || (k === 'col' && aim.sel.x === i && aim.arrows.some((a) => a.k === 'col')));
        const ids = lineIds(k, i), r0 = cellXY(ids[0]), r1 = cellXY(ids[BOARD - 1]);
        ctx.strokeStyle = sel ? '#ffffff' : 'rgba(123,224,255,.35)'; ctx.lineWidth = sel ? 3 : 1.5;
        rr(ctx, r0.x - 1, r0.y - 1, r1.x - r0.x + cell + 2, r1.y - r0.y + cell + 2, 8); ctx.stroke();
      }
      for (const a of aim.arrows || []) {
        ctx.fillStyle = a.good ? `rgba(255,214,90,${0.85 + 0.15 * pulse})` : 'rgba(123,224,255,.92)';
        ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#06161b'; ctx.lineWidth = 2; ctx.stroke();
        const ang = a.k === 'row' ? (a.dir > 0 ? 0 : Math.PI) : (a.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
        ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(ang); ctx.fillStyle = '#06161b';
        ctx.beginPath(); ctx.moveTo(a.r * 0.55, 0); ctx.lineTo(-a.r * 0.35, -a.r * 0.45); ctx.lineTo(-a.r * 0.35, a.r * 0.45); ctx.closePath(); ctx.fill(); ctx.restore();
      }
    }
    ctx.restore();
    // instrukcja nad planszą
    const p = run.powers[aim.slot];
    const txt = aim.id === 'mlot' ? (aim.lv >= 2 ? 'Kruszarka: dotknij środek krzyżyka' : 'Młot: dotknij komórkę do rozbicia')
      : aim.id === 'domk' ? 'Domknij: dotknij złotą linię — wybuchnie'
      : aim.id === 'kiel' ? (aim.good?.size ? 'Kielnia: złote pole domknie linię' : 'Kielnia: dotknij puste pole')
      : aim.sel ? 'Wybierz strzałkę. Złota = linia wybuchnie' : (aim.lv >= 2 ? 'Wir: dotknij rząd lub kolumnę' : 'Przesuń: dotknij rząd do przesunięcia');
    ctx.font = font(15, 800);
    const w = Math.min(W - 16, ctx.measureText(txt).width + 30), h = 42, x = W / 2 - w / 2, y = by - 6 - h - 4;
    ctx.fillStyle = 'rgba(6,18,22,.96)'; rr(ctx, x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = def.col; ctx.lineWidth = 2; rr(ctx, x, y, w, h, 12); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
    ctx.fillText(txt, W / 2, y + 15, w - 16);
    ctx.font = font(11, 600); ctx.fillStyle = PAL.dim;
    ctx.fillText(`dotknij „${pwName(p)}” jeszcze raz, by anulować`, W / 2, y + 32, w - 16);
  }
  function drawPowerBar() {
    ctx.textBaseline = 'middle';
    L.powerBtns.forEach((b, i) => {
      const p = run.powers[i], cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      if (!p) {
        ctx.setLineDash([5, 4]); ctx.strokeStyle = PAL.faint; ctx.lineWidth = 1.5; rr(ctx, b.x + 1, b.y + 1, b.w - 2, b.h - 2, 12); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = PAL.faint; ctx.font = font(12, 700); ctx.textAlign = 'center'; ctx.fillText('pusty slot', cx, cy + 1, b.w - 8);
        return;
      }
      const locked = G.powerLocked(run, i);
      const def = POWERS[p.id], cost = G.powerCost(p), ch = Math.min(cost, view.pw?.[i] ?? p.ch), ready = ch >= cost && !run.fight.over && !locked, on = aim?.slot === i;
      ctx.fillStyle = pressed === 'pw' + i ? PAL.slotHi : PAL.slot; rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
      if (ready) {
        ctx.save(); ctx.globalAlpha = on ? 0.4 : 0.18 + 0.1 * Math.sin(time * 4); ctx.fillStyle = def.col; rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill(); ctx.restore();
        ctx.save(); ctx.strokeStyle = on ? '#fff' : def.col; ctx.lineWidth = on ? 3 : 2;
        rr(ctx, b.x + 1, b.y + 1, b.w - 2, b.h - 2, 12); ctx.stroke(); ctx.restore();
      }
      const fl = view.pwFlash?.[i];
      if (fl && time > fl && time < fl + 0.5) { ctx.save(); ctx.globalAlpha = 1 - (time - fl) / 0.5; ctx.fillStyle = '#fff'; rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill(); ctx.restore(); }
      const narrow = b.w < 84; // 1.0: 4 sloty (Korona Murarza) — ikona nad kropkami, bez nazwy
      if (narrow) {
        icon(ctx, def.icon, cx, b.y + 18, 22, ready ? def.col : PAL.dim);
        if (on) { ctx.textAlign = 'center'; ctx.font = font(10, 800); ctx.fillStyle = '#fff'; ctx.fillText('ANULUJ', cx, b.y + 18, b.w - 6); }
      } else {
        icon(ctx, def.icon, b.x + 16, b.y + b.h / 2, 22, ready ? def.col : PAL.dim);
        ctx.textAlign = 'left'; ctx.font = font(13, 800); ctx.fillStyle = ready ? '#fff' : PAL.dim;
        ctx.fillText(on ? 'ANULUJ' : pwName(p), b.x + 31, b.y + 15, b.w - 34);
      }
      for (let k = 0; k < cost; k++) {
        const px = narrow ? cx + (k - (cost - 1) / 2) * 12 : b.x + 36 + k * 13, py = b.y + b.h - 13;
        ctx.beginPath(); ctx.arc(px, py, 4.5, 0, Math.PI * 2);
        if (k < ch) { ctx.fillStyle = def.col; ctx.fill(); } else { ctx.strokeStyle = PAL.faint; ctx.lineWidth = 1.5; ctx.stroke(); }
      }
      ctx.textAlign = 'right';
      if (p.lv >= 2) { ctx.fillStyle = '#ffd36b'; ctx.font = font(11, 800); ctx.fillText('★', b.x + b.w - 5, b.y + 10); }
      if (locked) { // 1.2: Rygiel Odźwiernego
        ctx.save(); ctx.fillStyle = 'rgba(14,10,24,.62)'; rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
        ctx.strokeStyle = '#c9a6ff'; ctx.lineWidth = 2; rr(ctx, b.x + 1, b.y + 1, b.w - 2, b.h - 2, 12); ctx.stroke();
        icon(ctx, 'lock', cx, cy, 22, '#c9a6ff'); ctx.restore();
      }
    });
    const r = L.rerollBtn, f = run.fight, can = f.rerolls > 0 && !f.over;
    const armed = can && time - rerollArm < 3, danger = can && view.timer <= 1;
    ctx.fillStyle = pressed === 'reroll' ? PAL.slotHi : armed ? `rgba(120,80,10,${0.8 + 0.2 * Math.sin(time * 9)})` : can ? PAL.slot : 'rgba(20,48,58,.4)'; rr(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
    if (armed) { ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 2; rr(ctx, r.x, r.y, r.w, r.h, 12); ctx.stroke(); }
    icon(ctx, 'rotate', r.x + r.w / 2, r.y + 17, 16, can ? PAL.ink : PAL.faint);
    if (danger && !armed) icon(ctx, 'sword', r.x + r.w - 8, r.y + 8, 11, PAL.danger);
    ctx.textAlign = 'center'; ctx.font = font(10, 700); ctx.fillStyle = armed ? '#ffe29a' : can ? PAL.dim : PAL.faint;
    ctx.fillText(armed ? 'Na pewno?' : can ? 'Odrzuć' : '—', r.x + r.w / 2, r.y + r.h - 10, r.w - 4);
  }

  function drawControls() {
    if (run.v9) { drawPowerBar(); return; }
    const f = run.fight;
    const b = L.bagBtn, r = L.rerollBtn;
    ctx.font = font(14, 700); ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    ctx.fillStyle = pressed === 'bag' ? PAL.slotHi : PAL.slot; rr(ctx, b.x, b.y, b.w, b.h, b.h / 2); ctx.fill();
    ctx.fillStyle = PAL.dim; ctx.fillText(`Worek: ${f.draw.length}/${run.bag.length}`, b.x + b.w / 2, b.y + b.h / 2 + 1);
    const can = f.rerolls > 0 && !f.over;
    ctx.fillStyle = pressed === 'reroll' ? PAL.slotHi : can ? PAL.slot : 'rgba(20,48,58,.4)'; rr(ctx, r.x, r.y, r.w, r.h, r.h / 2); ctx.fill();
    ctx.fillStyle = can ? PAL.ink : PAL.faint;
    ctx.fillText(can ? (time - rerollArm < 3 ? 'Na pewno? (ruch)' : 'Odrzuć (ruch)') : 'Odrzucono', r.x + r.w / 2, r.y + r.h / 2 + 1);
  }

  function drawTray() {
    const f = run.fight;
    L.tray.slots.forEach((s, i) => {
      const slot = s.hold ? TRAY : i;
      if (s.hold) {
        ctx.strokeStyle = 'rgba(143,176,171,.45)'; ctx.setLineDash([5, 5]); ctx.lineWidth = 1.5;
        rr(ctx, s.x + 4, s.y + 4, s.w - 8, s.h - 8, 12); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = PAL.dim; ctx.font = font(12, 600); ctx.textAlign = 'center'; ctx.fillText('Kieszeń', s.x + s.w / 2, s.y + s.h - 12);
      }
      const t = G.trayPiece(run, slot);
      if (!t) { if (sel === slot) sel = null; return; }
      if (drag && drag.slot === slot) return;
      if (sel === slot) {
        ctx.save();
        ctx.strokeStyle = `rgba(255,211,107,${0.75 + 0.25 * Math.sin(time * 6)})`; ctx.lineWidth = 2.5;
        rr(ctx, s.x + 3, s.y + 3, s.w - 6, s.h - 6, 12); ctx.stroke(); ctx.restore();
      }
      const cells = G.pieceCells(t.piece, t.rot);
      const { w, h } = G.pieceSize(cells);
      const rt = canRot(t) ? 34 : 0; // miejsce na przycisk obrotu nad elementem
      const maxC = Math.min(L.cell * 0.72, (s.w - 14) / Math.max(w, 2.5), (s.h - 22 - rt) / Math.max(h, 2.5)); // 1.0.1: większe elementy w tacce
      const born = trayBorn[t.uid] ?? (trayBorn[t.uid] = time);
      const rb = trayBorn['rot' + slot] ?? -9;
      let k = clamp((time - born) / 0.2, 0, 1); k = ease(k);
      const spin = time - rb < 0.15 ? 1 - (time - rb) / 0.15 : 0;
      const ox = s.x + s.w / 2 - (w * maxC) / 2, oy = s.y + rt * 0.8 + (s.h - rt * 0.8 - (s.hold ? 16 : 0) - (sel === slot ? 12 : 0)) / 2 - (h * maxC) / 2;
      const fits = fitsNow(t.piece, t.rot);
      ctx.save();
      ctx.translate(s.x + s.w / 2, s.y + s.h / 2);
      ctx.rotate(-spin * Math.PI / 2); ctx.scale(k, k);
      ctx.translate(-(s.x + s.w / 2), -(s.y + s.h / 2));
      for (const c of cells) drawCell(ctx, ox + c.x * maxC, oy + c.y * maxC, maxC, c, 1, fits ? 1 : 0.35);
      ctx.restore();
      if (canRot(t)) {
        const b = rotBtn(s), hot = pressed === 'rot' + slot;
        ctx.fillStyle = hot ? PAL.slotHi : fits ? 'rgba(20,48,58,.92)' : 'rgba(90,70,10,.92)';
        ctx.beginPath(); ctx.arc(b.cx, b.cy, b.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = fits ? 'rgba(143,176,171,.55)' : '#ffe29a'; ctx.lineWidth = 1.5; ctx.stroke();
        icon(ctx, 'rotate', b.cx, b.cy, 19, fits ? '#cfe3df' : '#ffe29a');
      }
      if (sel === slot) {
        ctx.fillStyle = '#ffe29a'; ctx.font = font(11, 800); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('dotknij pola', s.x + s.w / 2, s.y + s.h - 9);
      }
    });
  }

  const fitCache = { key: '', map: new Map() };
  function fitsNow(piece, rot) {
    const key = run.fight.board.map((c) => (c ? 1 : 0)).join('');
    if (fitCache.key !== key) { fitCache.key = key; fitCache.map.clear(); }
    const k = piece.uid + ':' + rot;
    if (!fitCache.map.has(k)) {
      const cells = G.pieceCells(piece, rot); const { w, h } = G.pieceSize(cells);
      let ok = false;
      for (let y = 0; y <= BOARD - h && !ok; y++) for (let x = 0; x <= BOARD - w && !ok; x++) ok = G.canPlace(run.fight.board, cells, x, y);
      fitCache.map.set(k, ok);
    }
    return fitCache.map.get(k);
  }

  function drawDrag() {
    if (!drag || !drag.moved) return;
    const g = dragGeom();
    const c = L.cell * (0.72 + 0.28 * ease(drag.k));
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 8;
    const cx = drag.x, top = g.top + (L.cell - c) * g.h / 2;
    for (const cell of g.cells) drawCell(ctx, cx - (g.w * c) / 2 + cell.x * c, top + cell.y * c, c, cell, 1.04, 0.95);
    ctx.restore();
  }

  function drawParticles() {
    for (const p of parts) {
      if (p.t < 0) continue;
      const k = p.t / p.life;
      if (p.home) {
        const t = ease(k);
        const x = (1 - t) ** 2 * p.sx + 2 * (1 - t) * t * p.cx + t * t * p.tx;
        const y = (1 - t) ** 2 * p.sy + 2 * (1 - t) * t * p.cy + t * t * p.ty;
        // 1.1.1: bez poświaty — sam rdzeń z ciemnym obrysem
        const r = p.s * (1 - k * 0.4);
        ctx.fillStyle = p.col; ctx.strokeStyle = 'rgba(20,35,42,.8)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.globalAlpha = 1 - k; ctx.fillStyle = p.col;
        rr(ctx, p.x - p.s / 2, p.y - p.s / 2, p.s, p.s, p.s * 0.25); ctx.fill(); ctx.globalAlpha = 1;
      }
    }
  }

  function drawTexts() {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const t of texts) {
      const k = t.t / t.life;
      const pop = t.t < 0.12 ? 0.6 + 0.4 * (t.t / 0.12) + Math.sin(t.t / 0.12 * Math.PI) * 0.25 : 1;
      ctx.globalAlpha = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
      ctx.font = font(Math.round(t.size * pop), 800);
      ctx.lineWidth = Math.max(3, t.size * 0.16); ctx.strokeStyle = 'rgba(4,12,14,.85)'; ctx.lineJoin = 'round';
      ctx.strokeText(t.text, t.x, t.y); ctx.fillStyle = t.col; ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawStuck() {
    ctx.fillStyle = 'rgba(4,12,14,.72)'; rr(ctx, L.bx - 6, L.by - 6, L.size + 12, L.size + 12, 14); ctx.fill();
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = font(28, 800);
    const f = run.fight;
    // Wariant B: powiedz graczowi DLACZEGO (pech / kolejność / wróg) — audyt zatorów 0.7.
    const why = run.stuck2 ? STUCK_WHY[f.stuckWhy] : null;
    ctx.font = font(15, 500);
    const lines = why ? wrap(why, Math.min(L.size - 24, 340)) : ['Żaden element się nie zmieści.'];
    ctx.font = font(28, 800);
    const top = Math.max(L.by + 44, L.by + L.size / 2 - 30 - lines.length * 19);
    ctx.fillText('Brak miejsca!', W / 2, top - 8);
    ctx.font = font(15, 500); ctx.fillStyle = why && f.stuckWhy === 'luck' ? '#ffd27a' : PAL.dim;
    lines.forEach((l, i) => ctx.fillText(l, W / 2, top + 24 + i * 19));
    for (const b of stuckButtons()) {
      ctx.fillStyle = b.id === 'collapse' ? (pressed === b.id ? '#b8322a' : '#d9473a') : (pressed === b.id ? PAL.slotHi : PAL.slot);
      rr(ctx, b.x, b.y, b.w, b.h, b.h / 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = font(15, 700); ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
    }
    if (run.v9 && run.powers.some((_, i) => G.powerReady(run, i))) {
      const last = stuckButtons().slice(-1)[0];
      ctx.fillStyle = '#ffe29a'; ctx.font = font(14, 800);
      ctx.fillText('…albo użyj gotowej mocy z paska ↓', W / 2, Math.min(L.by + L.size - 10, last.y + last.h + 20));
    }
  }

  // 0.8: podczas przeciągania — które combo się uruchomi (w miejscu przycisków pod planszą).
  function drawComboPreview() {
    const pv = preview?.pv.clear;
    if (!drag || !pv || !pv.parts?.length) return;
    ctx.font = font(13, 800);
    const txt = pv.parts.join(' · ');
    const lines = wrap(txt, L.size - 28).slice(0, 3);
    const tw = Math.min(L.size, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 24);
    const h = Math.max(L.ctrl.h - 8, lines.length * 17 + 12), y = L.ctrl.y + L.ctrl.h - 5 - h, x = W / 2 - tw / 2;
    ctx.fillStyle = 'rgba(30,22,6,.96)'; rr(ctx, x, y, tw, h, 14); ctx.fill();
    ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 1.5; rr(ctx, x, y, tw, h, 14); ctx.stroke();
    ctx.fillStyle = '#ffe29a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach((l, i) => ctx.fillText(l, W / 2, y + h / 2 + 1 + (i - (lines.length - 1) / 2) * 17));
  }
  // „baza × mnożnik (+ premia) = cios” — liczby muszą się zgadzać z tym, co widać na wrogu.
  function calcText(e) {
    const extra = e.bonusDmg || 0;
    return `${fmtN(e.baseDmg)} × ${fmtN(e.mult)}${extra > 0 ? ` + ${extra}` : ''} = ${e.dmg}`;
  }
  function hitTier(total, ec) {
    const t = tierOf(total);
    if (t >= 0) {
      const [, name, col] = HIT_TIERS[t];
      floatText(name, ec.x, ec.y - 62, col, 22 + t * 6, 1.1 + t * 0.15, -26);
      if (t >= 1) { hitStop = Math.max(hitStop, 0.06 + t * 0.03); shake = Math.max(shake, 10 + t * 4); tierFlash = 0.25 + t * 0.1; buzz([30, 20, 30 + t * 15]); }
      const top = run.tierMax ?? -1;
      if (t > top) {
        run.tierMax = t; // zapisany w biegu: nowy stopień ogłaszany raz
        if (t >= 1) setTimeout(() => { if (!run.fight?.over) toast = { t: 0, life: 2.2, text: `Nowy stopień ciosu: ${name}! Rośniesz w siłę.` }; }, 1800);
      }
    }
    if (view.runBest > 0 && total > view.runBest && !view.recordShown) {
      view.recordShown = true;
      setTimeout(() => floatText(`REKORD BIEGU! ${total}`, W / 2, L.enemy.y + L.enemy.h + 14, '#9fffe0', 20, 1.6, -12), 700);
    }
    if (total > view.runBest && view.runBest > 0) view.runBest = total;
  }
  function drawComboCard() {
    const c = comboCard; if (!c) return;
    const a = Math.min(1, c.t * 6, (c.life - c.t) * 4);
    const pop = 1 + 0.15 * Math.max(0, 1 - c.t * 6);
    const w = Math.min(L.size - 16, 360);
    ctx.font = font(15, 800);
    const lines = c.parts.length ? wrap(c.parts.join(' · '), w - 24) : [];
    const h = (c.head ? 44 : 10) + lines.length * 20 + (c.calc ? 30 : 0) + 10;
    const x = W / 2 - w / 2, y = L.by + L.size * 0.36 - h / 2;
    ctx.save(); ctx.globalAlpha = Math.max(0, a);
    ctx.translate(W / 2, y + h / 2); ctx.scale(pop, pop); ctx.translate(-W / 2, -(y + h / 2));
    ctx.fillStyle = 'rgba(8,18,20,.86)'; rr(ctx, x, y, w, h, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(255,211,107,.7)'; ctx.lineWidth = 2; rr(ctx, x, y, w, h, 16); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    let yy = y + 8;
    if (c.head) { ctx.fillStyle = '#fff'; ctx.font = font(c.big ? 32 : 26, 800); ctx.fillText(c.head, W / 2, yy + 20, w - 16); yy += 40; }
    ctx.fillStyle = '#ffe29a'; ctx.font = font(15, 800);
    lines.forEach((l) => { ctx.fillText(l, W / 2, yy + 10); yy += 20; });
    if (c.calc) { ctx.fillStyle = '#fff'; ctx.font = font(19, 800); ctx.fillText(c.calc, W / 2, yy + 16); }
    ctx.restore();
  }
  // 1.0: pas przez środek ekranu — zmiana fazy, rozbite Serce, pokonany strażnik.
  function drawBigBanner() {
    const b = bigBanner, a = Math.min(1, b.t * 6, (b.life - b.t) * 3);
    const h = b.text ? 112 : 86, y = L.by + L.size * 0.32 - h / 2;
    ctx.save(); ctx.globalAlpha = Math.max(0, a);
    const sl = (1 - Math.min(1, b.t * 5)) * W * 0.3;
    ctx.fillStyle = 'rgba(4,10,14,.9)'; ctx.fillRect(-sl, y, W, h);
    ctx.fillStyle = b.col; ctx.fillRect(-sl, y, W, 3); ctx.fillRect(-sl, y + h - 3, W, 3);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = b.col; ctx.font = font(13, 800); ctx.fillText(b.k, W / 2 + sl, y + 18);
    ctx.fillStyle = '#fff'; ctx.font = font(Math.min(40, W / 10), 900); ctx.fillText(b.title, W / 2 + sl, y + 50, W - 20);
    if (b.text) { ctx.fillStyle = '#e8f6ff'; ctx.font = font(14, 600); ctx.fillText(b.text, W / 2, y + 86, W - 24); }
    ctx.restore();
  }
  // Wejście bossa: imię, tytuł i jedno zdanie o tym, czego się spodziewać. Dotknij, by walczyć.
  function drawBossIntro() {
    const b = bossIntro, def = ENEMIES[b.id], a = Math.min(1, b.t * 3);
    ctx.save();
    ctx.fillStyle = `rgba(3,8,12,${0.78 * a})`; ctx.fillRect(0, 0, W, H);
    const sz = Math.min(W * 0.5, H * 0.27), cx = W / 2, by0 = H * 0.42;
    ctx.globalAlpha = a;
    drawSprite(ctx, b.id, cx, by0 + (1 - ease(Math.min(1, b.t * 1.5))) * 40, sz, time, 0, {});
    ctx.shadowBlur = 0;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = b.id === 'szronowiec' ? '#9fe8ff' : '#ffb36b'; ctx.font = font(14, 800);
    ctx.fillText(def.title.toUpperCase(), cx, by0 + 26);
    ctx.fillStyle = '#fff'; ctx.font = font(Math.min(40, W / 9), 900); ctx.fillText(def.name, cx, by0 + 62, W - 24);
    ctx.font = font(15, 600); ctx.fillStyle = '#dfe9ea';
    let ly = by0 + 100;
    for (const l of wrap(def.intro || '', Math.min(W - 48, 420))) { ctx.fillText(l, cx, ly); ly += 21; }
    const kap = run.fight?.kap;
    if (kap) { // 1.6: kaprys strażnika
      ly += 8; ctx.fillStyle = '#ffd36b'; ctx.font = font(15, 800); ctx.fillText(`Kaprys: ${KAPRYSY[kap].name}`, cx, ly); ly += 21;
      ctx.fillStyle = '#ffe9b8'; ctx.font = font(14, 600);
      for (const l of wrap(KAPRYSY[kap].desc, Math.min(W - 48, 420))) { ctx.fillText(l, cx, ly); ly += 19; }
    }
    if (b.t > 0.6) { ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 4); ctx.fillStyle = '#ffd36b'; ctx.font = font(16, 800); ctx.fillText('Dotknij, by walczyć', cx, Math.min(H - 30, Math.max(by0 + 180, ly + 18))); }
    ctx.restore();
  }
  // 1.0.1: komunikaty i podpowiedzi NIE zasłaniają planszy (test gracza): mieszczą się nad nią,
  // w pasie wroga; jeśli tekst jest długi, maleje czcionka, a nie ucina się zdanie.
  function fitText(text, maxW, maxH, sizes, extra) {
    for (const [fs, lh] of sizes) {
      ctx.font = font(fs, 600);
      const lines = wrap(text, maxW);
      if (lines.length * lh + extra <= maxH) return { lines, fs, lh };
    }
    const [fs, lh] = sizes[sizes.length - 1]; ctx.font = font(fs, 600);
    return { lines: wrap(text, maxW), fs, lh };
  }
  let toastBox = null, hintBox = null;
  function drawToast() {
    if (!toast) { toastBox = null; return; }
    const a = Math.min(1, toast.t * 5, (toast.life - toast.t) * 3);
    ctx.save(); ctx.globalAlpha = Math.max(0, a);
    const w = Math.min(W - 16, 420), y0 = Math.max(4, L.enemy.y + 2), maxH = L.pbar.y - 4 - y0;
    const ft = fitText(toast.text, w - 24, maxH, [[14, 18], [13, 16], [12, 15]], toast.title ? 36 : 14);
    const h = Math.min(maxH, (toast.title ? 36 : 14) + ft.lines.length * ft.lh);
    const x = W / 2 - w / 2, y = y0 - (1 - Math.min(1, toast.t * 5)) * 12;
    toastBox = { x, y: y0, w, h };
    ctx.fillStyle = 'rgba(20,14,2,.96)'; rr(ctx, x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 2; rr(ctx, x, y, w, h, 14); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    let yy = y + 8;
    if (toast.title) { ctx.fillStyle = '#ffd36b'; ctx.font = font(16, 800); ctx.fillText(toast.title, W / 2, y + 18, w - 16); yy = y + 30; }
    ctx.fillStyle = '#fff'; ctx.font = font(ft.fs, 600);
    ft.lines.forEach((l, i) => ctx.fillText(l, W / 2, yy + ft.lh / 2 + i * ft.lh));
    ctx.restore();
  }
  function drawHint(text) {
    const w = Math.min(W - 64, 460), x = Math.max(8, (W - 56 - w) / 2), y = 4;
    const maxH = L.pbar.y - 4 - y;
    const ft = fitText(text, w - 24, maxH, [[15, 20], [14, 18], [13, 16]], 14);
    const h = ft.lines.length * ft.lh + 14;
    hintBox = { x, y, w, h };
    ctx.fillStyle = 'rgba(255,248,225,.96)'; rr(ctx, x, y, w, h, 12); ctx.fill();
    ctx.fillStyle = '#1b2a2a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = font(ft.fs, 600);
    ft.lines.forEach((l, i) => ctx.fillText(l, x + w / 2, y + 7 + ft.lh / 2 + i * ft.lh));
  }
  function wrap(text, maxW) {
    const words = text.split(' '); const out = []; let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
    }
    if (line) out.push(line);
    return out;
  }

  return {
    resize, enter, update, draw, down, move, up, flush,
    busy: () => queue.length > 0,
    cancelDrag: () => { drag = null; preview = null; pressed = null; },
    debugRotBtn: (i) => { const r = rotBtn(L.tray.slots[i]); return { x: r.cx, y: r.cy }; },
    debugSel: () => sel,
    debugHintBox: () => hintBox,
    debugToastBox: () => toastBox,
    relayout: layout,
    // pomocnicze dla testów automatycznych
    debugLayout: () => L,
    debugAct: (ev) => act(ev), // testy: odtwórz zdarzenia z core tak jak po ruchu gracza
    debugStuckButtons: () => (run?.fight ? stuckButtons() : []),
    debugDropPoint(slot, gx, gy, touch = true) {
      const t = G.trayPiece(run, slot);
      const cells = G.pieceCells(t.piece, t.rot); const { w, h } = G.pieceSize(cells);
      const c = L.cell, lift = touch ? LIFT(c) : -h * c / 2;
      return { x: L.bx + gx * c + (w * c) / 2, y: L.by + gy * c + h * c + lift };
    },
  };
}
