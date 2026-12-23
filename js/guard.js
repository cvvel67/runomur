// Straż zapisu: sprawdza, czy zapisana wyprawa i profil w ogóle nadają się do gry. Niczego nie zmienia w zasadach.
// Po co: zapis bywa ucięty, uszkodzony albo pochodzi z nowszej wersji gry (kod przeniesiony z innego urządzenia). Jedno nieznane pole zatrzymałoby wtedy ekran walki na zawsze.
import { BOARD, SHAPES, RUNES, SPLOTY, POWERS, RELICS, RYTY, ENEMIES, EVENTS, CLASSES, SZLAKI, GAP } from './data.js';

export const SAVE_VER = 23; // bieg, którego zasad ta wersja nie zna, ma wyższe `need` i nie jest wczytywany
const STAGES = ['map', 'fight', 'reward', 'shop', 'rest', 'event', 'swap', 'retry', 'won', 'lost'];
const num = Number.isFinite, obj = (x) => !!x && typeof x === 'object' && !Array.isArray(x), known = (T) => (id) => typeof id === 'string' && Object.hasOwn(T, id);
const arr = (x, ok) => Array.isArray(x) && x.every(ok), opt = (x, ok) => x === undefined || x === null || ok(x);

const pieceOk = (p) => obj(p) && num(p.uid) && known(SHAPES)(p.sh) && arr(p.cells, (c) => obj(c) && typeof c.c === 'string') && p.cells.length === SHAPES[p.sh].length;
const doorOk = (d) => obj(d) && typeof d.type === 'string' && opt(d.enemy, known(ENEMIES)) && (d.type !== 'gap' || (known(GAP.odds)(d.v) && (d.v !== 'elita' || known(ENEMIES)(d.enemy))));
const cardOk = (c) => obj(c) && (c.k !== 'rune' || known(RUNES)(c.id)) && (c.k !== 'power' || known(POWERS)(c.id)) && (c.k !== 'relic' || known(RELICS)(c.id)) && (c.k !== 'ryt' || known(RYTY)(c.id)) && (c.k !== 'splot' || known(SPLOTY)(c.id));
function fightOk(f, r) {
  const uids = new Set(r.bag.map((p) => p.uid));
  return obj(f) && arr(f.board, (q) => q === null || q === undefined || (obj(q) && typeof q.c === 'string')) && f.board.length === BOARD * BOARD
    && obj(f.enemy) && known(ENEMIES)(f.enemy.id) && num(f.enemy.hp) && num(f.enemy.maxHp) && num(f.enemy.timer) && opt(f.enemy.carry, (q) => obj(q) && typeof q.k === 'string') && opt(f.open, (q) => obj(q) && typeof q.k === 'string')
    && arr(f.tray, (t) => t === null || t === undefined || (obj(t) && uids.has(t.uid))) && opt(f.hold, (t) => uids.has(t.uid)) && Array.isArray(f.draw) && Array.isArray(f.discard);
}
const STAGE_OK = {
  map: (r) => arr(r.doors, doorOk) && r.doors.length > 0,
  fight: (r) => fightOk(r.fight, r),
  reward: (r) => obj(r.reward) && opt(r.reward.cards, (c) => arr(c, cardOk)),
  shop: (r) => obj(r.shop),
  event: (r) => obj(r.event) && known(EVENTS)(r.event.id),
  swap: (r) => obj(r.swap) && known(RUNES)(r.swap.id),
  retry: (r) => typeof r.snap === 'string' && Array.isArray(r.snapArgs) && known(ENEMIES)(r.snapArgs[0]),
};
export function runOk(r) {
  try {
    return obj(r) && STAGES.includes(r.stage) && (r.need || 0) <= SAVE_VER && [r.floor, r.hp, r.maxHp, r.gold, r.rng].every(num) && r.floor >= 0 && r.maxHp > 0 && obj(r.stats)
      && arr(r.bag, pieceOk) && r.bag.length > 0 && arr(r.runes, known(RUNES)) && opt(r.powers, (p) => arr(p, (q) => obj(q) && known(POWERS)(q.id) && num(q.ch)))
      && opt(r.relics, (x) => arr(x, known(RELICS))) && opt(r.ryty, (x) => obj(x) && Object.keys(x).every(known(RYTY))) && opt(r.cls, known(CLASSES)) && opt(r.szlak, known(SZLAKI)) && opt(r.low, num) && (STAGE_OK[r.stage]?.(r) ?? true);
  } catch { return false; }
}

// Profil naprawiamy pole po polu: wypada tylko to, co ma zły rodzaj, reszta postępu zostaje.
const NUMS = ['shards', 'spent', 'runs', 'wins', 'crowns', 'best', 'bestScore', 'tut', 'krag', 'kragSel', 'verV', 'startAt', 'stormCast', 'storms'];
const OBJS = ['atlas', 'quests', 'met', 'seen', 'combos', 'sploty', 'meta', 'vol', 'daily', 'p21', 'szlaki'];
export function cleanProfile(p) {
  if (!obj(p)) return {};
  const q = { ...p };
  for (const k of NUMS) if (q[k] !== undefined && !(num(q[k]) && q[k] >= 0)) delete q[k];
  for (const k of OBJS) if (q[k] !== undefined && !obj(q[k])) delete q[k];
  if (q.atlas) { const a = q.atlas = { ...q.atlas }; for (const k of ['bosses', 'regions', 'powers', 'relics']) if (!obj(a[k])) a[k] = {}; if (!Array.isArray(a.unlocks)) a.unlocks = []; }
  if (q.p21 && !(arr(q.p21.open, known(RUNES)) && Array.isArray(q.p21.debut) && ['later', 'ev', 'tips'].every((k) => obj(q.p21[k])))) delete q.p21;
  if (q.szlaki) { // szlak, którego ta wersja nie zna, wypada z listy; medale i reszta otwartych zostają
    const s = q.szlaki, own = known(SZLAKI), medal = obj(s.medal) ? Object.fromEntries(Object.entries(s.medal).filter(([k, v]) => own(k) && num(v) && v > 0)) : {};
    q.szlaki = { open: Array.isArray(s.open) ? [...new Set(s.open.filter(own))] : [], medal }; if (q.szlaki.open.includes(s.sel)) q.szlaki.sel = s.sel;
  }
  if (q.cls !== undefined && !known(CLASSES)(q.cls)) delete q.cls;
  return q;
}
