// Runomur — start, zapis, przełączanie ekranów, pętla klatek.
import * as G from './core.js';
import * as Prog from './progress.js';
import { runOk, cleanProfile } from './guard.js';
import { RUNES, ENEMIES, REGIONS, POWERS, CHECKPOINTS, CLASSES, EVENTS, FOUND_LEFT, SZLAKI } from './data.js';
import { createFight } from './fight.js'; // 1.x i starsze
import { createFight20 } from './fight20.js';
import { renderScreen, renderModal } from './screens.js'; // ekrany 1.x: zapisane biegi i starsze wersje
import { renderScreen20, hasScreen, tickScenes, cpOpen, odl, num, VERSION } from './ui20.js';
import { renderModal20, hasModal, snapRun, gains, workResult } from './modals20.js';
import { ptScreen, PT_SCREENS } from './pt20.js';
import { SURVEY, SV, CHECKS } from './survey.js';
import { createWipe, drawWall } from './wipe.js';
import { initAudio, sfx, setMuted, isMuted, setVolume, getVolumes, setMusicEnabled, setMusicMood, setHaptics, buzz } from './audio.js';
import { lossReport } from './texts20.js';
import { uiSVG } from './icons.js';
import { PAL, drawCell, setArtVersion } from './art.js';
import * as tele from './telemetry.js';
import * as diary from './diary.js';
import { VARIANTS, FLAGS, setFlags } from './flags.js';

// Tryb testu ma własną przestrzeń zapisu: tester zaczyna jak nowy gracz, a postęp właściciela zostaje nietknięty.
const KEY_PT = 'runomur.ptcfg.v1';
let NS = '';
let KEY_RUN = 'runomur.run.v1', KEY_PROF = 'runomur.profile.v1';
function setNamespace(ns) { NS = ns; KEY_RUN = `runomur${ns}.run.v1`; KEY_PROF = `runomur${ns}.profile.v1`; }
const canvas = document.getElementById('cv');
const ui = document.getElementById('ui');
const modal = document.getElementById('modal');

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* brak pamięci */ } },
};

const newProfile = () => ({ shards: 0, runs: 0, wins: 0, best: 0, tut: 0, muted: false, krag: 0, kragSel: 0, bestScore: 0, daily: null });
let profile = newProfile();
let run = null;
let screen = 'title', screenAt = 0;
let modalKind = null, modalCtx = {}, modalAt = 0;
const queue = []; // okna, które mają się pokazać po zamknięciu bieżącego (znalezisko, potem Splot)
const RUN_SCREENS = ['fight', 'map', 'reward', 'shop', 'rest', 'event', 'swap', 'end'];
// Bieg gra na oprawie wersji, na której powstał; menu i listy na wybranej w opcjach.
const new20 = () => (PT_SCREENS[screen] ? true : RUN_SCREENS.includes(screen) && run ? !!run.v20 : FLAGS.v20);
let endInfo = { gained: 0, unlocked: [], nextUnlock: 0 };
const tut = { places: 0, shownAtk: false, clears: 0 };

// 1.0.2: przenoszenie zapisu kodem (profil + bieg). Bez serwera i bez danych osobowych.
function saveCode() {
  const json = JSON.stringify({ v: 1, p: store.get(KEY_PROF) || profile, r: store.get(KEY_RUN) || null });
  return 'RNM1:' + btoa(unescape(encodeURIComponent(json)));
}
function readSaveCode(raw) {
  try {
    if (!raw.startsWith('RNM1:')) return null;
    const d = JSON.parse(decodeURIComponent(escape(atob(raw.slice(5).replace(/\s+/g, '')))));
    if (!d || d.v !== 1 || typeof d.p !== 'object' || typeof d.p.shards !== 'number') return null;
    if (d.r && !runOk(d.r)) { d.r = null; d.cut = true; } // postęp wchodzi, wyprawa z nieznanej wersji nie
    d.p = cleanProfile(d.p);
    return d;
  } catch { return null; }
}
function save() {
  store.set(KEY_PROF, profile);
  // Brak biegu w pamięci (ekran tytułowy) nie może kasować zapisanego biegu. Po awarii stan w pamięci bywa w połowie zmieniony, więc zostaje ostatni dobry zapis.
  if (run && !crash.stop) store.set(KEY_RUN, run.stage !== 'won' && run.stage !== 'lost' ? run : null);
}
const readRun = () => { const r = store.get(KEY_RUN); return r && runOk(r) ? G.migrateRun(r) : null; };
// Wyprawa, której gra nie umie wczytać, wędruje pod osobny klucz (nic nie ginie), a gracz dostaje odłamki za piętra, które da się z niej odczytać.
function parkBroken() {
  let raw = null; try { raw = localStorage.getItem(KEY_RUN); } catch { return null; }
  if (raw === null || raw === 'null' || readRun()) return null;
  try { localStorage.setItem(`${KEY_RUN}.bad`, raw); } catch { /* brak miejsca */ }
  const r = store.get(KEY_RUN), n = Number.isInteger(r?.floor) ? Math.max(0, Math.min(24, r.floor)) : 0;
  profile.shards += n; store.set(KEY_RUN, null); store.set(KEY_PROF, profile);
  return { n };
}

// ---------- awaria ----------
// Błąd w jednej klatce nie zatrzymuje gry: pętla idzie dalej. Gdy się powtarza (albo padł przycisk), gracz dostaje okno z wyjściem.
const crash = { n: 0, at: 0, stop: false, again: -1e9 };
function trouble(e, once = false) {
  console.error(e); const now = performance.now(); crash.n = now - crash.at < 2000 ? crash.n + 1 : 1; crash.at = now;
  if (crash.stop || (crash.n < 3 && !once)) return;
  crash.stop = true; crash.n = 0; tele.log('crash', { m: String(e?.message || e).slice(0, 120), s: screen });
  openModal('crash', { twice: now - crash.again < 15000, saved: !!readRun() });
}

// ---------- samouczek ----------
// 2.1: gracz sam odpala Burzę. Dopóki nie zrobił tego dwa razy, po 2 ruchach czekania gra przypomina, że przycisk żyje.
function stormHint(f) {
  if (!run.v21 || (profile.stormCast || 0) >= 2 || f.moc < G.MOC_MAX) { tut.storm = null; return null; }
  if (tut.storm?.f !== f) tut.storm = { f, at: f.moves };
  return f.moves - tut.storm.at >= 2 ? 'Burza czeka. Dotknij jej przycisku i wybierz kolor.' : null;
}
function hint20() {
  const f = run?.fight; if (!f) return null; const z = stormHint(f); if (z) return z; if (profile.tut >= 5) return null;
  if (profile.tut === 0) return f.guide ? 'Przeciągnij kwadrat w pulsującą lukę.' : 'Przeciągnij element na planszę. Strzałka w rogu go obraca.';
  if (profile.tut === 1) return 'Pełna linia pęka i rani wroga. Zrób następną!';
  if (profile.tut === 2) return 'Ogień rani, lód to pancerz, mech leczy, złoto to monety.';
  if (profile.tut === 3 && f.weak) return 'Znak na krawędzi to słaby punkt. Ta linia bije ×2 i psuje wrogowi zamiar.';
  if (profile.tut === 4 && f.enemy.timer === 1 && ['atk', 'multi'].includes(G.currentIntent(run).k)) { tut.shownAtk = true; return 'Wróg uderzy po następnym ruchu. Pancerz przyjmie cios i zniknie.'; }
  return null;
}
function hint() {
  if (run?.v20) return hint20();
  if (run?.fight && run.fight.moc >= G.MOC_MAX && !profile.stormSeen) return 'Moc pełna! Następna linia odpali Burzę: wybuchną wszystkie runy jej koloru.';
  if (profile.tut >= 5 || !run?.fight) return null;
  const f = run.fight;
  if (profile.tut === 0) return f.guide ? 'Przeciągnij kwadrat w świecącą lukę!' : 'Przeciągnij element na planszę albo dotknij go, a potem dotknij pola. Strzałka w rogu obraca.';
  if (profile.tut === 1) return 'Pełna linia rani wroga. Zrób to znowu!';
  if (profile.tut === 2) return 'Ogień rani, lód daje pancerz, mech leczy, złoto to monety. Kilka linii naraz mnoży efekt!';
  if (profile.tut === 3 && f.weak) return 'Znacznik z ikoną przy krawędzi planszy to słaby punkt wroga. Wyczyść linię, przy której stoi, zanim zaatakuje: przerwiesz atak i zadasz ×2!';
  if (profile.tut === 4 && f.enemy.timer === 1 && ['atk', 'multi'].includes(G.currentIntent(run).k)) {
    tut.shownAtk = true;
    return 'Wróg uderzy po następnym ruchu! Pancerz z lodu przyjmie cios, ale zniknie po ataku.';
  }
  return null;
}
// Dziennik ruchu: różnica statystyk przed i po ruchu + czas namysłu od poprzedniej akcji.
let lastAct = Date.now(), prevStats = null;
function markAct() { lastAct = Date.now(); }
let stormWas = false; // w dzienniku testu liczy się chwila, w której Burza zaczęła czekać na gracza
function stormWatch() { const now = !!run && G.stormReady(run); if (now && !stormWas) tele.log('stormReady'); stormWas = now; }
function onPlaced() {
  log7('move'); stormWatch(); if (fightLog) fightLog.n++;
  if (tele.active() && run) {
    const st = run.stats, p = prevStats || { clears: 0, dmg: 0, storms: 0 };
    tele.log('move', { think: Date.now() - lastAct, lines: st.clears - p.clears, dmg: st.dmg - p.dmg, storm: (st.storms || 0) > (p.storms || 0), hp: run.hp, moc: run.fight?.moc ?? 0 });
    if (run.fight?.stuck) tele.log('stuck', { fill: run.fight.board.filter(Boolean).length, why: run.fight.stuckWhy || null });
    prevStats = { clears: st.clears, dmg: st.dmg, storms: st.storms || 0 };
  }
  markAct();
  if (run?.stats?.storms && !profile.stormSeen) profile.stormSeen = true;
  const f = run.fight; if (!f) return;
  if (profile.tut === 0) { profile.tut = 1; tut.clears = run.stats.clears; }
  else if (profile.tut === 1 && run.stats.clears > (tut.clears ?? 0)) { profile.tut = 2; tut.places = 0; }
  else if (profile.tut === 2 && ++tut.places >= 3) { profile.tut = 3; tut.places = 0; }
  else if (profile.tut === 3 && ++tut.places >= 4) profile.tut = 4;
  else if (profile.tut === 4 && tut.shownAtk) profile.tut = 5;
}

// ---------- scena walki ----------
const hooks = {
  changed: save,
  placed: onPlaced,
  track: (type, data) => { if (type !== 'rotate') markAct(); tele.log(type, data); if (type === 'power' || type === 'storm') log7(type); if (type === 'power') stormWatch(); else if (type === 'storm') stormWas = false; if (type === 'reroll' || type === 'collapse') { if (run?.fight?.stuck) tele.log('stuck', { fill: run.fight.board.filter(Boolean).length, again: true, why: run.fight.stuckWhy || null }); } },
  // Burza rzucona przez gracza (2.1): obrażenia nie mogą przejść na konto następnego ruchu w dzienniku testu.
  cast: () => { profile.stormCast = (profile.stormCast || 0) + 1; if (prevStats) prevStats = { clears: run.stats.clears, dmg: run.stats.dmg, storms: run.stats.storms || 0 }; },
  hint,
  // 0.8: odkrywanie combosów (profil). Zwraca te, które gracz zrobił pierwszy raz w życiu.
  combo: (tags) => {
    const seen = (profile.combos ||= {});
    const fresh = tags.filter((t) => !seen[t]);
    for (const t of tags) seen[t] = (seen[t] || 0) + 1;
    if (fresh.length) tele.log('combo_new', { ids: fresh });
    newCombos.push(...fresh);
    return fresh;
  },
  // Lekcje 2.0: raz w życiu gracza (profil), nie raz na bieg. W pierwszej walce tylko to, co niezbędne; od drugiej (2.1)
  // karta przychodzi razem z tym, o czym mówi. Wcześniej czekała na koniec samouczka i bywała spóźniona o pół regionu.
  lesson: (id, shown, s = 0) => {
    const seen = (profile.seen ||= {});
    if (shown) { seen[id] = 1; tele.log('lesson', { id, s: Math.round(s * 10) / 10 }); return true; }
    return !seen.all && !seen[id] && !(id === 'storm' && profile.stormSeen) && (profile.tut >= 5 || ['power', 'stuck', 'storm', 'storm21'].includes(id) || (!!run.v21 && (run.hist?.length || 0) > 0));
  },
  build: () => openModal('build'),
  pause: () => openModal('pause'),
  bag: () => openModal('bag'),
  enemyInfo: () => openModal('enemy'),
  over: (kind) => {
    logFightEnd(kind === 'playerDead' ? 'lost' : 'won');
    if (run.reward?.kind === 'boss') bossKilled();
    if (run.stage === 'retry') { G.retryFight(run); go('fight'); return; } // 1.4: Drugie podejście
    if (kind === 'playerDead' || run.stage === 'won') endRun();
    else go(run.stage);
  },
};
// Dwie sceny na jednym canvasie: bieg 2.0 gra na nowej, zapis z 1.x na tej, na której powstał.
const scene16 = createFight(canvas, hooks), scene20 = createFight20(canvas, hooks);
let fight = scene20;

let newCombos = []; // combosy odkryte w tej walce (pokazuje je też ekran nagrody)
let fightLog = null, runT0 = 0;
function logFightStart() {
  if (run?.fight) (profile.met ||= {})[run.fight.enemy.id] = 1; // Kodeks: spotkani wrogowie
  if (!run?.fight || (fightLog && fightLog.ref === run.fight)) return;
  const f = run.fight; stormWas = G.stormReady(run); diaryFight(f);
  if (!tele.active()) return;
  fightLog = { ref: f, t: Date.now(), hp: run.hp, storms: run.stats.storms || 0, n: f.moves }; // n: ruchy gracza razem z tym, który kończy walkę (licznik gry go pomija)
  prevStats = { clears: run.stats.clears, dmg: run.stats.dmg, storms: run.stats.storms || 0 };
  tele.log('fight_start', { enemy: f.enemy.id, floor: run.floor + 1, hp: run.hp, moc: f.moc, boss: !!ENEMIES[f.enemy.id]?.boss });
}
let diaryRef = null; // powrót z menu albo wczytanie zapisu to nie jest nowa walka
function diaryFight(f) { if (f === diaryRef || f.moves) return; diaryRef = f; log7('fight', { boss: !!ENEMIES[f.enemy.id]?.boss }); }
function logFightEnd(result) {
  if (!fightLog || !tele.active()) return;
  const f = fightLog.ref;
  tele.log('fight_end', { result, enemy: f.enemy.id, floor: run.floor + 1, moves: fightLog.n, hpLost: fightLog.hp - run.hp, ms: Date.now() - fightLog.t, storms: (run.stats.storms || 0) - fightLog.storms, mocEnd: f.moc, boss: !!ENEMIES[f.enemy.id]?.boss });
  fightLog = null;
}

// ---------- Atlas (1.0): trwały postęp między biegami ----------
// 1.4: odłamki do wydania w Warsztacie (odblokowania run liczą wszystkie zdobyte).
const shardsFree = () => Math.max(0, (profile.shards || 0) - (profile.spent || 0));
function atlas() { return (profile.atlas ||= { bosses: {}, regions: {}, unlocks: [], powers: {}, relics: {} }); }
function bossKilled() {
  atlas(); const r = run.reward, b = r.boss;
  if (r.counted) return;
  r.counted = true; r.firstKill = Prog.bossDown(profile, run, b);
  tele.log('boss_win', { boss: b, first: r.firstKill }); log7('bossWon');
  store.set(KEY_PROF, profile);
}
// 2.1: zlecenie spełnione w trakcie wyprawy ogłaszamy od razu na najbliższym spokojnym ekranie. Odłamki przychodzą z rozliczeniem.
function questNews() {
  if (!run?.v21 || !run.q) return;
  const got = Prog.questState(profile, run).filter((x) => x.done && !profile.quests?.[x.q.id] && !run.qd?.includes(x.q.id)).map((x) => x.q); if (!got.length) return;
  (run.qd ||= []).push(...got.map((q) => q.id));
  toast(got.length > 1 ? `Wykonane zlecenia: ${got.length}` : `Zlecenie: ${got[0].name}`, 2800, 'quests', got.reduce((a, q) => a + q.shards, 0)); // jedna linijka: zasłania sam nagłówek, nie karty
  for (const q of got) tele.log('quest', { id: q.id });
}
function atlasSeen() {
  if (!run?.v10) return;
  const a = atlas();
  const R = REGIONS[G.regionIndex(run)]; a.regions[R.id] = Math.max(a.regions[R.id] || 0, run.floor - R.from + 1);
  for (const p of run.powers) if (!run.seenP?.includes(p.id)) { a.powers[p.id] = (a.powers[p.id] || 0) + 1; (run.seenP ||= []).push(p.id); }
  for (const id of run.relics || []) if (!run.seenR?.includes(id)) { a.relics[id] = (a.relics[id] || 0) + 1; (run.seenR ||= []).push(id); }
  if (run.path?.some((p) => run.map && p.floor === 3 && run.map.region === 0 && run.map.floors[3][p.i]?.type === 'secret')) a.secret = true;
}

// Rozliczenie biegu (js/progress.js): odłamki, rekordy, odblokowania. Osobno od ekranu, bo zapisany bieg można też zakończyć, zaczynając nowy.
function settleRun(quit = false) {
  atlasSeen();
  log7('end', { res: quit ? 'quit' : run.stage, floor: run.floor + 1, foe: run.stage === 'won' ? null : run.fight?.enemy?.id || null, krag: run.krag || 0, cls: run.cls || null, runes: run.runes.slice(), powers: (run.powers || []).map((p) => p.id + (p.lv > 1 ? '+' : '')) });
  if (tele.active()) tele.log('run_end', { result: run.stage, quit, floor: run.floor + 1, enemy: run.fight?.enemy?.id || null, score: G.runScore(run), ms: Date.now() - runT0, hp: run.hp, runes: run.runes.slice() });
  const info = Prog.settle(profile, run);
  store.set(KEY_RUN, null);
  store.set(KEY_PROF, profile);
  return info;
}
function endRun(gaveUp = false) {
  const info = settleRun(gaveUp), tips = Prog.ensure(profile).tips, loss = run.v20 && !gaveUp ? lossReport(run, tips) : null; // co zatrzymało bieg i jedna rada z tej walki
  if (loss) { tips[loss.id] = (tips[loss.id] || 0) + 1; store.set(KEY_PROF, profile); if (tele.active()) tele.log('loss', { tip: loss.id }); }
  endInfo = { ...info, gaveUp, loss }; go('end');
}
// Zapisany bieg, który nowy miałby zastąpić: gdzie stoi i ile odłamków da jego zakończenie.
function savedRun() {
  const r = readRun(); if (!r) return null;
  const R = REGIONS[G.regionIndex(r)];
  return { run: r, where: r.v10 ? `${R.name}, piętro ${r.floor - R.from + 1}` : `piętro ${r.floor + 1}`, hp: r.hp, maxHp: r.maxHp, shards: G.runShards({ ...r, stage: 'lost' }) };
}
function settleSaved() {
  const sv = savedRun(); if (!sv) return;
  run = sv.run; run.stage = 'lost'; const info = settleRun(true); run = null;
  if (info.gained) toast(`Poprzednia wyprawa: +${odl(info.gained)}`);
}

// ---------- ekrany ----------
const wipe = createWipe(document.getElementById('stage'));
function moodNow() {
  if (screen === 'fight' && run?.fight) {
    const boss = !!ENEMIES[run.fight.enemy.id]?.boss, id = REGIONS[G.regionIndex(run)].id;
    if (!run.v20 || id === 'podgrodzie') return boss ? 'boss' : 'fight';
    return boss ? `boss_${id}` : id;
  }
  return run?.v20 && ['rest', 'shop', 'event', 'map', 'reward'].includes(screen) ? 'camp' : 'menu';
}
// Dziennik powrotów (tydzień w domu) działa tylko po włączeniu i milczy w trakcie sesji z prowadzącym, która ma własny dziennik.
function log7(type, x) { if (!tele.active()) diary.note(type, x); }
const PLACE = { title: 'menu', end: 'koniec wyprawy', fight: 'walka', map: 'mapa', reward: 'nagroda', shop: 'Kram', rest: 'ognisko', event: 'wydarzenie', swap: 'wymiana runy' };
const placeOf = (name) => (run && ['fight', 'map', 'reward', 'shop', 'rest', 'event', 'swap'].includes(name) ? `${PLACE[name]}, piętro ${run.floor + 1}` : PLACE[name] || name);
// ctx: dodatkowe dane ekranu (wybrany towar, zakładka Kodeksu, still = bez animacji wejścia)
function go(name, ctx = {}) {
  if (tele.active() && name !== screen) tele.log('screen', { s: name });
  log7('place', { place: placeOf(name) });
  const from = screen, was = ui.firstElementChild, top = ui.scrollTop, big = !ctx.still && (name === 'fight') !== (from === 'fight') && (run?.v20 ?? FLAGS.v20);
  // Mur zamyka się tylko przy wejściu do walki i wyjściu z niej. Reszta przejść jest szybka i cicha.
  const lag = big && (from === 'fight' ? canvas.width > 0 : was) ? wipe.start(from === 'fight' ? canvas : was, { region: run?.v10 ? REGIONS[G.regionIndex(run)].id : 'menu', scroll: top, land: () => sfx.slam() }) : 0;
  screen = name; screenAt = performance.now();
  closeModal(); queue.length = 0;
  markAct();
  if (name === 'fight') {
    ui.innerHTML = ''; ui.hidden = true;
    if (run.fight && run.fight.moves === 0 && !run.fight.over) newCombos = [];
    fight = run.v20 ? scene20 : scene16;
    fight.enter(run);
    fight.relayout();
    logFightStart();
  } else {
    ui.hidden = false;
    atlasSeen();
    if (name !== 'reward') newCombos = []; // „Nowy cios w Kodeksie” należy do nagrody za tę walkę, nie do następnej Komnaty
    const c = { run, profile, hasSave: !!store.get(KEY_RUN), muted: isMuted(), today: todayKey(), ...endInfo, pt: ptInfo(), v8: FLAGS.v8, v9: FLAGS.v9, v10: FLAGS.v10, shardsFree: shardsFree(), newCombos: name === 'reward' ? newCombos : [], lag: lag * 1000 };
    if (PT_SCREENS[name]) renderScreen20(ui, name, c, ptScreen(name, { ...c, diary: diary.active() }));
    else if (new20() && hasScreen(name)) renderScreen20(ui, name, { ...c, saved: name === 'title' ? savedRun()?.run : null, full: FULL_TITLE, from: from === 'end' ? 'endback' : ctx.back, ...ctx });
    else { renderScreen(ui, name, c); ui.firstElementChild?.classList.add('in'); }
    ui.scrollTop = ctx.still ? top : 0;
    if (['map', 'reward', 'shop', 'rest', 'event'].includes(name)) questNews();
  }
  save();
}

function stageScreen() {
  if (!run) return 'title';
  if (run.stage === 'won' || run.stage === 'lost') return 'end';
  if (run.stage === 'retry') { G.retryFight(run); return 'fight'; } // zapis z chwili przegranej walki
  return run.stage;
}

function openModal(kind, ctx = {}) {
  if (!modalKind) modalAt = performance.now();
  modalKind = kind; modalCtx = ctx;
  fight.cancelDrag();
  if (tele.active() && ['howto', 'pause', 'bag', 'enemy', 'runeinfo', 'build', 'swap'].includes(kind)) tele.log(kind === 'howto' ? 'howto' : 'open', { m: kind });
  const c = { run, profile, muted: isMuted(), pt: ptInfo(), vol: getVolumes(), art: FLAGS.art2 ? (profile.art === 2 ? 2 : 3) : 0, ver: verNow(), inRun: RUN_SCREENS.includes(screen) && screen !== 'end', today: todayKey(), diaryOn: !!diary.active(), ...ctx };
  if ((new20() || kind === 'crash' || kind === 'badsave') && hasModal(kind)) { renderModal20(modal, kind, c); return; }
  renderModal(modal, kind, c);
  // 1.0.1: długi arkusz pokazuje, że da się przewinąć (gracz brał urwany dół za ucięte zdanie).
  const sh = modal.querySelector('.sheet');
  if (sh) {
    const upd = () => sh.classList.toggle('more', sh.scrollHeight - sh.scrollTop - sh.clientHeight > 8);
    sh.addEventListener('scroll', upd, { passive: true }); requestAnimationFrame(upd);
  }
}
function closeModal() { modalKind = null; modalCtx = {}; modal.hidden = true; modal.innerHTML = ''; modal.dataset.kind = ''; }
// Zamknięcie przez gracza: jeśli czeka następne okno (Splot po znalezisku), wchodzi od razu.
function dismiss() { closeModal(); const q = queue.shift(); if (q) openModal(q[0], q[1]); }
// Po zdobyczy: nowy ekran, a na nim znalezisko i przebudzone Sploty. Drobne zmiany mówi krótki komunikat.
function settle(snap, { title = '', quiet = false, note = '' } = {}) {
  const got = snap && !quiet ? gains(run, snap) : null, woke = run.woke || []; run.woke = [];
  for (const id of woke) (profile.sploty ||= {})[id] = (profile.sploty[id] || 0) + 1;
  if (run.stage === 'won') { endRun(); return; }
  go(stageScreen(), run.stage === 'shop' ? { still: true, note } : {});
  if (got && (got.cards.length || got.pieces.length)) queue.push(['found', { got, title }]); else if (got?.lines.length) toast(got.lines.join(', '), 2600);
  for (const id of woke) queue.push(['splot', { id }]);
  dismiss();
}

const newSeed = () => (Date.now() ^ (Math.random() * 1e9)) >>> 0;
const gear = () => (FLAGS.v21 ? Prog.runGear(profile) : {}); // odblokowane runy, nowości do pokazania i otwarte zlecenia
const runOpts = (o = {}) => ({ boss2: FLAGS.boss2, stuck2: FLAGS.stuck2, v8: FLAGS.v8, v9: FLAGS.v9, v10: FLAGS.v10, v20: FLAGS.v20, v21: FLAGS.v21, v22: FLAGS.v22, v23: FLAGS.v23, ...o });

// Nowy bieg od razu wchodzi w pierwszą walkę (piętro 1 ma jedne drzwi — mapa byłaby pustym tapnięciem).
// Pierwszy bieg w życiu gracza dostaje ustawioną planszę z gwarantowanym podwójnym wybuchem.
function startNew() {
  const krag = Math.min(profile.kragSel || 0, profile.krag || 0);
  run = G.newRun(newSeed(), profile.shards, profile.runs === 0 && profile.tut === 0, krag, null, runOpts({ unlocks: FLAGS.v10 ? atlas().unlocks : [], meta: FLAGS.v10 ? profile.meta : null, cls: profile.cls, beaten: Object.keys(atlas().bosses), ...gear(), ...(FLAGS.v23 ? { szlak: Prog.trailOf(profile) } : {}) }));
  G.chooseDoor(run, 0);
  logRunStart();
  go(stageScreen());
}

// 1.2 Skrót / 1.4 punkty kontrolne: nowa wyprawa od regionu, którego poprzedniego strażnika już pokonałeś.
function startShortcut(reg = 2) {
  const cp = CHECKPOINTS[reg];
  if (!FLAGS.v10 || !cp || !atlas().bosses[cp.need]) return;
  const krag = Math.min(profile.kragSel || 0, profile.krag || 0);
  run = G.newRun(newSeed(), profile.shards, false, krag, null, runOpts({ unlocks: atlas().unlocks, cls: profile.cls, beaten: Object.keys(atlas().bosses), start: reg, meta: profile.meta, ...gear() }));
  logRunStart();
  go(stageScreen());
}

// Nowa wyprawa z menu 2.0: od wybranego startu. Zapisany bieg nie znika po cichu: najpierw pytamy, a za jego piętra są odłamki.
function begin(kind, reg = 0) {
  settleSaved();
  if (kind === 'daily') startDaily(); else if (reg) startShortcut(reg); else startNew();
}
const startReg = () => (FLAGS.v20 && !(FLAGS.v23 && Prog.trailOf(profile)) && cpOpen(profile, profile.startAt) ? profile.startAt : 0); // szlak zawsze od pierwszego piętra
function askNew(kind, reg = 0) {
  const sv = FLAGS.v20 && !tele.active() ? savedRun() : null;
  if (sv && sv.run.stats?.moves > 0) openModal('confirmNew', { save: sv, next: kind, reg }); else begin(kind, reg);
}

// Wyzwanie dnia: ten sam bieg dla wszystkich (ziarno z daty, krąg 1, pełna pula run startowych).
export function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function dailySeed(key) { let h = 2166136261; for (const ch of key) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function startDaily() {
  const key = todayKey();
  run = G.newRun(dailySeed(key), 0, false, 1, key, runOpts(FLAGS.v21 ? { ...Prog.runGear(profile), open: [], debut: [], ...(FLAGS.v23 ? { szlak: Prog.dailyTrail(key) } : {}) } : {})); // ta sama pula run dla wszystkich, co drugi dzień szlak z daty
  G.chooseDoor(run, 0);
  logRunStart();
  go(stageScreen());
}

function logRunStart() {
  runT0 = Date.now(); log7('run');
  if (tele.active()) tele.log('run_start', { krag: run.krag || 0, daily: !!run.daily, nr: profile.runs + 1, ...(run.szlak ? { szlak: run.szlak } : {}) });
}

// ---------- tryb testu (dla prowadzącego) ----------
function ptInfo() {
  const s = tele.active();
  return { active: !!s, tester: s?.tester, variant: s?.variant, sessions: tele.sessions().map((x) => ({ ...tele.summarize(x), id: x.id, started: x.started, ended: x.ended, notes: x.notes, sv: x.sv, checks: x.checks, surveyData: x.survey })) };
}
function nextTesterCode() {
  const used = new Set(tele.sessions().map((s) => s.tester));
  for (let i = 1; i < 100; i++) if (!used.has('P' + i)) return 'P' + i;
  return 'P?';
}
function startPlaytest(tester, variant) {
  const flags = { ...VARIANTS[variant] };
  setFlags(flags); applyFlags();
  const s = tele.begin({ tester: tester || nextTesterCode(), variant, flags });
  localStorage.setItem(KEY_PT, JSON.stringify({ id: s.id, variant }));
  // Świeży profil testera: pierwsze uruchomienie jak u nowego gracza.
  setNamespace('.pt');
  store.set(KEY_RUN, null); store.set(KEY_PROF, null);
  profile = newProfile();
  setMuted(false);
  run = null; endInfo = { gained: 0, unlocked: [], nextUnlock: 0 };
  startNew();
}
function finishPlaytest(form) {
  const get = (n) => {
    const els = form ? [...form.querySelectorAll(`[name="${n}"]`)] : [];
    if (!els.length) return '';
    if (els[0].type === 'radio') return els.find((e) => e.checked)?.value || '';
    return els[0].value.trim();
  };
  const survey = {}, checks = {};
  for (const c of CHECKS) { const v = get(`k_${c.id}`); if (v) checks[c.id] = v; }
  for (let i = 1; i <= SURVEY.length; i++) { const v = get('q' + i), c = get('c' + i); if (v || c) survey['q' + i] = { v, c }; }
  const quitMin = get('quitMin'), quitWhy = get('quitWhy');
  tele.end({ survey, sv: SV, checks, notes: get('notes'), quit: quitMin || quitWhy ? { min: quitMin, why: quitWhy } : null });
  localStorage.removeItem(KEY_PT);
  setNamespace('');
  profile = { ...newProfile(), ...(store.get(KEY_PROF) || {}) };
  applyVersion();
  setMuted(!!profile.muted);
  run = null;
  go('ptresults');
}
function exportData() {
  const data = JSON.stringify({ game: 'Runomur', version: VERSION, exported: new Date().toISOString(), sessions: tele.sessions() }, null, 1);
  copy(data).then((ok) => toast(ok ? 'Skopiowano dane testu' : 'Nie udało się skopiować'));
}
async function copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } }
// 7.0: oprawa 3.0 domyślnie; poprzednią (z wersji 1.0) można wybrać tylko dla starszych zasad, bo wrogowie 2.0 jej nie mają.
function applyFlags() { const v = FLAGS.v20 ? 3 : FLAGS.art2 ? (profile?.art === 2 ? 2 : 3) : 1; setMusicEnabled(FLAGS.music); setArtVersion(v); document.body.classList.toggle('art3', v === 3); }
const verNow = () => (FLAGS.v23 ? 'H' : FLAGS.v22 ? 'G' : FLAGS.v21 ? 'F' : FLAGS.v20 ? 'E' : FLAGS.v10 ? 'D' : FLAGS.v9 ? 'C' : FLAGS.v8 ? 'B' : 'A');
function applyVersion() { setFlags(VARIANTS[['B', 'C', 'D', 'E', 'F', 'G'].includes(profile.ver) ? profile.ver : 'H']); applyFlags(); }

// Wynik do wysłania: droga przez Mur w 24 kwadratach (jak w grach słownych), żeby dało się porównać jednym spojrzeniem.
function shareText(r) {
  const at = r.floor, won = r.stage === 'won', crown = G.runCrown(r), n = r.v10 ? 24 : G.actPlan(r).length;
  const road = r.v10 ? REGIONS.map((R, k) => [...Array(6)].map((_, i) => (R.from + i < at || (won && R.from + i <= at) ? ['🟧', '🟦', '🟥', '🟨'][k] : '⬛')).join('')).join(' ') : '';
  const what = crown ? 'Korona Muru zdobyta!' : G.runWon(r) ? 'Wyprawa wygrana!' : `Piętro ${at + 1} z ${n}`;
  return [`Runomur${r.daily ? `, wyzwanie dnia ${r.daily.split('-').reverse().join('.')}` : ''}${r.krag ? `, Krąg ${r.krag}` : ''}${r.szlak ? `, Szlak ${SZLAKI[r.szlak].name}` : ''}`, road, `${what} ${G.runScore(r)} pkt, najmocniejszy cios ${r.stats.bestHit}.`].filter(Boolean).join('\n');
}
async function share() {
  if (!run) return; const text = shareText(run);
  if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e?.name === 'AbortError') return; } } // ramka może odmówić: wtedy schowek
  toast(await copy(text) ? 'Wynik skopiowany. Wklej go, gdzie chcesz' : 'Nie udało się skopiować wyniku');
}
let toastEl = null;
function toast(msg, ms = 1900, icon = '', shards = 0) {
  toastEl?.remove();
  const t = toastEl = document.createElement('div'); t.className = `toast${FLAGS.v20 ? ' t20' : ''}${icon ? ' ti' : ''}`; t.textContent = msg; t.setAttribute('role', 'status');
  if (icon) { t.innerHTML = `<span>${t.innerHTML}</span>`; t.insertAdjacentHTML('afterbegin', uiSVG(icon, 20)); }
  if (shards) t.insertAdjacentHTML('beforeend', `<b aria-label="plus ${odl(shards)}">+${shards}${uiSVG('shard', 18)}</b>`);
  document.body.append(t); setTimeout(() => t.remove(), ms);
}

// Działania ekranów 2.0. true = obsłużone; reszta (wspólna z 1.x) idzie do handle().
function handle20(act, d) {
  const shop = run?.stage === 'shop', again = (extra) => openModal(modalKind, { ...modalCtx, ...extra });
  switch (act) {
    // menu
    case 'new': sfx.ui(); askNew('new', startReg()); return true;
    case 'shortcut': sfx.ui(); askNew('shortcut', +d.r); return true;
    case 'newyes': sfx.ui(); begin(d.next, +d.r); return true;
    case 'daily': sfx.ui(); { const sv = savedRun(); openModal('daily', { save: sv?.run.stats?.moves > 0 ? sv : null }); } return true;
    case 'dailygo': sfx.ui(); begin('daily'); return true;
    case 'classes': case 'starts': case 'kregi': case 'settings': case 'credits': case 'build': case 'enemy': sfx.ui(); openModal(act, d.at ? { at: d.at } : {}); return true;
    case 'cls': { const k = CLASSES[d.c]; if (k && (!k.need || atlas().bosses[k.need])) { profile.cls = d.c; sfx.take(1); go('title', { still: true }); } return true; }
    case 'startat': if (!+d.r || cpOpen(profile, +d.r)) { profile.startAt = +d.r; Prog.pickTrail(profile, null); sfx.take(1); go('title', { still: true }); } return true;
    case 'trailat': if (Prog.pickTrail(profile, d.s)) { sfx.take(2); go('title', { still: true }); } return true; // Szlak na następną wyprawę
    case 'endtrail': if (Prog.pickTrail(profile, Prog.trailOf(profile) === d.s ? null : d.s)) { sfx.take(2); go('end', { still: true }); } return true;
    case 'kragset': if (+d.n <= (profile.krag || 0)) { profile.kragSel = +d.n; sfx.take(1); go('title', { still: true }); } return true;
    case 'haptics': profile.haptics = d.v === '1'; setHaptics(profile.haptics); buzz(20); save(); again(); return true;
    case 'home': sfx.back(); go('title'); return true;
    case 'endback': sfx.back(); go('end', { still: true }); return true;
    case 'codex': case 'atlas': sfx.page(); go('codex', { tab: d.t }); return true;
    case 'tab': sfx.page(); go('codex', { tab: d.t, still: true, back: ui.querySelector('.top .ib')?.dataset.act }); ui.scrollTop = 0; return true;
    case 'warsztat': case 'zlecenia': sfx.page(); go(act); return true;
    case 'quests': if (run?.q) { sfx.ui(); openModal('quests'); } return true;
    case 'qlater': if (Prog.postpone(profile, d.id)) { sfx.pick(); go('zlecenia', { still: true }); toast('Odłożone na później'); } return true;
    case 'endcls': { const k = CLASSES[d.c]; if (k && (!k.need || atlas().bosses[k.need])) { profile.cls = profile.cls === d.c ? undefined : d.c; sfx.take(1); go('end', { still: true }); } return true; }
    case 'endkrag': if (+d.n >= 0 && +d.n <= (profile.krag || 0)) { profile.kragSel = +d.n; sfx.take(1); go('end', { still: true }); } return true;
    case 'metabuy': {
      const id = d.id, lv = (profile.meta ||= {})[id] || 0, cost = G.metaCost(id, lv); if (cost == null || shardsFree() < cost) return true;
      profile.meta[id] = lv + 1; profile.spent = (profile.spent || 0) + cost; sfx.take(2); buzz(20); tele.log('meta_buy', { id, lv: lv + 1, cost });
      go('warsztat', { still: true, back: ui.querySelector('.top .ib')?.dataset.act }); return true;
    }
    case 'importcode': {
      const data = readSaveCode((modal.querySelector('#importcode')?.value || '').trim());
      if (!data) { openModal('transfer', { code: saveCode(), msg: 'Ten kod jest niepoprawny albo niepełny.', ok: false }); return true; }
      openModal('confirmImport', { data, where: `${odl(data.p.shards)}, wypraw: ${data.p.runs || 0}${data.r ? ', rozpoczęta wyprawa' : ''}` }); return true;
    }
    case 'importyes': {
      const { data } = modalCtx; store.set(KEY_PROF, data.p); store.set(KEY_RUN, data.r || null);
      profile = { ...newProfile(), ...data.p }; run = null; applyProfile(); go('title'); toast(data.cut ? 'Postęp wczytany. Wyprawa z kodu jest z innej wersji gry' : 'Zapis wczytany', data.cut ? 4200 : undefined); return true;
    }
    // wyprawa
    case 'door': { const c = run.doors?.[+d.i]; if (!c) return true; sfx.take(c.type === 'elite' || c.type === 'boss' ? 2 : 1); if (G.chooseDoor(run, +d.i)) go(stageScreen()); return true; }
    case 'takecard': {
      const c = run.reward?.cards?.[+d.i]; if (!c || c.taken) return true;
      const boss = run.reward.kind === 'boss', got = G.takeCard(run, +d.i, d.drop); if (!got) return true;
      if (got === 'swap') { sfx.ui(); openModal('swap', { from: 'takecard', i: +d.i, id: c.id }); return true; } // 2.2: pas pełny
      if (tele.active()) tele.log('reward', { pick: { rune: `runa:${c.id}`, power: `moc:${c.id}`, evo: `ewolucja:${c.id}`, ryt: `ryt:${c.id}`, relic: `relikt:${c.id}` }[c.k] || 'element', ...(d.drop ? { drop: d.drop } : {}) });
      sfx.take(c.k === 'rune' ? RUNES[c.id].tier : c.k === 'piece' ? 1 : 3); buzz(20);
      if (boss) { go('reward', { still: true }); return true; }
      settle(null); if (d.drop) toast(`${RUNES[d.drop].name} → ${RUNES[c.id].name}`); return true;
    }
    case 'skip': sfx.ui(); G.takeReward(run, 'skip'); settle(null); return true;
    case 'bosscont': sfx.ui(); if (G.bossContinue(run, d.deep !== '0')) settle(null); return true;
    case 'pickgood': sfx.ui(); scrSel = scrSel === d.g ? null : d.g; go('shop', { shopSel: scrSel, still: true }); return true;
    default:
  }
  if (shop) switch (act) {
    case 'buyrune': case 'buypiece': case 'buypower': case 'buyheal': case 'buybelt': case 'buytrain': {
      const kind = act.slice(3), snap = kind === 'power' ? snapRun(run) : null, got = G.buy(run, kind, +d.i || 0, d.drop); if (!got) return true;
      if (got === 'swap') { const q = run.shop.runes[+d.i]; sfx.ui(); openModal('swap', { from: 'buyrune', i: +d.i, id: q.id, price: q.price }); return true; }
      if (kind === 'heal') sfx.heal(); else sfx.buy(); buzz(20); scrSel = null; // potwierdzenie stoi pod półkami: dymek u góry zasłaniał nazwę kramu i złoto
      settle(snap, { quiet: true, note: { rune: 'Runa kupiona. Nosisz ją od teraz.', piece: 'Element kupiony. Jest już w worku.', power: 'Moc kupiona. Czeka w walce pod planszą.', heal: 'Zupa zjedzona. Od razu lepiej.', belt: `Pas dłuższy. Nosisz teraz do ${G.beltSize(run)} run.`, train: `Poziom ${run.hero}. Ciosy ×${num(G.heroMult(run))}.` }[kind] }); return true;
    }
    case 'refresh': if (G.refreshShop(run)) { sfx.buy(); scrSel = null; go('shop', { still: true }); } return true;
    case 'shopsmith': sfx.ui(); openModal('work', { mode: 'smith', up: 'bomb' }); return true;
    case 'remove': sfx.ui(); openModal('work', { mode: 'remove' }); return true;
    default:
  }
  switch (act) {
    case 'leave': sfx.page(); scrSel = null; G.leaveShop(run); go(stageScreen()); return true;
    case 'restheal': { const h = G.restHeal(run); sfx.heal(); go(stageScreen()); if (h) toast(`+${h} życia`); return true; }
    case 'restsmith': sfx.ui(); openModal('work', { mode: 'smith', up: 'bomb' }); return true;
    case 'recolor': sfx.ui(); openModal('work', { mode: 'recolor' }); return true;
    case 'workup': sfx.ui(); again({ up: d.v, uid: null }); return true;
    case 'workcolor': sfx.ui(); again({ color: d.c }); return true;
    case 'workpick': sfx.pick(); again({ uid: +d.uid }); return true;
    case 'workok': return workOk();
    case 'eventopt': {
      const snap = snapRun(run), title = EVENTS[run.event.id].title, r = G.eventChoice(run, d.o); if (!r) return true;
      sfx.ui();
      if (r === 'pick') openModal('work', { mode: 'forge', title }); else if (r === 'color') openModal('evcolor', { opt: d.o, title }); else if (r === 'rune') openModal('evrune', { opt: d.o, title }); else settle(snap, { title });
      return true;
    }
    // wymiana runy przy pełnym pasie: okno (nagroda, kram) albo ekran (runa z wydarzenia)
    case 'swappick': sfx.pick(); if (modalKind === 'swap') again({ drop: d.v }); else { swapSel = d.v; go('swap', { still: true, drop: swapSel }); } return true;
    case 'swapok': {
      if (modalKind === 'swap') { const { from, i, drop } = modalCtx; if (!drop) return true; closeModal(); return handle20(from, { i, drop }); }
      if (run?.stage !== 'swap' || !swapSel) return true;
      const id = run.swap.id, drop = swapSel; if (!G.swapRune(run, drop)) return true;
      if (tele.active()) tele.log('reward', { pick: `runa:${id}`, drop });
      swapSel = null; sfx.take(RUNES[id].tier); buzz(20); settle(null); toast(`${RUNES[drop].name} → ${RUNES[id].name}`); return true;
    }
    case 'swapleave': if (G.swapRune(run)) { tele.log('swapleave'); swapSel = null; sfx.buy(); settle(null); toast(`+${FOUND_LEFT} złota`); } return true;
    case 'argpick': sfx.pick(); again({ [modalKind === 'evcolor' ? 'color' : 'rune']: d.v }); return true;
    case 'argok': { const { opt, title, color, rune } = modalCtx, snap = snapRun(run); if (G.eventChoice(run, opt, color || rune) === true) settle(snap, { title }); return true; }
    case 'copycode': { const code = saveCode(); copy(code).then((ok) => { if (!ok) modal.querySelector('#savecode')?.select(); toast(ok ? 'Kod skopiowany' : 'Zaznacz kod i skopiuj go ręcznie'); }); return true; }
    default: return false;
  }
}
let scrSel = null; // towar wybrany w kramie
let swapSel = null; // runa wybrana do oddania na ekranie wymiany
function workOk() {
  const { mode, uid, up, color } = modalCtx; if (!workResult(run, mode, modalCtx)) return true;
  const snap = snapRun(run), kind = mode === 'forge' ? run.event?.upgrade || run.reward?.upgrade : up;
  const done = mode === 'remove' ? G.removePiece(run, uid) : mode === 'recolor' ? G.restRecolor(run, uid, color) : mode === 'forge' ? G.forge(run, uid) : run.stage === 'shop' ? G.shopSmith(run, uid, up) : G.restForge(run, uid, up);
  if (!done) return true;
  if (tele.active()) tele.log('forge', { kind: kind || mode });
  sfx.take(2); buzz(20); scrSel = null; settle(null);
  const cost = snap.hp > run.hp ? `, −${snap.hp - run.hp} życia` : run.gold > snap.gold ? `, +${run.gold - snap.gold} złota` : '';
  toast(({ remove: 'Element wyrzucony', recolor: 'Element przefarbowany', smith: 'Element przekuty' }[mode] || { copy: 'Element skopiowany', scrap: 'Element rozłupany', mono: 'Element w jednym kolorze' }[kind] || 'Element przekuty') + cost);
  return true;
}
function handle(act, d) {
  initAudio();
  if (tele.active() && ['again', 'new', 'continue', 'home', 'daily', 'share', 'abandonYes', 'skip', 'leave', 'restheal', 'recolorto', 'buypiece', 'buyrune', 'pickremove', 'door', 'codex', 'krag'].includes(act)) {
    tele.log(act === 'door' ? 'door' : act, act === 'door' ? { type: run?.doors?.[+d.i]?.type } : {});
  }
  if (tele.active() && act === 'takerune') tele.log('reward', { pick: 'runa:' + run.reward?.runes?.[+d.i] });
  if (tele.active() && act === 'takepiece') tele.log('reward', { pick: 'element' });
  if (tele.active() && act === 'pickupgrade') tele.log('forge', { kind: run.event?.upgrade || run.reward?.upgrade || '?' });
  if (tele.active() && act === 'eventopt') tele.log('event', { ev: run.event?.id, opt: d.o });
  if (new20() && handle20(act, d)) return;
  switch (act) {
    case 'ptsetup': sfx.ui(); go('ptsetup'); break;
    case 'audio': sfx.ui(); openModal('audio'); break;
    case 'ptstart': { const code = ui.querySelector('[name=tester]')?.value?.trim(); const v = ui.querySelector('[name=variant]:checked')?.value || 'H'; startPlaytest(code, v); break; }
    case 'ptend': sfx.ui(); closeModal(); go('ptsurvey'); break;
    case 'ptsave': finishPlaytest(ui.querySelector('form')); break;
    case 'ptresults': sfx.ui(); go('ptresults'); break;
    case 'ptcopy': exportData(); break;
    case 'ptclear': openModal('confirmClear', { n: tele.sessions().length }); break;
    case 'ptclearyes': tele.clearAll(); go('ptresults'); break;
    case 'diary': sfx.ui(); go('diary'); break;
    case 'diaryon': diary.begin(ui.querySelector('[name=code]')?.value, VERSION); sfx.take(1); toast('Dziennik włączony'); go('diary'); break;
    case 'diarycopy': copy(diary.exportText()).then((ok) => { if (!ok) ui.querySelector('#diarytext')?.select(); toast(ok ? 'Dziennik skopiowany. Wklej go w wiadomość' : 'Zaznaczono dziennik. Skopiuj go ręcznie'); }); break;
    case 'diaryoff': openModal('confirmDiary'); break;
    case 'diaryoffyes': diary.remove(); toast('Dziennik wyłączony i skasowany'); go('diary'); break;
    case 'art': sfx.ui(); profile.art = +d.v; save(); applyFlags(); if (modalKind) openModal(modalKind, modalCtx); else go(screen); break;
    case 'vol': setVolume(d.k, +d.v); profile.vol = getVolumes(); save(); if (modalKind) openModal(modalKind, modalCtx); else go(screen); break;
    case 'new': sfx.ui(); startNew(); break;
    case 'shortcut': sfx.ui(); startShortcut(+(d.r || 2)); break;
    case 'starts': sfx.ui(); go('starts'); break;
    case 'zlecenia': sfx.ui(); go('zlecenia'); break;
    case 'cls': {
      const k = CLASSES[d.c]; if (!k || (k.need && !atlas().bosses[k.need])) break;
      profile.cls = d.c; store.set(KEY_PROF, profile); sfx.ui(); go('title'); break;
    }
    case 'warsztat': sfx.ui(); go('warsztat'); break;
    case 'metabuy': {
      const id = d.id, lv = (profile.meta ||= {})[id] || 0, cost = G.metaCost(id, lv);
      if (cost == null || shardsFree() < cost) break;
      profile.meta[id] = lv + 1; profile.spent = (profile.spent || 0) + cost; store.set(KEY_PROF, profile); sfx.win(); go('warsztat');
      if (tele.active()) tele.log('meta_buy', { id, lv: lv + 1, cost });
      break;
    }
    case 'daily': sfx.ui(); startDaily(); break;
    case 'share': sfx.ui(); share(); break;
    case 'krag': profile.kragSel = Math.max(0, Math.min(profile.krag, (profile.kragSel || 0) + +d.d)); sfx.ui(); go('title'); break;
    case 'again': sfx.ui(); if (run?.daily) startDaily(); else startNew(); break;
    case 'continue': run = readRun(); if (run) go(stageScreen()); else go('title'); break;
    // po awarii: ostatni dobry zapis albo menu
    case 'crashload': closeModal(); crash.stop = false; crash.again = performance.now(); run = readRun(); go(run ? stageScreen() : 'title'); break;
    case 'crashquit': closeModal(); crash.stop = false; run = null; settleSaved(); go('title'); break;
    case 'crashmenu': closeModal(); crash.stop = false; run = null; go('title'); break;
    case 'home': sfx.ui(); go('title'); break;
    case 'codex': sfx.ui(); go('codex'); break;
    case 'sound': profile.muted = !isMuted(); setMuted(profile.muted); sfx.ui(); tele.log('mute', { on: profile.muted });
      if (modalKind) openModal(modalKind, modalCtx); else go(screen); break;
    case 'door': sfx.ui(); if (G.chooseDoor(run, +d.i)) go(stageScreen()); break;
    case 'takecard': {
      const c = run.reward?.cards?.[+d.i];
      if (tele.active() && c) tele.log('reward', { pick: c.k === 'level' ? 'poziom:' + c.c : c.k === 'rune' ? 'runa:' + c.id : c.k === 'forge' ? 'kuźnia:' + c.up : c.k === 'power' ? 'moc:' + c.id : c.k === 'evo' ? 'ewolucja:' + c.id : c.k === 'relic' ? 'relikt:' + c.id : 'element' });
      const r = G.takeCard(run, +d.i);
      if (r === 'pick') { sfx.ui(); openModal('pickupgrade'); } else if (r) { c.k === 'rune' || c.k === 'power' || c.k === 'evo' ? sfx.win() : sfx.buy(); buzz(20); go(stageScreen()); }
      break;
    }
    case 'combos': sfx.ui(); openModal('combos'); break;
    case 'powers': sfx.ui(); openModal('powers'); break;
    case 'atlas': sfx.ui(); go('atlas'); break;
    case 'bosscont': sfx.ui(); if (G.bossContinue(run, d.deep !== '0')) { if (run.stage === 'won') endRun(); else go(stageScreen()); } break;
    case 'ver': // 2.1 → 2.0 → 1.x → 0.9 → 0.8.2 → 2.1. Zapisany bieg zachowuje swoją wersję.
      sfx.ui(); profile.ver = d.v || { H: 'G', G: 'F', F: 'E', E: 'D', D: 'C', C: 'B', B: 'H' }[verNow()]; applyVersion(); save(); go('title'); break;
    case 'takepiece': sfx.buy(); G.takeReward(run, 'piece', +d.i); go(stageScreen()); break;
    case 'takerune': sfx.win(); G.takeReward(run, 'rune', +d.i); go(stageScreen()); break;
    case 'forge': sfx.ui(); openModal('pickupgrade'); break;
    case 'pickupgrade': if (G.forge(run, +d.uid)) { sfx.buy(); buzz(20); go(stageScreen()); } break;
    case 'eventopt': { const pw0 = run.powers ? run.powers.map((p) => p.id + p.lv).join() : '', evId = run.event?.id; const r = G.eventChoice(run, d.o);
      if (r && evId === 'runolamacz' && d.o === 'a') { const np = run.powers.find((p) => !pw0.includes(p.id + p.lv)); toast(np ? `Jego moc jest twoja: ${np.lv > 1 ? POWERS[np.id].evo : POWERS[np.id].name}` : 'Jego hart ducha: +4 maks. życia'); } if (r === 'pick') { sfx.ui(); openModal('pickupgrade'); } else if (r) { sfx.buy(); go(stageScreen()); } break; }
    case 'skip': sfx.ui(); G.takeReward(run, 'skip'); if (run.stage === 'won') endRun(); else go(stageScreen()); break;
    case 'buypiece': if (G.buy(run, 'piece', +d.i)) { sfx.buy(); go('shop'); } break;
    case 'buyrune': if (G.buy(run, 'rune', +d.i)) { sfx.buy(); go('shop'); } break;
    case 'remove': sfx.ui(); openModal('pickremove'); break;
    case 'pickremove': if (G.removePiece(run, +d.uid)) { sfx.buy(); go('shop'); } break;
    case 'leave': sfx.ui(); G.leaveShop(run); go(stageScreen()); break;
    case 'restheal': sfx.heal(); G.restHeal(run); go(stageScreen()); break;
    case 'recolor': sfx.ui(); openModal('pickrecolor'); break;
    case 'pickrecolor': sfx.ui(); openModal('pickrecolor', { pickedUid: +d.uid }); break;
    case 'recolorto': if (modalCtx.pickedUid && G.restRecolor(run, modalCtx.pickedUid, d.c)) { sfx.buy(); go(stageScreen()); } break;
    case 'bag': sfx.ui(); openModal('bag'); break;
    case 'runeinfo': sfx.ui(); openModal('runeinfo', { id: d.id }); break;
    case 'pause': sfx.ui(); openModal('pause'); break;
    case 'howto': openModal('howto'); break;
    case 'transfer': sfx.ui(); save(); openModal('transfer', { code: saveCode() }); break;
    case 'copycode': {
      const code = saveCode(), ta = modal.querySelector('#savecode');
      const done = () => openModal('transfer', { code, msg: 'Skopiowano kod.', ok: true });
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(code).then(done, () => { ta?.select(); openModal('transfer', { code, msg: 'Zaznacz kod i skopiuj go ręcznie.', ok: true }); });
      else { ta?.select(); try { document.execCommand('copy'); done(); } catch { /* ręcznie */ } }
      break;
    }
    case 'importcode': {
      const raw = (modal.querySelector('#importcode')?.value || '').trim();
      const data = readSaveCode(raw);
      if (!data) { openModal('transfer', { code: saveCode(), msg: 'Ten kod jest niepoprawny albo niepełny.', ok: false }); break; }
      store.set(KEY_PROF, data.p); store.set(KEY_RUN, data.r || null);
      profile = { ...newProfile(), ...data.p }; Prog.ensure(profile); run = null;
      closeModal(); go('title'); toast(data.cut ? 'Postęp wczytany. Wyprawa z kodu jest z innej wersji gry.' : 'Zapis wczytany.');
      break;
    }
    case 'close': sfx.ui(); dismiss(); break;
    case 'abandon': openModal('confirmAbandon'); break;
    case 'abandonYes': run.stage = 'lost'; endRun(true); break;
    default: break;
  }
}

for (const t of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, initAudio, { capture: true, passive: true });

// Seria szybkich stuknięć (przyspieszanie animacji) nie może wybrać niczego na ekranie, który pojawił się w jej trakcie.
let tapFrom = 0, tapLast = -1e9;
addEventListener('pointerdown', () => { const t = performance.now(); if (t - tapLast > 380) tapFrom = t; tapLast = t; }, true);
const stray = (e, at, min) => { const t = performance.now(); return e.detail !== 0 && (t - at < min || (new20() && tapFrom < at && t - at < 1600)); }; // detail 0 = klawiatura; seria kończy się po 380 ms przerwy, więc świadome dotknięcie zawsze działa (B-145)

function onClick(e) {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  e.preventDefault();
  if (new20() && !b.closest('#modal') && (stray(e, screenAt, 280) || (e.detail !== 0 && wipe.blocking()))) return;
  try { handle(b.dataset.act, b.dataset); } catch (err) { trouble(err, true); }
}
ui.addEventListener('click', onClick);
modal.addEventListener('click', (e) => {
  // Dotyk otwiera okno na „pointerup”, a przeglądarka dosyła potem „click” w to samo miejsce: nie zamykaj go nim.
  if (stray(e, modalAt, 350)) return;
  if (e.target === modal) { dismiss(); return; }
  onClick(e);
});

// ---------- dotyk / mysz na canvasie ----------
let activePointer = null;
function pos(e) { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
canvas.addEventListener('pointerdown', (e) => {
  if (screen !== 'fight' || modalKind || activePointer !== null) return;
  activePointer = e.pointerId;
  try { canvas.setPointerCapture(e.pointerId); } catch { /* starsze przeglądarki */ }
  fight.down(...pos(e), e.pointerType);
  e.preventDefault();
});
canvas.addEventListener('pointermove', (e) => { if (e.pointerId === activePointer || (activePointer === null && e.pointerType === 'mouse' && screen === 'fight' && !modalKind)) fight.move(...pos(e)); });
const release = (e) => {
  if (e.pointerId !== activePointer) return;
  activePointer = null;
  if (e.type === 'pointercancel') fight.cancelDrag(); else fight.up(...pos(e));
};
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
// Safari na iPhonie cofa stronę, gdy palec rusza od samej krawędzi, a pierwsza tacka leży tuż przy niej. Od iOS 13.4 blokuje to preventDefault (pqina.nl/blog/blocking-navigation-gestures-on-ios-13-4).
canvas.addEventListener('touchstart', (e) => { const x = e.changedTouches[0]?.clientX ?? 99; if (e.cancelable && screen === 'fight' && (x < 26 || x > innerWidth - 26)) e.preventDefault(); }, { passive: false });

document.addEventListener('visibilitychange', () => {
  tele.log(document.hidden ? 'hidden' : 'visible'); log7(document.hidden ? 'hidden' : 'visible');
  if (!document.hidden) markAct();
  if (document.hidden) { fight.cancelDrag(); activePointer = null; if (screen === 'fight') fight.flush(); save(); }
});
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (modalKind) dismiss(); else if (screen === 'fight' || (run?.v20 && ['map', 'reward', 'shop', 'rest', 'event', 'swap'].includes(screen))) openModal('pause'); }
});

// ---------- rozmiar i pętla ----------
function resize() {
  const r = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
  scene16.resize(r.width, r.height, dpr); scene20.resize(r.width, r.height, dpr);
}
new ResizeObserver(resize).observe(canvas);

// Tło poza walką: powoli spadające runy.
const drops = [...Array(18)].map(() => ({ x: Math.random(), y: Math.random(), v: 0.02 + Math.random() * 0.04, c: 'rbgyx'[Math.floor(Math.random() * 5)], s: 0.5 + Math.random() }));
function drawAmbient(dt) {
  const ctx = canvas.getContext('2d');
  const dpr = canvas.width / Math.max(1, canvas.clientWidth);
  const W = canvas.clientWidth, H = canvas.clientHeight;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = PAL.bg; ctx.fillRect(0, 0, W, H);
  const a3 = document.body.classList.contains('art3');
  for (const d of drops) {
    if (a3) { d.y += d.v * dt * 0.5; if (d.y > 1.1) { d.y = -0.1; d.x = Math.random(); } ctx.fillStyle = 'rgba(232,214,180,.16)'; ctx.fillRect(d.x * W, d.y * H, 2, 2); continue; } // 7.0: pył zamiast run za tekstem
    d.y += d.v * dt; if (d.y > 1.1) { d.y = -0.1; d.x = Math.random(); }
    const s = 22 * d.s;
    drawCell(ctx, d.x * W - s / 2, d.y * H, s, { c: d.c }, 1, 0.16);
  }
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); // najpierw zamówienie następnej klatki: wyjątek poniżej nie może zatrzymać pętli
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  try {
    if (crash.stop) { /* okno awarii: na ekranie zostaje ostatnia dobra klatka */ }
    else if (screen === 'fight' && run?.fight) { if (!wipe.covering()) fight.update(dt); fight.draw(); }
    else if (new20()) drawWall(canvas.getContext('2d'), canvas.clientWidth, canvas.clientHeight, canvas.width / Math.max(1, canvas.clientWidth), dt);
    else drawAmbient(dt);
    wipe.tick(dt); tickScenes(now);
    setMusicMood(moodNow(), run?.fight?.enemy?.phase === 2);
  } catch (e) { trouble(e); }
}

// ---------- start ----------
// Ustawienia z profilu: wersja zasad, dźwięk, wibracje. Każda duża wersja raz przełącza wszystkich na siebie; wybór starszej potem zostaje.
function applyProfile(pt = false) {
  if ((profile.verV || 0) < 20) { delete profile.ver; for (const b of Object.keys(profile.atlas?.bosses || {})) (profile.met ||= {})[b] = 1; }
  if ((profile.verV || 0) < 21 && profile.ver === 'E') delete profile.ver; // 2.1 to poprawione 2.0, a 2.2 to poprawione 2.1: kto grał na najnowszej, gra dalej na najnowszej
  if ((profile.verV || 0) < 22 && profile.ver === 'F') delete profile.ver;
  if ((profile.verV || 0) < 23) { if (profile.ver === 'G') delete profile.ver; profile.verV = 23; } // 2.3 to poprawione 2.2
  Prog.ensure(profile); // przepisuje odblokowane runy na zasady 2.1, zanim cokolwiek zmieni liczbę odłamków
  if (pt) applyFlags(); else applyVersion();
  setMuted(!!profile.muted); setHaptics(profile.haptics !== false);
  if (profile.vol) { setVolume('music', profile.vol.music); setVolume('sfx', profile.vol.sfx); }
}
const FULL_TITLE = new URLSearchParams(location.search).has('title'); // pełne menu także u nowej osoby (testy, zrzuty)
function start(hot) {
  const pt = store.get(KEY_PT);
  const ptOn = !!(pt?.id && tele.resume(pt.id));
  if (ptOn) { setNamespace('.pt'); setFlags(VARIANTS[pt.variant] || VARIANTS.C); }
  else if (pt) localStorage.removeItem(KEY_PT);
  diary.load();
  profile = { ...profile, ...cleanProfile(store.get(KEY_PROF)) };
  applyProfile(ptOn);
  const saved = runOk(hot?.run) ? hot.run : null, broken = parkBroken();
  const fresh = !store.get(KEY_PROF) && !store.get(KEY_RUN);
  if (saved) { run = saved; go(stageScreen()); }
  // Pierwsze uruchomienie: sama okładka z przyciskiem „Graj” (ui20.js), potem od razu walka. Stare wersje zasad zaczynają bez okładki.
  else if (fresh && !new20() && !FULL_TITLE) startNew();
  else go('title');
  if (broken) { if (screen !== 'title') go('title'); openModal('badsave', broken); }
  if (!ptOn && screen === 'title' && diary.summary()?.today === 7) toast('Minął tydzień. Dziennik powrotów czeka w Opcjach', 4200);
  if (new URLSearchParams(location.search).has('test')) window.__runomur = { G, get run() { return run; }, get fight() { return fight; }, get profile() { return profile; }, go, handle, endRun, openModal, setRun(r) { run = r; go(stageScreen()); } };
  resize();
  requestAnimationFrame(frame);
}
window.claude?.hot?.snapshot?.(() => ({ run: run && run.stage !== 'won' && run.stage !== 'lost' && screen !== 'title' ? run : null }));
// Canvas nie czeka na kroje pisma sam z siebie: ładujemy je przed pierwszą klatką, ale najwyżej 1,5 s.
const PL = 'ąćęłńóśźż ĄŁŻ Aa0×−';
const fontsReady = document.fonts?.load ? Promise.all(['800 20px Texturina', '900 20px Texturina', '600 16px "Baloo 2"', '700 16px "Baloo 2"', '800 16px "Baloo 2"'].map((f) => document.fonts.load(f, PL))) : Promise.resolve();
Promise.race([fontsReady, new Promise((ok) => setTimeout(ok, 1500))]).catch(() => {}).then(() => {
  if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data ?? {});
});
