// Runomur — ekrany interfejsu (DOM): tytuł, mapa pięter, nagrody, sklep, odpoczynek, worek, koniec.
import * as G from './core.js';
import { ZONES, zoneOf, RUNES, ENEMIES, ACT1, COLOR_NAME, ECON, START_HP, KREGI, UPGRADES, EVENTS, COMBOS, CHALLENGES, TRAITS, LEVEL_DESC, LEVEL_MAX, POWERS, POWER_SLOTS, ELITE_HP, CLASSES, QUESTS, KAPRYSY } from './data.js';
import { pieceCanvas, spriteCanvas, runeGlyphSVG, icon } from './art.js';
import { intentInfo } from './fight.js';
import { SURVEY } from './survey.js';
import { mapV10, mapHeader, doorsV10, bossVictory, relicCard, atlasHtml, nextGoal, regionStrip } from './world.js';
import { REGIONS, ENEMIES as EN, RYTY, KRAG_MEDAL, CHECKPOINTS, WARSZTAT } from './data.js';
import { medalSVG, rytGlyphSVG } from './medal.js';
import { drawArena3 } from './arena3.js';
// 1.3: nagłówek menu — arena najdalszego regionu, do którego gracz doszedł (świat rośnie razem z graczem).
// 1.4: punkty kontrolne — regiony, od których wolno zacząć (strażnik poprzedniego regionu pokonany choć raz).
const cpOpen = (profile, r) => !!CHECKPOINTS[r] && !!profile.atlas?.bosses?.[CHECKPOINTS[r].need];
const cpList = (profile) => Object.keys(CHECKPOINTS).map(Number).filter((r) => cpOpen(profile, r));
// najdalszy punkt kontrolny nie dalej niż region, w którym skończył się bieg
const cpFor = (profile, reg) => cpList(profile).filter((r) => r <= reg).pop();
function startsHtml(profile) {
  const card = (r) => {
    const R = REGIONS[r], cp = CHECKPOINTS[r], open = cpOpen(profile, r), need = EN[cp.need];
    return `<button class="card cpcard${open ? '' : ' locked'}" style="--ac:${R.accent}" data-act="shortcut" data-r="${r}" ${open ? '' : 'disabled'}>
      <strong>${esc(R.name)}</strong><span>piętro ${cp.floor + 1} · ${cp.hp ? `+${cp.hp} maks. życia · ` : ''}${cp.gold} złota · poziom ${cp.hero}</span>
      <em>${open ? `Zestaw: ${cp.kit.length} wybory przed startem` : `Pokonaj raz: ${esc(need.name)}`}</em></button>`;
  };
  return `<section class="starts">
    <header><h2>Punkty kontrolne</h2><button class="ghost small" data-act="home">Wróć</button></header>
    <p class="lead">Zacznij od regionu, do którego już doszedłeś. Dostajesz zestaw, który nadrabia drogę. Wygrana się liczy (Atlas, odblokowania), ale awans kręgu daje tylko bieg od początku.</p>
    <div class="cards one">${Object.keys(CHECKPOINTS).map(Number).map(card).join('')}</div>
  </section>`;
}
// 1.4: Warsztat — trwałe ulepszenia za odłamki.
// 1.6: wybór postaci pod „Nowy bieg” — pojawia się po pierwszym pokonanym bossie.
function classPicker(profile) {
  const b = profile.atlas?.bosses || {};
  if (!b.murarz) return '';
  const open = (k) => !k.need || !!b[k.need];
  const cur = CLASSES[profile.cls] && open(CLASSES[profile.cls]) ? profile.cls : 'runolamacz', k = CLASSES[cur];
  return `<div class="clsbox"><div class="clsgrid">${Object.entries(CLASSES).map(([id, c]) => `<button class="clsbtn${id === cur ? ' on' : ''}" style="--cc:${c.col}" data-act="cls" data-c="${id}" aria-pressed="${id === cur}" ${open(c) ? '' : 'disabled'}><i class="wico" data-wicon="${c.icon}" data-wc="${c.col}"></i><span>${esc(c.name)}${open(c) ? '' : `<small>pokonaj: ${esc(ENEMIES[c.need].name)}</small>`}</span></button>`).join('')}</div>
    <p class="clsdesc">${esc(k.rule)}${k.cost ? ` <span>${esc(k.cost)}</span>` : ''}</p></div>`;
}
function zleceniaHtml(profile) {
  const got = profile.quests || {}, n = QUESTS.filter((q) => got[q.id]).length;
  return `<section class="warsztat"><header><h2>Zlecenia</h2><button class="ghost small" data-act="home">Wróć</button></header>
    <p class="lead">Wykonane: <b class="shardn">${n}/${QUESTS.length}</b>. Nagroda wpada na końcu biegu, w którym spełnisz cel. Bez terminów.</p>
    <div class="wlist">${QUESTS.map((q) => `<div class="wrow${got[q.id] ? ' qdone' : ''}"><div class="wtxt"><strong>${esc(q.name)}</strong><span>${esc(q.desc)}</span></div><b class="qrew">${got[q.id] ? '✓' : `+${q.shards} odł.`}</b></div>`).join('')}</div></section>`;
}
// 1.5: przycisk mówi, czy już coś można kupić, a jeśli nie — ile brakuje.
function shopHint(profile, free) {
  const costs = Object.entries(WARSZTAT).map(([id, u]) => u.cost[profile.meta?.[id] || 0]).filter((c) => c != null);
  if (!costs.length) return 'wszystko ulepszone';
  const min = Math.min(...costs), word = Object.values(profile.meta || {}).some(Boolean) ? 'kolejne' : 'pierwsze';
  return free >= min ? `możesz kupić ulepszenie (${free} odł.)` : `${free} z ${min} odł. na ${word} ulepszenie`;
}
function warsztatHtml(profile, free) {
  const row = (id) => {
    const d = WARSZTAT[id], lv = profile.meta?.[id] || 0, max = d.cost.length, cost = d.cost[lv];
    return `<div class="wrow"><i class="wico" data-wicon="${d.icon}"></i><div class="wtxt"><b>${esc(d.name)}</b> ${pips(lv, max)}
      <span>${lv ? esc(d.desc(lv)) : 'Jeszcze nie ulepszone'}${lv < max ? ` → <b>${esc(d.desc(lv + 1))}</b>` : ''}</span></div>
      ${lv < max ? `<button class="${free >= cost ? 'primary' : 'ghost'} small" data-act="metabuy" data-id="${id}" ${free >= cost ? '' : 'disabled'}>${cost} <small>odł.</small></button>` : '<em class="ok">maks.</em>'}</div>`;
  };
  return `<section class="warsztat">
    <header><h2>Warsztat</h2><button class="ghost small" data-act="home">Wróć</button></header>
    <p class="lead">Do wydania: <b class="shardn">${free}</b> odłamków. Ulepszenia działają w każdym kolejnym biegu (poza wyzwaniem dnia). Nowe runy odblokowują się dalej od wszystkich zdobytych odłamków — wydawanie ich nie cofa.</p>
    <div class="wlist">${Object.keys(WARSZTAT).map(row).join('')}</div>
  </section>`;
}
function bannerRegion(profile) { const b = profile.atlas?.bosses || {}; return b.hutnik || b.pierwszy ? 'korona' : b.szronowiec ? 'kuznie' : b.murarz ? 'krypty' : 'podgrodzie'; }

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function pieceDesc(p) {
  const counts = {};
  for (const c of p.cells) counts[c.c] = (counts[c.c] || 0) + 1;
  const parts = Object.entries(counts).map(([c, n]) => `${n}× ${COLOR_NAME[c].toLowerCase()}`);
  const sp = p.cells.filter((c) => c.s).map((c) => (c.s === 'bomb' ? 'bomba' : 'gwiazda'));
  if (p.curse) return 'Klątwa: sam gruz';
  return parts.join(', ') + (sp.length ? ' + ' + sp.join(', ') : '');
}

function slotPieceNode(p, px = 18) { return pieceCanvas(G.pieceCells(p, 0), px); }

function runeChip(id, extra = '') {
  const r = RUNES[id];
  return `<button class="rune" data-act="runeinfo" data-id="${id}" ${extra}>${runeGlyphSVG(id, r.tier, 34)}<span>${esc(r.name)}</span></button>`;
}

function hpBar(run) {
  const pct = Math.round((run.hp / run.maxHp) * 100);
  return `<div class="hpbar" aria-label="Życie ${run.hp} z ${run.maxHp}"><div style="width:${pct}%"></div><b>${run.hp} / ${run.maxHp}</b></div>`;
}

const ROMAN = ['', 'I', 'II', 'III'];
function pips(l, max = LEVEL_MAX) { l = Math.max(0, Math.min(max, l)); return `<i class="pips">${'<b></b>'.repeat(l)}${'<b class="off"></b>'.repeat(max - l)}</i>`; }
// 0.8: mistrzostwo kolorów — wzrost siły widoczny na każdym ekranie między walkami.
// Podsumowanie biegu (0.8.1): najmocniejszy cios w każdej walce. Jedna seria, jeden kolor (złoto gry),
// etykiety tylko na pierwszym, najlepszym i ostatnim słupku; dotknięcie słupka pokazuje szczegóły pod wykresem.
const fmtFl = (h) => `piętro ${h.fl + 1}${h.kind === 'elite' ? ' (elita)' : h.kind === 'boss' ? ' (boss)' : ''}`;
const val = (x) => x.avg ?? x.best; // 0.8.2: średnia siła ciosu w walce (rośnie równo); stare zapisy: najlepszy cios
function runSummary(run) {
  const h = (run.hist || []).filter((x) => val(x) > 0 || !x.won);
  if (h.length < 2) return '';
  const max = Math.max(...h.map(val), 1);
  const iMax = h.findIndex((x) => val(x) === max);
  const first = val(h[0]);
  const W = 300, H = 130, top = 18, bot = 18, gap = 2;
  const bw = Math.min(30, (W - gap * (h.length - 1)) / h.length);
  const x0 = (W - (bw * h.length + gap * (h.length - 1))) / 2;
  const y = (v) => top + (H - top - bot) * (1 - v / max);
  const bar = (x, v) => {
    const yy = y(v), base = H - bot, r = Math.min(4, bw / 2, base - yy);
    return `M${x},${base}V${yy + r}Q${x},${yy} ${x + r},${yy}H${x + bw - r}Q${x + bw},${yy} ${x + bw},${yy + r}V${base}Z`;
  };
  const show = new Set([0, iMax, h.length - 1]);
  const bars = h.map((x, i) => {
    const bx = x0 + i * (bw + gap);
    const v = Math.max(val(x), max * 0.02);
    return `<g class="rc-bar${x.won ? '' : ' lost'}" data-i="${i}" tabindex="0" role="button" aria-label="${esc(fmtFl(x))}: ${val(x)}">
      <rect x="${bx - gap / 2}" y="0" width="${bw + gap}" height="${H}" fill="transparent"/>
      <path d="${bar(bx, v)}"/>
      ${show.has(i) ? `<text x="${bx + bw / 2}" y="${y(v) - 5}" text-anchor="middle" class="rc-v">${val(x)}</text>` : ''}
      <text x="${bx + bw / 2}" y="${H - 4}" text-anchor="middle" class="rc-f">${x.fl + 1}</text></g>`;
  }).join('');
  const ratio = first > 0 ? max / first : 0;
  return `<div class="runsum">
    <h3>Twoja siła w tym biegu</h3>
    <p class="rs-lead">Średni cios: <b>${first}</b> na starcie → <b>${max}</b> w szczycie${ratio >= 1.3 ? ` <span>(×${ratio.toFixed(1).replace('.', ',')})</span>` : ''}${run.hero > 1 ? ` · poziom bohatera <b>${run.hero}</b>` : ''}</p>
    <svg viewBox="0 0 ${W} ${H}" class="rc" role="img" aria-label="Średnia siła ciosu w każdej walce: ${h.map(val).join(', ')}">
      <line x1="0" x2="${W}" y1="${H - bot}" y2="${H - bot}" class="rc-axis"/>${bars}</svg>
    <p class="rs-note">Słupek = średni cios w walce · liczby pod słupkami to piętra${h.some((x) => !x.won) ? ' · szary słupek: przegrana walka' : ''} · dotknij słupka, by zobaczyć szczegóły</p>
    <p class="rs-cap">Najmocniejszy cios biegu: <b>${Math.max(...h.map((x) => x.best))}</b> (${esc(fmtFl(h.reduce((a, b) => (b.best > a.best ? b : a))))})</p>
    ${levelsBar(run)}
  </div>`;
}
// 0.9: twoje moce — zawsze widać, co już masz i co możesz ulepszyć.
function powersBar(run) {
  if (!run.v9) return '';
  const chips = [...Array(run.slots || POWER_SLOTS)].map((_, i) => {
    const p = run.powers[i];
    if (!p) return '<span class="pw empty">pusty slot</span>';
    const d = POWERS[p.id];
    return `<button class="pw" style="--pc:${d.col}" data-act="powers"><i data-pwicon="${p.id}"></i>${esc(p.lv >= 2 ? d.evo : d.name)}${p.lv >= 2 ? ' ★' : ''}</button>`;
  }).join('');
  return `<div class="pws" aria-label="Twoje moce">${chips}</div>${rytyBar(run)}`;
}
// 1.3: wyryte Ryty — pasek pod mocami (tylko gdy jakiś jest).
function rytyBar(run) {
  const ids = Object.keys(run.ryty || {}).filter((id) => run.ryty[id] > 0 && RYTY[id]);
  if (!ids.length) return '';
  return `<div class="ryty" aria-label="Twoje Ryty">${ids.map((id) => `<span class="ry" title="${esc(RYTY[id].name)}: ${esc(RYTY[id].desc(run.ryty[id]))}">${rytGlyphSVG(id, 22)}<b>×${run.ryty[id]}</b><small>${esc(RYTY[id].desc(run.ryty[id]))}</small></span>`).join('')}</div>`;
}
function levelsBar(run) {
  if (run.v9) return powersBar(run);
  if (!run.v8 || !run.lv) return '';
  return `<div class="lvls" aria-label="Mistrzostwo kolorów">${['r', 'b', 'g', 'y'].map((c) => `<span class="lv lv-${c} ${run.lv[c] ? "" : "zero"}"><span class="dot c-${c}"></span>${COLOR_NAME[c]} ${pips(run.lv[c])}</span>`).join('')}</div>`;
}
function statusBar(run) {
  return `${levelsBar(run)}<div class="status">
    ${hpBar(run)}
    <div class="gold"><i class="coin"></i>${run.gold}</div>
    <button class="ghost small" data-act="bag">Worek (${run.bag.length})</button>
  </div>
  ${run.runes.length ? `<div class="runes">${run.runes.map((id) => runeChip(id)).join('')}</div>` : ''}`;
}

function floorTrack(run) {
  const plan = G.actPlan(run);
  return `<div class="track" aria-label="Piętro ${run.floor + 1} z ${plan.length}">${plan.map((f, i) => {
    const cls = i < run.floor ? 'done' : i === run.floor ? 'now' : '';
    return `<span class="${cls} ${f[0] === 'boss' ? 'boss' : ''}"></span>`;
  }).join('')}</div>`;
}

const DOOR = {
  fight: { t: 'Walka', r: 'Nagroda: złoto i nowy element' },
  elite: { t: 'Elita', r: 'Trudniej. Nagroda: runa' },
  boss: { t: 'Boss', r: 'Strażnik piętra. Pokonaj, by wygrać' },
  event: { t: 'Zdarzenie', r: 'Ryzyko albo okazja — zawsze z bezpiecznym wyjściem' },
  shop: { t: 'Sklep', r: 'Kup elementy i runy, usuń słaby element' },
  rest: { t: 'Ognisko', r: `Odpocznij (+${Math.round(ECON.restHealPct * 100)}% życia) albo przemień element` },
};

// 0.9: drzwi mówią wprost, co zyskujesz i co ryzykujesz.
function doorHintV9(d) {
  if (d.type === 'elite') return `<b>Ryzyko:</b> trudna walka, bez odpoczynku.<br><b>Zysk:</b> 2 wybory (pewna moc albo ewolucja mocy) i +${ELITE_HP} maks. życia na stałe.`;
  if (d.rest) return `<b>Bezpieczniej.</b> Po walce odpoczynek +${d.rest} życia.<br>1 wybór, moc tylko czasem.`;
  return 'Nagroda: 1 karta do wyboru.';
}
// Zagrożenie za drzwiami: nowy gracz musi widzieć, że elita to ryzyko, zanim w nią wejdzie.
function dangerHtml(d, run) {
  const e = ENEMIES[d.enemy];
  const lvl = d.type === 'boss' || e.elite ? 3 : e.hp >= 40 ? 2 : 1;
  const low = run.hp / run.maxHp < 0.6;
  const warn = lvl === 3 && low && d.type !== 'boss' ? '<span class="warnhp">Masz mało życia!</span>' : '';
  return `<span class="danger d${lvl}" aria-label="Zagrożenie ${lvl} z 3">${'<i></i>'.repeat(lvl)}${'<i class="off"></i>'.repeat(3 - lvl)}</span>${warn}`;
}

export function renderScreen(el, name, ctx) {
  const { run, profile } = ctx;
  let html = '';
  if (name === 'title') {
    const best = profile.best ? `Rekord: ${profile.bestScore || 0} pkt · piętro ${profile.best}${profile.wins ? ` · zwycięstwa: ${profile.wins}` : ''}` : 'Przeciągaj runy. Czyść linie. Pokonaj Murarza.';
    html = `<section class="title">
      ${ctx.v10 ? `<div class="tbanner" data-banner="${bannerRegion(profile)}">` : ''}<div class="logo" aria-label="Runomur">${[...'RUNOMUR'].map((ch, i) => `<span style="--i:${i}">${ch}</span>`).join('')}</div>${ctx.v10 ? '</div>' : ''}
      <p class="tag">Ułóż runy w linie, by zranić wroga.</p>
      <div class="menu">
        ${ctx.hasSave ? '<button class="primary" data-act="continue">Kontynuuj bieg</button>' : ''}
        <button class="${ctx.hasSave ? 'ghost' : 'primary'}" data-act="new">Nowy bieg${profile.kragSel ? ` <small>krąg ${profile.kragSel}</small>` : ''}</button>
        ${ctx.v10 ? classPicker(profile) : ''}
        ${ctx.v10 && cpList(profile).length ? `<button class="ghost" data-act="starts">Punkty kontrolne <small>start od: ${cpList(profile).map((r) => esc(REGIONS[r].name.split(' ')[0])).join(', ')}</small></button>` : ''}
        ${ctx.v10 && profile.runs > 0 ? `<button class="ghost wbtn" data-act="warsztat">Warsztat <small>${shopHint(profile, ctx.shardsFree)}</small></button>` : ''}
        ${profile.krag > 0 ? `<div class="krag"><button class="ghost" data-act="krag" data-d="-1" ${profile.kragSel <= 0 ? 'disabled' : ''} aria-label="Niższy krąg">‹</button>
          <b class="kragm">${medalSVG(profile.kragSel || 0, 30)}<span>Krąg ${profile.kragSel || 0}<small>${esc(KRAG_MEDAL[profile.kragSel || 0].name)}</small></span></b>
          <button class="ghost" data-act="krag" data-d="1" ${profile.kragSel >= profile.krag ? 'disabled' : ''} aria-label="Wyższy krąg">›</button></div>
          <p class="kragdesc">${profile.kragSel ? esc(KREGI[profile.kragSel].desc) + (profile.kragSel > 1 ? ' + poprzednie' : '') : 'Bez utrudnień.'}</p>` : ''}
        ${profile.runs > 0 ? `<button class="ghost" data-act="daily">Wyzwanie dnia ${profile.daily?.date === ctx.today ? `<small>najlepiej ${profile.daily.best} pkt</small>` : '<small>nowe!</small>'}</button>` : ''}
        ${ctx.v10 ? `<button class="atlasbtn" data-act="atlas">Atlas i odblokowania <small>${(profile.atlas?.unlocks || []).length} odblokowane · ${Object.keys(profile.atlas?.bosses || {}).length}/${REGIONS.length} strażników</small></button>` : ''}
        ${ctx.v10 && profile.runs > 0 ? `<button class="ghost" data-act="zlecenia">Zlecenia <small>${QUESTS.filter((q) => profile.quests?.[q.id]).length}/${QUESTS.length}</small></button>` : ''}
        ${ctx.v8 ? `<button class="ghost" data-act="combos">Księga combosów <small>${Object.keys(profile.combos || {}).length}/${COMBOS.length}</small></button>` : ''}
        <button class="ghost" data-act="codex">Runy <small>${G.unlockedRunes(profile.shards).length}/${Object.keys(RUNES).length}</small></button>
        <button class="ghost" data-act="audio">Dźwięk i obraz${ctx.muted ? ' <small>wyciszone</small>' : ''}</button>
        ${ctx.pt?.active ? '' : '<button class="ghost" data-act="transfer">Przenieś zapis <small>na inne urządzenie</small></button>'}
        ${ctx.pt?.active ? '' : `<button class="ghost" data-act="ver">Wersja: <b>${ctx.v10 ? '1.6 — wyprawa' : ctx.v9 ? '0.9 — jeden akt' : '0.8.2 — bez mocy'}</b> <small>zmień</small></button>`}
        ${ctx.pt?.active ? '<button class="ghost danger" data-act="ptend">Zakończ sesję testu (prowadzący)</button>' : ''}
      </div>
      ${ctx.v10 && profile.runs > 0 ? `<div class="goal small"><small>Następny cel</small><b>${esc(nextGoal(profile).t)}</b><span>${esc(nextGoal(profile).r)}</span></div>` : ''}
      <p class="meta">${esc(best)}</p>
      <p class="meta small">Odłamki: ${ctx.v10 ? `${ctx.shardsFree} do wydania (zdobyte: ${profile.shards})` : profile.shards} · prototyp ${ctx.v10 ? '1.6' : ctx.v9 ? '0.9' : '0.8.2'}${ctx.pt?.active ? ` · test ${esc(ctx.pt.tester)} (${esc(ctx.pt.variant)})` : ''}</p>
      ${ctx.pt?.active ? '' : `<p class="meta small"><button class="link" data-act="ptsetup">Tryb testu z graczami (dla prowadzącego)</button>${ctx.pt?.sessions?.length ? ` · <button class="link" data-act="ptresults">Wyniki testów (${ctx.pt.sessions.length})</button>` : ''}</p>`}
    </section>`;
  } else if (name === 'map' && run.v10) {
    html = `<section class="map v10">
      <header>${mapHeader(run)}<button class="ghost small" data-act="pause">Menu</button></header>
      ${mapV10(run, profile)}
      <p class="lead">${run.doors.length > 1 ? 'Dokąd idziesz? Dotknij drzwi albo węzła na mapie.' : 'Jest tylko jedna droga.'}</p>
      ${doorsV10(run, dangerHtml)}
      ${run.moc > 0 ? `<p class="mocnote${run.moc >= 100 ? ' full' : ''}">${run.moc >= 100 ? 'Burza naładowana: odpalisz ją w następnej walce.' : `Energia Burzy ${run.moc}/100 przechodzi do następnej walki.`}</p>` : ''}
      ${statusBar(run)}
    </section>`;
  } else if (name === 'map') {
    html = `<section class="map">
      <header><h2>${run.v8 ? `<span class="zone-n">${esc(zoneOf(run.floor).name)}</span> ` : ''}Piętro ${run.floor + 1} <small>z ${ACT1.length}</small></h2><button class="ghost small" data-act="pause">Menu</button></header>
      ${floorTrack(run)}
      ${run.v8 && run.floor > 0 && zoneOf(run.floor).from === run.floor ? `<div class="zone-in z${ZONES.indexOf(zoneOf(run.floor))}"><b>Wkraczasz: ${esc(zoneOf(run.floor).name)}</b><span>${esc(zoneOf(run.floor).desc)}</span>${run.v9 && zoneOf(run.floor).from === 3 ? '<span class="zl ice">Nowość: <b>lód</b>. Wróg skuwa komórki — skuta przetrwa jedno czyszczenie linii. Młot rozbija lód od razu.</span>' : ''}<span class="zl">Twój poziom: <b>${run.hero}</b> (czyszczenia ×${(1 + 0.1 * (run.hero - 1)).toFixed(1).replace('.', ',')})</span></div>` : ''}
      <p class="lead">${run.doors.length > 1 ? 'Wybierz drzwi.' : 'Jest tylko jedna droga.'}</p>
      ${run.moc > 0 ? `<p class="mocnote${run.moc >= 100 ? ' full' : ''}">${run.moc >= 100 ? 'Burza naładowana: odpalisz ją w następnej walce.' : `${run.v9 ? 'Energia Burzy' : 'Moc'} ${run.moc}/100 przechodzi do następnej walki.`}</p>` : ''}
      <div class="doors">${run.doors.map((d, i) => {
        const e = d.enemy ? ENEMIES[d.enemy] : null;
        return `<button class="door ${d.type}" data-act="door" data-i="${i}">
          <div class="art" data-sprite="${d.enemy || ''}" data-kind="${d.type}"></div>
          <strong>${DOOR[d.type].t}</strong>
          ${e ? `<span class="foe">${esc(e.name)}</span>` : ''}
          ${e ? dangerHtml(d, run) : ''}
          ${d.trait ? `<span class="trait">${esc(TRAITS[d.trait].name)}</span>` : ''}
          ${e?.late && run.v8 ? '<span class="trait newfoe">Nowy wróg</span>' : ''}
          ${d.challenge ? `<span class="chal">★ ${esc(CHALLENGES[d.challenge].desc)}</span>` : ''}
          <span class="hint">${run.v9 && (d.type === 'fight' || d.type === 'elite') ? doorHintV9(d)
            : run.v8 && (d.type === 'fight' || d.type === 'elite') ? (d.type === 'elite' ? 'Trudniej. Nagroda: 2 wybory (runy)' : 'Nagroda: karta do wyboru') : d.type === 'rest' ? `Odpocznij (+${Math.round(G.kragMods(run.krag || 0).rest * 100)}% życia) albo przemień element` : DOOR[d.type].r}</span>
        </button>`;
      }).join('')}</div>
      ${statusBar(run)}
    </section>`;
  } else if (name === 'reward' && run.reward?.kind === 'boss') {
    html = bossVictory(run, cardHtml, powersBar, profile);
  } else if (name === 'reward' && run.reward?.cards) {
    html = rewardV8(run, ctx.newCombos || [], ctx.profile);
  } else if (name === 'reward') {
    const r = run.reward;
    html = `<section class="reward">
      <h2>Zwycięstwo!</h2>
      <p class="gotgold"><i class="coin"></i>+${r.gold} złota</p>
      ${r.pieces.length ? `<p class="lead">${r.upgrade ? 'Nowy element albo ulepszenie' : 'Wybierz element do worka'}</p>
        <div class="cards">${r.pieces.map((p, i) => `<button class="card" data-act="takepiece" data-i="${i}">
          <div class="pc" data-piece="${i}"></div><span>${esc(pieceDesc(p))}</span></button>`).join('')}</div>
        ${r.upgrade ? `<button class="card forge" data-act="forge"><div class="art ic-forge"></div><strong>Kuźnia: ${esc(UPGRADES[r.upgrade].name)}</strong><span>${esc(UPGRADES[r.upgrade].desc)}</span></button>` : ''}
        <button class="ghost" data-act="skip">Pomiń (+${ECON.skipPieceGold} złota)</button>
        <p class="note">Mniejszy worek = częściej trafiasz swoje najlepsze elementy.</p>` : ''}
      ${r.runes.length ? `<p class="lead">${run.floor === 0 ? 'Wybierz pierwszą runę — działa do końca biegu' : 'Wybierz runę'}</p>
        <div class="cards runecards">${r.runes.map((id, i) => `<button class="card rcard t${RUNES[id].tier}" data-act="takerune" data-i="${i}">
          ${runeGlyphSVG(id, RUNES[id].tier, 48)}<strong>${esc(RUNES[id].name)}</strong><span>${esc(RUNES[id].desc)}</span></button>`).join('')}</div>
        <button class="ghost" data-act="skip">Pomiń</button>` : ''}
    </section>`;
  } else if (name === 'event') {
    const ev = EVENTS[run.event.id];
    html = `<section class="event">
      <div class="art ic-event"></div>
      <h2>${esc(ev.title)}</h2>
      <p class="lead">${esc(ev.text)}</p>
      <div class="cards">${ev.opts.map((o) => `<button class="card big" data-act="eventopt" data-o="${o.id}" ${o.gold && run.gold < o.gold ? 'disabled' : ''}><strong>${esc(o.t)}</strong><span>${esc(o.d)}</span>${o.gold && run.gold < o.gold ? `<span class="need">Masz ${run.gold} z ${o.gold} złota</span>` : ''}</button>`).join('')}</div>
      ${statusBar(run)}
    </section>`;
  } else if (name === 'shop') {
    const s = run.shop;
    html = `<section class="shop">
      <header><h2>Sklep</h2><div class="gold big"><i class="coin"></i>${run.gold}</div></header>
      <p class="lead">Elementy</p>
      <div class="cards">${s.pieces.map((it, i) => `<button class="card ${it.sold ? 'sold' : ''}" data-act="buypiece" data-i="${i}" ${it.sold || run.gold < it.price ? 'disabled' : ''}>
        <div class="pc" data-shoppiece="${i}"></div><span>${esc(pieceDesc(it.p))}</span><em><i class="coin"></i>${it.sold ? 'sprzedane' : it.price}</em></button>`).join('')}</div>
      <p class="lead">Runy</p>
      <div class="cards runecards">${s.runes.map((it, i) => `<button class="card rcard t${RUNES[it.id].tier} ${it.sold ? 'sold' : ''}" data-act="buyrune" data-i="${i}" ${it.sold || run.gold < it.price ? 'disabled' : ''}>
        ${runeGlyphSVG(it.id, RUNES[it.id].tier, 40)}<strong>${esc(RUNES[it.id].name)}</strong><span>${esc(RUNES[it.id].desc)}</span><em><i class="coin"></i>${it.sold ? 'sprzedane' : it.price}</em></button>`).join('') || '<p class="note">Wszystkie dostępne runy już masz.</p>'}</div>
      <div class="row">
        <button class="ghost" data-act="remove" ${s.removed || run.gold < run.removeCost || run.bag.length <= 5 ? 'disabled' : ''}>Usuń element <small><i class="coin"></i>${run.removeCost}</small></button>
        <button class="primary" data-act="leave">Dalej</button>
      </div>
      ${statusBar(run)}
    </section>`;
  } else if (name === 'rest') {
    const heal = Math.min(run.maxHp - run.hp, Math.round(run.maxHp * G.kragMods(run.krag || 0).rest));
    html = `<section class="rest">
      <div class="fire" aria-hidden="true"><i></i><i></i><i></i></div>
      <h2>Ognisko</h2>
      <p class="lead">Jedna rzecz, zanim ruszysz dalej.</p>
      <div class="cards">
        <button class="card big" data-act="restheal"><strong>Odpocznij</strong><span>+${heal} życia</span></button>
        <button class="card big" data-act="recolor"><strong>Przemień</strong><span>Wybrany element w całości zmienia kolor</span></button>
      </div>
      ${statusBar(run)}
    </section>`;
  } else if (name === 'end') {
    const won = run.stage === 'won', crown = G.runCrown(run), wyp = !won && run.wyprawa;
    const st = run.stats;
    html = `<section class="end ${won ? 'won' : 'lost'}">
      ${run.v10 ? regionStrip(run, profile) : ''}
      <h2>${crown ? 'Korona Muru zdobyta!' : won ? (run.v10 ? 'Wyprawa wygrana!' : 'Murarz upadł!') : wyp ? 'Wyprawa wygrana — głębiej zabrakło sił' : 'Koniec biegu'}</h2>
      <p class="lead">${crown ? 'Pierwszy Murarz upadł. Wielki Mur jest wyłamany od podstaw po szczyt.' : won ? (run.v10 ? (run.shortcut ? 'Skrót zakończony.' : 'Murarz i Szronowiec pokonani. Za Kryptami czekają Kuźnie Żaru — następnym razem możesz iść głębiej.') : 'Wieża jest twoja. Następny bieg pójdzie z nowymi runami.') : run.v10 ? `Upadłeś w regionie ${esc(REGIONS[G.regionIndex(run)].name)}, piętro ${run.floor - REGIONS[G.regionIndex(run)].from + 1}${run.fight ? ` (${esc(EN[run.fight.enemy.id].name)})` : ''}.` : `Bieg skończył się na piętrze ${run.floor + 1} z ${ACT1.length}.`}</p>
      ${run.v10 && !run.daily && cpFor(profile, G.regionIndex(run)) != null ? `<button class="primary big cpagain" data-act="shortcut" data-r="${cpFor(profile, G.regionIndex(run))}">Wróć do: ${esc(REGIONS[cpFor(profile, G.regionIndex(run))].name)} <small>punkt kontrolny z zestawem</small></button>` : ''}
      ${ctx.firstKills?.length ? `<div class="unlockbig">${ctx.firstKills.map((u) => `<small>Odblokowane na zawsze</small><b>${esc(u.name)}</b><span>${esc(u.desc)}</span>`).join('')}</div>` : ''}
      ${run.v10 ? `<div class="goal small"><small>Następny cel</small><b>${esc(nextGoal(profile).t)}</b><span>${esc(nextGoal(profile).r)}</span></div>` : ''}
      <p class="score">${ctx.score} pkt<small>${ctx.daily ? `wyzwanie dnia · najlepiej dziś ${ctx.daily.best} pkt` : `rekord ${profile.bestScore} pkt`}</small></p>
      ${ctx.record ? '<p class="record">Nowy rekord!</p>' : ''}
      ${ctx.newKrag ? `<div class="newmedal">${medalSVG(ctx.newKrag, 56)}<p class="record">Odblokowano Krąg ${ctx.newKrag}: ${esc(KRAG_MEDAL[ctx.newKrag].name)}!</p></div><p class="note">${esc(KREGI[ctx.newKrag].desc)} Wybierzesz go w menu.</p>` : ''}
      <p class="shards">+${ctx.gained} odłamków</p>
      ${ctx.quests?.length ? `<div class="qdonebox"><small>Zlecenia wykonane</small>${ctx.quests.map((q) => `<span><b>${esc(q.name)}</b><i>+${q.shards} odł.</i></span>`).join('')}</div>` : ''}
      ${ctx.unlocked.length ? `<div class="unlock"><p>Nowe runy w puli:</p>${ctx.unlocked.map((id) => runeChip(id)).join('')}</div>` : ''}
      ${ctx.nextId ? `<div class="nextrune">${runeGlyphSVG(ctx.nextId, RUNES[ctx.nextId].tier, 34)}
        <div><p>Następna runa: <b>${esc(RUNES[ctx.nextId].name)}</b></p>
        <div class="bar"><i style="width:${Math.round(Math.min(1, ctx.progress) * 100)}%"></i></div>
        <small>jeszcze ${ctx.nextUnlock} odłamków</small></div></div>` : ''}
      ${run.v10 && ctx.shardsFree > 0 ? `<button class="ghost wbtn" data-act="warsztat">Warsztat <small>${shopHint(profile, ctx.shardsFree)}</small></button>` : ''}
      <div class="row"><button class="${run.v10 && !run.daily && cpFor(profile, G.regionIndex(run)) != null ? 'ghost' : 'primary'} big" data-act="again">${run.v10 && cpFor(profile, G.regionIndex(run)) != null ? 'Od początku' : 'Jeszcze raz'}</button>
      <button class="ghost" data-act="share">Udostępnij</button>${run.v10 ? '<button class="ghost" data-act="atlas">Atlas</button>' : ''}</div>
      ${runSummary(run)}
      <div class="stats">
        <div><b>${st.dmg}</b><span>obrażeń</span></div>
        <div><b>${st.bestHit}</b><span>najmocniejszy cios</span></div>
        <div><b>${st.bestCombo}</b><span>najdłuższa seria</span></div>
        <div><b>${st.clears}</b><span>wyczyszczone linie</span></div>
      </div>
      ${run.runes.length ? `<div class="runes">${run.runes.map((id) => runeChip(id)).join('')}</div>` : ''}
      <button class="ghost" data-act="home">Menu główne</button>
    </section>`;
  } else if (name === 'codex') {
    html = `<section class="codex">
      <header><h2>Runy</h2><button class="ghost small" data-act="home">Wróć</button></header>
      <p class="lead">Odłamki zdobywasz za każde piętro. Odblokowują nowe runy.</p>
      <div class="list">${Object.entries(RUNES).map(([id, r]) => {
        const open = r.atlas ? (profile.atlas?.unlocks || []).includes(r.atlas) : r.unlock <= profile.shards;
        return `<div class="entry ${open ? '' : 'locked'}">${runeGlyphSVG(id, r.tier, 40)}<div><strong>${open ? esc(r.name) : '???'}</strong><span>${open ? esc(r.desc) : r.atlas ? 'Odblokujesz, pokonując Mistrza Hutnika' : `Odblokujesz przy ${r.unlock} odłamkach`}</span></div></div>`;
      }).join('')}</div>
    </section>`;
  }
  else if (name === 'atlas') html = atlasHtml(profile);
  else if (name === 'starts') html = startsHtml(profile);
  else if (name === 'zlecenia') html = zleceniaHtml(profile);
  else if (name === 'warsztat') html = warsztatHtml(profile, ctx.shardsFree || 0);
  else if (name === 'ptsetup') html = ptSetup(ctx);
  else if (name === 'ptsurvey') html = ptSurvey(ctx);
  else if (name === 'ptresults') html = ptResults(ctx);
  el.innerHTML = html;
  hydrate(el, run);
}

// ---------- tryb testu z graczami ----------
function ptSetup(ctx) {
  const n = (ctx.pt?.sessions?.length || 0) + 1;
  return `<section class="pt">
    <header><h2>Test z graczem</h2><button class="ghost small" data-act="home">Wróć</button></header>
    <p class="lead">Ekran dla prowadzącego. Graczowi niczego nie tłumacz — podaj telefon dopiero po starcie.</p>
    <label class="field">Kod uczestnika (bez imienia)<input name="tester" value="P${n}" maxlength="12" autocomplete="off"></label>
    <fieldset class="field"><legend>Wersja gry</legend>
      <label><input type="radio" name="variant" value="A" checked> A — wersja bazowa 0.6 (punkt odniesienia)</label>
      <label><input type="radio" name="variant" value="B"> B — wersja 0.8.2 (nowy boss, grafika, muzyka, zatory z wyjaśnieniem, progresja i combosy)</label>
      <label><input type="radio" name="variant" value="C"> C — prototyp 0.9 (moce na planszy, lód w Kryptach, prostsze nagrody, wybór drogi)</label>
      <label><input type="radio" name="variant" value="D"> D — 1.0 (wyprawa: mapa 2 regionów, boss Szronowiec, relikty, Atlas)</label>
    </fieldset>
    <ul class="small dim">
      <li>Tester dostaje czysty profil: zobaczy grę jak nowy gracz. Twój postęp zostaje nietknięty.</li>
      <li>Zapisujemy tylko zdarzenia gry i czasy. Żadnych imion ani danych urządzenia poza rozmiarem ekranu.</li>
      <li>Koniec sesji: Menu (pauza) → „Zakończ sesję testu”. Potem ankieta.</li>
    </ul>
    <button class="primary" data-act="ptstart">Rozpocznij sesję</button>
  </section>`;
}

function ptSurvey(ctx) {
  const item = (it, i) => {
    const n = i + 1;
    let inp = '';
    if (it.type === 'text') inp = `<textarea name="q${n}" rows="2"></textarea>`;
    else if (it.type === 'scale') inp = `<div class="scale">${[1, 2, 3, 4, 5].map((v) => `<label><input type="radio" name="q${n}" value="${v}"><span>${v}</span></label>`).join('')}${it.na ? `<label class="na"><input type="radio" name="q${n}" value="na"><span>${esc(it.na)}</span></label>` : ''}</div><div class="scalelab"><span>wcale</span><span>bardzo</span></div><input name="c${n}" placeholder="Dlaczego? (opcjonalnie)">`;
    else inp = `<div class="choice">${it.opts.map((o) => `<label><input type="radio" name="q${n}" value="${esc(o)}"><span>${esc(o)}</span></label>`).join('')}</div>`;
    return `<li><p>${esc(it.q)}</p>${inp}</li>`;
  };
  return `<section class="pt">
    <header><h2>Ankieta</h2></header>
    <p class="lead">Krótko, własnymi słowami. Nie ma złych odpowiedzi — krytyka pomaga najbardziej.</p>
    <form onsubmit="return false"><ol class="survey">${SURVEY.map(item).join('')}</ol>
    <h3>Dla prowadzącego</h3>
    <label class="field">Gracz przerwał wcześniej? Minuta<input name="quitMin" inputmode="numeric" maxlength="4"></label>
    <label class="field">Powód przerwania<input name="quitWhy" maxlength="200"></label>
    <label class="field">Obserwacje (zawahania, błędne dotknięcia, emocje, cytaty)<textarea name="notes" rows="5"></textarea></label>
    <button class="primary" data-act="ptsave">Zapisz i zakończ sesję</button></form>
  </section>`;
}
function ptResults(ctx) {
  const ss = ctx.pt?.sessions || [];
  const row = (s) => `<details class="ptrow"><summary><b>${esc(s.tester)}</b> · wersja ${esc(s.variant)} · ${s.minutes} min · biegi ${s.runsStarted} (wygrane ${s.wins}) · walki ${s.fights}${s.ended ? '' : ' · <i>niezakończona</i>'}</summary>
    <ul class="small">
      <li>Ruchy ${s.moves}, mediana namysłu ${s.thinkMedianS ?? '–'} s, pauzy &gt; 20 s: ${s.longPauses}</li>
      <li>Ruchy z wybuchem ${s.clearsPct}%, Burze ${s.storms}, zatory ${s.stucks} (zawał ${s.collapses}, odrzucenie ${s.rerolls})</li>
      <li>Nietrafione upuszczenia ${s.misdrops}, obroty ${s.rotations}, „Jak grać” ${s.howto}×, „Jeszcze raz” ${s.again}×</li>
      <li>Porażki: ${s.deaths.length ? esc(s.deaths.join(', ')) : 'brak'}</li>
      <li>Boss: ${s.bossFights.length ? s.bossFights.map((b) => `${b.result === 'won' ? 'wygrana' : 'porażka'}, ${b.moves} ruchów, −${b.hpLost} życia`).join('; ') : 'nie doszedł'}</li>
      ${s.quit ? `<li>Przerwał: ${esc(s.quit.min || '?')} min — ${esc(s.quit.why || '')}</li>` : ''}
      ${s.notes ? `<li>Notatki: ${esc(s.notes)}</li>` : ''}
      ${s.surveyData ? `<li>Ankieta: ${Object.entries(s.surveyData).map(([k, v]) => `${k}: ${esc(v.v)}${v.c ? ` (${esc(v.c)})` : ''}`).join(' · ')}</li>` : '<li>Bez ankiety</li>'}
    </ul></details>`;
  return `<section class="pt">
    <header><h2>Wyniki testów</h2><button class="ghost small" data-act="home">Wróć</button></header>
    <p class="lead">${ss.length ? `Sesji: ${ss.length}. Dane są tylko na tym urządzeniu — wyeksportuj je.` : 'Brak zapisanych sesji.'}</p>
    ${ss.map(row).join('')}
    ${ss.length ? `<div class="row"><button class="primary" data-act="ptdownload">Pobierz plik JSON</button><button class="ghost" data-act="ptcopy">Kopiuj dane</button></div>
    <button class="ghost danger small" data-act="ptclear">Usuń dane testów</button>` : ''}
    <button class="ghost" data-act="ptsetup">Nowa sesja</button>
  </section>`;
}

// 0.8: nagroda jako karty. Każda karta mówi, co dokładnie się zmieni („przed → po”).
// Ile komórek danego koloru jest w worku: karta poziomu mówi, ile realnie da.
function bagCells(run, col) { return run.bag.filter((p) => !p.curse).reduce((n, p) => n + p.cells.filter((q) => q.c === col).length, 0); }
function cellWord(n) { const d = n % 10, h = n % 100; return n === 1 ? 'komórka' : d >= 2 && d <= 4 && (h < 12 || h > 14) ? 'komórki' : 'komórek'; }
function cardHtml(run, c, i) {
  const spent = !c.taken && run.reward && run.reward.picks <= 0; // wybór wykorzystany: reszta kart nie udaje przycisków
  const dis = c.taken || spent ? 'disabled' : '';
  const cls = c.taken ? (run.reward?.picks <= 0 ? ' chosen' : ' taken') : spent ? ' taken' : '';
  if (c.k === 'level') {
    const l = c.taken ? run.lv[c.c] - 1 : run.lv[c.c]; // wzięta karta pokazuje to, co dała
    return `<button class="card lcard lc-${c.c}${cls}" data-act="takecard" data-i="${i}" ${dis}><span class="dot big c-${c.c}"></span>
      <strong>${COLOR_NAME[c.c]} ${ROMAN[l + 1]}</strong>${pips(l + 1)}<span>${esc(LEVEL_DESC[c.c](l))} → <b>${esc(LEVEL_DESC[c.c](l + 1).replace(/^Komórka \S+ /, ''))}</b></span><em>${bagCells(run, c.c) ? `W worku: ${bagCells(run, c.c)} ${cellWord(bagCells(run, c.c))}` : 'W worku: 0 komórek — zbieraj takie elementy'}</em></button>`;
  }
  if (c.k === 'power' || c.k === 'evo') {
    const d = POWERS[c.id];
    const cost = c.k === 'power' ? d.cost[0] : d.cost[1];
    const body = c.k === 'power'
      ? `<strong>Nowa moc: ${esc(d.name)}</strong><span>${esc(d.desc[0])}</span><em>Koszt: ${cost} ${cost === 1 ? 'linia' : 'linie'} · przychodzi naładowana</em><small class="combo">${esc(d.combo)}</small>`
      : `<strong>Ewolucja: ${esc(d.name)} → ${esc(d.evo)} ★</strong><span>Teraz: ${esc(d.desc[0])}</span><span class="after"><b>Po:</b> ${esc(d.desc[1].replace(/^[^:]{1,12}: /, ''))}</span><em>Koszt: ${cost} linie · naładowana od razu</em>`;
    return `<button class="card pcard ${c.k}${cls}" style="--pc:${d.col}" data-act="takecard" data-i="${i}" ${dis}><i class="pwi" data-pwicon="${c.id}"></i>${body}</button>`;
  }
  if (c.k === 'relic') return relicCard(c, i, run.reward?.picks <= 0);
  if (c.k === 'ryt') {
    const d = RYTY[c.id], n = (run.ryty?.[c.id] || 0) - (c.taken ? 1 : 0);
    return `<button class="card ycard${cls}" style="--yc:${d.col}" data-act="takecard" data-i="${i}" ${dis}>${rytGlyphSVG(c.id, 48, n + 1)}<strong>${esc(d.name)}${n ? ` <small>${['', 'II', 'III', 'IV', 'V'][n]}</small>` : ''}</strong>
      ${n ? `<span>Teraz: ${esc(d.desc(n))}</span><span class="after"><b>Po:</b> ${esc(d.desc(n + 1))}</span>` : `<span>${esc(d.desc(1))}</span>`}<em>Ryt · sumuje się (${n + 1}/${d.max})</em></button>`;
  }
  if (c.k === 'piece') return `<button class="card${cls}" data-act="takecard" data-i="${i}" ${dis}><div class="pc" data-cardpiece="${i}"></div><strong>Nowy element</strong><span>${esc(pieceDesc(c.p))}</span></button>`;
  if (c.k === 'forge') return `<button class="card forge${cls}" data-act="takecard" data-i="${i}" ${dis}><div class="art ic-forge"></div><strong>Kuźnia: ${esc(UPGRADES[c.up].name)}</strong><span>${esc(UPGRADES[c.up].desc)}</span></button>`;
  return `<button class="card rcard t${RUNES[c.id].tier}${cls}" data-act="takecard" data-i="${i}" ${dis}>${runeGlyphSVG(c.id, RUNES[c.id].tier, 44)}<strong>${esc(RUNES[c.id].name)}</strong><span>${esc(RUNES[c.id].desc)}</span></button>`;
}
// 0.8.2: awans bohatera — osobny, wyraźny moment po każdej wygranej walce.
function levelUpHtml(run) {
  const u = run.reward?.up; if (!u) return '';
  const m = (l) => (1 + 0.1 * (l - 1)).toFixed(1).replace('.', ',');
  return `<div class="levelup"><span class="lu-k">AWANS!</span><span class="lu-n">Poziom ${u.from} → <b>${u.to}</b></span>
    <small>Wszystkie czyszczenia ×${m(u.to)} (było ×${m(u.from)})${u.to - u.from > 1 ? ' · elita: podwójny awans' : ''}</small></div>`;
}
// Postęp między biegami widoczny po każdej walce: odłamki tego biegu i pasek do następnej runy.
function metaHtml(run, profile) {
  if (!profile) return '';
  const got = G.floorsDone(run) + 1; // odłamki naliczane za każde ukończone piętro (patrz runShards)
  const now = profile.shards + got;
  const locked = Object.keys(RUNES).filter((id) => !RUNES[id].atlas && RUNES[id].unlock > profile.shards).sort((a, b) => RUNES[a].unlock - RUNES[b].unlock);
  const id = locked[0]; if (!id) return '';
  const prevAt = Object.values(RUNES).map((r) => r.unlock).filter((u) => u <= profile.shards).reduce((a, b) => Math.max(a, b), 0);
  const span = Math.max(1, RUNES[id].unlock - prevAt);
  const base = Math.min(1, (profile.shards - prevAt) / span), cur = Math.min(1, (now - prevAt) / span);
  return `<div class="meta-prog"><span>Odłamki z tego biegu: <b>+${got}</b> · następna runa: <b>${esc(RUNES[id].name)}</b>${now >= RUNES[id].unlock ? ' — <b class="ok">odblokujesz ją po biegu!</b>' : ''}</span>
    <div class="bar"><i class="was" style="width:${Math.round(base * 100)}%"></i><i class="new" style="left:${Math.round(base * 100)}%;width:${Math.round((cur - base) * 100)}%"></i></div></div>`;
}
function rewardV9(run, fresh) {
  const r = run.reward;
  const first = run.floor === 0 && r.kind !== 'start' && !run.powers.length;
  const start = r.kind === 'start', secret = r.kind === 'secret';
  const gains = start ? [] : [`<span><i class="coin"></i>+${r.gold} złota</span>`];
  if (r.up) gains.push(`<span class="g-lv">Poziom ${r.up.to} <small>czyszczenia ×${(1 + 0.1 * (r.up.to - 1)).toFixed(1).replace('.', ',')}</small></span>`);
  if (r.healed) gains.push(`<span class="g-hp">+${r.healed} życia <small>odpoczynek</small></span>`);
  if (r.hpUp) gains.push(`<span class="g-hp">+${r.hpUp} maks. życia <small>za elitę</small></span>`);
  if (r.rytHeal) gains.push(`<span class="g-hp">+${r.rytHeal} życia <small>Ryt Serca</small></span>`);
  const left = r.picks; // picks maleje przy każdym wyborze
  const st = r.steps ? `(${r.step}/${r.steps})` : '', evo = run.kitEvo;
  const KIT = { powers: `Zestaw Runołamacza ${st}: wybierz ${left > 1 ? left + ' moce' : '1 moc'}${evo ? ' — dostaniesz je od razu po ewolucji' : ''}.`, runes: `Zestaw Runołamacza ${st}: wybierz ${left > 1 ? left + ' runy' : '1 runę'}.`, relic: `Zestaw Runołamacza ${st}: wybierz relikt.`, ryty: `Zestaw Runołamacza ${st}: wybierz ${left > 1 ? left + ' Ryty' : '1 Ryt'}.` };
  if (r.kind === 'vault') gains.push(`<span><small>Zadałeś Skarbnikowi ${r.dmgDealt} obrażeń</small></span>`);
  const lead = r.kit ? KIT[r.kit] : start ? 'Start z mocą (Atlas): wybierz moc, z którą ruszasz na wyprawę.' : secret ? 'W komnacie leży dar poprzednich Runołamaczy. Weź jedną rzecz.' : first ? 'Wybierz swoją pierwszą moc. Użyjesz jej na planszy, gdy się naładuje.' : left > 1 ? `Wybierz ${left} karty` : r.took ? 'Wybierz jeszcze 1 kartę' : 'Wybierz 1 kartę';
  return `<section class="reward v9">
    <h2>${r.kit ? `Start: ${esc(REGIONS[G.regionIndex(run)].name)}` : start ? 'Przed wyprawą' : secret ? 'Ukryta Komnata' : r.kind === 'vault' ? 'Skarbiec' : 'Zwycięstwo!'}</h2>
    ${gains.length ? `<div class="gains">${gains.join('')}</div>` : ''}
    ${fresh.length ? `<p class="chres ok">Nowe combo: <b>${fresh.map((id) => esc(COMBOS.find((c) => c.id === id)?.name || id)).join(', ')}</b></p>` : ''}
    <p class="lead">${lead}</p>
    ${r.cards.some((c) => c.k === 'ryt') && !Object.keys(run.ryty || {}).length ? '<p class="chres ok rytnew">Nowość w głębi: <b>Ryty</b>. Wyryty Ryt działa do końca biegu, a ten sam Ryt wybrany ponownie się sumuje.</p>' : ''}
    <div class="cards">${r.cards.map((c, i) => cardHtml(run, c, i)).join('')}</div>
    ${(first || start) && !r.took ? '' : `<button class="ghost" data-act="skip">${r.took ? 'Dalej' : secret ? 'Zostaw' : `Pomiń (+${ECON.skipPieceGold} złota)`}</button>`}
    ${powersBar(run)}
  </section>`;
}
function rewardV8(run, fresh, profile) {
  if (run.v9) return rewardV9(run, fresh);
  const r = run.reward;
  const ch = r.ch ? CHALLENGES[r.ch.id] : null;
  const first = run.floor === 0;
  const lead = first ? (r.took ? 'Wybierz jeszcze 1 runę' : r.picks > 1 ? `Wybierz ${r.picks} runy — działają do końca biegu` : 'Wybierz pierwszą runę — działa do końca biegu') : r.picks > 1 ? `Wybierz ${r.picks} karty` : r.took ? 'Wybierz jeszcze 1 kartę' : 'Wybierz 1 kartę';
  return `<section class="reward">
    <h2>Zwycięstwo!</h2>
    ${levelUpHtml(run)}
    <p class="gotgold"><i class="coin"></i>+${r.gold} złota</p>
    ${r.best?.dmg ? `<p class="best">Najmocniejszy cios: <b>${r.best.dmg}</b>${r.best.parts.length ? ` <small>(${esc(r.best.parts.join(' · '))})</small>` : ''}</p>` : ''}
    ${ch ? `<p class="chres ${r.ch.done ? 'ok' : ''}">★ ${esc(ch.desc)}: ${r.ch.done ? '<b>spełnione — +1 wybór</b>' : 'nie tym razem'}</p>` : ''}
    ${r.kind === 'elite' ? '<p class="chres ok">Elita pokonana — +1 wybór</p>' : ''}
    ${fresh.length ? `<p class="chres ok">Nowe combo: <b>${fresh.map((id) => esc(COMBOS.find((c) => c.id === id)?.name || id)).join(', ')}</b> <button class="link" data-act="combos">Księga combosów</button></p>` : ''}
    <p class="lead">${lead}</p>
    <div class="cards">${r.cards.map((c, i) => cardHtml(run, c, i)).join('')}</div>
    <button class="ghost" data-act="skip">${r.took ? 'Dalej' : first ? 'Pomiń' : `Pomiń (+${ECON.skipPieceGold} złota)`}</button>
    ${levelsBar(run)}
    ${metaHtml(run, profile)}
  </section>`;
}

function powerIcon(id, px) {
  const c = document.createElement('canvas'), r = Math.min(3, window.devicePixelRatio || 1);
  c.width = c.height = px * r; c.style.width = c.style.height = px + 'px';
  const x = c.getContext('2d'); x.scale(r, r); icon(x, POWERS[id].icon, px / 2, px / 2, px * 0.8, POWERS[id].col);
  return c;
}
// Wstaw miniatury elementów i wrogów (canvas) po zbudowaniu HTML.
function hydrate(el, run) {
  const cap = el.querySelector('.rs-cap');
  el.querySelectorAll('.rc-bar').forEach((g) => {
    const show = () => {
      const x = run.hist.filter((q) => val(q) > 0 || !q.won)[+g.dataset.i];
      el.querySelectorAll('.rc-bar.on').forEach((o) => o.classList.remove('on')); g.classList.add('on');
      cap.textContent = `${fmtFl(x)}, ${ENEMIES[x.e]?.name || ''}: średnio ${val(x)}, najmocniej ${x.best}${x.parts.length ? ' (' + x.parts.join(' · ') + ')' : ''}${x.won ? '' : ' · porażka'}${x.ch ? ' · ★ wyzwanie' : ''}`;
    };
    g.addEventListener('pointerdown', show); g.addEventListener('focus', show);
  });
  el.querySelectorAll('[data-piece]').forEach((n) => n.append(slotPieceNode(run.reward.pieces[+n.dataset.piece], 20)));
  el.querySelectorAll('[data-cardpiece]').forEach((n) => n.append(slotPieceNode(run.reward.cards[+n.dataset.cardpiece].p, 20)));
  el.querySelectorAll('[data-shoppiece]').forEach((n) => n.append(slotPieceNode(run.shop.pieces[+n.dataset.shoppiece].p, 18)));
  el.querySelectorAll('[data-pwicon]').forEach((n) => n.append(powerIcon(n.dataset.pwicon, n.classList.contains('pwi') ? 34 : 18)));
  el.querySelectorAll('[data-wicon]').forEach((n) => {
    const px = 30, c = document.createElement('canvas'), r = Math.min(3, window.devicePixelRatio || 1);
    c.width = c.height = px * r; c.style.width = c.style.height = px + 'px';
    const x = c.getContext('2d'); x.scale(r, r); icon(x, n.dataset.wicon, px / 2, px / 2, px * 0.8, n.dataset.wc || '#ffd36b'); n.append(c);
  });
  el.querySelectorAll('[data-banner]').forEach((n) => {
    if (!document.body.classList.contains('art3')) { n.classList.add('flat'); return; }
    const w = Math.round(n.clientWidth || 360), h = Math.round(n.clientHeight || 140), dpr = Math.min(2, window.devicePixelRatio || 1);
    const c = document.createElement('canvas'); c.width = w * dpr; c.height = h * dpr; c.style.width = w + 'px'; c.style.height = h + 'px';
    const x = c.getContext('2d'); x.scale(dpr, dpr); drawArena3(x, n.dataset.banner, 0, 0, w, h, 0, { cx: w / 2 });
    n.prepend(c);
  });
  el.querySelectorAll('[data-sprite]').forEach((n) => {
    if (n.dataset.sprite) n.append(spriteCanvas(n.dataset.sprite, 92));
    else n.classList.add('ic-' + n.dataset.kind);
  });
}

// Okno modalne: worek, informacja o runie, pauza, wybór elementu.
export function renderModal(el, kind, ctx) {
  const { run } = ctx;
  let html = '';
  if (kind === 'bag' || kind === 'pickremove' || kind === 'pickrecolor' || kind === 'pickupgrade') {
    const up = kind === 'pickupgrade' ? (run.stage === 'reward' ? run.reward?.upgrade : run.event?.upgrade) : null;
    const title = kind === 'bag' ? 'Twój worek' : kind === 'pickremove' ? `Usuń element (${run.removeCost} złota)` : up ? `Kuźnia: ${UPGRADES[up].name} — który element?` : 'Który element przemienić?';
    const f = run.fight;
    const inDraw = f ? new Set(f.draw) : null;
    html = `<div class="sheet"><header><h3>${title}</h3><button class="ghost small" data-act="close">Zamknij</button></header>
      ${f && kind === 'bag' ? `<p class="note">Jasne: jeszcze w worku (${f.draw.length}). Przyciemnione: już zagrane w tym obiegu.</p>` : ''}
      <div class="bag">${run.bag.map((p) => `<button class="bp ${inDraw && !inDraw.has(p.uid) ? 'used' : ''}" data-act="${kind === 'bag' ? 'noop' : kind}" data-uid="${p.uid}" ${(kind === 'pickrecolor' && p.curse) || (up && !G.canUpgrade(p, up)) ? 'disabled' : ''}><div class="pc" data-bag="${p.uid}"></div></button>`).join('')}</div>
      ${up ? `<p class="note">${esc(UPGRADES[up].desc)}</p>` : ''}
      ${kind === 'pickrecolor' && ctx.pickedUid ? `<div class="colors">${['r', 'b', 'g', 'y'].map((c) => `<button class="col c-${c}" data-act="recolorto" data-c="${c}">${COLOR_NAME[c]}</button>`).join('')}</div>` : ''}
    </div>`;
  } else if (kind === 'runeinfo') {
    const r = RUNES[ctx.id];
    html = `<div class="sheet small"><div class="runeinfo">${runeGlyphSVG(ctx.id, r.tier, 64)}<div><h3>${esc(r.name)}</h3><p>${esc(r.desc)}</p></div></div>
      <button class="primary" data-act="close">OK</button></div>`;
  } else if (kind === 'pause') {
    html = `<div class="sheet small"><h3>Pauza</h3>
      <button class="primary" data-act="close">Wróć do gry</button>
      <button class="ghost" data-act="audio">Dźwięk i obraz${ctx.muted ? ' (wyciszone)' : ''}</button>
      ${run?.v9 && run.fight ? `<button class="ghost" data-act="powers">Twoje moce (${run.powers.length}/${run.slots || POWER_SLOTS})</button><button class="ghost" data-act="bag">Twój worek (${run.fight.draw.length}/${run.bag.length})</button>` : ''}
      <button class="ghost" data-act="howto">Jak grać</button>
      ${ctx.pt?.active ? '' : '<button class="ghost" data-act="transfer">Przenieś zapis (kod)</button>'}
      ${run?.v8 ? `<button class="ghost" data-act="combos">Księga combosów <small>${Object.keys(ctx.profile?.combos || {}).length}/${COMBOS.length}</small></button>` : ''}
      ${ctx.pt?.active ? '<button class="ghost danger" data-act="ptend">Zakończ sesję testu (prowadzący)</button>' : ''}
      <button class="ghost" data-act="home">Menu główne (bieg zostaje zapisany)</button>
      <button class="ghost danger" data-act="abandon">Porzuć bieg</button></div>`;
  } else if (kind === 'transfer') {
    // 1.0.2: zapis żyje w pamięci przeglądarki — kod pozwala przenieść profil i bieg (bez kont i danych osobowych).
    html = `<div class="sheet small"><header><h3>Przenieś zapis</h3><button class="ghost small" data-act="close">Zamknij</button></header>
      <p class="dim small">Skopiuj kod tutaj i wklej go w grze na innym urządzeniu lub w innej przeglądarce. Kod zawiera tylko postęp w grze.</p>
      <textarea id="savecode" readonly rows="4" spellcheck="false">${esc(ctx.code || '')}</textarea>
      <button class="primary" data-act="copycode">Kopiuj kod</button>
      <p class="dim small">Masz kod z innego urządzenia? Wklej go poniżej. <b>Zastąpi obecny zapis na tym urządzeniu.</b></p>
      <textarea id="importcode" rows="3" spellcheck="false" placeholder="RNM1:…"></textarea>
      <button class="ghost" data-act="importcode">Wczytaj kod</button>
      ${ctx.msg ? `<p class="small ${ctx.ok ? '' : 'danger'}">${esc(ctx.msg)}</p>` : ''}</div>`;
  } else if (kind === 'howto') {
    html = `<div class="sheet"><header><h3>Jak grać</h3><button class="ghost small" data-act="close">Zamknij</button></header>
      <ul class="howto">
        <li><b>Ułóż element:</b> przeciągnij go na planszę albo dotknij go, a potem dotknij pola. Okrągła strzałka w rogu obraca.</li>
        <li>Pełny <b>wiersz lub kolumna</b> znika, a jej runy działają: <span class="dot c-r"></span>ogień rani wroga, <span class="dot c-b"></span>lód daje pancerz, <span class="dot c-g"></span>mech leczy, <span class="dot c-y"></span>złoto to monety.</li>
        <li>Kilka linii naraz i <b>seria</b> czyszczeń z rzędu mnożą cios.</li>
        <li>Wróg działa co kilka ruchów: widzisz jego zamiar i licznik. <b>Pancerz</b> przyjmuje cios wroga, a potem znika w całości.</li>
        ${run?.v10 || !run ? `<li><b>Kolory się liczą:</b> od drugiej walki wróg jest <b>słaby</b> na jeden kolor (każda jego komórka w czyszczonej linii rani +${G.AFF_WEAK_BONUS}) i <b>odporny</b> na inny (te komórki nic nie dają). Para zmienia się co ${G.AFF_EVERY} akcje wroga — widać ją nad wrogiem i w podglądzie ciosu. Układaj linie z koloru słabości, a koloru odporności nie domykaj, dopóki się nie zmieni.</li>` : ''}
        <li><b>Znacznik z ikoną przy krawędzi planszy</b> to słaby punkt: wyczyść linię, przy której stoi, a przerwiesz zamiar wroga i zadasz ×2.</li>
        <li><b>${run?.v9 ? 'Burza' : 'Moc'}</b> (pasek z błyskawicą) to wskaźnik, nie przycisk. Każda wyczyszczona linia daje <b>+22%</b>, każdy krok serii <b>+10%</b>, rozbity słaby punkt <b>+25%</b>. Przy 100% następna linia sama ją odpala: wybuchają wszystkie runy w kolorach tej linii. Pasek przechodzi do następnej walki.</li>
        <li><b>Odrzuć</b> daje nową tackę, ale kosztuje ruch: wróg jest o krok bliżej.</li>
        ${run?.v9 ? '<li><b>Moce</b> (przyciski pod planszą): kropki pod mocą to liczba linii do naładowania — 1 linia = 1 kropka. Gdy wszystkie świecą, dotknij mocy i wskaż cel. Użycie nie kosztuje ruchu.</li><li>W <b>Kryptach</b> wróg skuwa komórki <b>lodem</b>: skuta przetrwa jedno czyszczenie linii, Młot rozbija ją od razu.</li><li><b>Elita</b> to ryzyko (bez odpoczynku), ale daje pewną moc lub ewolucję i +maks. życia. Zwykła walka obok niej jest bezpieczniejsza: odpoczynek po walce.</li>' : ''}
        ${run?.v8 ? '<li><b>Combosy</b> (krzyż, jednolita linia, czysta plansza…) mnożą cios. Odkryte trafiają do <b>Księgi combosów</b> w pauzie.</li><li>Po walce wybierasz <b>kartę</b>: mistrzostwo koloru (silniejsze komórki na cały bieg), element, Kuźnię albo runę. <b>★ Wyzwanie</b> na drzwiach daje dodatkowy wybór.</li>' : ''}
        <li>Po walce wybierasz nowy element do <b>worka</b> albo ulepszenie w <b>Kuźni</b>. Z elit wypadają <b>runy</b>, które zmieniają zasady. Drzwi „?” to zdarzenia.</li>
        ${run?.v10 || !run ? `<li><b>Pancerz</b> najwyżej połowa twojego maks. życia${run ? ` (teraz ${G.blockCap(run)})` : ''}.</li>
        <li><b>Strażnicy</b> (bossowie): jeden cios zabiera im najwyżej ⅓ życia, a przy połowie życia zatrzymują się i zmieniają fazę. Nadmiar ciosu przepada.</li>
        <li><b>Ryty</b> (od Kuźni Żaru): karty w nagrodach za walki i elity. Wyryty Ryt działa do końca biegu; ten sam wybrany ponownie się sumuje.</li>
        <li><b>Postęp między biegami</b>: odłamki wydajesz w <b>Warsztacie</b> na stałe ulepszenia (życie, złoto, Moc, odrzuty, Upór — powtórka przegranej walki). Po pokonaniu bossa regionu możesz zaczynać od następnego regionu (<b>Punkty kontrolne</b>) z zestawem nadrabiającym drogę.</li>
        <li><b>Postacie</b>: pokonani bossowie odblokowują nowe postacie z inną zasadą gry. <b>Zlecenia</b> dają jednorazowe odłamki, bez terminów.</li>
        <li><b>Kaprys strażnika</b>: boss, którego już kiedyś pokonałeś, wraca z jedną dodatkową zasadą. Widać ją na mapie od początku regionu; za zwycięstwo jest dodatkowe złoto i odłamki.</li>
        <li><b>Limit ciosu</b>: żaden pojedynczy cios wroga nie zabierze ci więcej niż 60% maksymalnego życia.</li>` : ''}
      </ul>
      <h4>Co zostaje między biegami</h4>
      <ul class="howto">
        <li><b>Zostaje:</b> odblokowania z Atlasu (np. moc Kielnia, Start z mocą), odłamki i odblokowane nimi runy, Kręgi trudności, rekordy, Księga combosów.</li>
        <li><b>Znika z końcem biegu:</b> poziom, moce, relikty, worek elementów, złoto, pasek Burzy.</li>
        <li>Zapis jest w tej przeglądarce. Żeby grać gdzie indziej, użyj <b>Przenieś zapis</b> w menu.</li>
      </ul></div>`;
  } else if (kind === 'enemy' && run.fight) {
    const f = run.fight, def = ENEMIES[f.enemy.id];
    const list = G.enemyIntents(run);
    const cur = f.enemy.ii % list.length;
    html = `<div class="sheet"><header><h3>${esc(def.name)}</h3><button class="ghost small" data-act="close">Zamknij</button></header>
      <p class="lead">Życie ${f.enemy.hp} / ${f.enemy.maxHp}${f.enemy.block ? ` · pancerz ${f.enemy.block}` : ''}. Wróg powtarza swoje zamiary w kółko:</p>
      <ol class="intents">${list.map((it, i) => {
        const v = { ...it, v: ['atk', 'multi', 'arm', 'heal'].includes(it.k) ? Math.round(it.v * f.enemy.scale) : it.v };
        const info = intentInfo(v);
        return `<li class="${i === cur ? 'cur' : ''}"><b>${esc(info.label)}</b> <small>${i === cur ? `za ${f.enemy.timer} ${f.enemy.timer === 1 ? 'ruch' : 'ruchy'}` : `co ${it.t} ${it.t === 1 ? 'ruch' : 'ruchy'}`}</small><span>${esc(info.desc)}</span></li>`;
      }).join('')}</ol>
      ${def.phase2 ? '<p class="note">Poniżej połowy życia zmienia taktykę.</p>' : ''}
      ${f.kap ? `<p class="note"><b>Kaprys — ${esc(KAPRYSY[f.kap].name)}:</b> ${esc(KAPRYSY[f.kap].desc)}</p>` : ''}
      ${f.trait ? `<p class="note"><b>${esc(TRAITS[f.trait].name)}:</b> ${esc(TRAITS[f.trait].desc)}</p>` : ''}
      ${f.enemy.aff ? `<p class="note"><b>Słaby na: ${esc(COLOR_NAME[f.enemy.aff.weak])}</b> (+${G.AFF_WEAK_BONUS} za komórkę) · <b>odporny na: ${esc(COLOR_NAME[f.enemy.aff.guard])}</b> (te komórki nic nie dają). Zmiana co ${G.AFF_EVERY} akcje wroga.</p>` : ''}
      ${f.enemy.resist ? `<p class="note"><b>Ognista skóra (${f.enemy.resist.left}):</b> ogień zadaje połowę, lód rani (2 za komórkę).</p>` : ''}
      ${f.ch ? `<p class="note">★ <b>Wyzwanie:</b> ${esc(CHALLENGES[f.ch.id].desc)}${f.ch.done ? ' — spełnione!' : ''}. Nagroda: dodatkowy wybór po walce.</p>` : ''}</div>`;
  } else if (kind === 'audio') {
    const v = ctx.vol || { music: 0.6, sfx: 0.8 };
    const steps = (k) => `<div class="vol" role="group" aria-label="${k === 'music' ? 'Głośność muzyki' : 'Głośność efektów'}">${[0, 0.25, 0.5, 0.75, 1].map((x) => `<button class="${Math.abs(v[k] - x) < 0.13 ? 'on' : ''}" data-act="vol" data-k="${k}" data-v="${x}">${x ? Math.round(x * 100) + '%' : 'wył.'}</button>`).join('')}</div>`;
    const art = ctx.art ? `<p class="vlab">Oprawa graficzna</p><div class="vol" role="group" aria-label="Oprawa graficzna">${[[3, 'Nowa (7.0)'], [2, 'Poprzednia']].map(([k, n]) => `<button class="${ctx.art === k ? 'on' : ''}" data-act="art" data-v="${k}">${n}</button>`).join('')}</div>` : '';
    html = `<div class="sheet small"><header><h3>Dźwięk i obraz</h3><button class="ghost small" data-act="close">Zamknij</button></header>
      <button class="${ctx.muted ? 'primary' : 'ghost'}" data-act="sound">${ctx.muted ? 'Włącz dźwięk' : 'Wycisz wszystko'}</button>
      <p class="vlab">Muzyka</p>${steps('music')}
      <p class="vlab">Efekty</p>${steps('sfx')}
      ${art}
      <p class="small dim">Na iPhonie przełącznik wyciszenia z boku telefonu wycisza też grę.</p></div>`;
  } else if (kind === 'combos') {
    const seen = ctx.profile?.combos || {};
    const n = Object.keys(seen).length;
    html = `<div class="sheet"><header><h3>Księga combosów <small>${n}/${COMBOS.length}</small></h3><button class="ghost small" data-act="close">Zamknij</button></header>
      <p class="note">Mnożniki się mnożą: <b>baza z komórek × linie × seria × reszta = cios</b>. Nieodkryte combo zobaczysz, gdy zrobisz je pierwszy raz.</p>
      <div class="combos">${COMBOS.map((c) => seen[c.id] ? `<div class="combo">
        <div class="ch"><strong>${esc(c.name)}</strong><span class="pow" aria-label="Siła ${c.pow} z 3">${'★'.repeat(c.pow)}${'☆'.repeat(3 - c.pow)}</span></div>
        <p><b>Jak:</b> ${esc(c.how)}</p><p><b>Efekt:</b> ${esc(c.eff)}</p><small>Zrobione ${seen[c.id]}×</small></div>`
        : `<div class="combo locked"><div class="ch"><strong>???</strong></div><p>${esc(c.hint)}</p></div>`).join('')}</div></div>`;
  } else if (kind === 'powers') {
    html = `<div class="sheet"><header><h3>Twoje moce</h3><button class="ghost small" data-act="close">Zamknij</button></header>
      <p class="note">Moce ładujesz, czyszcząc linie (1 linia = 1 ładunek). Użycie nie zajmuje ruchu — wróg nie odlicza. Linia wyczyszczona mocą nie ładuje mocy.</p>
      ${run.powers.length ? run.powers.map((p) => { const d = POWERS[p.id]; return `<div class="pwrow" style="--pc:${d.col}"><i class="pwi" data-pwicon="${p.id}"></i><div>
        <strong>${esc(p.lv >= 2 ? d.evo + ' ★' : d.name)}</strong> <small>koszt ${d.cost[p.lv - 1]} · ${p.ch}/${d.cost[p.lv - 1]}</small>
        <p>${esc(d.desc[p.lv - 1])}</p>${p.lv < 2 ? `<p class="dim">Ewolucja (${esc(d.evo)}): ${esc(d.desc[1].replace(/^[^:]{1,12}: /, ''))}</p>` : ''}<p class="dim">${esc(d.combo)}</p></div></div>`; }).join('') : '<p>Nie masz jeszcze mocy. Pierwszą wybierzesz po pierwszej walce.</p>'}
    </div>`;
  } else if (kind === 'confirmAbandon') {
    html = `<div class="sheet small"><h3>Porzucić bieg?</h3><p>Dostaniesz odłamki za osiągnięte piętro.</p>
      <button class="ghost danger" data-act="abandonYes">Tak, porzuć</button><button class="primary" data-act="close">Nie</button></div>`;
  }
  el.innerHTML = html;
  el.querySelectorAll('[data-pwicon]').forEach((n) => n.append(powerIcon(n.dataset.pwicon, 34)));
  el.querySelectorAll('[data-bag]').forEach((n) => {
    const p = run.bag.find((q) => q.uid === +n.dataset.bag);
    if (p) n.append(slotPieceNode(p, 14));
    if (ctx.pickedUid === p?.uid) n.parentElement.classList.add('picked');
  });
  el.hidden = !html;
}

export { START_HP };
