// Postęp między biegami: co jest odblokowane, nad czym gracz pracuje i co dostaje po biegu.
// Jedno miejsce dla gry (main.js) i dla symulacji kariery (tools/career20.mjs). Czysta logika: bez ekranu, zegara i zapisu na dysk.
import * as G from './core.js';
import { RUNES, UNLOCKS, QUESTS, QUESTS21, QTRACKS, RUNE_STEPS21 as STEPS, SZLAKI, TRAILS, TRAIL_STEPS } from './data.js';

// Runy do odblokowania, po kolei.
export const EXTRA = Object.keys(RUNES).filter((id) => !RUNES[id].atlas && RUNES[id].unlock > 0).sort((a, b) => RUNES[a].unlock - RUNES[b].unlock);
const BY = Object.fromEntries(QUESTS21.map((q) => [q.id, q]));

// Stan 2.1 w profilu. Pierwsze uruchomienie przepisuje runy, które gracz miał według progów z 2.0: nikomu nic nie znika.
// open = odblokowane runy, debut = nowości, które następny bieg ma pokazać, later = zlecenia odłożone przez gracza, ev = widziane wydarzenia, tips = rady już pokazane po przegranej.
export function ensure(p) {
  if (p.p21) return p.p21;
  p.p21 = { open: EXTRA.filter((id) => RUNES[id].unlock <= (p.shards || 0)), debut: [], later: {}, ev: {}, tips: {} };
  // Cele, które stary zapis już udowadnia (rekord piętra, pokonani strażnicy, komnata), są od razu wykonane i zapłacone.
  // Bez tego ktoś, kto pokonał dwóch strażników, dostawał w menu „Dojdź do 4. piętra” (B-149).
  const past = { ...IDLE, floor: (p.best || 1) - 1 };
  if (p.runs > 0) for (const q of QUESTS21) if (!p.quests?.[q.id] && (!q.need || q.need(p)) && q.v(past, p) >= q.n) { (p.quests ||= {})[q.id] = true; p.shards += q.shards; }
  return p.p21;
}

// ---------- runy ----------
// Do 2.0 jeden dobry bieg odblokowywał prawie wszystko naraz (23 z 25 run po pierwszym biegu, docs/AUDIT_8.md).
// W 2.1 bieg odblokowuje najwyżej jedną runę, a nadwyżka odłamków zostaje i czeka na następny.
export function nextRune(p) {
  const { open } = ensure(p), i = EXTRA.findIndex((id) => !open.includes(id)); if (i < 0) return null;
  const id = EXTRA[i], from = STEPS[i - 1] || 0, to = STEPS[i], need = Math.max(0, to - p.shards);
  return { id, need, ready: !need, part: Math.max(0, Math.min(1, (p.shards - from) / (to - from))) };
}
// ---------- Szlaki (2.3) ----------
// Wyprawy z jedną zmienioną zasadą. Otwierają się po ostatniej runie z kolejki, tym samym rytmem: najwyżej jedna nowa rzecz po wyprawie.
// open = otwarte, medal = najwyższy Krąg wygrany na szlaku (+1, żeby Krąg 0 też był medalem), sel = wybrany na następną wyprawę.
export const trails = (p) => (p.szlaki ||= { open: [], medal: {} });
export function nextTrail(p) {
  if (nextRune(p)) return null;
  const { open } = trails(p), i = TRAILS.findIndex((id) => !open.includes(id)); if (i < 0) return null;
  const from = TRAIL_STEPS[i - 1] || STEPS.at(-1), to = TRAIL_STEPS[i], need = Math.max(0, to - p.shards);
  return { id: TRAILS[i], need, ready: !need, part: Math.max(0, Math.min(1, (p.shards - from) / (to - from))) };
}
export const trailOf = (p) => { const s = p.szlaki; return s?.sel && s.open.includes(s.sel) ? s.sel : null; };
// Szlak zawsze rusza od pierwszego piętra, więc wybór szlaku kasuje wybrany start i odwrotnie.
export function pickTrail(p, id) {
  const s = trails(p); if (id && !s.open.includes(id)) return false;
  if (id) { s.sel = id; p.startAt = 0; } else delete s.sel;
  return true;
}
// Wyzwanie dnia: co drugi dzień wszyscy idą tym samym szlakiem (z daty, bez zegara gry). Także ci, którzy go jeszcze nie otworzyli.
export function dailyTrail(key) {
  const day = Math.round(Date.parse(`${key}T00:00:00Z`) / 86400000); if (!Number.isFinite(day)) return null;
  return day % 2 ? TRAILS[((day - 1) / 2) % TRAILS.length] : null;
}
// Co nowy bieg dostaje z profilu. Wyzwanie dnia gra na wspólnej puli startowej, więc niczego stąd nie bierze.
export const runGear = (p) => ({ open: ensure(p).open.slice(), debut: ensure(p).debut.slice(), q: activeQuests(p).map((q) => q.id) });

// ---------- zlecenia ----------
// Po jednym otwartym na ścieżkę: pierwsze niewykonane, które da się już zrobić; odłożone wędrują na koniec.
export function activeQuests(p) {
  const done = p.quests || {}, { later } = ensure(p);
  return Object.keys(QTRACKS).map((t) => trackLeft(p, t).filter((q) => !done[q.id]).sort((a, b) => (later[a.id] || 0) - (later[b.id] || 0))[0]).filter(Boolean);
}
const trackLeft = (p, t) => QUESTS21.filter((q) => q.track === t && !p.quests?.[q.id] && (!q.need || q.need(p)));
export const canPostpone = (p, id) => !!BY[id] && trackLeft(p, BY[id].track).length > 1;
export function postpone(p, id) {
  if (!canPostpone(p, id)) return false;
  const { later } = ensure(p); later[id] = 1 + Math.max(0, ...Object.values(later)); return true;
}
const IDLE = { stats: {}, runes: [], powers: [], elites: [], floor: 0 }; // stan „przed biegiem”: liczą się tylko cele zbierane przez wszystkie wyprawy
export function questState(p, run = null) {
  const list = run?.q ? run.q.map((id) => BY[id]).filter(Boolean) : activeQuests(p);
  return list.map((q) => { const v = Math.min(q.n, q.v(run || IDLE, p)); return { q, v, done: !!p.quests?.[q.id] || v >= q.n }; });
}
export const questsDone = (p) => QUESTS21.filter((q) => p.quests?.[q.id]).length;

// ---------- w trakcie biegu ----------
// Pierwsze zwycięstwo nad strażnikiem zapisuje odblokowanie od razu, nawet gdy gracz potem przegra.
export function bossDown(p, run, b) {
  const a = (p.atlas ||= { bosses: {}, regions: {}, unlocks: [], powers: {}, relics: {} }), first = !a.bosses[b], u = UNLOCKS[b];
  a.bosses[b] = (a.bosses[b] || 0) + 1;
  if (!first) return false;
  (run.firstKills ||= []).push(b);
  if (u && !a.unlocks.includes(u.id)) { a.unlocks.push(u.id); if (run.v21 && u.kind !== 'start') ensure(p).debut.push(u.id); }
  return true;
}

// ---------- rozliczenie biegu ----------
// 2.3: pewna wygrana. Życie w walkach ani razu nie spadło poniżej jednej trzeciej i nie było powtórki, więc następny Krąg też byłby za łatwy.
export const SURE = 1 / 3;
export const sure = (run) => !!run.v23 && !run.retried && (run.low ?? 1) >= SURE;
export function settle(p, run) {
  const s = ensure(p), v20 = !!run.v20, v21 = !!run.v21, before = v21 ? [] : G.unlockedRunes(p.shards, v20), far = p.runs > 0 && run.floor + 1 > (p.best || 0);
  const quests = [], also = [], gained = G.runShards(run);
  p.shards += gained; p.runs++;
  if (run.v10) {
    const got = (p.quests ||= {});
    const fresh = v21 ? questState(p, run).filter((x) => x.done && !got[x.q.id]).map((x) => x.q) : QUESTS.filter((q) => !got[q.id] && q.done(run, p));
    const pass = (q) => { got[q.id] = true; p.shards += q.shards; quests.push(q); };
    fresh.forEach(pass);
    // Dalszy ciąg tej samej ścieżki, który ta wyprawa też już spełniła, zalicza się od razu: następny cel ma być przed graczem, a nie za nim.
    if (v21) for (const { track } of fresh) for (let q; (q = activeQuests(p).find((z) => z.track === track)) && q.v(run, p) >= q.n;) { pass(q); also.push(q); }
  }
  const won = G.runWon(run) && !run.shortcut; // Wyprawa wygrana po Szronowcu liczy się, nawet gdy bieg skończył się głębiej
  if (G.runWon(run)) p.wins++; // z punktu kontrolnego też (bez awansu Kręgu)
  if (G.runCrown(run)) p.crowns = (p.crowns || 0) + 1;
  const score = G.runScore(run), record = p.runs > 1 && score > (p.bestScore || 0);
  p.bestScore = Math.max(p.bestScore || 0, score);
  let newKrag = 0, leap = 0, daily = null;
  if (won && !run.daily && (run.krag || 0) === p.krag && p.krag < G.MAX_KRAG) {
    leap = Math.min(G.MAX_KRAG - p.krag, sure(run) ? 2 : 1); p.krag += leap; p.kragSel = p.krag; newKrag = p.krag;
  }
  let medal = null;
  if (won && run.szlak && !run.daily) { // medal szlaku: najwyższy Krąg, na którym go przeszedłeś; potem menu wraca do zwykłej wyprawy
    const s = trails(p), was = s.medal[run.szlak] || 0, now = (run.krag || 0) + 1;
    s.medal[run.szlak] = Math.max(was, now); medal = { id: run.szlak, krag: now - 1, first: !was, up: now > was }; if (s.sel === run.szlak) delete s.sel;
  }
  if (run.daily) {
    const d = p.daily && p.daily.date === run.daily ? p.daily : { date: run.daily, best: 0, tries: 0 };
    d.tries++; const dayRecord = score > d.best; d.best = Math.max(d.best, score);
    p.daily = d; daily = { ...d, dayRecord };
  }
  p.best = Math.max(p.best || 0, run.floor + 1);
  const info = { gained, quests, also, record, score, newKrag, leap, medal, daily, far, firstKills: (run.firstKills || []).filter((b) => UNLOCKS[b]).map((b) => ({ ...UNLOCKS[b], boss: b })) };
  if (!v21) {
    // Zasady sprzed 2.1: wszystkie runy z przekroczonych progów naraz. Trafiają też na listę 2.1, bo ten bieg grał o nie na starych warunkach.
    const after = G.unlockedRunes(p.shards, v20), pool = Object.keys(RUNES).filter((id) => !RUNES[id].atlas && (v20 || !RUNES[id].v20));
    const nextId = pool.filter((id) => RUNES[id].unlock > p.shards).sort((a, b) => RUNES[a].unlock - RUNES[b].unlock)[0], prev = Math.max(0, ...pool.map((id) => RUNES[id].unlock).filter((u) => u <= p.shards));
    s.open.push(...after.filter((id) => RUNES[id].unlock > 0 && !s.open.includes(id)));
    return { ...info, unlocked: after.filter((id) => !before.includes(id)), nextId, nextUnlock: nextId ? RUNES[nextId].unlock - p.shards : 0, progress: nextId ? (p.shards - prev) / Math.max(1, RUNES[nextId].unlock - prev) : 1 };
  }
  if (!run.daily) s.debut = s.debut.filter((id) => !run.fresh?.includes(id)); // pokazane nowości schodzą z listy, reszta czeka na następny bieg
  for (const e of run.seenEvents || []) s.ev[e] = 1;
  for (const k of run.spl || []) (p.sploty ||= {})[k] ||= 1;
  const r = nextRune(p), unlocked = r?.ready && G.floorsDone(run) > 0 ? [r.id] : [];
  s.open.push(...unlocked); s.debut.push(...unlocked);
  // Kolejka run pusta: tym samym rytmem otwierają się szlaki. Ostatnia runa i pierwszy szlak nigdy nie przychodzą razem.
  const t = run.v23 && !unlocked.length && G.floorsDone(run) > 0 ? nextTrail(p) : null, trail = t?.ready ? t.id : null; if (trail) trails(p).open.push(trail);
  const nx = nextRune(p);
  return { ...info, unlocked, trail, nextTrail: run.v23 ? nextTrail(p) : null, next: nx, nextId: nx?.id, nextUnlock: nx?.need || 0, progress: nx?.part ?? 1, state: (run.q || []).map((id) => BY[id]).filter(Boolean).map((q) => ({ q, v: Math.min(q.n, q.v(run, p)), done: !!p.quests[q.id] })), fresh: activeQuests(p).filter((q) => !run.q?.includes(q.id)) };
}
