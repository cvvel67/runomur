// Dziennik testu grywalności. Działa wyłącznie w trybie testu (włącza go prowadzący).
// Zapisuje tylko zdarzenia gry, czasy i rozmiar ekranu. Bez imion, adresów, identyfikatorów
// urządzenia i bez treści spoza gry. Dane zostają w tym urządzeniu, dopóki prowadzący ich nie wyeksportuje.
const KEY = 'runomur.tele.v1';
const MAX_EVENTS = 6000;

let session = null;
let t0 = 0;

function load() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } }
function persist(all) { try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* pełna pamięć: zostaje w RAM */ } }

export function sessions() { return load(); }
export function clearAll() { persist([]); session = null; }
export function active() { return session; }

export function begin({ tester, variant, flags }) {
  const all = load();
  session = {
    id: Math.random().toString(36).slice(2, 10),
    tester: String(tester || '').slice(0, 12), variant, flags,
    started: new Date().toISOString(),
    screen: { w: innerWidth, h: innerHeight, dpr: devicePixelRatio || 1, touch: 'ontouchstart' in window },
    events: [], survey: null, notes: '', quit: null, ended: null,
  };
  t0 = Date.now();
  all.push(session); persist(all);
  log('session_start');
  return session;
}

// Wznowienie po przeładowaniu strony: dopisujemy do ostatniej otwartej sesji.
export function resume(id) {
  const all = load();
  session = all.find((s) => s.id === id && !s.ended) || null;
  if (session) { t0 = Date.parse(session.started); log('session_resume'); }
  return session;
}

let pending = 0;
export function log(type, data = {}) {
  if (!session) return;
  if (session.events.length >= MAX_EVENTS) return;
  session.events.push({ t: Date.now() - t0, e: type, ...data });
  // Zapis zbiorczy: nie częściej niż co 2 s, ale zawsze przy końcu walki i biegu.
  if (['fight_end', 'run_end', 'session_end', 'hidden', 'survey'].includes(type)) flush();
  else if (!pending) pending = setTimeout(flush, 2000);
}
export function flush() {
  clearTimeout(pending); pending = 0;
  if (!session) return;
  const all = load();
  const i = all.findIndex((s) => s.id === session.id);
  if (i >= 0) all[i] = session; else all.push(session);
  persist(all);
}

export function end({ survey = null, sv = 1, checks = null, notes = '', quit = null } = {}) {
  if (!session) return null;
  session.survey = survey; session.sv = sv; session.checks = checks; session.notes = String(notes).slice(0, 4000); session.quit = quit;
  log('session_end');
  session.ended = new Date().toISOString();
  flush();
  const s = session; session = null;
  return s;
}

// Podsumowanie sesji z samych zdarzeń: to, co gracz robił, nie to, co deklaruje.
export function summarize(s) {
  const ev = s.events || [];
  const by = (e) => ev.filter((x) => x.e === e);
  const moves = by('move');
  const think = moves.map((m) => m.think).filter((x) => x != null).sort((a, b) => a - b);
  const med = (a) => (a.length ? a[Math.floor(a.length / 2)] : null);
  const runs = by('run_end');
  const fights = by('fight_end');
  const last = ev.length ? ev[ev.length - 1].t : 0;
  // Pierwsze razy: sekundy od startu pierwszej wyprawy. Od nich zależy, czy ktoś rozumie grę, zanim się znudzi.
  const t0 = by('run_start')[0]?.t ?? 0, first = (e, ok = () => true) => { const x = ev.find((q) => q.e === e && ok(q)); return x ? Math.round((x.t - t0) / 1000) : null; };
  // Pełna Burza czeka na gracza (2.1): ile razy się naładowała, ile razy ktoś ją odpalił i jak długo czekała.
  const waits = []; let ready = null; for (const x of ev) { if (x.e === 'stormReady') ready = x.t; else if (x.e === 'storm' && ready !== null) { waits.push((x.t - ready) / 1000); ready = null; } else if (x.e === 'fight_end') ready = null; }
  // Kolejna wyprawa z własnej woli: ile sekund minęło od końca poprzedniej.
  const next = []; ev.forEach((x, i) => { if (x.e === 'run_end') { const y = ev.slice(i + 1).find((q) => q.e === 'run_start'); if (y) next.push(Math.round((y.t - x.t) / 1000)); } });
  const count = (a) => a.reduce((o, k) => (k ? { ...o, [k]: (o[k] || 0) + 1 } : o), {}), cards = by('lesson');
  const place = [...ev].reverse().find((x) => (x.e === 'screen' && !/^pt/.test(x.s)) || x.e === 'fight_start');
  return {
    tester: s.tester, variant: s.variant,
    minutes: +(last / 60000).toFixed(1),
    runsStarted: by('run_start').length, runsEnded: runs.length,
    wins: runs.filter((r) => r.result === 'won').length,
    fights: fights.length, fightsWon: fights.filter((f) => f.result === 'won').length,
    moves: moves.length,
    thinkMedianS: think.length ? +(med(think) / 1000).toFixed(1) : null,
    longPauses: think.filter((x) => x > 20000).length,
    clearsPct: moves.length ? Math.round(100 * moves.filter((m) => m.lines > 0).length / moves.length) : 0,
    storms: by('storm').length || moves.filter((m) => m.storm).length, // od 2.1 Burza to osobna akcja gracza
    stucks: by('stuck').length, collapses: by('collapse').length, rerolls: by('reroll').length,
    misdrops: by('misdrop').length, rotations: by('rotate').length,
    dmgTaken: fights.reduce((a, f) => a + (f.hpLost > 0 ? f.hpLost : 0), 0),
    deaths: runs.filter((r) => r.result === 'lost').map((r) => `p${r.floor} ${r.enemy || ''}`.trim()),
    bossFights: fights.filter((f) => f.boss).map((f) => ({ result: f.result, moves: f.moves, hpLost: f.hpLost, storms: f.storms })),
    again: by('again').length, howto: by('howto').length,
    first: { move: first('move'), line: first('move', (x) => x.lines > 0), power: first('power'), storm: first('storm') },
    powers: by('power').length, powersBy: count(by('power').map((p) => p.id)),
    stormReady: by('stormReady').length, stormWaitS: waits.length ? Math.round(med(waits.sort((a, b) => a - b))) : null,
    lessons: cards.length, lessonsRead: cards.filter((c) => c.s >= 1.5).length, // karta zamknięta szybciej nie mogła zostać przeczytana
    maxFloor: Math.max(0, ...by('fight_start').map((f) => f.floor), ...runs.map((r) => r.floor || 0)),
    runMin: runs.filter((r) => r.ms).map((r) => ({ min: +(r.ms / 60000).toFixed(1), floor: r.floor || 0, won: r.result === 'won' })), // prawdziwa długość wyprawy
    swaps: by('reward').filter((r) => r.drop).length, swapLeft: by('swapleave').length, // 2.2: wymiana run i runy zostawione za złoto
    nextRunS: next, place: place ? (place.e === 'screen' ? place.s : `walka, piętro ${place.floor}`) : null,
    picks: [...by('reward').map((r) => r.pick), ...by('forge').map((f) => 'kuźnia:' + f.kind)],
    quit: s.quit, survey: !!s.survey,
  };
}
