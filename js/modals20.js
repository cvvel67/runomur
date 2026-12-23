// Runomur 2.0 — okna nad ekranem albo walką: pauza, zestaw, worek, wybór elementu, wróg, Splot, znalezisko, ustawienia, potwierdzenia.
// Tylko wygląd i treść. Decyzje (co się stanie po kliknięciu) są w main.js.
import * as G from './core.js';
import {
  RUNES, SPLOTY, splotyOf, splotPartner, ENEMIES, POWERS, RELICS, RYTY, REGIONS, TRAITS, GOALS, KAPRYSY, KREGI, KRAG_MEDAL, CHECKPOINTS, CLASSES, UPGRADES,
  COLOR_NAME, T21, BELT, CHECKPOINTS22, regionOf, SZLAKI, TRAILS,
} from './data.js';
import { uiSVG, runeSVG, TIER_NAME } from './icons.js';
import { cellColor } from './tiles.js';
import { medalSVG, rytGlyphSVG } from './medal.js';
import { pl, ruchy, intent20, foeText, LESSONS, lessonIds, lessonText } from './texts20.js';
import { sfx, canBuzz } from './audio.js';
import { questState, trails, trailOf, nextTrail, dailyTrail } from './progress.js';
import { FLAGS } from './flags.js';
import { questRow, esc, num, btn, chip, pips, pieceTag, pieceDesc, portrait, heroFace, heroOf, hydrate, tickScenes, cardFace, basics, odl, cpOpen, VERSION, is21, is22, is23, rdesc, pdesc, sdesc, swapBody } from './ui20.js';

const head = (t, sub = '', close = true) => `<header><div><h2>${t}</h2>${sub ? `<small>${sub}</small>` : ''}</div>${close ? `<button class="ib" data-act="close" aria-label="Zamknij">${uiSVG('close', 20)}</button>` : ''}</header>`;
const row = (icon, t, d, k = '') => `<div class="rw sl${k ? ' spr' : ''}"${k ? ` style="--k:${k}"` : ''}>${icon}<span><strong>${t}</strong><span>${d}</span></span></div>`;
const COLS = ['r', 'b', 'g', 'y'];

// ---------- worek ----------
// Ile pól każdego koloru gra w worku: to one decydują, na co składa się zestaw.
export function bagMix(bag) {
  const n = { r: 0, b: 0, g: 0, y: 0, x: 0 }; for (const p of bag) for (const c of p.cells) n[c.c] = (n[c.c] || 0) + 1;
  const all = Object.values(n).reduce((a, b) => a + b, 0) || 1;
  return `<div class="mix" role="img" aria-label="${[...COLS, 'x'].filter((c) => n[c]).map((c) => `${COLOR_NAME[c]} ${n[c]}`).join(', ')}">${[...COLS, 'x'].filter((c) => n[c]).map((c) => `<span style="--k:${cellColor({ c })};flex:${n[c] / all}"><b>${n[c]}</b></span>`).join('')}</div>`;
}
const pieceLabel = (p) => [pieceDesc(p), ...[['star', 'gwiazdy'], ['bomb', 'bomby']].map(([k, t]) => { const n = p.cells.filter((c) => c.s === k).length; return n ? `${t} ×${n}` : ''; })].filter(Boolean).join(', '); // czytnik ekranu też ma wiedzieć, co jest wykute
const bagCell = (p, attr = '', cls = '') => `<${attr ? 'button' : 'div'} class="bpc ${cls}" ${attr} ${attr ? `aria-label="${esc(pieceLabel(p))}"` : ''}>${pieceTag(p, p.cells.length > 5 ? 11 : 13)}</${attr ? 'button' : 'div'}>`;
function bagModal({ run }) {
  const f = run.fight, left = f ? new Set(f.draw) : null, a = f ? run.bag.filter((p) => left.has(p.uid)) : run.bag, b = f ? run.bag.filter((p) => !left.has(p.uid)) : [];
  return `${head('Worek', `${run.bag.length} ${pl(run.bag.length, 'element', 'elementy', 'elementów')}`)}
    ${bagMix(run.bag)}
    ${f ? `<h3>Jeszcze w worku: ${a.length}</h3>` : ''}<div class="bag20">${a.map((p) => bagCell(p)).join('') || '<p class="say">Pusto. Worek zaraz przetasuje się od nowa.</p>'}</div>
    ${b.length ? `<h3>Na tacce i już zagrane: ${b.length}</h3><div class="bag20 used">${b.map((p) => bagCell(p)).join('')}</div>` : ''}
    <p class="say">Elementy losują się z worka bez powtórek. Gdy się skończą, worek tasuje się od nowa.</p>`;
}

// ---------- praca nad elementem: wybierz, zobacz efekt, zatwierdź ----------
export const WORK = {
  remove: { title: 'Który element wyrzucić?', ok: (r) => `Wyrzuć za ${G.removePrice(r)} złota`, can: () => true },
  smith: { title: 'Który element przekuć?', ok: (r) => (r.stage === 'shop' ? `Przekuj za ${r.shop.smith.price} złota` : 'Przekuj'), up: true },
  recolor: { title: 'Który element przefarbować?', ok: () => 'Przefarbuj', color: true, can: (p) => !p.curse },
  forge: { title: 'Który element?', ok: () => 'Zatwierdź' },
};
// Wynik pracy na kopii: gracz widzi dokładnie to, co dostanie.
export function workResult(run, mode, c) {
  const src = run.bag.find((p) => p.uid === c.uid); if (!src) return null;
  const p = { ...src, cells: src.cells.map((q) => ({ ...q })) }, up = mode === 'forge' ? run.event?.upgrade || run.reward?.upgrade : c.up;
  if (mode === 'remove') return { gone: true };
  if (mode === 'recolor') { if (!c.color) return null; p.cells.forEach((q) => { q.c = c.color; }); return { p }; }
  if (up === 'scrap') return { gone: true, gold: G.SCRAP_GOLD };
  if (up === 'copy') return { p, two: true };
  return up && G.applyUpgrade(p, up, !!run.v23) ? { p } : null;
}
function workModal(ctx) {
  const { run, mode } = ctx, W = WORK[mode], up = mode === 'forge' ? run.event?.upgrade || run.reward?.upgrade : ctx.up, src = run.bag.find((p) => p.uid === ctx.uid), res = workResult(run, mode, ctx);
  const can = (p) => (W.can ? W.can(p) : G.canUpgrade(p, up, !!run.v23)) && !(up === 'scrap' && run.bag.length <= G.BAG_MIN);
  const pay = mode === 'forge' && run.event?.cost ? `Zapłacisz ${run.event.cost} życia.` : '';
  return `${head(up && mode === 'forge' ? (run.v23 && UPGRADES[up].n23) || UPGRADES[up].name : W.title, mode === 'forge' ? `${W.title} ${pay}` : '')}
    ${W.up ? `<div class="seg" role="group" aria-label="Rodzaj ulepszenia">${['bomb', 'star'].map((k) => `<button class="${up === k ? 'on' : ''}" aria-pressed="${up === k}" data-act="workup" data-v="${k}">${uiSVG(k, 20)}${(run.v23 && UPGRADES[k].n23) || UPGRADES[k].name}</button>`).join('')}</div>` : ''}
    ${up ? `<p class="say">${run.v23 && UPGRADES[up].d23 ? esc(UPGRADES[up].d23) : up === 'bomb' ? `Bomba rozsadza pola obok (3×3) i dodaje obrażenia.` : esc(UPGRADES[up].desc)}</p>` : ''}
    ${W.color ? `<div class="seg four" role="group" aria-label="Nowy kolor">${COLS.map((c) => `<button class="${ctx.color === c ? 'on' : ''}" aria-pressed="${ctx.color === c}" data-act="workcolor" data-c="${c}"><i class="sw" style="--k:${cellColor({ c })}"></i>${COLOR_NAME[c]}</button>`).join('')}</div>` : ''}
    <div class="bag20 pick">${run.bag.map((p) => bagCell(p, `data-act="workpick" data-uid="${p.uid}" ${can(p) ? '' : 'disabled'} aria-pressed="${p.uid === ctx.uid}"`, p.uid === ctx.uid ? 'on' : '')).join('')}</div>
    <div class="foot"><div class="after20">${src ? `${pieceTag(src, 16)}${uiSVG('next', 20)}${res ? (res.gone ? `<span class="gone">${uiSVG('trash', 26)}${res.gold ? `+${res.gold} złota` : ''}</span>` : `${pieceTag(res.p, 16)}${res.two ? '<b>×2</b>' : ''}`) : '<span>wybierz kolor</span>'}` : '<span>Dotknij elementu, a pokażę wynik.</span>'}</div>
    ${btn('workok', W.ok(run), { cls: 'go', dis: !res })}</div>`; // B-138: przy worku od 17 elementów przycisk był pod krawędzią ekranu
}
// Źródło barw i Wędrowny runiarz: wybór koloru albo runy, zanim cokolwiek się stanie.
function colorModal({ run, color }) {
  return `${head('Jaki kolor wybierasz?', '3 losowe elementy przejmą go w całości')}${bagMix(run.bag)}
    <div class="cols">${COLS.map((c) => `<button class="sl colb${color === c ? ' on' : ''}" aria-pressed="${color === c}" data-act="argpick" data-v="${c}"><i class="sw" style="--k:${cellColor({ c })}"></i><strong>${COLOR_NAME[c]}</strong><small>${{ r: 'rani wroga', b: 'daje pancerz', g: 'leczy', y: 'daje złoto' }[c]}</small></button>`).join('')}</div>
    ${btn('argok', 'Zanurz worek', { cls: 'go', dis: !color })}`;
}
function giveModal({ run, rune }) {
  return `${head('Którą runę oddajesz?', 'Dostaniesz losową rzadką albo legendarną')}
    <div class="rows">${run.runes.map((id) => { const used = G.activeSploty(run).filter((k) => SPLOTY[k].r.includes(id)); return `<button class="rw sl${rune === id ? ' on' : ''}" aria-pressed="${rune === id}" data-act="argpick" data-v="${id}">${runeSVG(id, RUNES[id].tier, 42)}<span><strong>${esc(RUNES[id].name)}</strong><span>${esc(rdesc(id, run))}</span>${used.length ? `<em>Stracisz Splot: ${esc(used.map((k) => SPLOTY[k].name).join(', '))}</em>` : ''}</span></button>`; }).join('')}</div>
    ${btn('argok', rune ? `Oddaj: ${esc(RUNES[rune].name)}` : 'Oddaj', { cls: 'go', dis: !rune })}`;
}

// 2.2: nagroda albo zakup przy pełnym pasie. Zamknięcie okna niczego nie zmienia: gracz wraca do kart albo do lady.
function swapModal({ run, id, drop, price }) {
  return `${head('Wymiana runy', price ? `Zapłacisz ${price} złota` : '')}
    ${swapBody(run, id, drop)}
    <div class="foot">${btn('swapok', drop ? `Oddaj: ${esc(RUNES[drop].name)}` : 'Wybierz runę do oddania', { cls: 'go', dis: !drop })}</div>`;
}

// ---------- zestaw ----------
function buildModal({ run }) {
  const sp = G.activeSploty(run), R = REGIONS[G.regionIndex(run)], mult = G.heroMult(run), cls = CLASSES[heroOf(run)];
  const pairs = run.runes.flatMap((id) => splotyOf(id).filter((k) => !sp.includes(k)).map((k) => [id, splotPartner(k, id)])).filter(([, b]) => run.pool?.includes(b) && !run.runes.includes(b));
  return `${head('Twój zestaw', `${esc(cls.name)} · ${esc(R.name)}`)}
    <div class="stat20"><span><b>${run.hp}/${run.maxHp}</b>życie</span><span><b>×${num(mult)}</b>siła ciosu</span><span><b>${run.gold}</b>złoto</span><span><b>${run.bag.length}</b>w worku</span></div>
    ${heroOf(run) !== 'runolamacz' ? `<p class="say">${esc(cls.rule)} ${esc(cls.cost)}</p>` : ''}
    ${run.szlak ? row(`<i class="oi">${uiSVG(SZLAKI[run.szlak].icon, 32)}</i>`, `Szlak ${esc(SZLAKI[run.szlak].name)}`, `${esc(SZLAKI[run.szlak].plus)} <em>${esc(SZLAKI[run.szlak].minus)}</em>`, SZLAKI[run.szlak].col) : ''}
    ${sp.length ? `<h3>Sploty</h3>${sp.map((k) => row(`<i class="duo">${SPLOTY[k].r.map((id) => runeSVG(id, RUNES[id].tier, 32)).join('')}</i>`, esc(SPLOTY[k].name), esc(sdesc(k, run)), SPLOTY[k].col)).join('')}` : ''}
    <h3>Moce</h3>${run.powers.length ? run.powers.map((p) => { const d = POWERS[p.id]; return row(`<i class="oi">${uiSVG(d.icon, 32)}</i>`, `${esc(p.lv > 1 ? d.evo : d.name)} ${pips(Math.min(p.ch, G.powerCost(p)), G.powerCost(p))}`, `${esc(pdesc(p.id, p.lv, run).replace(/^[^:]{1,18}: /, '').replace(/^./, (x) => x.toUpperCase()))}${p.lv < 2 ? ` <em>Ewolucja, ${esc(d.evo)}: ${esc(pdesc(p.id, 2, run).replace(/^[^:]{1,18}: /, ''))}</em>` : ''}`); }).join('') + '<p class="say">Każda wyczyszczona linia ładuje każdą moc o 1. Użycie nie zajmuje ruchu.</p>' : '<p class="say">Pierwszą moc wybierzesz po pierwszej walce.</p>'}
    <h3>${run.v22 ? `Pas na runy: ${run.runes.length} z ${G.beltSize(run)}` : 'Runy'}</h3>${run.runes.length ? run.runes.map((id) => row(runeSVG(id, RUNES[id].tier, 40), esc(RUNES[id].name), esc(rdesc(id, run)))).join('') : '<p class="say">Runy zmieniają zasady do końca wyprawy. Szukaj ich u elit, w kramie i w zdarzeniach.</p>'}
    ${run.szlak && SZLAKI[run.szlak].belt ? '<p class="say">Na tym szlaku pas ma 3 miejsca do końca wyprawy.</p>' : ''}${G.beltGrows(run) && G.beltSize(run) < BELT.max ? `<p class="say">Każdy pokonany strażnik dodaje jedno miejsce w pasie${run.belt ? '' : ', a jedno kupisz w kramie'}.</p>` : ''}
    ${pairs.length ? `<p class="say">Czekają na parę: ${pairs.map(([a, b]) => `${esc(RUNES[a].name)} + <b>${esc(RUNES[b].name)}</b>`).join(', ')}</p>` : ''}
    ${run.relics.length ? `<h3>Relikty</h3>${run.relics.map((id) => row(`<i class="oi">${uiSVG(`relic_${id}`, 32)}</i>`, esc(RELICS[id].name), esc(RELICS[id].desc))).join('')}` : ''}
    ${Object.keys(run.ryty || {}).length ? `<h3>Ryty</h3>${Object.entries(run.ryty).map(([id, n]) => row(rytGlyphSVG(id, 38, n), esc(RYTY[id].name), esc(RYTY[id].desc(n)))).join('')}` : ''}
    ${btn('bag', 'Zobacz worek', { cls: 'sm', icon: 'bag' })}`;
}

// ---------- wróg ----------
function enemyModal({ run }) {
  const f = run.fight, e = f.enemy, def = ENEMIES[e.id], { list, cur } = G.intentPlan(run), R = REGIONS[G.regionIndex(run)];
  const note = (icon, t, d) => row(`<i class="oi">${uiSVG(icon, 26)}</i>`, t, d);
  return `${head(esc(def.name), `${e.hp} z ${e.maxHp} życia${e.block ? `, pancerz ${e.block}` : ''}`)}
    <div class="foe20">${portrait(e.id, R.id, 'lg')}<p>${esc(foeText(e.id))}</p></div>
    <h3>Działa po kolei</h3>
    <ol class="rows">${list.map((it, i) => { const x = intent20({ ...it, v: G.scaledValue(run, it) }, run); return `<li class="rw sl${i === cur ? ' on' : ''}"><i class="oi">${uiSVG(x.icon, 28)}</i><span><strong style="color:${x.col}">${esc(x.label)}</strong><span>${esc(x.desc)}</span><em>${i === cur ? `teraz, za ${ruchy(e.timer)}` : `trwa ${ruchy(it.t)}`}</em></span></li>`; }).join('')}</ol>
    ${e.aff ? note('drop', `Słaby na: ${esc(COLOR_NAME[e.aff.weak])}`, `Każde pole tego koloru w linii rani o ${G.AFF_WEAK_BONUS} więcej. <b>Odporny na: ${esc(COLOR_NAME[e.aff.guard])}</b>, te pola nic nie dają. Para zmienia się co ${G.AFF_EVERY} akcje.`) : ''}
    ${f.trait ? note('star', `Cecha: ${esc(TRAITS[f.trait].name)}`, esc(TRAITS[f.trait].desc)) : ''}
    ${f.kap ? note('skull', `Kaprys: ${esc(KAPRYSY[f.kap].name)}`, esc(KAPRYSY[f.kap].desc)) : ''}
    ${e.resist ? note('flame', `Ognista skóra: ${ruchy(e.resist.left)}`, 'Ogień zadaje połowę, a lód rani po 2 za pole.') : ''}
    ${!def.boss && G.foeCap(run) ? note('elite', f.chief ? 'Herszt' : 'Elita', `Jeden cios zabiera ${f.chief ? 'mu' : 'jej'} najwyżej połowę życia.`) : ''}
    ${def.boss ? note('boss', 'Strażnik', `Jeden cios zabiera mu najwyżej ⅓ życia. Przy połowie życia zatrzymuje się i zmienia zasady walki${run.v21 && T21.rage[regionOf(run.floor)] ? ', a do tego działa szybciej' : ''}.`) : def.phase2 ? '<p class="say">Poniżej połowy życia zmienia taktykę.</p>' : ''}
    ${f.ch ? note('goal', `Cel placu: ${esc(GOALS[f.ch.id]?.name || '')}${f.ch.done ? ' (zrobione)' : ''}`, `${esc(GOALS[f.ch.id]?.desc || '')}. Nagroda: ${f.ch.gold} złota od ręki.`) : ''}`;
}

// ---------- runa, Splot, znalezisko ----------
function runeModal({ run, id }) {
  const r = RUNES[id], have = run?.runes?.includes(id);
  return `${head(esc(r.name), `${TIER_NAME[r.tier]} runa${have ? ' · masz ją' : ''}`)}
    <div class="one20">${runeSVG(id, r.tier, 84)}<p>${esc(rdesc(id, run))}</p></div>
    ${splotyOf(id).length ? `<h3>Splata się z</h3>${splotyOf(id).map((k) => { const b = splotPartner(k, id); return row(runeSVG(b, RUNES[b].tier, 36), esc(RUNES[b].name), run?.runes?.includes(b) && have ? `<b>${esc(SPLOTY[k].name)}:</b> ${esc(sdesc(k, run))}` : 'Zbierz obie w jednej wyprawie, a powstanie nowa zasada.'); }).join('')}` : ''}`;
}
function splotModal({ id, run }) {
  const q = SPLOTY[id], [a, b] = q.r;
  return `<div class="splot20" style="--k:${q.col}"><small>Dwie runy splotły się w jedną zasadę</small>
    <div class="weave" aria-hidden="true">${runeSVG(a, RUNES[a].tier, 92, 'wl')}${runeSVG(b, RUNES[b].tier, 92, 'wr')}<i></i></div>
    <h2>${esc(q.name)}</h2><p>${esc(sdesc(id, run))}</p><small>${esc(RUNES[a].name)} + ${esc(RUNES[b].name)}</small></div>
    ${btn('close', 'Dalej', { cls: 'go' })}`;
}
export const snapRun = (r) => ({ hp: r.hp, maxHp: r.maxHp, gold: r.gold, train: r.train || 0, runes: [...r.runes], powers: Object.fromEntries((r.powers || []).map((p) => [p.id, p.lv])), ryty: { ...(r.ryty || {}) }, bag: new Map(r.bag.map((p) => [p.uid, JSON.stringify(p.cells)])), next: { ...(r.nextFight || {}) }, herald: !!r.heraldMoc, moc: r.mocStart || 0 });
// Co się zmieniło po wydarzeniu: karty (runa, moc, Ryt), klocki i krótkie zdania. Jedno źródło dla okna i dla komunikatu.
export function gains(run, a) {
  const cards = [], lines = [], sg = (n) => (n > 0 ? `+${n}` : `−${-n}`);
  for (const id of run.runes) if (!a.runes.includes(id)) cards.push({ k: 'rune', id });
  for (const p of run.powers || []) if (!a.powers[p.id]) cards.push({ k: 'power', id: p.id }); else if (p.lv > a.powers[p.id]) cards.push({ k: 'evo', id: p.id });
  for (const id of Object.keys(run.ryty || {})) if (run.ryty[id] > (a.ryty[id] || 0)) cards.push({ k: 'ryt', id, taken: true });
  for (const id of a.runes) if (!run.runes.includes(id)) lines.push(`Oddana runa: ${RUNES[id].name}`);
  if ((run.train || 0) > a.train) lines.push('Ciosy mocniejsze o 10% do końca wyprawy');
  if (run.maxHp !== a.maxHp) lines.push(`${sg(run.maxHp - a.maxHp)} maks. życia`);
  else if (run.hp !== a.hp) lines.push(`${sg(run.hp - a.hp)} życia`);
  if (run.gold !== a.gold) lines.push(`${sg(run.gold - a.gold)} złota`);
  const added = run.bag.filter((p) => !a.bag.has(p.uid)), changed = run.bag.filter((p) => a.bag.has(p.uid) && a.bag.get(p.uid) !== JSON.stringify(p.cells)), rocks = added.filter((p) => p.curse).length;
  if (rocks) lines.push(`${rocks > 1 ? `${rocks} Głazy trafiły` : 'Głaz trafił'} do worka`);
  if (run.nextFight?.zawal && !a.next.zawal) lines.push('Następna walka pod zawałem, bez odrzucania');
  if (run.nextFight?.rada && !a.next.rada) lines.push('Następna walka: moce i połowa Burzy gotowe');
  if (run.heraldMoc && !a.herald) lines.push('Następna walka zacznie się z gotową Burzą');
  if ((run.mocStart || 0) > a.moc) lines.push(`Każda walka zacznie się z Burzą naładowaną w ${run.mocStart}%`);
  return { cards, lines, pieces: [...added.filter((p) => !p.curse), ...changed] };
}
function foundModal({ run, got, title }) {
  return `${head(esc(title), '', false)}
    ${got.cards.map((c) => { const f = cardFace(run, c); return `<div class="kard sl t${f.tier} lg"><span class="ci">${f.icon}</span><span class="cx"><small>${f.kind}</small><strong>${esc(f.name)}</strong><span>${f.body}</span></span></div>`; }).join('')}
    ${got.pieces.length ? `<div class="bag20 mid">${got.pieces.map((p) => bagCell(p)).join('')}</div>` : ''}
    ${got.lines.length ? `<ul class="gls">${got.lines.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    ${btn('close', 'Dalej', { cls: 'go' })}`;
}

// ---------- wybory w menu ----------
function classesModal({ profile: p }) {
  const beat = p.atlas?.bosses || {}, cur = heroOf(p);
  return `${head('Kim ruszasz?')}<div class="rows">${Object.entries(CLASSES).map(([id, k]) => { const open = !k.need || beat[k.need];
    return `<button class="rw sl hero20${cur === id ? ' on' : ''}" aria-pressed="${cur === id}" data-act="cls" data-c="${id}" ${open ? '' : 'disabled'}>${heroFace(id, 'podgrodzie', open ? null : '#0c1519')}<span><strong>${esc(k.name)}</strong><span>${open ? `${esc(k.rule)}${k.cost ? ` <em>${esc(k.cost)}</em>` : ''}` : `Pokonaj: ${esc(ENEMIES[k.need].name)}`}</span></span>${cur === id ? chip('wybrana', 'ok') : ''}</button>`; }).join('')}</div>`;
}
const KIT = { splot: () => 'Splot', powers: (s) => `${s.picks} ${pl(s.picks, 'moc', 'moce', 'mocy')}${s.evo ? ' po ewolucji' : ''}`, runes: (s) => `${s.picks} ${pl(s.picks, 'runa', 'runy', 'run')}`, relic: () => 'relikt', ryty: (s) => `${s.picks} ${pl(s.picks, 'Ryt', 'Ryty', 'Rytów')}` };
// 2.3: szlaki. Każdy mówi, co daje i co zabiera; medal pokazuje najwyższy Krąg, na którym szlak został przejdziony.
function trailRows(p, cur) {
  const s = trails(p), nt = nextTrail(p); if (!s.open.length && !nt) return ''; // dopóki czekają runy, szlaki się nie pokazują: jeden cel naraz
  const text = (d) => `${esc(d.plus)} <em>${esc(d.minus)}</em>`;
  return `<h3 data-at="szlaki">Szlaki</h3><p class="say">Pełna wyprawa z jedną zmienioną zasadą. Wygrana daje medal, a Kręgi liczą się jak zwykle.</p><div class="rows">${s.open.map((id) => { const d = SZLAKI[id], m = s.medal[id];
    return `<button class="rw sl spr${cur === id ? ' on' : ''}" style="--k:${d.col}" aria-pressed="${cur === id}" data-act="trailat" data-s="${id}"><i class="oi">${uiSVG(d.icon, 32)}</i><span><strong>${esc(d.name)}</strong><span>${text(d)}</span></span>${m ? medalSVG(m - 1, 34) : ''}${cur === id ? chip('wybrany', 'ok') : m ? '' : chip('bez medalu')}</button>`; }).join('')}
    ${nt ? `<div class="rw sl lock"><i class="oi">${uiSVG(SZLAKI[nt.id].icon, 32)}</i><span><strong>${esc(SZLAKI[nt.id].name)}</strong><span>${text(SZLAKI[nt.id])}</span><span class="qp"><i class="prog"><i style="--to:${Math.round(100 * nt.part)}%"></i></i><b>${nt.need ? `jeszcze ${odl(nt.need)}` : 'po następnej wyprawie'}</b></span></span></div>` : ''}</div>${nt && TRAILS.length - s.open.length > 1 ? `<p class="say">Dalej czeka jeszcze ${TRAILS.length - s.open.length - 1} ${pl(TRAILS.length - s.open.length - 1, 'szlak', 'szlaki', 'szlaków')}. Jedna wyprawa otwiera najwyżej jeden.</p>` : ''}`;
}
function startsModal({ profile: p }) {
  const tr = FLAGS.v23 ? trailOf(p) : null, cur = tr ? -1 : cpOpen(p, p.startAt) ? p.startAt : 0, far = (r) => r === 0 || Object.keys(p.atlas?.bosses || {}).length > 0;
  const line = (r) => { if (!r) return 'Pełna wyprawa od pierwszego piętra. Tylko ona odblokowuje kolejne Kręgi.'; const c = CHECKPOINTS[r]; if (!cpOpen(p, r)) return `Otworzy się, gdy pokonasz: ${esc(ENEMIES[c.need].name)}.`; return `Zestaw na drogę: ${c.kit.map((s) => KIT[s.k](s)).join(', ')}, ${c.gold} złota i poziom ${is22() ? CHECKPOINTS22[r].hero : c.hero}.`; };
  return `${head('Skąd zaczynasz?')}<div class="rows">${REGIONS.filter((R, r) => far(r)).map((R, r) => { const open = !r || cpOpen(p, r); return `<button class="rw sl${cur === r ? ' on' : ''}" style="--ac:${R.accent}" aria-pressed="${cur === r}" data-act="startat" data-r="${r}" ${open ? '' : 'disabled'}>${portrait(R.boss, R.id, '', open ? null : '#0c1519')}<span><strong>${esc(R.name)}</strong><span>${line(r)}</span></span>${cur === r ? chip('wybrany', 'ok') : ''}</button>`; }).join('')}</div>${FLAGS.v23 ? trailRows(p, tr) : ''}`;
}
function kregiModal({ profile: p }) {
  const max = p.krag || 0, cur = Math.min(p.kragSel || 0, max);
  return `${head('Krąg trudności', 'Utrudnienia sumują się. Wyższy Krąg daje więcej punktów i odłamków.')}${FLAGS.v23 && max < KREGI.length - 2 ? '<p class="say">Wygrana w najwyższym otwartym Kręgu otwiera następny, a wygrana bez spadku życia poniżej ⅓ od razu dwa.</p>' : ''}<div class="rows">${KREGI.map((k) => { const open = k.n <= max; return `<button class="rw sl${cur === k.n ? ' on' : ''}" aria-pressed="${cur === k.n}" data-act="kragset" data-n="${k.n}" ${open ? '' : 'disabled'}>${medalSVG(k.n, 40)}<span><strong>${k.n ? `Krąg ${k.n}: ${esc(KRAG_MEDAL[k.n].name)}` : 'Bez kręgu'}</strong><span>${k.n === 0 ? 'Zwykła wyprawa.' : k.n === 4 ? 'Elity i strażnicy mają +20% życia.' : esc(k.desc)}</span></span>${cur === k.n ? chip('wybrany', 'ok') : open ? '' : uiSVG('lock', 20)}</button>`; }).join('')}</div>`;
}
function dailyModal({ profile: p, today, save }) {
  const d = p.daily?.date === today ? p.daily : null, tr = FLAGS.v23 ? SZLAKI[dailyTrail(today)] : null;
  return `${head('Wyzwanie dnia', today.split('-').reverse().join('.'))}
    <p>Dziś wszyscy grają tę samą wyprawę: te same drzwi, wrogowie i nagrody. Bez Warsztatu i bez wybranej postaci, na Kręgu 1. Liczy się tylko wynik.</p>
    ${tr ? `<div class="rows">${row(`<i class="oi">${uiSVG(tr.icon, 32)}</i>`, `Dziś Szlak ${esc(tr.name)}`, `${esc(tr.plus)} <em>${esc(tr.minus)}</em>`, tr.col)}</div>` : ''}
    <div class="stat20"><span><b>${d ? d.best : '–'}</b>dziś najlepiej</span><span><b>${d ? d.tries : 0}</b>${pl(d ? d.tries : 0, 'próba', 'próby', 'prób')}</span></div>
    ${save ? `<p class="say">Masz rozpoczętą wyprawę (${esc(save.where)}). Zakończy się i dostaniesz za nią ${odl(save.shards)}.</p>` : ''}
    ${btn('dailygo', d ? 'Popraw wynik' : 'Zaczynam', { cls: 'go' })}`;
}

// ---------- ustawienia, zapis, poradnik ----------
const seg = (act, list, cur, label, extra = '') => `<div class="seg s${list.length}" role="group" aria-label="${label}">${list.map(([v, t]) => `<button class="${cur === v ? 'on' : ''}" aria-pressed="${cur === v}" data-act="${act}" data-v="${v}" ${extra}>${t}</button>`).join('')}</div>`;
export const VER_NAME = { H: '2.3', G: '2.2', F: '2.1', E: '2.0', D: '1.6', C: '0.9', B: '0.8' };
function settingsModal(ctx) {
  const { profile: p, vol = { music: 0.6, sfx: 0.8 }, muted, ver, inRun, pt, diaryOn } = ctx, near = (x) => [0, 0.25, 0.5, 0.75, 1].reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
  const steps = [[0, 'wył.'], [0.25, '25'], [0.5, '50'], [0.75, '75'], [1, '100']];
  return `${head('Opcje')}
    ${btn('sound', muted ? 'Włącz dźwięk' : 'Wycisz wszystko', { cls: muted ? 'go sm' : 'sm', icon: muted ? 'mute' : 'sound' })}
    <h3>Muzyka</h3>${seg('vol', steps, near(vol.music), 'Głośność muzyki', 'data-k="music"')}
    <h3>Efekty</h3>${seg('vol', steps, near(vol.sfx), 'Głośność efektów', 'data-k="sfx"')}
    <h3>Wibracje</h3>${canBuzz() ? seg('haptics', [[1, 'Włączone'], [0, 'Wyłączone']], p.haptics === false ? 0 : 1, 'Wibracje') : '<p class="say">Ta przeglądarka nie potrafi wibrować (tak ma na przykład każdy iPhone).</p>'}
    ${'EFGH'.includes(ver) ? '' : `<h3>Oprawa graficzna</h3>${seg('art', [[3, 'Nowa'], [2, 'Poprzednia']], p.art === 2 ? 2 : 3, 'Oprawa graficzna')}`}
    <div class="grid2">${btn('howto', 'Poradnik', { cls: 'sm', icon: 'help' })}${pt?.active ? '' : btn('transfer', 'Przenieś zapis', { cls: 'sm', icon: 'save' })}${inRun ? '' : btn('credits', 'O grze', { cls: 'sm', icon: 'codex' })}${inRun || pt?.active ? '' : btn('ptsetup', 'Testy z graczami', { cls: 'sm', icon: 'quests' })}</div>
    ${diaryOn && !inRun && !pt?.active ? btn('diary', 'Dziennik powrotów', { cls: 'sm', icon: 'daily' }) : ''}
    ${inRun ? '' : `<h3>Wersja zasad</h3>${seg('ver', Object.entries(VER_NAME), ver, 'Wersja zasad')}<p class="say">Starsze wersje zostają do porównań. Rozpoczęta wyprawa zawsze kończy się na zasadach, na których powstała.</p>`}
    <p class="say">Na iPhonie przełącznik wyciszenia z boku telefonu wycisza też grę.</p>`;
}
const howtoModal = ({ profile: p, run }) => `${head('Poradnik')}${basics(is21(run), is22(run), is23(run)).map(([ic, t, d]) => row(`<i class="oi">${uiSVG(ic, 28)}</i>`, t, d)).join('')}
  ${lessonIds(is21(run), p.seen, is23(run)).length ? `<h3>Spotkane w walce</h3>${lessonIds(is21(run), p.seen, is23(run)).map((id) => row(`<i class="oi">${uiSVG(LESSONS[id].icon, 26)}</i>`, esc(LESSONS[id].title), esc(lessonText(id, is23(run))))).join('')}` : ''}
  <h3>Co zostaje po wyprawie</h3>${row(`<i class="oi">${uiSVG('shard', 28)}</i>`, 'Na zawsze', 'Odłamki, odblokowane runy, moce i postacie, ulepszenia z Warsztatu, Kręgi, rekordy i wpisy w Kodeksie.')}${row(`<i class="oi">${uiSVG('bag', 28)}</i>`, 'Tylko do końca wyprawy', `Życie, poziom, moce, runy, relikty, worek i złoto. Pancerz działa tylko w walce${run ? `, a jego limit to ${G.blockCap(run)}` : ' (limit: połowa życia)'}.`)}`;
const transferModal = ({ code, msg, ok }) => `${head('Przenieś zapis')}
  <p>Zapis jest w tej przeglądarce. Skopiuj kod i wklej go w grze na innym urządzeniu. Kod zawiera tylko postęp w grze.</p>
  <textarea id="savecode" readonly rows="3" spellcheck="false" aria-label="Kod zapisu">${esc(code || '')}</textarea>
  ${btn('copycode', 'Kopiuj kod', { cls: 'go' })}
  <h3>Mam kod z innego urządzenia</h3>
  <textarea id="importcode" rows="3" spellcheck="false" placeholder="RNM1:…" aria-label="Wklej kod zapisu"></textarea>
  ${btn('importcode', 'Wczytaj kod', { sub: 'zastąpi zapis na tym urządzeniu' })}
  ${msg ? `<p class="msg ${ok ? 'ok' : 'bad'}" role="status">${esc(msg)}</p>` : ''}`;
const creditsModal = () => `${head('O grze', `Runomur ${VERSION}`)}
  <p>Grafika, dźwięk i muzyka powstają z kodu tej gry. Nie ma w niej cudzych obrazów ani nagrań.</p>
  <p>Kroje pisma: <b>Texturina</b> i <b>Baloo 2</b>, na licencji SIL Open Font License 1.1 (pełny tekst jest w plikach gry).</p>
  <p>Gra działa bez konta i nie wysyła żadnych danych. Postęp jest tylko w pamięci tej przeglądarki.</p>`;

// ---------- pauza i potwierdzenia ----------
// 2.1: zlecenia, z którymi ruszyła ta wyprawa
function questsModal({ run, profile: p }) {
  return `${head('Zlecenia', 'na tę wyprawę')}<div class="rows">${questState(p, run).map((x) => questRow(x)).join('')}</div><p class="say">Wykonane zostają wykonane, nawet gdy przegrasz. Odłamki dostaniesz po wyprawie.</p>`;
}
function pauseModal({ run, pt, muted, profile: p }) {
  const f = run?.fight, qs = run?.q?.length ? questState(p, run) : null;
  return `${head('Pauza', '', false)}
    ${btn('close', 'Wróć do gry', { cls: 'go' })}
    <div class="grid2">${btn('build', 'Zestaw', { cls: 'sm', icon: 'link' })}${btn('bag', 'Worek', { cls: 'sm', icon: 'bag', sub: f ? `zostało ${f.draw.length} z ${run.bag.length}` : '' })}${btn('howto', 'Poradnik', { cls: 'sm', icon: 'help' })}${btn('settings', 'Opcje', { cls: 'sm', icon: 'gear', sub: muted ? 'dźwięk wyciszony' : '' })}${qs ? btn('quests', 'Zlecenia', { cls: 'sm wide', icon: 'quests', sub: `wykonane ${qs.filter((x) => x.done).length} z ${qs.length}` }) : ''}</div>
    ${btn('home', 'Menu główne', { sub: 'wyprawa zostaje zapisana' })}
    ${pt?.active ? btn('ptend', 'Zakończ sesję testu (prowadzący)', { cls: 'red sm' }) : ''}
    ${btn('abandon', 'Zakończ wyprawę', { cls: 'red sm' })}`;
}
const confirm = (t, d, yes, act, { data = '', no = 'Wróć', red = true, extra = '' } = {}) => `${head(t, '', false)}<p>${d}</p>${extra}${btn(act, yes, { cls: red ? 'red' : 'go', data })}${btn('close', no, { cls: red ? 'go' : '' })}`;

const MODALS = {
  pause: pauseModal, quests: questsModal, bag: bagModal, work: workModal, evcolor: colorModal, evrune: giveModal, swap: swapModal, build: buildModal, enemy: enemyModal, runeinfo: runeModal, splot: splotModal, found: foundModal,
  classes: classesModal, starts: startsModal, kregi: kregiModal, daily: dailyModal, settings: settingsModal, howto: howtoModal, transfer: transferModal, credits: creditsModal,
  confirmAbandon: ({ run }) => confirm('Zakończyć wyprawę?', `Dostaniesz ${odl(G.runShards(run))} za przebyte piętra. Tej wyprawy nie da się potem wznowić.`, 'Zakończ', 'abandonYes'),
  confirmNew: ({ save, next, reg }) => confirm('Masz rozpoczętą wyprawę', `${esc(save.where)}, ${save.hp} z ${save.maxHp} życia. Nowa wyprawa ją zakończy, a ty dostaniesz za nią ${odl(save.shards)}.`, 'Zacznij nową', 'newyes', { data: `data-next="${next}" data-r="${reg || 0}"`, no: 'Zostaw tamtą' }),
  confirmImport: ({ where }) => confirm('Wczytać ten zapis?', `Zastąpi obecny postęp na tym urządzeniu. W kodzie: ${esc(where)}.`, 'Wczytaj', 'importyes'),
  // Zapis i awarie (js/guard.js, main.js)
  badsave: ({ n }) => `${head('Zapisanej wyprawy nie da się wczytać', '', false)}<p>Jest uszkodzona albo pochodzi z nowszej wersji gry. Twoje runy, Zlecenia i Warsztat są bezpieczne.${n ? ` Za przebyte piętra dostajesz ${odl(n)}.` : ''}</p>${btn('close', 'Rozumiem', { cls: 'go' })}`,
  crash: ({ twice, saved }) => `${head(twice ? 'Ta wyprawa dalej się zacina' : 'Coś się zacięło', '', false)}<p>${!saved ? 'To błąd gry, a nie twój. Twój stały postęp jest zapisany.' : twice ? 'Możesz ją zakończyć i dostać odłamki za przebyte piętra. Stały postęp jest bezpieczny.' : 'To błąd gry, a nie twój. Gra zapisuje się po każdym ruchu, więc wyprawa wróci w tym samym miejscu.'}</p>${saved ? btn('crashload', 'Wczytaj ponownie', { cls: twice ? '' : 'go' }) : ''}${saved && twice ? btn('crashquit', 'Zakończ wyprawę', { cls: 'go' }) : btn('crashmenu', 'Wróć do menu', { cls: saved ? '' : 'go' })}`,
  confirmClear: ({ n }) => confirm('Usunąć wyniki testów?', `Z tego urządzenia znikną wszystkie sesje (${n}). Skopiuj je najpierw, jeśli są potrzebne.`, 'Usuń', 'ptclearyes'),
  confirmDiary: () => confirm('Wyłączyć dziennik?', 'Zapisane dni gry znikną z tego urządzenia. Skopiuj dziennik wcześniej, jeśli ktoś na niego czeka. Postęp w grze zostaje.', 'Wyłącz', 'diaryoffyes'),
};
const SMALL = ['badsave', 'crash', 'pause', 'confirmAbandon', 'confirmNew', 'confirmImport', 'confirmClear', 'confirmDiary', 'splot', 'found', 'credits', 'daily'];
export const hasModal = (k) => !!MODALS[k];
export function renderModal20(el, kind, ctx) {
  const same = el.dataset.kind === kind && !el.hidden, y = same ? el.querySelector('.sheet20')?.scrollTop || 0 : 0;
  el.innerHTML = `<div class="sheet20 m-${kind}${SMALL.includes(kind) ? ' mid' : ''}${same ? ' still' : ''}" role="dialog" aria-modal="true" tabindex="-1">${MODALS[kind](ctx)}</div>`;
  el.dataset.kind = kind; el.hidden = false; hydrate(el);
  const sh = el.firstElementChild, at = !same && ctx.at && sh.querySelector(`[data-at="${ctx.at}"]`); sh.scrollTop = at ? at.getBoundingClientRect().top - sh.getBoundingClientRect().top - 8 : y; // kafelek szlaku otwiera okno od razu na szlakach
  if (!same) { if (kind === 'splot') sfx.splot(); else if (kind === 'found') sfx.reveal(Math.max(1, ...ctx.got.cards.map((c) => (c.k === 'rune' ? RUNES[c.id].tier : 2)))); sh.focus({ preventScroll: true }); }
  tickScenes(performance.now() + 100);
}
