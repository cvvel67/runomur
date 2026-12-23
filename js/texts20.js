// Teksty 2.0 w jednym miejscu: odmiana liczebników, zamiary wroga i lekcje. Korzysta z nich scena walki, okna i Poradnik,
// więc gracz wszędzie czyta to samo.
import { ENEMIES, POWERS, HIT_CAP, T21, SLAG_DMG, SPORE_DMG, SPORE_SPREAD, FUSE_TURNS, FUSE_HIT, MIRROR_CRACK, LOOT_BACK, STONE_CUT, STONE_CRACK, COLOR_NAME } from './data.js';
import { AFF_WEAK_BONUS, AFF_EVERY, MOC_MAX, burnDmg, powerCost, rodHit, rodArm } from './core.js';

// 1 ruch · 2–4 ruchy · 5+ ruchów (12–14 też „ruchów”)
export function pl(n, one, few, many) {
  const a = Math.abs(n) % 100, b = a % 10;
  return n === 1 ? one : b >= 2 && b <= 4 && (a < 12 || a > 14) ? few : many;
}
export const ruchy = (n) => `${n} ${pl(n, 'ruch', 'ruchy', 'ruchów')}`;
export const linie = (n) => `${n} ${pl(n, 'linia', 'linie', 'linii')}`;
const pct = (x) => `${Math.round(x * 100)}%`;

const RED = '#ff5a66', ICE = '#a9e6ff', STEEL = '#5fb4ff', FIRE = '#ff8a3d', GOLD = '#ffcf4d', VIO = '#c9a6ff', STONE = '#cbbfae';
// Zamiar wroga → ikona (z icons.js), kolor, krótka etykieta i pełny opis.
// moc = Burza, z którą trafi akcja wroga (podgląd ruchu podaje przewidywaną); liczy się tylko dla Pioruna.
export function intent20(it, run, moc) {
  const v = it.v;
  switch (it.k) {
    case 'atk': return { icon: 'sword', col: RED, label: `Atak ${v}`, desc: `Zada ${v} obrażeń. Pancerz przyjmie cios, a potem zniknie.` };
    case 'multi': return { icon: 'sword', col: RED, label: `Atak ${v}×${it.n}`, desc: `${it.n} ciosy po ${v}. Pancerz zużywa się po kolei na każdym z nich.` };
    case 'crush': return { icon: 'wall', col: RED, label: `Zawalenie ${v}`, desc: `Potężny cios: rośnie o ${it.per} za każdą pieczęć na planszy. Słaby punkt go nie przerwie. Rozbijaj pieczęcie liniami albo Burzą.` };
    case 'gruz': return { icon: 'rock', col: STONE, label: `Gruz ×${v}`, desc: `Zrzuci ${v} ${pl(v, 'kamień', 'kamienie', 'kamieni')} na wolne pola planszy.` };
    case 'arm': return { icon: 'shield', col: STEEL, label: `Pancerz +${v}`, desc: `Zyska ${v} pancerza, który pochłonie twoje obrażenia.` };
    case 'heal': return { icon: 'heart', col: '#7ee07f', label: `Leczenie ${v}`, desc: `Odzyska ${v} życia.` };
    case 'curse': return { icon: 'skull', col: '#c8ff4f', label: 'Klątwa', desc: 'Dorzuci do twojego worka głaz z gruzu. Zostaje do końca wyprawy, chyba że usuniesz go w sklepie.' };
    case 'wall': return { icon: 'wall', col: '#d9a878', label: 'Mur', desc: 'Zasypie gruzem najniższy wolny rząd i zostawi w nim jedną lukę.' };
    case 'seal': return { icon: 'seal', col: '#ff7a5c', label: `Pieczęć ×${v}`, desc: `Postawi ${v} ${pl(v, 'pieczęć', 'pieczęcie', 'pieczęci')}. Każda wzmacnia Zawalenie. Rozbijesz je linią (+6 obrażeń za każdą) albo Burzą.` };
    case 'resist': return { icon: 'shield', col: FIRE, label: 'Ognista skóra', desc: `Przez ${ruchy(v)} ogień zada połowę obrażeń, a lód zacznie ranić (2 za pole). Przerwij to słabym punktem albo zmień plan.` };
    case 'frost': return { icon: 'snow', col: ICE, label: `Zamieć ×${v}`, desc: `Skuje lodem ${v} ${pl(v, 'pole', 'pola', 'pól')}. Skute pole przetrwa jedno czyszczenie. Zamieci nie da się przerwać.` };
    case 'wave': return { icon: 'snow', col: '#7be0ff', label: 'Lodowa Fala', desc: 'Zamrozi rząd oznaczony na krawędzi planszy (zostawi jedną lukę). Wyczyść ten rząd wcześniej, a przerwiesz Falę i zadasz ×2.' };
    case 'eat': return { icon: 'skull', col: '#ff8fe0', label: `Pożarcie ×${v}`, desc: `Zje ${v} ${pl(v, 'pole', 'pola', 'pól')} w kolorze, którego masz na planszy najwięcej (zmieni je w gruz), i zyska 2 pancerza za każde.` };
    case 'drain': return { icon: 'bolt', col: GOLD, label: `Kradzież Burzy ${v}%`, desc: `Zabierze ci ${v}% naładowanej Burzy i zamieni połowę w pancerz. Odpal Burzę wcześniej albo przerwij zamiar.` };
    case 'stoke': return { icon: 'flame', col: '#ff8a3d', label: `Żar ×${v}`, desc: `Rozżarzy ${v} ${pl(v, 'pole', 'pola', 'pól')} na planszy. Gorące pole liczy się podwójnie, ale po 2 akcjach wroga wypali się w żużel i zada ci ${run ? burnDmg(run) : 2} obrażeń.` };
    case 'mold': return { icon: 'mold', col: '#ffb95e', label: 'Forma', desc: 'Zaznaczy 3 puste pola formy w jednym kolorze. Wypełnij je tym kolorem przed Odlewem.' };
    case 'pour': return { icon: 'mold', col: '#ff8a3d', label: `Odlew ${v}`, desc: `Puste pola formy zaleje gorącym żużlem. Każde pole wypełnione kolorem formy zrani go za ${v}. Słaby punkt przerywa Odlew.` };
    case 'temper': return { icon: 'shield', col: '#e6c493', label: 'Hartowanie', desc: `Zyska ${v} pancerza za każde pole koloru swojej odporności na planszy. Wyczyść ten kolor wcześniej.` };
    case 'lava': return { icon: 'flame', col: '#ff6a3a', label: `Wylew ×${v}`, desc: `Zaleje gorącym żużlem kolumnę oznaczoną na krawędzi planszy (do ${v} pól od dołu). Wyczyść ją wcześniej, a przerwiesz Wylew.` };
    case 'flee': return { icon: 'coin', col: GOLD, label: 'Ucieczka', desc: 'Nie atakuje. Po tylu ruchach ucieknie. Im więcej mu zadasz, tym więcej złota zabierzesz.' };
    case 'gust': return { icon: 'wind', col: '#d5e6ff', label: `Poryw ×${v}`, desc: `Od razu przesunie ${v} ${pl(v, 'rząd', 'rzędy', 'rzędów')} planszy o 1 pole (z zawinięciem). Zapowiedziany rząd idzie pierwszy.` };
    case 'lock': return { icon: 'lock', col: VIO, label: `Rygiel +${v}`, desc: `Zablokuje twoją najbardziej naładowaną moc do swojej następnej akcji i zyska ${v} pancerza. Użyj mocy wcześniej.` };
    case 'rod': if (run?.v21 && run.fight) { // 2.1: zapowiedź liczy się z Burzy, którą masz teraz
      const hit = rodHit(run, it, moc), arm = rodArm(it), desc = `Jeśli twoja Burza jest naładowana co najmniej w połowie, zabierze ją i uderzy tym mocniej, im więcej jej było (przy pełnej ${v}). Przy mniejszej tylko się zbroi (+${arm} pancerza). Rzuć Burzę wcześniej, a piorun nie będzie miał z czego uderzyć.`;
      return hit ? { icon: 'rod', col: GOLD, label: `Piorun ${hit}`, desc } : { icon: 'shield', col: STEEL, label: `Pancerz +${arm}`, desc };
    }
      return { icon: 'rod', col: GOLD, label: `Piorun ≤${v}`, desc: `Jeśli twoja Burza jest naładowana co najmniej w połowie, zabierze ją i uderzy tym mocniej, im więcej jej było (przy pełnej ${v}). Przy mniejszej tylko się zbroi.` };
    case 'rise': return { icon: 'wall', col: '#b9aee0', label: 'Wzniesienie', desc: 'Zamieni górny wolny rząd w stały Mur (wszystko w nim przepadnie). Przerwij to słabym punktem: każde przerwanie w tej fazie zrzuca jeden rząd Muru.' };
    // 2.0
    case 'steal': return { icon: 'steal', col: GOLD, label: `Kradzież ${v}`, desc: `Zabierze ci do ${v} złota. Pokonaj Srokę, a odzyskasz łup z nawiązką (×${String(LOOT_BACK).replace('.', ',')}). Gdy nie masz złota, dziobie.` };
    case 'fly': return { icon: 'wing', col: '#ffd9a0', label: 'Odlot z łupem', desc: 'Ucieknie z całym łupem, a nagroda w złocie przepadnie. Pokonaj ją albo przerwij zamiar słabym punktem.' };
    case 'spore': return { icon: 'spore', col: '#c9e26a', label: `Pleśń ×${v}`, desc: `Zasieje pleśń na ${v} ${pl(v, 'polu', 'polach', 'polach')}. Po każdej jego akcji rozrasta się o ${SPORE_SPREAD} pola, ale w czyszczonej linii rani go: ${SPORE_DMG} za pole.` };
    case 'cocoon': return { icon: 'cocoon', col: '#ece3ff', label: 'Kokon', desc: `Owinie jeden twój element na ${ruchy(v)}. Przerwany zamiar zrywa wszystkie kokony.` };
    case 'mirror': return { icon: 'mirror', col: '#9fe0f5', label: 'Odbicie', desc: `Odbije twój ostatni element po drugiej stronie planszy jako gruz. Jeśli tamte pola są zajęte, lustro pęka i traci ${pct(MIRROR_CRACK)} życia.` };
    case 'fuse': return { icon: 'bomb', col: '#ffb04a', label: `Ładunek ${v}`, desc: `Podłoży ładunek z lontem na ${ruchy(FUSE_TURNS)}. Wyczyść go linią, a wybuchnie wrogowi (${pct(FUSE_HIT)} życia). Inaczej rozsadzi pola obok i zada ci ${v}.` };
    case 'stone': return { icon: 'stone', col: STONE, label: 'Skamienienie', desc: `Przez ${ruchy(v)} przyjmie tylko ${pct(STONE_CUT)} obrażeń. Gdy się obudzi, pierwszy cios bije ×${String(STONE_CRACK).replace('.', ',')}: szykuj wtedy najmocniejszą linię.` };
    default: return { icon: 'sword', col: '#eef6f3', label: it.k, desc: '' };
  }
}
// Pola w kolorze odporności: bez efektu, a z Hartowaną Skórą połowa.
export const guardText = (run, n) => `${n} ${run.relics?.includes('skora') ? '× pół efektu' : 'bez efektu'}`;
export const ATTACKS = ['atk', 'multi', 'crush'];
// Limit jednej akcji wroga: w 2.1 zależy od rangi i liczy się przed pancerzem.
export const capText = (run) => {
  if (!run.v21) return 'Jeden cios nie zabierze więcej niż 60%.';
  const k = run.fight?.kind; return T21.cap[k] ? `Jedna akcja ${{ fight: 'zwykłego wroga', elite: 'elity', boss: 'strażnika' }[k]} nie zabierze więcej niż ${pct(T21.cap[k])}.` : '';
};
// Atak, który bez pancerza zabrałby co najmniej połowę życia.
export const bigHit = (run, it) => ['atk', 'multi'].includes(it?.k) && it.v * (it.n || 1) >= run.maxHp / 2;
// Ile życia zabierze zapowiedziany atak przy danym pancerzu (te same reguły co w core). null = to nie atak.
export function expectedLoss(run, it, block, moc) {
  if (it?.k === 'rod' && run.v21) { const hit = rodHit(run, it, moc); return hit ? Math.max(0, hit - block) : null; } // Piorun rani tylko przy Burzy naładowanej co najmniej w połowie
  if (!it || !ATTACKS.includes(it.k)) return null;
  const cap = run.v21 ? Infinity : Math.ceil(run.maxHp * HIT_CAP); let b = block, loss = 0; // w 2.1 zapowiedziana liczba jest już po limicie
  for (let i = 0; i < (it.n || 1); i++) { const a = Math.min(b, it.v); b -= a; loss += Math.min(cap, it.v - a); }
  return loss;
}

// ---------- lekcje: każda pokazuje się raz w życiu, dokładnie wtedy, gdy rzecz dzieje się na ekranie ----------
// icon = ikona z icons.js. Wszystkie można przeczytać ponownie w Poradniku.
export const LESSONS = {
  close: { icon: 'drop', title: 'Zwornik', text: 'Element, który domyka linię, to zwornik: jego pola liczą się podwójnie. Poznasz je po jasnej obręczy. Domknij czerwonym, gdy chcesz mocniej uderzyć, a niebieskim, gdy potrzebujesz pancerza.' },
  aff: { icon: 'goal', title: 'Słabość i odporność', text: `Wróg ma słaby kolor: każde takie pole w linii rani o ${AFF_WEAK_BONUS} więcej. Kolor przekreślony nic mu nie robi. Para zmienia się co ${AFF_EVERY} akcje wroga.` },
  goal: { icon: 'star', title: 'Cel placu', text: 'Plac ma cel z gwiazdką. Spełnij go przed końcem walki, a dostaniesz dodatkowe złoto. Nie musisz: decydujesz, czy się opłaca.' },
  storm: { icon: 'bolt', title: 'Burza gotowa', text: 'Pasek Burzy jest pełny. Następna wyczyszczona linia odpali ją sama: wybuchną wszystkie pola w kolorach tej linii.' },
  storm21: { icon: 'bolt', title: 'Burza gotowa', text: 'Dotknij przycisku Burzy i wybierz kolor: wybuchną wszystkie jego pola na planszy. Nie zabiera to ruchu, a długa seria wzmacnia cios. Na następną walkę przechodzi najwyżej połowa paska.' },
  power: { icon: 'gear', title: 'Moc naładowana', text: 'Każda linia daje mocom jeden ładunek. Świecąca moc jest gotowa. Dotknij jej, a potem wskaż cel. Moc nie zabiera ruchu.' },
  splot: { icon: 'link', title: 'Splot!', text: 'Dwie twoje runy splotły się i dały nową zasadę. Splecione pary widać u góry połączone paskiem. Dotknij run, by przeczytać, co robią.' },
  stuck: { icon: 'stone', title: 'Brak miejsca', text: 'Żaden element się nie mieści. Zawał usuwa część planszy za kilka życia. Gotowa moc też może cię uratować.' },
  gate: { icon: 'boss', title: 'Pełny cios', text: 'Więcej naraz się nie da: jeden cios zabiera strażnikowi najwyżej ⅓ życia, a przy połowie zmienia on fazę. Resztę siły zostaw na następne ciosy.' },
  egate: { icon: 'elite', title: 'Pełny cios', text: 'Jeden cios zabiera elicie najwyżej połowę życia, a mocniejszego nie ma. Elita jeszcze stoi, więc dobij ją następnym.' },
  cap: { icon: 'heart', title: 'Limit ciosu', text: 'Pojedynczy cios nie zabierze ci więcej niż 60% maksymalnego życia. Dwa pod rząd już mogą, więc pilnuj pancerza i słabego punktu.' },
  big: { icon: 'sword', title: 'Wielki cios', text: 'Ten atak zabierze ponad połowę twojego życia. Zatrzymaj go pancerzem z niebieskich pól albo przerwij: wyczyść linię słabego punktu, zanim wróg zadziała.' },
  pil: { icon: 'pillar', title: 'Filar', text: 'Filar stoi do końca walki i nic go nie ruszy. Liczy się jako zajęte pole, więc linia przez filar potrzebuje tylko 6 pól.' },
  ice: { icon: 'shield', title: 'Lód na polach', text: 'Skute pole przetrwa jedno czyszczenie: lód pęka, a pole zostaje. Młot rozbija je od razu.' },
  heart: { icon: 'heart', title: 'Serce Lodu', text: 'Dopóki Serce bije na planszy, Szronowiec przyjmuje połowę obrażeń. Wyczyść przez nie 2 linie (lód, potem kamień) albo rozbij je Młotem.' },
  heat: { icon: 'rest', title: 'Rozżarzone pola', text: 'Pole w pomarańczowej obręczy liczy się podwójnie. Kropki to akcje wroga, które mu zostały. Potem zmieni się w żużel i cię poparzy.' },
  eat: { icon: 'elite', title: 'Pożeracz Barw', text: 'Zjada pola koloru, którego masz najwięcej, i rośnie mu pancerz. Mieszaj kolory albo wyczyść zapas przed jego akcją.' },
  mold: { icon: 'gear', title: 'Forma Odlewnika', text: 'Wypełnij zaznaczone pola kolorem formy, zanim wyleje metal. Trafione pola go zranią, puste zaleje żużel.' },
  wind: { icon: 'wing', title: 'Wicher', text: 'Po każdej akcji wroga rząd ze strzałką przesuwa się o 1 pole. Co wypadnie z boku, wraca z drugiej strony. Wiatr może domknąć linię za ciebie.', t23: 'Po każdej akcji wroga rząd ze strzałką przesuwa się o 1 pole, a co wypadnie z boku, wraca z drugiej strony. Domknij ten rząd, zanim porwie go wiatr, a dostaniesz ruch za darmo.' },
  lock: { icon: 'lock', title: 'Rygiel', text: 'Najbardziej naładowana moc jest zamknięta do następnej akcji Odźwiernego. Następnym razem użyj jej, zanim rygiel padnie.' },
  steal: { icon: 'steal', title: 'Sroka Złodziejka', text: 'Sroka zabiera złoto, a na końcu odlatuje z łupem. Pokonaj ją wcześniej, a odzyskasz półtora raza tyle.' },
  spore: { icon: 'spore', title: 'Pleśń', text: `Pleśń rozrasta się po każdej akcji Pleśniaka. Wyczyść ją linią: każde pole rani go o ${SPORE_DMG}. Możesz ją zbierać na jeden wielki cios.` },
  cocoon: { icon: 'cocoon', title: 'Kokon', text: 'Owiniętego elementu chwilowo nie położysz. Liczba pokazuje, ile ruchów zostało. Przerwany zamiar zrywa kokon od razu.' },
  mirror: { icon: 'mirror', title: 'Lustrzane odbicie', text: 'Zwierciadło odbije ostatnio położony element na drugą stronę planszy. Jaśniejsze pola pokazują, gdzie spadnie gruz. Zajmij je, a lustro pęknie.' },
  fuse: { icon: 'bomb', title: 'Ładunek z lontem', text: 'Liczba na ładunku to ruchy do wybuchu. Wyczyść go linią, a wybuchnie wrogowi. Jeśli zdąży, rozsadzi pola obok i zrani ciebie.' },
  stone: { icon: 'stone', title: 'Skamieniały', text: `Kamień tłumi prawie każdy cios. Zbieraj plansze i serię, a gdy skorupa pęknie, uderz: pierwszy cios bije ×${String(STONE_CRACK).replace('.', ',')}.` },
  parry: { icon: 'shield', title: 'Garda Rycerza', text: 'Po każdym twoim ciosie Rycerz zasłania się przed kolorem, którego było w nim najwięcej. Następny cios zrób innym kolorem.' },
};
// W Poradniku tylko lekcje, które pasują do wybranej wersji zasad.
export const lessonIds = (v21, seen, v23 = false) => Object.keys(LESSONS).filter((id) => seen?.[id] && (v23 || id !== 'close') && !(v21 ? ['storm', 'cap'] : ['storm21', 'big', 'pil', 'egate']).includes(id));
export const lessonText = (id, v23) => (v23 && LESSONS[id].t23) || LESSONS[id].text;
// Dotknięte pole planszy: co to jest i co z nim zrobić.
export function cellText(c, v23 = false) {
  if (!c) return null;
  const L = (id) => [LESSONS[id].title, LESSONS[id].text];
  if (c.pil) return L('pil');
  if (c.perm) return ['Stały Mur', 'Nie da się go wyczyścić. Każdy zamiar przerwany słabym punktem zrzuca w tej fazie jeden rząd Muru.'];
  if (c.heart) return L('heart');
  if (c.fuse) return L('fuse');
  if (c.spore) return L('spore');
  if (c.slag) return ['Żużel', `Wypalone pole. W czyszczonej linii rani wroga za ${SLAG_DMG}.`];
  if (c.hot) return L('heat');
  if (c.ice) return L('ice');
  if (c.seal) return ['Pieczęć', 'Każda pieczęć na planszy wzmacnia Zawalenie. Rozbij ją linią (+6 obrażeń) albo Burzą.'];
  if (c.s === 'bomb') return ['Bomba', v23 ? 'Wybucha razem z linią: rani wroga o 10 i zabiera wszystkie pola dookoła.' : 'Wybucha razem z linią i zabiera wszystkie pola dookoła.'];
  if (c.s === 'star') return ['Gwiazda', v23 ? 'Mnoży cios swojej linii: jedna ×1,5, dwie ×2, trzy ×2,5.' : 'W czyszczonej linii dodaje do mnożnika 1.'];
  return { r: ['Ogień', 'W czyszczonej linii rani wroga.'], b: ['Lód', 'W czyszczonej linii daje pancerz.'], g: ['Mech', 'W czyszczonej linii leczy.'], y: ['Złoto', 'W czyszczonej linii daje monety.'], x: ['Gruz', 'Zajmuje miejsce i nic nie daje. Zniknie razem z linią.'] }[c.c] || null;
}
// Wrogowie: [podpowiedź na drzwiach mapy (co potrafi), charakter i rada do okna wroga oraz zapowiedzi strażnika].
const FOES = {
  szczur: ['Gryzie i zrzuca kamienie', 'Mały, ale uparty. Obgryza Mur i zrzuca ci kamienie na planszę.'],
  skrzat: ['Sypie gruzem', 'Nosi gruz w worku i go nie żałuje. Czyść często, zanim zapcha planszę.'],
  pajak: ['Bije kilka razy z rzędu', 'Bije drobno, ale trzy razy z rzędu. Odrobina pancerza wystarczy na całą serię.'],
  mur: ['Zbroi się i zasypuje rzędy', 'Kawałek Muru, który wstał. Chowa się w pancerzu i zasypuje ci najniższy rząd.'],
  nietoperz: ['Leczy się w trakcie walki', 'Słaby, ale odzyskuje życie. Najlepiej skończyć go jedną długą serią.'],
  salamandra: ['Odporna na ogień', 'Gdy włoży ognistą skórę, ogień bije o połowę słabiej, a lód zaczyna ranić.'],
  kruk: ['Kradnie Burzę', 'Żywi się Burzą i robi z niej pancerz. Odpal ją, zanim po nią sięgnie.'],
  golem: ['Pancerz, gruz i ciężkie ciosy', 'Wolny i ciężki. Uderza rzadko, ale mocno, więc zbieraj pancerz na czas.'],
  wiedzma: ['Dorzuca Głazy do worka', 'Każda klątwa to Głaz w twoim worku do końca wyprawy. Przerywaj jej zamiary.'],
  pozeracz: ['Zjada twój najczęstszy kolor', 'Zjada kolor, którego masz na planszy najwięcej, i robi z niego pancerz. Mieszaj barwy.'],
  duch: ['Skuwa pola lodem', 'Skuwa pola lodem. Skute pole przetrwa jedno czyszczenie, więc licz dwie linie zamiast jednej.'],
  cma: ['Owija elementy kokonem', 'Owija twój element na kilka ruchów. Przerwij jej zamiar, a zerwiesz wszystkie kokony.'],
  zwierciadlo: ['Odbija twoje ruchy jako gruz', 'Odbija twój ostatni element po drugiej stronie planszy. Zajmij tamto miejsce, a lustro pęknie.'],
  rycerz: ['Broni się przed twoim kolorem', 'Po każdym twoim ciosie zasłania się przed kolorem, którego było w nim najwięcej. Następny cios zrób innym kolorem.'],
  miech: ['Rozżarza pola', 'Rozżarzone pola biją podwójnie, ale po dwóch jego akcjach cię poparzą. Zdążysz?'],
  odlewnik: ['Zalewa planszę żużlem', 'Zaznacza na planszy formę. Wypełnij ją właściwym kolorem, a metal poleje się na niego.'],
  iskrowiec: ['Podkłada ładunki', 'Podkłada ładunek z lontem. Wyczyść go w porę, a wybuchnie jemu.'],
  piec: ['Hartuje się w swoim kolorze', 'Za każde pole koloru swojej odporności dostaje pancerz. Czyść ten kolor przed hartowaniem.'],
  skarbnik: ['Nie atakuje, tylko ucieka', 'Nie walczy, tylko ucieka. Masz kilka ruchów, żeby wybić z niego jak najwięcej złota.'],
  harpia: ['Przesuwa rzędy', 'Wiatr przesuwa rzędy o jedno pole. Sprawdź, co się wtedy domknie, i podłóż mu brakujący element.'],
  odzwierny: ['Rygluje twoją moc', 'Zamyka na klucz twoją najbardziej naładowaną moc. Użyj jej, zanim to zrobi.'],
  gargulec: ['Kamienieje na kilka ruchów', 'Kamienieje i prawie nic go nie rusza. Pierwszy cios po przebudzeniu boli go najbardziej.'],
  iglica: ['Karze za naładowaną Burzę', 'Piorun bije tym mocniej, im pełniejsza twoja Burza. Odpal ją przed czasem albo trzymaj poniżej połowy.'],
  sroka: ['Kradnie złoto i odlatuje', 'Kradnie złoto i szykuje się do odlotu. Pokonaj ją wcześniej, a odzyskasz łup z nawiązką.'],
  plesniak: ['Sieje pleśń', 'Pleśń rośnie po każdej jego akcji, ale w czyszczonej linii rani jego. Kiedy ją zebrać?'],
  murarz: ['Pieczęcie i Zawalenie', 'Stawia pieczęcie. Każda wzmacnia Zawalenie, więc rozbijaj je liniami albo Burzą.'],
  szronowiec: ['Zamieć, Lodowa Fala i Serce', 'Lodowa Fala zamrozi rząd oznaczony na krawędzi planszy, więc wyczyść go wcześniej. Przy połowie życia odsłoni Serce Lodu.'],
  hutnik: ['Żar, hart i lawa', 'Rozżarza pola na planszy i hartuje się w kolorze swojej odporności. Przy połowie życia wyleje lawę w kolumnę oznaczoną na krawędzi.'],
  pierwszy: ['Pieczęcie, wiatr i Mur', 'Stawia pieczęcie i zrywa wiatr. Przy połowie życia zaczyna zamykać planszę Murem od góry. Każdy przerwany zamiar robi w nim Wyłom.'],
};
export const foeTag = (id) => FOES[id]?.[0] || '';
export const foeText = (id) => FOES[id]?.[1] || ENEMIES[id]?.title || '';
export const colorName = (c) => COLOR_NAME[c];
export const enemyName = (id) => ENEMIES[id]?.name || '';

// ---------- koniec wyprawy: co ją zatrzymało ----------
// Fakty z dziennika ciosów tej walki (core: f.hits) i jedna rada, która do nich pasuje. Rady się nie powtarzają, dopóki są nowe:
// shown = { id: ile razy już pokazana }. Ostatnia w kolejce jest zawsze rada o samym przeciwniku.
export function lossReport(run, shown = {}) {
  const f = run.fight; if (!f || run.stage !== 'lost' || f.enemy.hp <= 0) return null;
  const e = f.enemy, max = run.maxHp, start = Math.min(max, f.hpStart ?? max), hits = f.hits || [], sum = (a, k) => a.reduce((s, h) => s + h[k], 0), lost = sum(hits, 'v'), by = (s) => sum(hits.filter((h) => h.s === s), 'v');
  const big = hits.reduce((a, h) => (h.d > a.d ? h : a), { v: 0, d: 0, b: 0 }), heavy = big.d >= max * 0.4, most = (s) => lost > 0 && by(s) >= lost * 0.35, blows = hits.filter((h) => h.s !== 'stuck'), stopped = sum(hits, 'b');
  const idle = (run.powers || []).filter((p) => p.ch >= powerCost(p)).map((p) => POWERS[p.id].name);
  const life = (n) => `${n} ${pl(n, 'punkt', 'punkty', 'punktów')} życia`;
  const facts = [];
  if (start < max * 0.5) facts.push(`Ta walka zaczęła się przy ${start} z ${max} życia.`);
  if (most('stuck')) facts.push(`Zatory zabrały ${life(by('stuck'))}.`);
  else if (most('burn')) facts.push(`Oparzenia zabrały ${life(by('burn'))}.`);
  else if (most('fuse')) facts.push(`Wybuch ładunku zabrał ${life(by('fuse'))}.`);
  else if (heavy && big.v < big.d) facts.push(`Ostatni cios miał siłę ${big.d + big.b}, a do obrony było ${life(big.v)}${big.b ? ` i ${big.b} pancerza` : ' i zero pancerza'}.`);
  else if (heavy) facts.push(`Najmocniejszy cios zabrał ${life(big.v)}${big.b ? `, a pancerz zatrzymał ${big.b}` : ' i nie trafił na żaden pancerz'}.`);
  else if (blows.length) facts.push(`${blows.length === 1 ? 'Jeden cios zabrał' : `${blows.length} ${pl(blows.length, 'cios', 'ciosy', 'ciosów')} ${pl(blows.length, 'zabrał', 'zabrały', 'zabrało')} razem`} ${life(sum(blows, 'v'))}${stopped ? `, pancerz zatrzymał ${stopped}` : ''}.`);
  if (e.hp / e.maxHp < 0.35) facts.push(`Przeciwnikowi zostało ${e.hp} z ${e.maxHp}.`);
  const tips = [
    [run.v21 && f.moc >= MOC_MAX, 'burza', 'Burza czekała gotowa do końca. Nie zabiera ruchu, a w kolorze niebieskim daje pancerz, więc odpal ją, zanim wróg zadziała.'],
    [most('stuck'), 'zator', 'Zostawiaj miejsce na belkę i kwadrat 2×2. Gdy robi się ciasno, użyj mocy albo Burzy: robią miejsce i nie zabierają ruchu.'],
    [most('burn'), 'zar', 'Pole w pomarańczowej obręczy wyczyść przed drugą akcją wroga. Uderzy podwójnie i nie zdąży cię poparzyć.'],
    [most('fuse'), 'lont', 'Liczba na ładunku to ruchy do wybuchu. Linia przez ładunek odsyła go wrogowi.'],
    [most('rod'), 'piorun', 'Piorun bije tym mocniej, im pełniejsza Burza. Odpal ją przed jego akcją albo trzymaj poniżej połowy.'],
    [heavy && big.b < big.d * 0.4, 'pancerz', 'Przy zamiarze wroga widać, ile życia zabierze cios. Ostatni ruch przed nim poświęć na niebieskie pola: pancerz znika dopiero po ataku.'],
    [start < max * 0.5, 'zycie', 'Zielone pola leczą także w łatwych walkach. Zanim dobijesz słabszego wroga, wyczyść ich kilka, a na mapie szukaj ogniska.'],
    [idle.length > 0, 'moce', `${idle.length > 1 ? 'Gotowe i nieużyte moce' : 'Gotowa i nieużyta moc'}: ${idle.join(', ')}. Moce nie zabierają ruchu, więc nie trzymaj ich na później.`],
    [run.v21 && !f.brokeN && blows.length > 1, 'slaby', 'W tej walce żaden zamiar nie został przerwany. Linia ze znacznikiem przy krawędzi to słaby punkt: psuje wrogowi ruch i bije podwójnie.'],
    [true, `wrog_${e.id}`, foeText(e.id)],
  ].filter(([ok]) => ok);
  const least = Math.min(...tips.map(([, id]) => shown[id] || 0)), [, id, tip] = tips.find(([, q]) => (shown[q] || 0) === least);
  return { foe: e.id, name: enemyName(e.id), facts: facts.slice(0, 2), id, tip };
}
