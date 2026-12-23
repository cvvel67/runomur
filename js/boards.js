// Runomur 2.0 — „place”: ręcznie ułożone plansze startowe walk.
// Po co: pusta plansza dawała 3–4,5 ruchu bez żadnego ciosu (pomiar botem), a każda walka zaczynała się tak samo.
// Plac daje od pierwszego ruchu czytelne pytanie („te dwa rzędy domkniesz jednym elementem”) i cel ★ za złoto.
//
// Znaki: . puste · x gruz · 1 2 3 runy trzech różnych kolorów (losowane co walkę) · r b g y runa stałego koloru
//        * gwiazda w kolorze 1 · @ bomba w kolorze 1 · # runa 1 skuta lodem · X gruz skuty lodem · ~ runa 1 rozżarzona (bezpieczna)
// Każdy plac może się obrócić i odbić (8 ustawień), chyba że ma `fix`.
// pil: filary (2.1). Pola, które stoją do końca walki i liczą się do linii: rząd i kolumna przez filar potrzebują 6 pól zamiast 7.
// Po co: połowa placu znikała po jednym ruchu (docs/AUDIT_8.md), więc układ miał znaczenie tylko na starcie.
import { BOARD } from './data.js';

// reg: w których regionach się pojawia; lvl: 1 łagodny, 2 zwykły, 3 dla elit; goal: cel ★ (klucz z GOALS)
export const PLACE = {
  // ---------- łagodne: jeden ruch pokazuje sztuczkę placu ----------
  dwamury: { name: 'Dwa mury', pil: [[0,5],[6,5]], reg: [0, 1], lvl: 1, goal: 'multi', m: [
    '.......', '.......', '.......', '.......', '.......', 'x11..2x', '1x2..11'] },
  naroznik: { name: 'Narożnik', pil: [[0,3],[4,6]], reg: [0, 1, 2, 3], lvl: 1, goal: 'krzyz', m: [
    '1......', '2......', '1......', 'x......', '1......', '.......', '..12x12'] },
  mostek: { name: 'Mostek', pil: [[2,3]], reg: [0, 1, 3], lvl: 1, goal: 'krzyz', m: [
    '...2...', '...2...', '...2...', '11x..11', '.......', '...2...', '...2...'] },
  filary: { name: 'Trzy filary', pil: [[0,4],[3,4],[6,4]], reg: [0, 1, 3], lvl: 1, goal: 'seria', m: [
    '.......', '.......', '1..2..1', '1..2..1', 'x..x..x', '1..2..1', '1..2..1'] },
  zyla: { name: 'Żyła złota', pil: [[0,2],[6,2]], reg: [0, 2], lvl: 1, goal: 'zloto', m: [
    '.......', '.......', 'x.....x', 'xx...xx', 'yyy..yy', 'xx...xx', '.......'] },
  brama: { name: 'Brama', pil: [[1,4],[5,4]], reg: [0, 3], lvl: 1, goal: 'multi', m: [
    '.......', '.......', '.12.21.', '.1...1.', '.x...x.', '11...11', '12...21'] },
  schody: { name: 'Schody', pil: [[2,5]], reg: [0, 1, 3], lvl: 1, goal: 'seria', m: [
    '.......', '.......', '......1', '.....12', '....121', '..x1212', '..12121'] },
  gwiazdy: { name: 'Gwiezdny pas', pil: [[1,3],[5,3]], reg: [0, 1, 3], lvl: 1, goal: 'gwiazda', m: [
    '.......', '.......', '1.*.*.1', '1x...x1', '1.*.*.1', '.......', '.......'] },
  tecza: { name: 'Dwie wstęgi', reg: [0, 1, 2, 3], lvl: 1, goal: 'jedno', col: ['r', 'b', 'g'], m: [
    '.......', '.......', '111..11', '.......', '22...22', '.......', '.......'] },
  // ---------- zwykłe: więcej możliwości, więcej przeszkód ----------
  wawoz: { name: 'Wąwóz', pil: [[1,3],[5,3]], reg: [0, 1, 2], lvl: 2, goal: 'multi', m: [
    '.......', '1x...x2', 'x1...2x', '1x...x2', 'x1...2x', '1x...x2', '.......'] },
  rumowisko: { name: 'Rumowisko', pil: [[2,4]], reg: [0, 2, 3], lvl: 2, goal: 'gruz', m: [
    '.......', 'x.x..x.', '.......', 'xx1.xx.', '..x....', '.xx1.xx', 'x...x..'] },
  sklad: { name: 'Skład bomb', pil: [[3,3]], reg: [0, 2], lvl: 2, goal: 'bomba', m: [
    'x.....x', '.x1@1x.', '.......', '...x...', '.......', '.x1@1x.', 'x.....x'] },
  okno: { name: 'Okno', pil: [[1,1],[5,5]], reg: [0, 1, 2, 3], lvl: 2, goal: 'multi', m: [
    '.......', '.12121.', '.2...2.', '.1...1.', '.2...2.', '.12121.', '.......'] },
  kieszenie: { name: 'Cztery kieszenie', pil: [[2,1],[4,5]], reg: [0, 1, 2], lvl: 2, goal: 'multi', m: [
    '..121..', '..x.x..', '1x...x1', '2.....2', '1x...x1', '..x.x..', '..121..'] },
  zeby: { name: 'Szczęki', pil: [[3,0],[3,6]], reg: [0, 1, 2], lvl: 2, goal: 'seria', m: [
    'x1.x.1x', '.1...1.', '.......', '.......', '.......', '.2...2.', 'x2.x.2x'] },
  wyspy: { name: 'Dwie wyspy', pil: [[1,1],[5,5]], reg: [0, 1, 3], lvl: 2, goal: 'multi', m: [
    '111....', '1x1....', '111....', '.......', '....222', '....2x2', '....222'] },
  spirala: { name: 'Spirala', reg: [0, 2, 3], lvl: 2, goal: 'multi', m: [
    '.111111', '.1.....', '.1.....', '.1...2.', '.....2.', '.....2.', '.22222.'] },
  // ---------- dla elit: ciasno, ale z obietnicą wielkiego ciosu ----------
  studnia: { name: 'Studnia', pil: [[0,5],[6,5]], reg: [0, 1, 2, 3], lvl: 3, goal: 'multi3', m: [
    '.......', '.......', '.......', '.x...x.', 'x1.xx1x', 'xx.1xxx', '1x.xx1x'] },
  krata: { name: 'Krata', pil: [[3,1],[3,5]], reg: [0, 1, 2, 3], lvl: 3, goal: 'multi', m: [
    '.x...x.', 'x1.x.1x', '.x...x.', '.......', '.x...x.', 'x1.x.1x', '.x...x.'] },
  baszta: { name: 'Mała twierdza', pil: [[0,0],[6,0]], reg: [0, 1, 3], lvl: 3, goal: 'gruz', fix: true, m: [
    'x.x.x.x', 'xxx.xxx', '.1...1.', '.2...2.', '.1...1.', '.xx.xx.', '.......'] },
  zawal: { name: 'Zawał', reg: [0, 1, 2, 3], lvl: 3, goal: 'gruz', m: [
    '.......', 'x......', 'xx....x', 'x1x..xx', 'xx1..x1', 'x1xx.1x', '1x1x.xx'] },
  // ---------- Krypty Szronu ----------
  jezioro: { name: 'Zamarznięte jezioro', reg: [1], lvl: 1, goal: 'lod', m: [
    '.......', '.......', '..###..', '1#####.', '..###..', '.......', '.......'] },
  sople: { name: 'Sople', reg: [1], lvl: 2, goal: 'lod', fix: true, m: [
    '#1#.#1#', '1.#.1.#', '#...#.1', '..x....', '.......', '.......', '.......'] },
  sarkofag: { name: 'Sarkofag', pil: [[1,1],[5,1],[1,5],[5,5]], reg: [1], lvl: 3, goal: 'lod', m: [
    '2.....2', '.xX.Xx.', '.X...X.', '.......', '.X...X.', '.xX.Xx.', '2.....2'] },
  // ---------- Kuźnie Żaru ----------
  palenisko: { name: 'Palenisko', pil: [[3,1],[3,5]], reg: [2], lvl: 1, goal: 'zar', m: [
    '.......', '...x...', '..~~~..', '.x~.~x.', '..~~~..', '...x...', '.......'] },
  kanal: { name: 'Kanał żaru', pil: [[0,1],[6,5]], reg: [2], lvl: 2, goal: 'zar', m: [
    '.......', 'x.....x', '~~x.x~~', '.......', '~~x.x~~', 'x.....x', '.......'] },
  // ---------- Korona Muru ----------
  blanki: { name: 'Blanki', pil: [[0,0],[6,0]], reg: [3], lvl: 1, goal: 'multi', fix: true, m: [
    'x1x.x1x', 'x2x.x2x', '.......', '.......', '.......', '2.....2', 'xx1.1xx'] },
  baszty: { name: 'Cztery baszty', pil: [[0,0],[6,0],[0,6],[6,6]], reg: [3], lvl: 2, goal: 'multi', m: [
    'xx...xx', 'x1...1x', '.......', '...*...', '.......', 'x1...1x', 'xx...xx'] },
  // ---------- strażnicy: każdy ma swój plac ----------
  b_murarz: { name: 'Plac budowy', pil: [[0,5],[6,5]], reg: [], boss: 'murarz', fix: true, m: [
    '.......', '.......', '.......', '.......', '.......', 'x1x.x1x', '1x1.1x1'] },
  b_szronowiec: { name: 'Lodowa tafla', reg: [], boss: 'szronowiec', fix: true, m: [
    '.......', '.......', '.......', '#.....#', '1#...#1', '.......', '.......'] },
  b_hutnik: { name: 'Hala odlewni', pil: [[0,3],[6,3]], reg: [], boss: 'hutnik', fix: true, m: [
    '.......', '.......', '.......', 'x.....x', '~x...x~', '1x...x1', '.......'] },
  b_pierwszy: { name: 'Pierwszy kamień', reg: [], boss: 'pierwszy', fix: true, m: [
    '.......', '.......', '.......', '...*...', '.......', 'x1...1x', '1x...x1'] },
};

const SYM = [
  (x, y, n) => [x, y], (x, y, n) => [n - x, y], (x, y, n) => [x, n - y], (x, y, n) => [n - x, n - y],
  (x, y, n) => [y, x], (x, y, n) => [n - y, x], (x, y, n) => [y, n - x], (x, y, n) => [n - y, n - x],
];
export const symCount = (id) => (PLACE[id]?.fix ? 1 : SYM.length);
// Plansza z placu: plac = { id, s: ustawienie 0–7, c: [kolor1, kolor2, kolor3], p: 1 = z filarami (2.1) }
export function placBoard(plac) {
  const P = PLACE[plac?.id], out = new Array(BOARD * BOARD).fill(null);
  if (!P) return out;
  const [c1, c2, c3] = plac.c, f = SYM[P.fix ? 0 : plac.s & 7], n = BOARD - 1;
  P.m.forEach((row, y) => [...row].forEach((ch, x) => {
    const [X, Y] = f(x, y, n);
    const cell = ch === '.' ? null : ch === 'x' ? { c: 'x' } : ch === 'X' ? { c: 'x', ice: true }
      : ch === '1' ? { c: c1 } : ch === '2' ? { c: c2 } : ch === '3' ? { c: c3 }
        : ch === '*' ? { c: c1, s: 'star' } : ch === '@' ? { c: c1, s: 'bomb' } : ch === '#' ? { c: c1, ice: true }
          : ch === '~' ? { c: c1, hot: 3, safe: true } : { c: ch };
    out[Y * BOARD + X] = cell;
  }));
  if (plac.p) for (const [x, y] of P.pil || []) { const [X, Y] = f(x, y, n); out[Y * BOARD + X] = { c: 'x', perm: true, pil: true }; }
  return out;
}
// Które place pasują do tej walki.
export const placesFor = (reg, kind) => Object.keys(PLACE).filter((id) => PLACE[id].reg.includes(reg) && (kind === 'elite' ? PLACE[id].lvl >= 2 : PLACE[id].lvl <= 2));
export const bossPlace = (enemy) => Object.keys(PLACE).find((id) => PLACE[id].boss === enemy) || null;
