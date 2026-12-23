// Runomur 1.0 — świat: mapa wyprawy (region jako droga w górę Muru), ekran zwycięstwa nad bossem, Atlas.
import * as G from './core.js';
import { REGIONS, PLAYABLE_REGIONS, ENEMIES, POWERS, RELICS, BOSS_RELICS, UNLOCKS, SECRET_FLOOR, EVENTS, TRAITS, ELITE_HP, KAPRYSY, KAPRYS_NAGRODA, CLASSES } from './data.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- ikony węzłów (proste ścieżki SVG, bez emoji — wyglądają tak samo na każdym telefonie) ----------
const NODE = {
  fight: { col: '#d9c9b4', t: 'Walka' },
  elite: { col: '#ff6b7d', t: 'Elita' },
  event: { col: '#b89cff', t: 'Zdarzenie' },
  shop: { col: '#ffd36b', t: 'Sklep' },
  rest: { col: '#ff9f4d', t: 'Ognisko' },
  boss: { col: '#ff4d5e', t: 'Boss' },
  secret: { col: '#7be0ff', t: 'Ukryta Komnata' },
  vault: { col: '#ffc83d', t: 'Skarbiec' },
};
function glyph(type, x, y, s = 1) {
  const g = (d, extra = '') => `<path d="${d}" transform="translate(${x} ${y}) scale(${s})" ${extra}/>`;
  if (type === 'fight') return g('M-6 6 L6 -6 M-6 -6 L6 6 M-7 3 L-3 7 M7 3 L3 7', 'class="gl-s"');
  if (type === 'elite') return g('M0 -5 A6.5 6.5 0 1 1 -0.1 -5 Z M-4 -4 L-8 -9 L-6 -1 Z M4 -4 L8 -9 L6 -1 Z', 'class="gl-f"'); // rogaty łeb
  if (type === 'event') return `<text x="${x}" y="${y + 5 * s}" class="gl-t" style="font-size:${15 * s}px">?</text>`;
  if (type === 'shop') return g('M0 -7 A7 7 0 1 1 -0.1 -7 Z M0 -3 A3 3 0 1 0 0.1 -3 Z', 'class="gl-f" fill-rule="evenodd"');
  if (type === 'rest') return g('M0 -8 C5 -3 6 1 4 5 C3 7 -3 7 -4 5 C-6 1 -3 -2 0 -8 Z', 'class="gl-f"');
  if (type === 'vault') return g('M-7 -2 L7 -2 L7 7 L-7 7 Z M-7 -2 Q0 -10 7 -2 M-1.5 1 L1.5 1 L1.5 4 L-1.5 4 Z', 'class="gl-s"');
  if (type === 'secret') return g('M-5 -1 L-5 -4 A5 5 0 0 1 5 -4 L5 -1 M-7 -1 L7 -1 L7 8 L-7 8 Z', 'class="gl-s"');
  return g('M-8 5 L-8 -3 L-4 1 L0 -8 L4 1 L8 -3 L8 5 Z', 'class="gl-f"'); // boss: korona
}

// Pasek regionów: gdzie jesteś w świecie, co już zdobyte, co zamknięte.
export function regionStrip(run, profile) {
  const cur = G.regionIndex(run);
  const beat = profile?.atlas?.bosses || {};
  return `<div class="rstrip" aria-label="Regiony">${REGIONS.map((r, i) => {
    const locked = i >= PLAYABLE_REGIONS;
    const cls = i < cur ? 'done' : i === cur ? 'now' : locked ? 'locked' : 'ahead';
    const won = beat[r.boss] ? ' won' : '';
    const nm = locked ? '???' : i === cur ? r.name : r.name.split(' ')[0]; // 1.2: 4 regiony — poza bieżącym krótkie nazwy (iPhone SE)
    return `<span class="rs ${cls}${won}" style="--ac:${r.accent}" title="${esc(r.name)}"><b>${esc(nm)}</b>${i < cur ? '<i>✓</i>' : ''}</span>`;
  }).join('<em></em>')}</div>`;
}

// Mapa regionu: piętra od dołu do góry, boss na szczycie. Węzły aktualnego piętra są przyciskami.
// 7.0: teren mapy przygody (oprawa 3.0) — kształty w palecie regionu, niski kontrast, pod drogami i węzłami.
const TERR = {
  podgrodzie: { far: '#3a2618', a: '#33241a', b: '#3e2b1d', lit: '#ffbe6e', top: '#4a3020' },
  krypty: { far: '#221e46', a: '#211d42', b: '#2c3a60', lit: '#9fe8ff', top: '#2e2a58' },
  kuznie: { far: '#3a1a10', a: '#341a12', b: '#45231a', lit: '#ff9a4d', top: '#4a2216' },
  korona: { far: '#262a44', a: '#2a2d4a', b: '#363a5c', lit: '#ffd36b', top: '#3c3f63' },
};
function terrain(rid, W, H, pts) {
  const T = TERR[rid] || TERR.podgrodzie; let seed = rid.length * 977 + 31;
  const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const free = (x, y, d) => pts.every(([px, py]) => Math.hypot(px - x, py - y) > d);
  let g = '';
  // korona Muru / łuki krypty na szczycie (cel wyprawy)
  if (rid === 'korona') { for (let x = 0; x < W; x += 22) g += `<rect x="${x}" y="0" width="13" height="12" fill="${T.top}"/>`; g += `<rect x="0" y="10" width="${W}" height="12" fill="${T.top}"/>`; }
  else if (rid === 'krypty') { for (let x = -10; x < W; x += 46) g += `<path d="M${x} 22V10a19 19 0 0 1 38 0V22z" fill="${T.top}"/>`; g += `<rect x="0" y="20" width="${W}" height="4" fill="${T.top}"/>`; }
  else { g += `<rect x="0" y="6" width="${W}" height="16" fill="${T.top}"/>`; for (let x = 0; x < W; x += 16) g += `<rect x="${x}" y="0" width="9" height="7" fill="${T.top}"/>`; }
  for (let i = 0; i < 70; i++) {
    const x = r() * W, y = 32 + r() * (H - 40), k = r();
    if (!free(x, y, 24)) continue;
    if (rid === 'kuznie') { // kominy, kowadła, strugi żaru
      if (k < 0.4) g += `<rect x="${x - 4}" y="${y - 10}" width="8" height="14" fill="${T.b}"/><rect x="${x - 5}" y="${y - 12}" width="10" height="3" fill="${T.b}"/>`;
      else if (k < 0.75) g += `<path d="M${x - 8} ${y - 3}H${x + 8}L${x + 4} ${y + 1}V${y + 4}H${x - 4}V${y + 1}z" fill="${T.a}"/>`;
      else g += `<path d="M${x - 10} ${y + 2}Q${x - 3} ${y - 2} ${x + 2} ${y + 2}T${x + 12} ${y + 2}" stroke="${T.lit}" stroke-width="1.6" fill="none" opacity=".45"/>`;
    } else if (rid === 'korona') { // blanki, chorągwie, chmury
      if (k < 0.4) g += `<path d="M${x - 9} ${y + 4}V${y - 4}h4v3h3v-3h4v3h3v-3h4V${y + 4}z" fill="${T.b}"/>`;
      else if (k < 0.7) g += `<rect x="${x - 0.8}" y="${y - 10}" width="1.6" height="14" fill="${T.b}"/><path d="M${x + 0.8} ${y - 10}h8l-2 3 2 3h-8z" fill="${T.lit}" opacity=".5"/>`;
      else g += `<path d="M${x - 14} ${y + 2}q4 -6 10 -3q4 -5 10 0q5 -1 6 3z" fill="${T.a}"/>`;
    } else if (rid === 'krypty') {
      if (k < 0.5) g += `<path d="M${x - 7} ${y + 4}L${x - 3} ${y - 4}L${x + 4} ${y - 5}L${x + 8} ${y + 4}z" fill="${T.a}"/>`;
      else if (k < 0.8) g += `<path d="M${x - 3} ${y + 4}L${x} ${y - 9}L${x + 3} ${y + 4}z" fill="${T.b}"/>`;
      else g += `<path d="M${x - 4} ${y + 4}V${y - 3}a4 4 0 0 1 8 0V${y + 4}z" fill="${T.a}"/>`;
    } else {
      if (k < 0.45) g += `<path d="M${x - 6} ${y + 3}L${x} ${y - 9}L${x + 6} ${y + 3}z" fill="${T.a}"/><rect x="${x - 1}" y="${y + 3}" width="2" height="3" fill="${T.a}"/>`;
      else if (k < 0.75) g += `<path d="M${x - 14} ${y + 4}Q${x} ${y - 8} ${x + 14} ${y + 4}z" fill="${T.a}"/>`;
      else g += `<path d="M${x - 6} ${y + 4}V${y - 2}L${x} ${y - 7}L${x + 6} ${y - 2}V${y + 4}z" fill="${T.b}"/>${r() < 0.5 ? `<rect x="${x - 1.5}" y="${y - 1}" width="3" height="3" fill="${T.lit}" opacity=".6"/>` : ''}`;
    }
  }
  return `<g class="terrain" aria-hidden="true">${g}</g>`;
}
const art3On = () => typeof document !== 'undefined' && document.body?.classList.contains('art3');
// droga zamiast prostej kreski: łagodny łuk (tylko w oprawie 3.0)
const seg = (x1, y1, x2, y2, cls) => {
  if (!art3On()) return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}"/>`;
  const mx = (x1 + x2) / 2 + (x1 === x2 ? 10 : (y1 - y2) * 0.12 * Math.sign(x2 - x1)), my = (y1 + y2) / 2;
  return `<path d="M${x1} ${y1}Q${mx} ${my} ${x2} ${y2}" class="${cls}" fill="none"/>`;
};

function mapSvg(run) {
  const reg = run.map.region, R = REGIONS[reg], floors = run.map.floors, n = floors.length;
  const lf = run.floor - R.from;
  const W = 320, rowH = 40, top = 30, H = top + rowH * (n - 1) + 26;
  const yOf = (k) => top + rowH * (n - 1 - k);
  const xs = (k) => {
    const main = floors[k].filter((d) => d.type !== 'secret');
    return floors[k].map((d, i) => (d.type === 'secret' ? W - 34 : W / 2 + (i - (main.length - 1) / 2) * 104));
  };
  const chosen = {};
  for (const p of run.path || []) if (p.floor >= R.from && p.floor < R.from + n) chosen[p.floor - R.from] = p.i;
  let edges = '', gold = '', nodes = '';
  for (let k = 0; k < n - 1; k++) {
    const xa = xs(k), xb = xs(k + 1);
    floors[k].forEach((da, a) => floors[k + 1].forEach((db, b) => {
      if (da.type === 'secret' || db.type === 'secret') return;
      edges += seg(xa[a], yOf(k), xb[b], yOf(k + 1), `ed${k >= lf ? ' fut' : ''}`);
    }));
    // ukryte przejście: od elity piętro niżej
    const si = floors[k + 1].findIndex((d) => d.type === 'secret');
    if (si >= 0) {
      const ei = floors[k].findIndex((d) => d.type === 'elite');
      if (ei >= 0) edges += seg(xa[ei], yOf(k), xb[si], yOf(k + 1), `ed secret${G.secretOpen(run) ? ' open' : ''}`);
    }
    if (chosen[k] != null && chosen[k + 1] != null) gold += seg(xa[chosen[k]], yOf(k), xb[chosen[k + 1]], yOf(k + 1), 'ed gold');
    else if (chosen[k] != null && k + 1 === lf) gold += floors[k + 1].map((d, b) => (d.type === 'secret' && !G.secretOpen(run) ? '' : seg(xa[chosen[k]], yOf(k), xb[b], yOf(k + 1), 'ed next'))).join('');
  }
  floors.forEach((row, k) => {
    const x = xs(k), y = yOf(k);
    row.forEach((d, i) => {
      const nd = NODE[d.type];
      const state = k < lf ? (chosen[k] === i ? 'took' : 'past') : k === lf ? 'now' : 'fut';
      const lockedSecret = d.type === 'secret' && !G.secretOpen(run);
      const r = d.type === 'boss' ? 15 : 12;
      const act = state === 'now' && !lockedSecret ? ` data-act="door" data-i="${i}" role="button" tabindex="0" aria-label="${esc(nd.t)}${d.enemy ? ': ' + esc(ENEMIES[d.enemy].name) : ''}"` : '';
      const label = (k === lf || k === lf + 1) && d.enemy && d.type !== 'boss' ? `<text x="${x[i]}" y="${y + r + 11}" class="nl">${esc(ENEMIES[d.enemy].name.split(' ').slice(-1)[0])}</text>` : '';
      nodes += `<g class="nd ${d.type} ${state}${lockedSecret ? ' locked' : ''}" style="--nc:${nd.col}"${act}>
        ${state === 'now' && !lockedSecret ? `<circle cx="${x[i]}" cy="${y}" r="${r + 6}" class="pulse"/>` : ''}
        <circle cx="${x[i]}" cy="${y}" r="${r}" class="bg"/>${glyph(d.type, x[i], y, d.type === 'boss' ? 1.2 : 0.95)}${label}</g>`;
    });
  });
  const here = chosen[lf - 1] != null ? xs(lf - 1)[chosen[lf - 1]] : null;
  const you = here != null ? `<g class="you"><circle cx="${here}" cy="${yOf(lf - 1)}" r="17"/></g>` : '';
  return `<svg class="wmap" viewBox="0 0 ${W} ${H}" style="--ac:${R.accent}" aria-label="Mapa regionu ${esc(R.name)}">
    <text x="12" y="${yOf(n - 1) + 4}" class="fl">${n}</text><text x="12" y="${yOf(0) + 4}" class="fl">1</text>
    ${art3On() ? terrain(R.id, W, H, floors.flatMap((row, k) => xs(k).map((x) => [x, yOf(k)]))) : ''}${edges}${gold}${nodes}${you}</svg>`;
}

const DOOR10 = {
  fight: 'Walka', elite: 'Elita', boss: 'Boss regionu', event: 'Zdarzenie', shop: 'Sklep', rest: 'Ognisko', secret: 'Ukryta Komnata', vault: 'Skarbiec',
};
function doorHint(run, d) {
  if (d.type === 'elite') return `<b>Ryzyko:</b> trudna walka.<br><b>Zysk:</b> 2 wybory (moc lub ewolucja), +${ELITE_HP} maks. życia${run.floor === SECRET_FLOOR - 1 ? ', <b>otwiera Ukrytą Komnatę</b>' : ''}.`;
  if (d.type === 'fight') return d.rest ? `<b>Bezpieczniej.</b> Odpoczynek +${d.rest} życia po walce.` : 'Nagroda: 1 karta do wyboru.';
  if (d.type === 'boss') { const e = ENEMIES[d.enemy], r = G.regionIndex(run); return `<b>${esc(e.title)}.</b> Pokonaj, by ${r === 1 ? 'wygrać Wyprawę (potem możesz iść głębiej)' : r < PLAYABLE_REGIONS - 1 ? 'otworzyć drogę dalej' : 'zdobyć Koronę Muru'}.${G.kaprysOf(run) ? `<br><b>Kaprys: ${esc(KAPRYSY[G.kaprysOf(run)].name)}</b> — za zwycięstwo +${KAPRYS_NAGRODA.gold} złota i +${KAPRYS_NAGRODA.shards} odłamki.` : ''}`; }
  if (d.type === 'vault') return '<b>Bez ryzyka:</b> Skarbnik nie atakuje i ucieka po 8 ruchach. Złoto = ile mu zadasz.';
  if (d.type === 'event') return esc(EVENTS[d.event]?.title || 'Ryzyko albo okazja');
  if (d.type === 'shop') return 'Kup elementy i runy, usuń słaby element.';
  if (d.type === 'rest') return `Odpocznij (+${Math.round(G.kragMods(run.krag || 0).rest * 100)}% życia) albo przemień element.`;
  if (d.type === 'secret') return G.secretOpen(run) ? '<b>Otwarta!</b> Pewna moc albo ewolucja i runa — bez walki.' : '<b>Zamknięta.</b> Otwiera ją zwycięstwo nad elitą piętro niżej.';
  return '';
}
export function doorsV10(run, dangerHtml) {
  return `<div class="doors v10">${run.doors.map((d, i) => {
    const e = d.enemy ? ENEMIES[d.enemy] : null;
    const locked = d.type === 'secret' && !G.secretOpen(run);
    return `<button class="door ${d.type}${locked ? ' locked' : ''}" data-act="door" data-i="${i}" ${locked ? 'disabled' : ''}>
      <div class="art" data-sprite="${d.enemy || ''}" data-kind="${d.type}"></div>
      <div class="dtx"><strong>${DOOR10[d.type]}</strong>
      ${e ? `<span class="foe">${esc(e.name)}</span>${dangerHtml(d, run)}` : ''}
      ${d.trait ? `<span class="trait">${esc(TRAITS[d.trait].name)}</span>` : ''}
      ${e?.region >= 1 && d.type !== 'vault' ? '<span class="trait newfoe">Nowy wróg</span>' : ''}
      <span class="hint">${doorHint(run, d)}</span></div>
    </button>`;
  }).join('')}</div>`;
}

// Wejście do regionu: krótka karta świata (nazwa, nastrój, nowa zasada). Bez ściany tekstu.
export function regionIntro(run) {
  const r = G.regionIndex(run), R = REGIONS[r];
  if (run.floor !== R.from) return '';
  return `<div class="rintro r${r}" style="--ac:${R.accent}"><small>${r === 0 ? 'Wyprawa zaczyna się' : 'Wkraczasz'}</small><b>${esc(R.name)}</b><span>${esc(R.desc)}</span>
    ${r > 0 ? `<span class="zl ice">Nowa zasada: <b>${esc(R.mech)}</b></span>` : ''}</div>`;
}

export function mapHeader(run) {
  const R = REGIONS[G.regionIndex(run)], lf = run.floor - R.from + 1;
  return `<h2><span class="zone-n" style="color:${R.accent}">${esc(R.name)}</span> Piętro ${lf} <small>z ${run.map.floors.length}</small></h2>`;
}

// 1.6: kaprys strażnika — widoczny od początku regionu, żeby było pod co budować bieg
const kapHtml = (k) => (k ? `<p class="kap"><b>Kaprys strażnika — ${esc(KAPRYSY[k].name)}.</b> ${esc(KAPRYSY[k].desc)}</p>` : '');
export function mapV10(run, profile) {
  const R = REGIONS[G.regionIndex(run)];
  const boss = ENEMIES[R.boss];
  const cls = CLASSES[run.cls];
  return `${regionStrip(run, profile)}${cls ? `<p class="whoami"><b style="color:${cls.col}">${esc(cls.name)}</b> ${esc(cls.rule)}</p>` : ''}${kapHtml(G.kaprysOf(run))}
    <div class="wbox r${G.regionIndex(run)}" style="--ac:${R.accent};--sky1:${R.sky[0]};--sky2:${R.sky[1]}">
      <div class="wboss"><div class="art" data-sprite="${R.boss}"></div><div><b>${esc(boss.name)}</b><small>${esc(boss.title)} czeka na szczycie</small></div></div>
      ${mapSvg(run)}
    </div>
    ${regionIntro(run)}`;
}

// ---------- zwycięstwo nad bossem ----------
export function bossVictory(run, cardHtml, powersBar, profile = {}) {
  const r = run.reward, e = ENEMIES[r.boss], R = REGIONS[r.region];
  const next = REGIONS[r.region + 1];
  const unlock = r.firstKill ? UNLOCKS[r.boss] : null;
  const LEAD = { szronowiec: 'Krypty są wolne. Doszedłeś dalej niż Zamarznięty Runołamacz. Wyprawa wygrana!', pierwszy: 'Pierwszy kamień pęka. Korona Muru jest twoja — wyprawa skończona.' };
  const picked = r.cards.find((c) => c.taken);
  const stats = [
    `<div><b>${r.stats.fights}</b><span>wygrane walki w regionie</span></div>`,
    `<div><b>${r.stats.best}</b><span>najmocniejszy cios</span></div>`,
    `<div><b>${r.stats.moves}</b><span>${r.stats.moves === 1 ? 'ruch' : r.stats.moves % 10 >= 2 && r.stats.moves % 10 <= 4 && (r.stats.moves % 100 < 12 || r.stats.moves % 100 > 14) ? 'ruchy' : 'ruchów'} w walce z bossem</span></div>`,
  ];
  if (r.boss === 'szronowiec') stats.push(`<div><b>${r.stats.hearts}</b><span>rozbite Serca Lodu</span></div>`);
  // 1.2.1 (audyt): wybór miał zerową wagę informacyjną — gracz nie wiedział, co dostanie głębiej.
  const beat = profile.atlas?.bosses || {}, deeper = [
    'Dwa nowe regiony: Kuźnie Żaru i Korona Muru (12 pięter, nowe zasady planszy).',
    beat.hutnik ? null : 'Pierwsze pokonanie Mistrza Hutnika: nowa runa na stałe (Kowal Żaru).',
    beat.pierwszy ? null : 'Pierwsze pokonanie Pierwszego Murarza: Korona w Atlasie.',
    '+1 odłamek za każde piętro, za Koronę +15.',
  ].filter(Boolean);
  const btns = r.choice
    ? `<ul class="bwdeep">${deeper.map((t) => `<li>${esc(t)}</li>`).join('')}</ul><div class="bwchoice"><button class="primary big" data-act="bosscont" data-deep="1" ${r.done ? '' : 'disabled'}>Idź głębiej: ${esc(next.name)}</button>
       <button class="ghost" data-act="bosscont" data-deep="0">Zakończ wyprawę (wygrana zapisana)</button>
       <p class="note">Wygrana jest już zapisana — przegrana dalej jej nie odbierze. Postęp zapisuje się po każdym piętrze, możesz wrócić później.${r.done ? '' : ' Żeby iść głębiej, najpierw wybierz relikt.'}</p></div>`
    : r.done ? `<button class="primary big" data-act="bosscont">${r.final ? 'Zakończ wyprawę' : `Ruszaj: ${esc(next.name)}`}</button>${r.final ? '' : '<p class="note">Postęp zapisany — możesz wrócić później.</p>'}` : '';
  return `<section class="reward bosswin" style="--ac:${R.accent}">
    <div class="trophy"><div class="art fallen" data-sprite="${r.boss}"></div><div class="crown" aria-hidden="true"></div></div>
    <p class="bw-k">${esc(e.title)} pokonany</p>
    <h2>${esc(e.name)} upada!</h2>
    <p class="lead">${LEAD[r.boss] || `${esc(R.name)} jest twoje. Mur pękł — za nim ${esc(next.name)}.`}</p>
    <div class="stats bw">${stats.join('')}</div>
    <div class="gains"><span><i class="coin"></i>+${r.gold} złota</span>${r.kap ? `<span>+${KAPRYS_NAGRODA.shards} odłamki <small>kaprys: ${esc(KAPRYSY[r.kap].name)}</small></span>` : ''}${r.up ? `<span class="g-lv">Poziom ${r.up.to}</span>` : ''}${r.healed ? `<span class="g-hp">+${r.healed} życia <small>odpoczynek przed: ${esc(next?.name || '')}</small></span>` : ''}</div>
    ${unlock ? `<div class="unlockbig"><small>Pierwsze zwycięstwo — odblokowane na zawsze</small><b>${esc(unlock.name)}</b><span>${esc(unlock.desc)}</span><span class="dim">Od następnego biegu. Zobaczysz to w Atlasie.</span></div>` : ''}
    ${r.cards.length ? `<p class="lead">${picked ? 'Twój relikt:' : r.choice ? 'Jeśli idziesz głębiej, wybierz legendarny relikt' : 'Wybierz legendarny relikt — działa do końca wyprawy'}</p>
      <div class="cards">${r.cards.map((c, i) => cardHtml(run, c, i)).join('')}</div>
      ${picked && r.relicPower ? `<p class="chres ok">Korona daje od razu nową moc: <b>${esc(POWERS[r.relicPower].name)}</b></p>` : ''}` : ''}
    ${btns}
    ${powersBar(run)}
  </section>`;
}
export function relicCard(c, i, spent = false) {
  const d = RELICS[c.id];
  return `<button class="card relic${c.taken ? (spent ? ' chosen' : ' taken') : spent ? ' taken' : ''}" style="--pc:${d.col}" data-act="takecard" data-i="${i}" ${c.taken || spent ? 'disabled' : ''}>
    <div class="relic-i" aria-hidden="true"></div><strong>${esc(d.name)}</strong><span>${esc(d.desc)}</span><em>Relikt legendarny</em></button>`;
}

// ---------- Atlas: postęp między biegami ----------
export function nextGoal(profile) {
  const b = profile.atlas?.bosses || {};
  if (!b.murarz) return { t: 'Pokonaj Murarza na szczycie Podgrodzia', r: 'Odblokujesz moc Kielnia i drogę do Krypt Szronu.' };
  if (!b.szronowiec) return { t: 'Pokonaj Szronowca w Kryptach Szronu', r: 'Odblokujesz Start z mocą: wybór mocy przed pierwszą walką.' };
  if (!profile.atlas?.secret) return { t: 'Znajdź Ukrytą Komnatę w Podgrodziu', r: 'Elita na piętrze 3 otwiera przejście.' };
  if (!b.hutnik) return { t: 'Idź głębiej po Szronowcu i pokonaj Mistrza Hutnika', r: 'Odblokujesz runę Kowal Żaru. Skrót: nowa wyprawa może zacząć się od Kuźni.' };
  if (!b.pierwszy) return { t: 'Zdobądź Koronę Muru: pokonaj Pierwszego Murarza', r: 'Najtrudniejsza walka w grze — plansza zamyka się Murem.' };
  return { t: 'Korona zdobyta. Spróbuj kręgów trudności', r: 'Każdy krąg dokłada jedno utrudnienie i więcej odłamków.' };
}
export function atlasHtml(profile) {
  const a = profile.atlas || {}, b = a.bosses || {}, seenP = a.powers || {}, seenR = a.relics || {};
  const unl = a.unlocks || [];
  const goal = nextGoal(profile);
  const regions = REGIONS.map((R, i) => {
    const locked = i >= PLAYABLE_REGIONS;
    const reached = (a.regions || {})[R.id];
    const e = ENEMIES[R.boss];
    return `<div class="areg ${locked ? 'locked' : reached ? 'seen' : 'unseen'}" style="--ac:${R.accent}">
      ${locked ? '<div class="art sil"></div>' : `<div class="art${b[R.boss] ? '' : ' sil'}" data-sprite="${R.boss}"></div>`}
      <div><strong>${locked ? esc(R.name) + ' <small>wkrótce</small>' : esc(R.name)}</strong>
      <span>${locked ? esc(R.desc) : reached ? esc(R.desc) : 'Jeszcze tu nie dotarłeś.'}</span>
      ${locked ? '' : `<span class="ab">${b[R.boss] ? `🏆 ${esc(e.name)} pokonany ${b[R.boss]}×` : `Strażnik: ${reached ? esc(e.name) : '???'}`}</span>`}
      ${R.deep ? '<span class="ab dim">Głęboka wyprawa — po Szronowcu</span>' : ''}</div></div>`;
  }).join('');
  const powers = Object.entries(POWERS).map(([id, d]) => {
    const locked = d.locked && !unl.includes(id);
    return `<div class="acard ${locked ? 'locked' : seenP[id] ? '' : 'unseen'}" style="--pc:${d.col}">${locked ? '<i class="lock"></i>' : `<i data-pwicon="${id}"></i>`}
      <b>${esc(d.name)}</b><small>${locked ? `Pokonaj: ${esc(ENEMIES[d.locked].name)}` : seenP[id] ? `wzięta ${seenP[id]}×` : 'jeszcze nie brana'}</small></div>`;
  }).join('');
  const relics = Object.entries(RELICS).map(([id, d]) => {
    const from = Object.keys(BOSS_RELICS).find((k) => BOSS_RELICS[k].includes(id));
    return `<div class="acard ${seenR[id] ? '' : 'unseen'}" style="--pc:${d.col}"><i class="relic-i"></i><b>${seenR[id] ? esc(d.name) : '???'}</b><small>${seenR[id] ? esc(d.desc) : `Nagroda: ${esc(ENEMIES[from].name)}`}</small></div>`;
  }).join('');
  const unlocks = Object.entries(UNLOCKS).map(([boss, u]) => `<div class="aunl ${unl.includes(u.id) ? 'on' : ''}"><b>${esc(u.name)}</b><span>${unl.includes(u.id) ? esc(u.desc) : `Pierwsze zwycięstwo nad: ${esc(ENEMIES[boss].name)}`}</span></div>`).join('');
  return `<section class="atlas">
    <header><h2>Atlas wyprawy</h2><button class="ghost small" data-act="home">Wróć</button></header>
    <div class="goal"><small>Następny cel</small><b>${esc(goal.t)}</b><span>${esc(goal.r)}</span></div>
    <h3>Regiony Muru</h3><div class="aregs">${regions}</div>
    <h3>Odblokowania <small>${unl.length}/${Object.keys(UNLOCKS).length}</small></h3><div class="aunls">${unlocks}</div>
    <h3>Moce <small>${Object.keys(seenP).length}/${Object.keys(POWERS).length}</small></h3><div class="acards">${powers}</div>
    <h3>Relikty <small>${Object.keys(seenR).length}/${Object.keys(RELICS).length}</small></h3><div class="acards">${relics}</div>
    <p class="note">Atlas pamięta odkrycia między biegami. Odblokowania dają nowe możliwości, nie większe liczby.</p>
  </section>`;
}
