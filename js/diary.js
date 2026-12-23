// Dziennik powrotów: w które dni i jak długo ktoś gra. Do testu „tydzień w domu” (docs/RETENCJA.md).
// Działa dopiero po włączeniu przez gracza. Niczego nie wysyła: zostaje w tej przeglądarce, a gracz sam go kopiuje albo kasuje.
// Zapisuje dzień i pełną godzinę, minuty gry, liczbę ruchów, walk i wypraw oraz wynik każdej wyprawy. Bez imion i bez identyfikatora urządzenia.
const KEY = 'runomur.diary.v1';
const GAP = 30 * 60e3; // dłuższa przerwa zaczyna nową sesję
const IDLE = 2 * 60e3; // dłuższy bezruch nie liczy się do czasu gry
const MAX = { s: 400, r: 200 };
let d = null, saved = 0, at = '';

const two = (n) => String(n).padStart(2, '0');
export const dayOf = (t = Date.now()) => { const x = new Date(t); return `${x.getFullYear()}-${two(x.getMonth() + 1)}-${two(x.getDate())}`; };
// Różnica w dniach kalendarzowych (południe, żeby zmiana czasu niczego nie przesunęła).
export const dayDiff = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);

function write(now = Date.now()) { saved = now; try { if (d) localStorage.setItem(KEY, JSON.stringify(d)); else localStorage.removeItem(KEY); } catch { /* pełna albo zablokowana pamięć */ } }
export function load() { try { const x = JSON.parse(localStorage.getItem(KEY)); d = x && x.v === 1 && Array.isArray(x.s) && Array.isArray(x.r) ? x : null; } catch { d = null; } return d; }
export const active = () => d;
export function begin(code, ver, now = Date.now()) { d = { v: 1, code: String(code || '').trim().slice(0, 12) || 'bez kodu', ver, start: dayOf(now), last: 0, s: [], r: [] }; write(now); return d; }
export function remove() { d = null; write(); }
export function flush() { if (d) write(); }

const zero = (now) => ({ day: dayOf(now), hour: new Date(now).getHours(), sec: 0, moves: 0, fights: 0, runs: 0, again: 0, ended: 0, won: 0, boss: 0, bossWon: 0, powers: 0, storms: 0, place: '' });
const COUNT = { move: 'moves', fight: 'fights', power: 'powers', storm: 'storms', bossWon: 'bossWon' };
export function note(type, x = {}, now = Date.now()) {
  if (x.place) at = x.place;
  if (!d) return;
  let s = d.s[d.s.length - 1];
  if (!s || now - d.last > GAP || now < d.last) { // cofnięty zegar też zaczyna nową sesję, zamiast odejmować czas
    if (['hidden', 'visible', 'place'].includes(type)) return; // otwarcie strony to jeszcze nie gra: sesję zaczyna pierwsza akcja gracza
    d.s.push(s = zero(now)); s.place = at; if (d.s.length > MAX.s) d.s.shift(); d.last = now;
  }
  if (type === 'visible') { d.last = now; return; } // czas za zasłoniętym ekranem się nie liczy
  const dt = now - d.last; if (dt < IDLE) s.sec = Math.round((s.sec + dt / 1000) * 10) / 10; d.last = now;
  if (COUNT[type]) s[COUNT[type]]++;
  if (type === 'fight' && x.boss) s.boss++;
  if (type === 'run') { s.runs++; if (s.ended) s.again++; } // kolejna wyprawa w tej samej sesji
  if (type === 'end') { s.ended++; if (x.res === 'won') s.won++; d.r.push({ day: s.day, ...x }); if (d.r.length > MAX.r) d.r.shift(); }
  if (x.place) s.place = x.place;
  if (type !== 'move' || now - saved > 4000) write(now);
}

// Zestawienie: dni gry liczone od pierwszej sesji, w których ktoś wrócił. Dzień, który jeszcze trwa albo dopiero będzie, to „nie wiadomo”, a nie „nie”.
export function summary(q = d, now = Date.now()) {
  if (!q) return null;
  const from = q.s[0]?.day || q.start, today = dayDiff(from, dayOf(now)), by = {};
  for (const s of q.s) { const k = dayDiff(from, s.day), o = (by[k] ||= { n: 0, sec: 0, runs: 0, ended: 0, won: 0, moves: 0 }); o.n++; for (const f of ['sec', 'runs', 'ended', 'won', 'moves']) o[f] += s[f]; }
  const sum = (f) => q.s.reduce((a, s) => a + s[f], 0), back = (n) => (by[n] ? true : today > n ? false : null);
  return { code: q.code, ver: q.ver, from, today, days: by, sessions: q.s.length, minutes: Math.round(sum('sec') / 60), runs: sum('runs'), ended: sum('ended'), won: sum('won'), again: sum('again'),
    boss: sum('boss'), bossWon: sum('bossWon'), powers: sum('powers'), storms: sum('storms'), D: { 1: back(1), 3: back(3), 7: back(7), 14: back(14), 30: back(30) } };
}
const pl = (n, a, b, c) => `${n} ${n === 1 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c}`;
export const dayLine = (o) => (o ? `${pl(o.n, 'sesja', 'sesje', 'sesji')}, ${Math.max(1, Math.round(o.sec / 60))} min${o.runs ? `, ${pl(o.runs, 'nowa wyprawa', 'nowe wyprawy', 'nowych wypraw')}` : ''}` : 'bez gry');
export function exportText(q = d, now = Date.now()) {
  const m = summary(q, now); if (!m) return '';
  const days = [...Array(Math.min(31, m.today + 1))].map((_, i) => `Dzień ${i}: ${dayLine(m.days[i])}`);
  return [`Dziennik powrotów, Runomur ${m.ver}, kod ${m.code}`, `Pierwsza gra: ${m.from}, razem ${m.minutes} min`, ...days, 'Dane dla prowadzącego test:', `RNMD1:${JSON.stringify({ ...q, out: dayOf(now) })}`].join('\n'); // out: dzień skopiowania, żeby „nie wrócił” odróżnić od „jeszcze nie wiadomo”
}
// Z wklejonych wiadomości wyciąga wszystkie dzienniki (narzędzie tools/diary.mjs).
export function parseText(text) {
  const out = []; for (const m of String(text).matchAll(/RNMD1:(\{.*\})/g)) { try { const x = JSON.parse(m[1]); if (x.v === 1 && Array.isArray(x.s)) out.push(x); } catch { /* ucięta wiadomość */ } }
  return out;
}
