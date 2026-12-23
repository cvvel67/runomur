// Runomur 2.0 — ekrany dla prowadzącego testy z graczami: start sesji, ankieta, wyniki. Dane zostają na urządzeniu (telemetry.js).
import { SURVEY, surveyOf, CHECKS, CHECK_OPTS } from './survey.js';
import { summary, exportText, dayLine } from './diary.js';
import { esc, btn, back } from './ui20.js';
import { uiSVG } from './icons.js';

const VARS = [['H', '2.3', 'obecna gra'], ['G', '2.2', 'poprzednia wersja, punkt odniesienia'], ['F', '2.1', 'przed pasem na runy'], ['E', '2.0', 'pierwsza po przebudowie'], ['D', '1.6', 'przed przebudową 2.0'], ['C', '0.9', 'prototyp mocy'], ['B', '0.8.2', 'przed mocami'], ['A', '0.6', 'pierwsza grywalna']];
function setup(ctx) {
  const n = (ctx.pt?.sessions?.length || 0) + 1;
  return `<section class="s20 list20 pt20">${back('Test z graczem')}
    <p class="say">Ekran dla prowadzącego. Graczowi niczego nie tłumacz. Podaj telefon dopiero po starcie.</p>
    <label class="f">Kod uczestnika (bez imienia)<input name="tester" value="P${n}" maxlength="12" autocomplete="off"></label>
    <fieldset><legend>Wersja gry</legend><div class="pick20 vt">${VARS.map(([v, t, d], i) => `<label><input type="radio" name="variant" value="${v}" ${i ? '' : 'checked'}><span>${t}: ${d}</span></label>`).join('')}</div></fieldset>
    <div class="rows"><div class="rw sl"><i class="oi">${uiSVG('save', 26)}</i><span><strong>Czysty profil</strong><span>Tester widzi grę jak nowy gracz. Twój postęp zostaje nietknięty.</span></span></div>
    <div class="rw sl"><i class="oi">${uiSVG('lock', 26)}</i><span><strong>Bez danych osobowych</strong><span>Zapisują się tylko zdarzenia gry, czasy i rozmiar ekranu. Wszystko zostaje na tym urządzeniu.</span></span></div>
    <div class="rw sl"><i class="oi">${uiSVG('quests', 26)}</i><span><strong>Koniec sesji</strong><span>Zębatka w grze, potem „Zakończ sesję testu”. Od razu otworzy się ankieta.</span></span></div></div>
    <div class="foot">${btn('ptstart', 'Rozpocznij sesję', { cls: 'go' })}${ctx.pt?.sessions?.length ? btn('ptresults', 'Wyniki poprzednich sesji', { cls: 'sm' }) : ''}${btn('diary', 'Test w domu: dziennik powrotów', { cls: 'sm' })}</div></section>`;
}
const radio = (name, list, col = false) => `<div class="pick20${col ? ' vt' : ''}">${list.map(([v, t]) => `<label><input type="radio" name="${name}" value="${esc(v)}"><span>${esc(t)}</span></label>`).join('')}</div>`;
const why = (n, t) => `<input name="c${n}" placeholder="${esc(t)} (jeśli chcesz)" aria-label="${esc(t)}">`;
function survey() {
  const item = (it, i) => { const n = i + 1;
    const inp = it.type === 'text' ? `<textarea name="q${n}" rows="2" aria-label="${esc(it.q)}"></textarea>`
      : it.type === 'scale' ? `${radio(`q${n}`, [1, 2, 3, 4, 5].map((v) => [String(v), String(v)]))}<div class="sc5"><span>1: ${esc(it.ends[0])}</span><span>5: ${esc(it.ends[1])}</span></div>${it.na ? radio(`q${n}`, [['na', it.na]]) : ''}${why(n, it.why || 'Dlaczego?')}`
        : `${radio(`q${n}`, it.opts.map((o) => [o, o]), it.opts.length > 3)}${it.why ? why(n, it.why) : ''}`;
    return `<fieldset><legend>${n}. ${esc(it.q)}</legend>${inp}</fieldset>`; };
  return `<section class="s20 list20 pt20"><header class="top"><div class="tt"><h1>Ankieta</h1></div></header>
    <p class="say">Krótko i własnymi słowami. Nie ma złych odpowiedzi, a krytyka pomaga najbardziej.</p>
    <form onsubmit="return false" style="display:contents">${SURVEY.map(item).join('')}
    <h2>Dla prowadzącego</h2>
    <p class="say">Zapytaj na głos i zaznacz, czy odpowiedź była własna i trafna.</p>
    ${CHECKS.map((c) => `<fieldset><legend>${esc(c.q)}</legend>${radio(`k_${c.id}`, CHECK_OPTS.map((o) => [o, o]))}</fieldset>`).join('')}
    <label class="f">Gracz przerwał wcześniej? W której minucie<input name="quitMin" inputmode="numeric" maxlength="4"></label>
    <label class="f">Powód przerwania<input name="quitWhy" maxlength="200"></label>
    <label class="f">Obserwacje (zawahania, błędne dotknięcia, emocje, cytaty)<textarea name="notes" rows="5"></textarea></label>
    <div class="foot">${btn('ptsave', 'Zapisz i zakończ sesję', { cls: 'go' })}</div></form></section>`;
}
function results(ctx) {
  const ss = ctx.pt?.sessions || [];
  const sec = (v) => (v === null || v === undefined ? 'nigdy' : `${v} s`), num = (v) => String(v ?? '–').replace('.', ',');
  const one = (s) => `<details><summary>${esc(s.tester)}, wersja ${esc(VARS.find((v) => v[0] === s.variant)?.[1] || s.variant)}: ${num(s.minutes)} min, wyprawy ${s.runsStarted} (wygrane ${s.wins}), walki ${s.fights}${s.ended ? '' : ' (niezakończona)'}</summary><ul>
    <li>Ruchy ${s.moves}, zwykły namysł ${num(s.thinkMedianS)} s, przerwy ponad 20 s: ${s.longPauses}</li>
    <li>Pierwszy raz: ruch ${sec(s.first.move)}, linia ${sec(s.first.line)}, moc ${sec(s.first.power)}, Burza ${sec(s.first.storm)}</li>
    <li>Najdalej piętro ${s.maxFloor}, ostatnio: ${esc(PLACES[s.place] || s.place || 'brak')}${s.nextRunS.length ? `, kolejna wyprawa po ${s.nextRunS.join(' i ')} s` : ''}</li>
    <li>Ruchy z wybuchem ${s.clearsPct}%, moce ${s.powers}, Burza naładowana ${s.stormReady}×, odpalona ${s.storms}×${s.stormWaitS !== null ? ` (zwykle po ${s.stormWaitS} s)` : ''}</li>
    <li>Karty zasad: ${s.lessons}, w tym zamknięte za szybko, żeby je przeczytać: ${s.lessons - s.lessonsRead}. Zatory ${s.stucks} (zawał ${s.collapses}, odrzucenie ${s.rerolls})</li>
    ${s.runMin?.length ? `<li>Długość wypraw: ${s.runMin.map((r) => `${num(r.min)} min do piętra ${r.floor}`).join(', ')}</li>` : ''}${s.swaps || s.swapLeft ? `<li>Wymiany run ${s.swaps}, zostawione za złoto ${s.swapLeft}</li>` : ''}
    <li>Nietrafione upuszczenia ${s.misdrops}, obroty ${s.rotations}, Poradnik ${s.howto}×, „Jeszcze raz” ${s.again}×</li>
    <li>Porażki: ${s.deaths.length ? esc(s.deaths.join(', ')) : 'brak'}</li>
    <li>Strażnicy: ${s.bossFights.length ? s.bossFights.map((b) => `${b.result === 'won' ? 'wygrana' : 'porażka'}, ruchów ${b.moves}, −${b.hpLost} życia`).join('; ') : 'bez walki ze strażnikiem'}</li>
    ${s.quit ? `<li>Przerwana w minucie ${esc(s.quit.min || '?')}: ${esc(s.quit.why || 'bez powodu')}</li>` : ''}${s.notes ? `<li>Notatki: ${esc(s.notes)}</li>` : ''}
    ${s.surveyData ? Object.entries(s.surveyData).map(([k, v]) => `<li>${esc(surveyOf(s)[+k.slice(1) - 1]?.q || k)} <b>${esc(v.v)}</b>${v.c ? ` (${esc(v.c)})` : ''}</li>`).join('') : '<li>Bez ankiety</li>'}${CHECKS.filter((c) => s.checks?.[c.id]).map((c) => `<li>${esc(c.q)} <b>umie: ${esc(s.checks[c.id])}</b></li>`).join('')}</ul></details>`;
  return `<section class="s20 list20 pt20">${back('Wyniki testów')}
    <p class="say">${ss.length ? `Sesji: ${ss.length}. Dane są tylko na tym urządzeniu, więc skopiuj je po teście.` : 'Nie ma jeszcze żadnej sesji.'}</p>
    <div class="rows">${ss.map(one).join('')}</div>
    <div class="foot">${ss.length ? btn('ptcopy', 'Kopiuj wszystkie dane', { cls: 'go' }) : ''}<div class="${ss.length ? 'two' : ''}">${btn('ptsetup', 'Nowa sesja', { cls: 'sm' })}${ss.length ? btn('ptclear', 'Usuń wyniki', { cls: 'red sm' }) : ''}</div></div></section>`;
}
// Test w domu: dziennik powrotów. Włącza go i wyłącza osoba, która gra.
function diary({ diary: q }) {
  if (!q) return `<section class="s20 list20 pt20">${back('Dziennik powrotów')}
    <p class="say">Do testu w domu. Gra zapisuje, w które dni i jak długo ktoś gra. Po tygodniu kopiujesz dziennik i wysyłasz go osobie, która prowadzi test.</p>
    <div class="rows"><div class="rw sl"><i class="oi">${uiSVG('save', 26)}</i><span><strong>Co się zapisuje</strong><span>Dzień i godzina gry, minuty, liczba ruchów, walk i wypraw, wynik wyprawy oraz zebrane moce i runy.</span></span></div>
    <div class="rw sl"><i class="oi">${uiSVG('lock', 26)}</i><span><strong>Czego tu nie ma</strong><span>Imienia, adresu, lokalizacji ani danych telefonu. Gra niczego nie wysyła, dziennik zostaje na tym urządzeniu.</span></span></div>
    <div class="rw sl"><i class="oi">${uiSVG('quests', 26)}</i><span><strong>Granie bez obowiązku</strong><span>Graj tylko wtedy, kiedy masz ochotę. Dzień bez gry to też ważna odpowiedź. Dziennik można skasować w każdej chwili.</span></span></div></div>
    <label class="f">Kod od osoby prowadzącej test<input name="code" maxlength="12" autocomplete="off" placeholder="na przykład P3"></label>
    <div class="foot">${btn('diaryon', 'Włącz dziennik', { cls: 'go' })}</div></section>`;
  const m = summary(q), n = Math.min(30, Math.max(7, m.today)), last = [...Array(n + 1)].map((_, i) => i).filter((i) => i <= m.today && (n <= 8 || m.days[i] || i === m.today));
  return `<section class="s20 list20 pt20">${back('Dziennik powrotów')}
    <p class="say">${m.sessions ? `Dzisiaj jest <b>dzień ${m.today}</b>${m.today < 7 ? `. Skopiuj dziennik w dniu 7 albo później` : '. Dziennik można już wysłać'}.` : 'Dziennik jest włączony. Dzień 0 zacznie się z pierwszym ruchem w grze.'}</p>
    <div class="rows">${m.sessions ? last.map((i) => `<div class="rw sl dy${m.days[i] ? ' on' : ''}"><i class="oi">${i}</i><span><strong>${i === 0 ? 'Pierwszy dzień' : i === m.today ? 'Dzisiaj' : `Dzień ${i}`}</strong><span>${dayLine(m.days[i])}</span></span></div>`).join('') : ''}</div>
    <label class="f">Treść dziennika (kod ${esc(q.code)})<textarea id="diarytext" rows="5" readonly spellcheck="false">${esc(exportText(q))}</textarea></label>
    <div class="foot">${btn('diarycopy', 'Kopiuj dziennik', { cls: 'go' })}${btn('diaryoff', 'Wyłącz i skasuj', { cls: 'red sm' })}</div></section>`;
}
const PLACES = { title: 'menu', end: 'koniec wyprawy', map: 'mapa', reward: 'nagroda', shop: 'Kram', rest: 'ognisko', event: 'wydarzenie' };
export const PT_SCREENS = { ptsetup: setup, ptsurvey: survey, ptresults: results, diary };
export const ptScreen = (name, ctx) => PT_SCREENS[name](ctx);
