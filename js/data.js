// Runomur — dane gry (bez logiki). Wszystko tu jest czystym JSON-em, żeby dało się
// łatwo stroić balans i zapisywać stan.

export const BOARD = 7;
export const TRAY = 3;

// Kształty: lista komórek [x, y]. Kolory elementu są równoległe do tej listy.
export const SHAPES = {
  dot: [[0, 0]],
  I2: [[0, 0], [1, 0]],
  I3: [[0, 0], [1, 0], [2, 0]],
  I4: [[0, 0], [1, 0], [2, 0], [3, 0]],
  I5: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]],
  L3: [[0, 0], [0, 1], [1, 1]],
  O4: [[0, 0], [1, 0], [0, 1], [1, 1]],
  T4: [[0, 0], [1, 0], [2, 0], [1, 1]],
  L4: [[0, 0], [0, 1], [0, 2], [1, 2]],
  S4: [[1, 0], [2, 0], [0, 1], [1, 1]],
  P5: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]],
  V5: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]],
  U5: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]],
  O6: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]],
};

// Kolory run: r = ogień (obrażenia), b = lód (pancerz), g = mech (leczenie),
// y = złoto (monety), x = gruz (nic, chyba że runa mówi inaczej).
export const COLORS = ['r', 'b', 'g', 'y'];
export const COLOR_NAME = { r: 'Ogień', b: 'Lód', g: 'Mech', y: 'Złoto', x: 'Gruz' };

export const START_HP = 50;

// Startowy worek: przewaga ognia, trochę lodu, jedna leczniczka.
// Średnio ~3,7 pola na element: pierwsza linia po 2–3 ruchach, nie 4.
export const START_BAG = [
  { sh: 'I4', c: 'r' }, { sh: 'P5', c: 'r' }, { sh: 'O4', c: 'r' },
  { sh: 'T4', c: 'r' }, { sh: 'I5', c: 'r' }, { sh: 'L4', c: 'r' },
  { sh: 'I3', c: 'b' }, { sh: 'L4', c: 'b' }, { sh: 'O4', c: 'b' },
  { sh: 'L3', c: 'g' },
];

// Runy (stałe ulepszenia na cały bieg). tier: 1 zwykła, 2 rzadka, 3 legendarna.
// unlock: 0 = dostępna od początku, n = odblokowana po zebraniu n odłamków (meta).
export const RUNES = {
  zar:       { name: 'Żar',          tier: 2, unlock: 0,  desc: 'Komórki ognia zadają +1 obrażeń.', d20: 'Pola ognia zadają +2 obrażenia.', d23: 'Pola ognia zadają +3 obrażenia.' },
  mroz:      { name: 'Szron',        tier: 1, unlock: 0,  desc: 'Komórki lodu dają +1 pancerza.', d20: 'Pola lodu dają +2 pancerza.' },
  kamieniarz:{ name: 'Kamieniarz',   tier: 2, unlock: 0,  desc: 'Gruz w czyszczonej linii zadaje 2 obrażenia.', d20: 'Gruz w czyszczonej linii zadaje 4 obrażenia.', d23: 'Gruz w czyszczonej linii zadaje 6 obrażeń.' },
  krzyz:     { name: 'Krzyżownica',  tier: 2, unlock: 0,  desc: 'Rząd i kolumna naraz: wszystko ×2.', d22: 'Rząd i kolumna naraz: cios ×2.' },
  ped:       { name: 'Rozpęd',       tier: 1, unlock: 0,  desc: 'Seria wytrzymuje o 1 ruch bez czyszczenia dłużej.' },
  skapiec:   { name: 'Skąpiec',      tier: 1, unlock: 0,  desc: 'Komórki złota zadają też 2 obrażenia.', d20: 'Pola złota zadają też 4 obrażenia.', d23: 'Pola złota zadają też 6 obrażeń.' },
  ciernie:   { name: 'Ciernie',      tier: 1, unlock: 0,  desc: 'Gdy pancerz zatrzyma atak, wróg traci 4 życia.', d20: 'Obrażenia zatrzymane pancerzem wracają do wroga (najmniej 4).', d23: 'Obrażenia zatrzymane pancerzem wracają do wroga podwójnie (najmniej\u00a08).' },
  pustka:    { name: 'Czysta karta', tier: 2, unlock: 0,  desc: 'Opróżnienie planszy: 35 obrażeń i 8 życia.', d20: 'Opróżnienie planszy zabiera wrogowi ¼ życia (strażnikowi 1/10) i leczy 8.' },
  kolos:     { name: 'Kolos',        tier: 1, unlock: 0,  desc: 'Położenie elementu z 5+ komórek zadaje 2 obrażenia za komórkę.', d20: 'Położenie elementu z 5 lub więcej pól zadaje 3 obrażenia za pole. Rośnie z twoim poziomem.', d23: 'Położenie elementu z 5 lub więcej pól zadaje 4 obrażenia za pole. Rośnie z twoim poziomem.' },
  pierwszy:  { name: 'Pierwszy cios',tier: 2, unlock: 0,  desc: 'Pierwsze czyszczenie w walce ×3.' },
  bastion:   { name: 'Bastion',      tier: 2, unlock: 0,  desc: 'Każdą walkę zaczynasz z 6 pancerza.', d20: 'Każdą walkę zaczynasz z 6 pancerza, w każdym kolejnym regionie o 4 więcej.' },
  schowek:   { name: 'Kieszeń',      tier: 2, unlock: 0,  desc: 'Czwarte miejsce na element: schowek na później.' },
  rezonans:  { name: 'Rezonans',     tier: 2, unlock: 6,  desc: 'Linia w jednym kolorze liczy się jak dwie.' },
  gwiazda:   { name: 'Gwiezdny pył', tier: 2, unlock: 12, desc: 'Każdy krok serii daje +1 mnożnika zamiast +0,5.' },
  klepsydra: { name: 'Klepsydra',    tier: 3, unlock: 20, desc: 'Ataki wroga przychodzą o 1 ruch później.' },
  lichwiarz: { name: 'Lichwiarz',    tier: 1, unlock: 25, v20: true, desc: 'Po wygranej walce dostajesz 10% posiadanego złota (najwyżej 20).' },
  feniks:    { name: 'Feniks',       tier: 3, unlock: 30, desc: 'Raz na wyprawę: zamiast zginąć, wracasz z 30% życia.' },
  zywica:    { name: 'Żywica',       tier: 1, unlock: 40, desc: 'Mech leczy o 1 więcej, a nadmiar leczenia staje się pancerzem.' },
  saper:     { name: 'Saper',        tier: 2, unlock: 50, desc: 'Komórki-bomby zadają po 8 obrażeń.', d20: 'Od razu wkłada bombę do 3 twoich elementów. Bomby zadają po 15 obrażeń zamiast 5.', d23: 'Od razu wkłada bombę do 3 twoich elementów. Bomby zadają po 20 obrażeń zamiast 10.' },
  burzowiec: { name: 'Burzowiec',    tier: 1, unlock: 0,  desc: 'Moc ładuje się o połowę szybciej.', d20: 'Burza ładuje się o połowę szybciej.' },
  piorunochron:{ name: 'Piorunochron', tier: 1, unlock: 0, desc: 'Burza daje 3 pancerza za każde wysadzone pole.' },
  echo:      { name: 'Echo burzy',   tier: 2, unlock: 65, desc: 'Po Burzy pasek Mocy zostaje w połowie pełny.', d20: 'Burza rani, ale nie niszczy: trafione pola zostają na planszy.' },
  iskra:     { name: 'Iskrownik',    tier: 2, unlock: 80, desc: 'Każda wybuchająca bomba daje +35 Mocy.', d20: 'Od razu wkłada bombę do 2 twoich elementów. Każdy wybuch bomby ładuje Burzę o 35%.' },
  mozaika:   { name: 'Mozaika',      tier: 2, unlock: 95, v20: true, desc: 'Linia z co najmniej 3 kolorami: cios ×1,5.' },
  rytual:    { name: 'Rytuał',       tier: 2, unlock: 110, v20: true, desc: 'Użycie mocy zadaje 12 obrażeń (rośnie z poziomem) i podtrzymuje serię.' },
  // 1.2: odblokowywana pierwszym zwycięstwem nad Hutnikiem (Atlas), nie odłamkami.
  kowalzar:  { name: 'Kowal Żaru',   tier: 2, unlock: Infinity, atlas: 'kowalzar', desc: 'Rozżarzone pole liczy się ×3 zamiast ×2.' },
};

export const runeDesc = (id, v20, v22 = false, v23 = false) => (v23 && RUNES[id].d23) || (v22 && RUNES[id].d22) || (v20 && RUNES[id].d20) || RUNES[id].desc;

// 2.0: Sploty — dwie konkretne runy naraz budzą trzeci efekt. Powód (pomiar botem, N=110): pojedyncza runa
// zmieniała szanse o ±5 pp, więc żaden zestaw nie był „buildem”. Każda runa należy do co najmniej jednego Splotu.
export const SPLOTY = {
  kolce:     { r: ['ciernie', 'mroz'],         name: 'Lodowe kolce',     col: '#8fe3ff', desc: 'Atak zatrzymany pancerzem wraca do wroga podwójnie.', d23: 'Atak zatrzymany pancerzem wraca do wroga poczwórnie.' },
  piesc:     { r: ['skapiec', 'lichwiarz'],    name: 'Złota pięść',      col: '#ffd34d', desc: 'Każde 10 złota w sakwie dodaje 1 do bazy ciosu (najwyżej 20).' },
  wieczny:   { r: ['ped', 'gwiazda'],          name: 'Wieczny ruch',     col: '#ffe9a6', desc: 'Seria nie wygasa do końca walki.' },
  cyklon:    { r: ['burzowiec', 'echo'],       name: 'Oko cyklonu',      col: '#b9a4ff', desc: 'Burza uderza przez pola wszystkich kolorów naraz.' },
  proch:     { r: ['saper', 'iskra'],          name: 'Prochownia',       col: '#ff9b4a', desc: 'Co drugie czyszczenie zamienia jedno kolorowe pole na planszy w bombę.' },
  taran:     { r: ['kolos', 'kamieniarz'],     name: 'Taran',            col: '#d8bd96', desc: 'Element z 5 lub więcej pól kruszy sąsiedni gruz i lód. Każdy okruch rani wroga o 5.' },
  zasadzka:  { r: ['klepsydra', 'pierwszy'],   name: 'Wieczna zasadzka', col: '#d2b0ff', desc: 'Po każdej akcji wroga twoje następne czyszczenie bije ×2.' },
  roza:      { r: ['krzyz', 'rezonans'],       name: 'Róża wiatrów',     col: '#ff9fd0', desc: 'Krzyż wysadza też obie przekątne.' },
  pochodnia: { r: ['zar', 'zywica'],           name: 'Płonąca żywica',   col: '#ffad5c', desc: 'Mech rani tak samo jak ogień i nadal leczy.' },
  rozbiorka: { r: ['pustka', 'kamieniarz'],    name: 'Rozbiórka',        col: '#e8d2b4', desc: 'Plansza liczy się jako pusta, gdy po czyszczeniu zostają najwyżej 4 pola. One też znikają.' },
  twierdza:  { r: ['bastion', 'piorunochron'], name: 'Twierdza',         col: '#8cc4ff', desc: 'Pancerz nie znika po ataku wroga.' },
  bialyzar:  { r: ['zar', 'kowalzar'],         name: 'Biały żar',        col: '#ffe2c4', desc: 'Każde czyszczenie rozżarza 1 pole na planszy. Żar nigdy cię nie parzy.' },
  drzewo:    { r: ['feniks', 'zywica'],        name: 'Wieczne drzewo',   col: '#9be39b', desc: 'Feniks wraca z 60% życia i odnawia się po każdym strażniku.' },
  dlonie:    { r: ['schowek', 'ped'],          name: 'Zręczne dłonie',   col: '#a8f0d8', desc: 'Element z Kieszeni kładziesz bez straty ruchu (raz na zamiar wroga).' },
  pryzmat:   { r: ['mozaika', 'mroz'],         name: 'Pryzmat',          col: '#c5d8ff', desc: 'W linii z co najmniej 3 kolorami każde pole liczy się jak kolor słabości.' },
  przewod:   { r: ['rytual', 'burzowiec'],     name: 'Przewodnik',       col: '#c9a6ff', desc: 'Użycie mocy ładuje Burzę o 20%, a Burza ładuje wszystkie moce do pełna.' },
};
export const splotyOf = (id) => Object.keys(SPLOTY).filter((k) => SPLOTY[k].r.includes(id));
export const splotPartner = (k, id) => SPLOTY[k].r.find((x) => x !== id);

// Zamiary wrogów: k = rodzaj, v = wartość, t = za ile ruchów gracza się wykona.
// atk: atak, multi: n ataków po v, gruz: v kamieni na planszę, arm: wróg zyskuje pancerz,
// curse: dorzuca element gruzu do worka, wall: zasypuje wiersz gruzem zostawiając 1 lukę,
// heal: wróg się leczy.
export const ENEMIES = {
  szczur: {
    name: 'Kamienny Szczur', hp: 30, sprite: 'szczur',
    intents: [{ k: 'atk', v: 5, t: 3 }, { k: 'atk', v: 4, t: 3 }, { k: 'gruz', v: 3, t: 2 }],
  },
  skrzat: {
    name: 'Skrzat Gruzownik', hp: 34, sprite: 'skrzat',
    intents: [{ k: 'gruz', v: 4, t: 2 }, { k: 'atk', v: 8, t: 3 }, { k: 'gruz', v: 3, t: 2 }],
  },
  pajak: {
    name: 'Kolczasty Pająk', hp: 32, sprite: 'pajak',
    intents: [{ k: 'multi', v: 2, n: 3, t: 4 }, { k: 'atk', v: 4, t: 3 }],
  },
  mur: {
    name: 'Żywy Mur', hp: 40, sprite: 'mur',
    intents: [{ k: 'arm', v: 8, t: 2 }, { k: 'atk', v: 8, t: 4 }, { k: 'wall', v: 1, t: 3 }],
  },
  nietoperz: {
    name: 'Łupkowy Nietoperz', hp: 26, sprite: 'nietoperz',
    intents: [{ k: 'atk', v: 4, t: 3 }, { k: 'atk', v: 3, t: 2 }, { k: 'heal', v: 6, t: 2 }],
  },
  // 0.8: wrogowie, którzy wymuszają zmianę strategii (pojawiają się od 5. piętra).
  // resist: na v ruchów obrażenia z ognia ×½, a lód zaczyna ranić (2 za komórkę).
  salamandra: {
    name: 'Ognista Salamandra', hp: 44, sprite: 'salamandra', late: true,
    intents: [{ k: 'resist', c: 'r', v: 4, t: 2 }, { k: 'atk', v: 7, t: 3 }, { k: 'atk', v: 5, t: 2 }],
  },
  // drain: kradnie Mocy i zamienia ją w swój pancerz (połowa skradzionej Mocy).
  kruk: {
    name: 'Kruk Burzojad', hp: 38, sprite: 'kruk', late: true,
    intents: [{ k: 'drain', v: 50, t: 3 }, { k: 'atk', v: 6, t: 2 }, { k: 'multi', v: 2, n: 3, t: 3 }],
  },
  // Elity
  golem: {
    name: 'Golem Strażnik', hp: 70, sprite: 'golem', elite: true,
    intents: [{ k: 'arm', v: 12, t: 2, fixed: true }, { k: 'atk', v: 12, t: 4 }, { k: 'gruz', v: 5, t: 2 }, { k: 'atk', v: 9, t: 3 }],
  },
  wiedzma: {
    name: 'Wiedźma Klątw', hp: 58, sprite: 'wiedzma', elite: true,
    intents: [{ k: 'curse', v: 1, t: 2 }, { k: 'atk', v: 9, t: 3 }, { k: 'curse', v: 1, t: 2 }, { k: 'multi', v: 3, n: 3, t: 3 }],
  },
  // 1.0.2: elita karząca budowanie pod jeden kolor — zjada runy koloru, którego jest najwięcej na planszy.
  pozeracz: {
    name: 'Pożeracz Barw', hp: 64, sprite: 'pozeracz', elite: true,
    intents: [{ k: 'eat', v: 3, t: 2, fixed: true }, { k: 'atk', v: 10, t: 3 }, { k: 'eat', v: 3, t: 2 }, { k: 'multi', v: 3, n: 3, t: 3 }],
  },
    // 1.0, Krypty Szronu: frost = skuwa v run lodem (skuta przetrwa jedno czyszczenie).
  duch: {
    name: 'Szronowy Upiór', hp: 36, sprite: 'duch', region: 1,
    intents: [{ k: 'frost', v: 2, t: 2 }, { k: 'atk', v: 7, t: 3 }, { k: 'atk', v: 5, t: 2 }],
  },
  // 1.0: boss Krypt. Faza 1 (Zamieć): Szron i Lodowa Fala (zamrozi wskazany rząd; to słaby punkt — wyczyść go).
  // Faza 2 (Serce Lodu): na planszy bije Serce; dopóki jest, boss przyjmuje połowę obrażeń.
  szronowiec: {
    name: 'Szronowiec', title: 'Strażnik Krypt', hp: 150, sprite: 'szronowiec', boss: true, heart: true,
    intro: 'Lodowa Fala zamrozi rząd w ramce — wyczyść go wcześniej. Przy połowie życia odsłoni Serce. Jeden cios zabierze mu najwyżej ⅓ życia.',
    intents: [{ k: 'frost', v: 3, t: 2, fixed: true }, { k: 'atk', v: 10, t: 3 }, { k: 'wave', v: 1, t: 3 }, { k: 'multi', v: 3, n: 3, t: 3 }],
    phase2: [{ k: 'frost', v: 2, t: 2, fixed: true }, { k: 'atk', v: 12, t: 3 }, { k: 'wave', v: 1, t: 2 }, { k: 'multi', v: 4, n: 3, t: 3 }],
  },
  // ---------- 1.2: Kuźnie Żaru (region 3) ----------
  // stoke: rozżarza v run (żar ×2, po 2 akcjach wroga wypala się w żużel i parzy).
  miech: {
    name: 'Miechownik', hp: 38, sprite: 'miech', region: 2,
    intents: [{ k: 'stoke', v: 3, t: 2 }, { k: 'atk', v: 7, t: 3 }, { k: 'atk', v: 5, t: 2 }],
  },
  // mold: zaznacza 3 puste pola formy w kolorze swojej słabości; pour: puste pola formy → gorący żużel,
  // pola wypełnione właściwym kolorem ranią go po v.
  odlewnik: {
    name: 'Odlewnik', hp: 42, sprite: 'odlewnik', region: 2,
    intents: [{ k: 'mold', v: 3, t: 2, fixed: true }, { k: 'pour', v: 6, t: 3 }, { k: 'atk', v: 7, t: 2 }],
  },
  // temper: +v pancerza za każdą runę koloru jego odporności na planszy.
  piec: {
    name: 'Strażnik Pieca', hp: 66, sprite: 'piec', elite: true, region: 2,
    intents: [{ k: 'temper', v: 3, t: 2, fixed: true }, { k: 'atk', v: 10, t: 3 }, { k: 'stoke', v: 3, t: 2 }, { k: 'multi', v: 3, n: 3, t: 3 }],
  },
  // Skarbiec: nie atakuje, ucieka po 8 ruchach. Złoto zależy od zadanych obrażeń.
  skarbnik: {
    name: 'Złoty Skarbnik', hp: 999, sprite: 'skarbnik', vault: true, region: 2,
    intents: [{ k: 'flee', v: 0, t: 8, fixed: true }],
  },
  // Boss Kuźni. Faza 1 (Kuźnia): żar i hartowanie. Faza 2 (Wylew): lawa zalewa kolumnę słabego punktu.
  hutnik: {
    name: 'Mistrz Hutnik', title: 'Strażnik Kuźni', hp: 150, sprite: 'hutnik', boss: true,
    intro: 'Rozżarza twoje runy (×2, ale parzą po 2 akcjach) i hartuje się w kolorze swojej odporności. Przy połowie życia wyleje lawę w kolumnę w ramce — wyczyść ją wcześniej. Jeden cios zabierze mu najwyżej ⅓ życia.',
    intents: [{ k: 'stoke', v: 3, t: 2, fixed: true }, { k: 'atk', v: 11, t: 3 }, { k: 'temper', v: 3, t: 2, fixed: true }, { k: 'multi', v: 4, n: 3, t: 3 }],
    phase2: [{ k: 'lava', v: 4, t: 3 }, { k: 'atk', v: 13, t: 3 }, { k: 'stoke', v: 3, t: 2, fixed: true }, { k: 'temper', v: 3, t: 2, fixed: true }],
  },
  // ---------- 1.2: Korona Muru (region 4) ----------
  // gust: przesuwa od razu v rzędów (wiatr).
  harpia: {
    name: 'Harpia Wichrów', hp: 36, sprite: 'harpia', region: 3,
    intents: [{ k: 'gust', v: 2, t: 2 }, { k: 'atk', v: 6, t: 2 }, { k: 'multi', v: 2, n: 3, t: 3 }],
  },
  // lock: rygluje twoją najbardziej naładowaną moc do swojej następnej akcji i zyskuje v pancerza.
  odzwierny: {
    name: 'Odźwierny', hp: 44, sprite: 'odzwierny', region: 3,
    intents: [{ k: 'lock', v: 6, t: 2 }, { k: 'atk', v: 9, t: 3 }, { k: 'arm', v: 8, t: 2 }],
  },
  // rod: jeśli twoja Moc ≥ 50 — piorun bije cię za v i zeruje Moc; inaczej Iglica zyskuje pancerz.
  iglica: {
    name: 'Iglica Burz', hp: 70, sprite: 'iglica', elite: true, region: 3,
    intents: [{ k: 'rod', v: 9, t: 3, fixed: true }, { k: 'atk', v: 11, t: 3 }, { k: 'gruz', v: 4, t: 2 }, { k: 'multi', v: 3, n: 3, t: 3 }],
  },
  // Finał. Faza 1 (Echo Muru): pieczęcie, Zawalenie i wiatr. Faza 2 (Ostatni Mur): rise dokłada od góry stały
  // rząd Muru (do 3); przerwany słaby punkt w fazie 2 = Wyłom (najniższy rząd Muru pada).
  pierwszy: {
    name: 'Pierwszy Murarz', title: 'Budowniczy Muru', hp: 150, sprite: 'pierwszy', boss: true, wall: true,
    intro: 'Stawia pieczęcie (rozbijaj je liniami albo Burzą) i zrywa wiatr. Przy połowie życia zacznie zamykać planszę Murem od góry. Przerwij słaby punkt, a zrobisz Wyłom. Jeden cios zabierze mu najwyżej ⅓ życia.',
    intents: [{ k: 'seal', v: 2, t: 2, fixed: true }, { k: 'atk', v: 12, t: 3 }, { k: 'gust', v: 2, t: 2 }, { k: 'crush', base: 4, per: 3, t: 3, fixed: true }],
    phase2: [{ k: 'rise', v: 1, t: 3 }, { k: 'atk', v: 14, t: 3 }, { k: 'seal', v: 2, t: 2, fixed: true }, { k: 'multi', v: 5, n: 3, t: 3 }],
  },
  // ---------- 2.0: nowi wrogowie. Każdy zmienia SPOSÓB gry, nie tylko liczby. ----------
  // steal: zabiera v złota (łup); fly: odlatuje z łupem i kończy walkę. Pokonana oddaje łup z nawiązką ×1,5.
  sroka: {
    name: 'Sroka Złodziejka', hp: 30, sprite: 'sroka', v20: true,
    intents: [{ k: 'steal', v: 9, t: 2 }, { k: 'atk', v: 5, t: 3 }, { k: 'steal', v: 9, t: 2 }, { k: 'fly', v: 0, t: 3 }],
  },
  // spore: sieje v pleśni; po każdej jego akcji pleśń rozrasta się o SPORE_SPREAD pól. Pleśń w czyszczonej linii rani go o SPORE_DMG.
  plesniak: {
    name: 'Pleśniak', hp: 42, sprite: 'plesniak', v20: true,
    intents: [{ k: 'spore', v: 3, t: 2 }, { k: 'atk', v: 6, t: 3 }, { k: 'atk', v: 5, t: 2 }],
  },
  // cocoon: owija jeden element z tacki na v ruchów. Przerwany słaby punkt albo brak innych ruchów rozrywa kokon.
  cma: {
    name: 'Kryptowa Ćma', hp: 33, sprite: 'cma', region: 1, v20: true,
    intents: [{ k: 'cocoon', v: 3, t: 2 }, { k: 'atk', v: 7, t: 3 }, { k: 'multi', v: 2, n: 3, t: 2 }],
  },
  // mirror: lustrzane odbicie ostatnio położonego elementu spada jako gruz. Gdy nie ma gdzie spaść — lustro pęka (MIRROR_CRACK życia).
  zwierciadlo: {
    name: 'Żywe Zwierciadło', hp: 44, sprite: 'zwierciadlo', region: 1, v20: true,
    intents: [{ k: 'mirror', v: 0, t: 2 }, { k: 'atk', v: 9, t: 3 }, { k: 'mirror', v: 0, t: 2 }, { k: 'atk', v: 7, t: 2 }],
  },
  // fuse: podkłada na planszę ładunek z lontem. Wyczyszczony w porę wybucha wrogowi, spóźniony — tobie.
  iskrowiec: {
    name: 'Iskrowiec', hp: 45, sprite: 'iskrowiec', region: 2, v20: true,
    intents: [{ k: 'fuse', v: 7, t: 2, fixed: true }, { k: 'atk', v: 6, t: 3 }, { k: 'atk', v: 5, t: 2 }],
  },
  // stone: na v ruchów kamienieje — ciosy ranią go o ¾ słabiej. Gdy się budzi, skorupa pęka: najbliższy cios ×1,5.
  gargulec: {
    name: 'Gargulec', hp: 38, sprite: 'gargulec', region: 3, v20: true,
    intents: [{ k: 'stone', v: 3, t: 2, fixed: true }, { k: 'atk', v: 10, t: 4 }, { k: 'multi', v: 3, n: 3, t: 3 }],
  },
  // Elita Krypt: po każdym twoim czyszczeniu zasłania się przed kolorem, którego było w nim najwięcej.
  rycerz: {
    name: 'Lodowy Rycerz', hp: 66, sprite: 'rycerz', elite: true, region: 1, v20: true, parry: true,
    intents: [{ k: 'atk', v: 9, t: 3 }, { k: 'arm', v: 9, t: 2 }, { k: 'multi', v: 3, n: 3, t: 3 }, { k: 'frost', v: 3, t: 2 }],
  },
  // Boss aktu 1
  murarz: {
    name: 'Pradawny Murarz', title: 'Strażnik Podgrodzia', hp: 150, sprite: 'murarz', boss: true,
    intro: 'Stawia pieczęcie. Każda wzmacnia Zawalenie — rozbijaj je liniami albo Burzą. Jeden cios zabierze mu najwyżej ⅓ życia.',
    intents: [{ k: 'wall', v: 1, t: 3, fixed: true }, { k: 'atk', v: 12, t: 3 }, { k: 'arm', v: 15, t: 2, fixed: true }, { k: 'wall', v: 1, t: 2 }, { k: 'multi', v: 4, n: 3, t: 3 }],
    // faza 2 poniżej połowy życia
    phase2: [{ k: 'wall', v: 1, t: 2, fixed: true }, { k: 'atk', v: 14, t: 3 }, { k: 'gruz', v: 6, t: 2, fixed: true }, { k: 'multi', v: 5, n: 3, t: 2 }],
    // Wersja 2 (0.7): pieczęcie. Murarz wstawia na planszę pieczęcie, a Zawalenie bije mocniej
    // za każdą pieczęć, która jeszcze stoi. Odpowiedź gracza: rozbić je linią (+6 obrażeń za każdą)
    // albo Burzą (Burza zawsze rozbija wszystkie pieczęcie). Zawalenia nie przerwie słaby punkt.
    v2: {
      intents: [{ k: 'seal', v: 2, t: 2, fixed: true }, { k: 'atk', v: 10, t: 3 }, { k: 'seal', v: 2, t: 2, fixed: true }, { k: 'crush', base: 4, per: 3, t: 3, fixed: true }],
      phase2: [{ k: 'seal', v: 2, t: 2, fixed: true }, { k: 'multi', v: 4, n: 3, t: 3 }, { k: 'crush', base: 5, per: 3, t: 3, fixed: true }, { k: 'wall', v: 1, t: 2 }],
    },
  },
};

export const NORMAL_POOL = ['szczur', 'skrzat', 'pajak', 'mur', 'nietoperz'];
// 0.8: od 5. piętra (indeks ≥ 4) zwykłe walki losują z trudniejszej puli z nowymi zachowaniami.
export const LATE_POOL = ['salamandra', 'kruk', 'skrzat', 'pajak', 'mur'];
export const ELITE_POOL = ['golem', 'wiedzma'];
export const ELITE_POOL_V10 = ['golem', 'wiedzma', 'pozeracz']; // 1.0.2: bez powtórek w biegu, dopóki są nowe
export const KRYPTY_POOL = ['duch', 'kruk', 'nietoperz', 'pajak', 'mur'];
// 1.2: pule regionów 3–4 — nowi wrogowie + starzy w nowych warunkach (Salamandra w Kuźniach, Kruk w Koronie).
export const KUZNIE_POOL = ['miech', 'odlewnik', 'salamandra', 'skrzat', 'pajak'];
export const KORONA_POOL = ['harpia', 'odzwierny', 'kruk', 'mur', 'odlewnik'];
export const REGION_POOL = [null, KRYPTY_POOL, KUZNIE_POOL, KORONA_POOL];
export const REGION_FIRST = [null, 'duch', 'miech', 'harpia']; // pierwsza walka regionu: lekcja jego zasady
// 2.0: własne pule — w głębi koniec z wrogami-wypełniaczami z Podgrodzia (B-76).
export const POOLS20 = {
  normal: ['szczur', 'skrzat', 'pajak', 'mur', 'nietoperz', 'sroka'],
  late: ['salamandra', 'kruk', 'plesniak', 'pajak', 'mur'],
  region: [null, ['duch', 'cma', 'zwierciadlo', 'kruk', 'plesniak'], ['miech', 'odlewnik', 'iskrowiec', 'salamandra'], ['harpia', 'odzwierny', 'gargulec', 'zwierciadlo', 'kruk']],
  elite: [null, 'rycerz', 'piec', 'iglica'],
};
export const REGION_ELITE = [null, null, 'piec', 'iglica'];

// Plan aktu: każde piętro to 1–2 drzwi do wyboru.
export const ACT1 = [
  ['fight'],
  ['fight', 'event'],
  ['fight', 'elite'],
  ['shop', 'event'],
  ['fight', 'elite'],
  ['rest', 'shop'],
  ['fight', 'event'],
  ['boss'],
];

// Kuźnia: ulepszenia elementów z worka (nagroda po walce i u kowala).
export const UPGRADES = {
  // 2.3: kuźnia przekuwa cały element, a nie jedno pole
  bomb: { name: 'Bomba', desc: 'Jedno pole elementu staje się bombą. Przy wybuchu rozsadza pola obok (3×3).', n23: 'Bomby', d23: 'Wszystkie pola elementu staną się bombami. Bomba w czyszczonej linii rani o 10 i rozsadza pola obok (3×3).' },
  star: { name: 'Gwiazda', desc: 'Jedno pole elementu staje się gwiazdą: +1 do mnożnika ciosu.', n23: 'Gwiazdy', d23: 'Wszystkie pola elementu staną się gwiazdami. Jedna gwiazda w czyszczonej linii mnoży cios ×1,5, dwie ×2, trzy ×2,5.' },
  // 2.0: działania ze zdarzeń, ten sam ekran wyboru elementu
  copy: { name: 'Kopia', desc: 'Wybrany element trafia do worka drugi raz, razem z bombą i gwiazdą.', v20: true },
  scrap: { name: 'Rozłupanie', desc: 'Wybrany element znika z worka. Dostajesz 25 złota.', v20: true },
  mono: { name: 'Jednolity', desc: 'Cały element przyjmuje kolor większości swoich pól. Dobry pod jednolite linie i Burzę.' },
};

// Zdarzenia na mapie: zawsze dwie uczciwe opcje, w tym bezpieczna.
export const EVENTS = {
  oltarz: { title: 'Ołtarz krwi', text: 'Kamień pulsuje czerwienią. Za krew daje moc.', opts: [{ id: 'a', t: 'Złóż ofiarę', d: '−10 życia, losowa rzadka runa' }, { id: 'b', t: 'Odejdź', d: 'Nic się nie dzieje' }] },
  skrzynia: { title: 'Skrzynia w gruzie', text: 'Ciężka skrzynia przygnieciona głazem.', opts: [{ id: 'a', t: 'Wyciągnij ją', d: '+45 złota, ale Głaz trafia do worka' }, { id: 'b', t: 'Zostaw', d: '+10 złota z okruchów' }] },
  kowal: { title: 'Wędrowny kowal', text: 'Kowal ostrzy dłuto i patrzy na twój worek.', opts: [{ id: 'a', t: 'Ulepsz element', up: ['bomb'], d: 'Dodaj bombę do wybranego elementu', d23: 'Wszystkie pola wybranego elementu staną się bombami' }, { id: 'b', t: 'Hartuj ciało', d: '+6 maksymalnego życia' }] },
  posag: { title: 'Posąg burzy', text: 'Kamienny posąg trzyma błyskawicę.', opts: [{ id: 'a', t: 'Pomódl się', d: 'Każda walka zaczyna się z Burzą naładowaną w 40%' }, { id: 'b', t: 'Rozbij', d: '+25 złota' }] },
  // 1.0: zdarzenie regionu Krypty — kawałek historii świata.
  runolamacz: { region: 1, title: 'Zamarznięty Runołamacz', text: 'W lodzie stoi ktoś taki jak ty. Dłoń wciąż ściska kamień z runą. Doszedł aż tutaj.', opts: [{ id: 'a', t: 'Rozkuj go', d: '−8 życia. Jego moc przejdzie na ciebie (nowa moc albo ewolucja)' }, { id: 'b', t: 'Weź jego sakwę', d: '+30 złota' }] },
  // 1.2: zdarzenia regionów 3–4.
  kuznia: { region: 2, title: 'Wystygła kuźnia', text: 'Palenisko jeszcze się tli. Na kowadle leży niedokończona runa. Ktoś przerwał pracę w pół uderzenia.', opts: [{ id: 'a', t: 'Rozpal palenisko', up: ['mono', 'star'], d: '−6 życia. Wybrany element przejmie w całości kolor większości swoich pól. Gdy wszystkie są już jednobarwne, dostanie gwiazdę', d23: '−6 życia. Wybrany element przejmie w całości kolor większości swoich pól. Gdy wszystkie są już jednobarwne, przekujesz go w gwiazdy' }, { id: 'b', t: 'Zabierz sztabki', d: '+35 złota' }] },
  herold: { region: 3, title: 'Herold Pierwszego', text: '„Mój pan położył pierwszy kamień, zanim nauczyliście się mówić. Pokaż mi swoją burzę, Runołamaczu.”', opts: [{ id: 'a', t: 'Wysłuchaj go', d: 'Następna walka zaczyna się z gotową Burzą' }, { id: 'b', t: 'Odpraw go', d: '+6 maksymalnego życia' }] },
  // 2.0: zdarzenia, które zmieniają bieg, a nie tylko dosypują złota.
  bliznieta: { v20: true, scene: 'kowadla', title: 'Kowadła bliźniaki', text: 'Dwa kowadła stoją naprzeciw siebie. Co położysz na jednym, dzwoni na drugim.', opts: [{ id: 'a', t: 'Skopiuj element', d: 'Wybrany element trafia do worka drugi raz', pick: 'copy' }, { id: 'b', t: 'Rozłup element', d: 'Usuń wybrany element i weź 25 złota', pick: 'scrap' }] },
  runiarz: { v20: true, scene: 'kram', title: 'Wędrowny runiarz', text: '„Swoją za moją. Nikt jeszcze nie wrócił z reklamacją.” Pod płótnem coś mruczy.', opts: [{ id: 'a', t: 'Wymień runę', d: 'Oddajesz wybraną runę, dostajesz losową rzadką', need: 'rune' }, { id: 'b', t: 'Kup zawiniątko', d: '40 złota: losowa runa', gold: 40 }, { id: 'c', t: 'Pogadaj', d: '+12 złota za dobrą historię' }] },
  krag: { v20: true, scene: 'krag', title: 'Zaklęty krąg', text: 'Kamienie nucą jednym głosem. W środku leży runa, która nie powinna istnieć.', opts: [{ id: 'a', t: 'Wejdź do kręgu', d: 'Legendarna runa (albo rzadka, gdy legendarnych brak), ale 2 Głazy trafiają do worka' }, { id: 'b', t: 'Obejdź bokiem', d: '+8 życia' }] },
  ksiega: { v20: true, scene: 'ksiega', title: 'Zakazana księga', text: 'Strony są z kamienia, a litery wciąż ciepłe. Ktoś zagiął róg na ostatnim rozdziale.', opts: [{ id: 'a', t: 'Przeczytaj na głos', d: '−8 życia, losowy Ryt do końca wyprawy' }, { id: 'b', t: 'Odłup okładkę', d: '+25 złota' }] },
  tunel: { v20: true, scene: 'tunel', title: 'Tunel pod Murem', text: 'Ktoś przebił się tędy przed tobą i zostawił zapasy. Strop trzeszczy przy każdym kroku.', opts: [{ id: 'a', t: 'Przeciśnij się', d: '+60 złota, ale następną walkę zaczynasz pod zawałem i bez odrzucania tacki' }, { id: 'b', t: 'Idź dookoła', d: '+6 życia' }] },
  zrodlo: { v20: true, scene: 'zrodlo', title: 'Źródło barw', text: 'Woda zmienia kolor, gdy się nad nią nachylasz. Worek sam ciągnie w dół.', opts: [{ id: 'a', t: 'Zanurz worek', d: 'Wybierz kolor: 3 losowe elementy przejmą go w całości', color: true }, { id: 'b', t: 'Napij się', d: '+8 życia' }] },
  mistrz: { v20: true, scene: 'mistrz', title: 'Stary mistrz', text: 'Siedzi na gruzie i ostrzy dłuto. „Uderzasz jak ktoś, kto się boi. Pokaż jeszcze raz.”', opts: [{ id: 'a', t: 'Trenuj do upadłego', d: '−6 życia, twoje ciosy mocniejsze o 10% do końca wyprawy' }, { id: 'b', t: 'Poproś o radę', d: 'Następną walkę zaczynasz z naładowanymi mocami i połową Burzy' }] },
  studnia: { title: 'Studnia życzeń', text: 'Woda lśni. Monety na dnie migoczą.', opts: [{ id: 'a', t: 'Wrzuć 30 złota', d: 'Odzyskaj 20 życia', gold: 30 }, { id: 'b', t: 'Napij się', d: '+6 życia' }] },
};

// Skalowanie życia i ataków wrogów zależnie od piętra (indeks od 0).
// Mnożniki globalne wrogów (po wprowadzeniu słabego punktu gracz ma kontratak).
export const ENEMY_HP = 1.5, ENEMY_ATK = 1.6;

// Kręgi: drabina trudności po pierwszym zwycięstwie. Utrudnienia sumują się (krąg 3 = 1 + 2 + 3).
export const KREGI = [
  { n: 0, desc: 'Zwykła wieża.' },
  { n: 1, desc: 'Wrogowie mają +15% życia.' },
  { n: 2, desc: 'Wrogowie biją o 15% mocniej.' },
  { n: 3, desc: 'Zaczynasz z 42 życia zamiast 50.' },
  { n: 4, desc: 'Elity i Murarz mają +20% życia.' },
  { n: 5, desc: 'Głaz (klątwa) w worku od startu.' },
  { n: 6, desc: 'Ognisko leczy 20% zamiast 35%.' },
  { n: 7, desc: 'Wrogowie biją o kolejne 15% mocniej.' },
  { n: 8, desc: 'Wrogowie mają kolejne +15% życia.' },
];
export const FLOOR_SCALE = [1.0, 1.0, 1.05, 1.1, 1.15, 1.2, 1.3, 1.0];

// ---------- 0.9: moce na planszy (flaga v9) ----------
// Każda wyczyszczona linia ładuje każdą posiadaną moc o 1. Użycie mocy nie kosztuje ruchu.
// lv 2 = ewolucja. `combo` = z czym się łączy (pokazywane na karcie, żeby gracz widział kierunek).
// Opis mocy na danym poziomie; 2.3 zmienia brzmienie Kielni.
export const powerDesc = (id, lv, v23 = false) => (v23 && POWERS[id].d23?.[lv - 1]) || POWERS[id].desc[lv - 1];
export const POWERS = {
  mlot: {
    name: 'Młot', icon: 'hammer', col: '#ffb36b', cost: [2, 2],
    desc: ['Rozbij 1 dowolne pole, także gruz i lód.', 'Kruszarka: rozbij pole i 4 sąsiednie (krzyżyk).'],
    evo: 'Kruszarka', aim: 'cell',
    combo: 'Ratuje, gdy nic się nie mieści. Rozbija lód od razu.',
  },
  przes: {
    name: 'Przesunięcie', icon: 'shift', col: '#7be0ff', cost: [2, 2],
    desc: ['Przesuń cały rząd o 1 w bok (z zawinięciem). Pełna linia wybucha.', 'Wir: przesuwaj też kolumny (góra/dół).'],
    evo: 'Wir', aim: 'line',
    combo: 'Ustaw dziury pod element albo domknij kolumnę. Z Domknięciem zrobisz krzyż.',
  },
  domk: {
    name: 'Domknięcie', icon: 'bolt', col: '#ffe066', cost: [3, 3],
    desc: ['Rząd albo kolumna, w której brakuje najwyżej 2 pól, wybucha od razu.', 'Grom: może brakować 3 pól, a cios jest ×1,5.'],
    evo: 'Grom', aim: 'near', need: [5, 4],
    combo: 'Na słabym punkcie pewnie przerwie wroga. Przy pełnej Burzy odpali ją na żądanie.', combo21: 'Na słabym punkcie pewnie przerwie wroga i podtrzyma serię.',
  },
  klep: {
    name: 'Klepsydra', icon: 'hourglass', col: '#c9a6ff', cost: [3, 2],
    desc: ['Wróg czeka 2 ruchy dłużej.', 'Wieczność: wróg czeka 3 ruchy dłużej, koszt 2.'],
    evo: 'Wieczność', aim: 'none', add: [2, 3],
    combo: 'Czas na serię i na przerwanie zamiaru, zanim wróg uderzy.',
  },
  // 1.0: odblokowywana na stałe pierwszym zwycięstwem nad Murarzem (Atlas).
  kiel: {
    name: 'Kielnia', icon: 'trowel', col: '#e0b884', cost: [2, 1], locked: 'murarz',
    desc: ['Wypełnij 1 puste pole gwiazdą w kolorze rzędu (+1 do mnożnika ciosu).', 'Kielnia Mistrza: to samo za 1 ładunek.'],
    d23: ['Wypełnij 1 puste pole gwiazdą w kolorze rzędu (mnoży cios ×1,5).', 'Kielnia Mistrza: to samo za 1 ładunek.'],
    evo: 'Kielnia Mistrza', aim: 'empty',
    combo: 'Jedno pole na przecięciu rzędu i kolumny domyka obie linie naraz.',
  },
  // 2.0
  osun: {
    name: 'Osunięcie', icon: 'fall', col: '#e6c79a', cost: [3, 3], v20: true,
    desc: ['Wszystko na planszy spada w dół. Pełne linie wybuchają.', 'Lawina: spada, wybucha i spada znowu, dopóki coś pęka. Każda fala bije mocniej (seria).'],
    d23: ['Wszystko na planszy spada w dół. Pełne linie wybuchają.', 'Lawina: wszystko spada w dół, a wybuchają też rzędy, w których brakuje 1 pola.'],
    evo: 'Lawina', aim: 'none',
    combo: 'Ratuje dziurawą planszę. Zbierz kilka prawie pełnych kolumn i zrzuć je razem.',
  },
  przem: {
    name: 'Przemiana', icon: 'drop', col: '#ff9fd0', cost: [2, 2], v20: true,
    desc: ['Wskaż pole: cały jego rząd przejmie jego kolor. Gruz też.', 'Zorza: rząd i kolumna wskazanego pola przejmą jego kolor.'],
    evo: 'Zorza', aim: 'rune',
    combo: 'Zamień rząd w kolor słabości wroga i domknij go jako jednolitą linię (×1,5).',
  },
};
export const POWER_SLOTS = 3;
// Plan aktu 0.9: elita jako alternatywa na piętrach 3, 5, 7 — przeciw zwykłej walce z odpoczynkiem.
export const ACT1_V9 = [
  ['fight'],
  ['fight', 'event'],
  ['fight', 'elite'],
  ['shop', 'rest'],
  ['fight', 'elite'],
  ['rest', 'shop'],
  ['fight', 'elite'],
  ['boss'],
];
// ---------- 1.0: świat (regiony), plan wyprawy, relikty bossów ----------
// Kraina pod Murem: Murarze zamknęli runy w Wielkim Murze. Runołamacz wyłamuje go linia po linii.
export const REGIONS = [
  { id: 'podgrodzie', from: 0, name: 'Podgrodzie', sub: 'Pierwszy odcinek Muru', desc: 'Gruz i pieczęcie. Tu Murarz zaczyna swoją budowę.', mech: 'Gruz blokuje pola planszy.', boss: 'murarz',
    bricks: ['#2b231c', '#241d17'], band: '#120d09', sky: ['#3b2a1e', '#1a120c'], accent: '#ffb36b' },
  { id: 'krypty', from: 6, name: 'Krypty Szronu', sub: 'Lodowe podziemia Muru', desc: 'Mróz skuwa wszystko, co się zatrzyma. W lodzie śpią ci, którzy byli tu przed tobą.', mech: 'Lód: skute pole przetrwa jedno czyszczenie. Młot rozbija je od razu.', boss: 'szronowiec',
    bricks: ['#2a2240', '#221c36'], band: '#141024', sky: ['#2b2a55', '#0f0d24'], accent: '#9fe8ff' },
  { id: 'kuznie', from: 12, name: 'Kuźnie Żaru', sub: 'Serce Muru, gdzie wytapia się kamień', desc: 'Murarze przetapiają tu runy w żużel. Żar daje siłę, ale parzy.', mech: 'Żar: rozżarzone pole liczy się podwójnie, ale po 2 akcjach wroga wypala się w żużel i parzy.', boss: 'hutnik',
    bricks: ['#3a2018', '#301a14'], band: '#170a06', sky: ['#4a2414', '#1c0c07'], accent: '#ff7a4d', deep: true },
  { id: 'korona', from: 18, name: 'Korona Muru', sub: 'Szczyt Wielkiego Muru', desc: 'Wiatr hula po blankach. Na szczycie czeka ten, który położył pierwszy kamień.', mech: 'Wicher: po akcji wroga zapowiedziany rząd przesuwa się o 1 pole. Finał: plansza się zamyka.', mech23: 'Wicher: po akcji wroga rząd ze strzałką przesuwa się o 1 pole. Domknij go wcześniej, a dostaniesz ruch za darmo. Finał: plansza się zamyka.', boss: 'pierwszy',
    bricks: ['#33304a', '#2a283e'], band: '#14121f', sky: ['#5a6a9a', '#1d2238'], accent: '#ffd36b', deep: true },
];
export const PLAYABLE_REGIONS = 4;
export const WYPRAWA_REGIONS = 2; // 1.2: wygrana „Wyprawy” = pokonanie Szronowca (jak w 1.0–1.1); dalej Głęboka wyprawa
export const regionOf = (floor) => REGIONS.slice(0, PLAYABLE_REGIONS).reduce((r, q, i) => (floor >= q.from ? i : r), 0);
export const ACT_V10 = [
  ['fight'], ['fight', 'event'], ['fight', 'elite'], ['shop', 'rest'], ['fight', 'elite'], ['boss'],
  ['fight', 'event'], ['fight', 'elite'], ['rest', 'shop'], ['fight', 'elite'], ['event', 'fight'], ['boss'],
  // 1.2 Kuźnie Żaru: lekcja Żaru, zdarzenie, elita, Skarbiec albo odpoczynek, sklep tuż po Skarbcu, Hutnik.
  ['fight'], ['fight', 'event'], ['fight', 'elite'], ['vault', 'rest'], ['shop', 'fight'], ['boss'],
  // 1.2 Korona Muru: lekcja Wichru, zdarzenie, elita, ostatni postój, ostatnia elita albo bezpieczna walka, finał.
  ['fight'], ['event', 'fight'], ['fight', 'elite'], ['shop', 'rest'], ['elite', 'fight'], ['boss'],
];
export const SECRET_FLOOR = 3; // Podgrodzie, piętro 4: ukryte przejście po pokonaniu elity z piętra 3
export const REGION_HEAL = 0.3; // po bossie regionu: odpoczynek przed wejściem do następnego
// Trudność 1.0: tablice na 12 pięter; boss i jego atak według regionu.
export const SAW10 = {
  // 1.2: piętra 13–24 strojone botem (słaby, N=200): Kuźnie 56% przejścia, Korona 37% (cel 50–60% i 35–50%).
  // Liczby rosną mocniej niż w Kryptach, bo bot wchodzi do Kuźni z poziomem 8 i 4 mocami po ewolucji.
  fight: [1, 1, 1, 1, 1.05, 1, 1.5, 1.6, 1, 1.75, 1.8, 1, 2.75, 2.9, 2.9, 1, 3.05, 1, 3.05, 3.2, 3.2, 1, 3.35, 1],
  elite: [1, 1, 1.1, 1, 1.3, 1, 1, 2.1, 1, 2.3, 1, 1, 1, 1, 3.4, 1, 1, 1, 1, 1, 3.65, 1, 3.8, 1],
  boss: [1.6, 3.4, 5.0, 6.0], atk: [1, 1, 1.15, 1.3, 1.5, 1, 2, 2.1, 1.8, 2.3, 2.4, 1, 4.1, 4.25, 4.25, 1, 4.4, 1, 4.4, 4.6, 4.6, 1, 4.75, 1], bossAtk: [1.4, 2.4, 4.2, 5.1],
};
// Legendarne relikty: nagroda za bossa regionu (wybór 1 z 2), zmieniają zasady do końca biegu.
export const RELICS = {
  korona: { name: 'Korona Murarza', desc: '+1 slot mocy i od razu losowa nowa moc.', col: '#ffc83d' },
  kamien: { name: 'Kamień Runiczny', desc: 'Każda walka zaczyna się z naładowanymi wszystkimi mocami.', col: '#7be0ff' },
  // 1.2
  okowy: { name: 'Okowy Zimy', desc: 'W każdej walce pierwszy zamiar wroga przychodzi o 1 ruch później.', col: '#bff0ff' },
  tygiel: { name: 'Tygiel Hutnika', desc: 'Co trzecie czyszczenie rozżarza 2 pola (×2). Ten żar nie parzy, tylko gaśnie.', col: '#ff7a4d' },
  skora: { name: 'Hartowana Skóra', desc: 'Pola koloru odporności wroga dają połowę efektu zamiast nic.', col: '#e0b884' },
};
// 1.2: Szronowiec daje relikt tylko temu, kto idzie głębiej (niewybrany relikt Murarza albo Okowy Zimy).
export const BOSS_RELICS = { murarz: ['korona', 'kamien'], szronowiec: ['korona', 'kamien', 'okowy'], hutnik: ['tygiel', 'skora'], pierwszy: [] };
export const RELIC_PICK = 2; // ile reliktów pokazuje ekran bossa
// Trwałe odblokowania (Atlas): pierwsze zwycięstwo nad bossem otwiera nową możliwość — nie statystykę.
export const UNLOCKS = {
  murarz: { id: 'kiel', kind: 'power', name: 'Moc: Kielnia', desc: 'Nowa moc w puli nagród: wypełnij 1 puste pole gwiazdą (+1 do mnożnika).', d23: 'Nowa moc w puli nagród: wypełnij 1 puste pole gwiazdą, która mnoży cios ×1,5.', short: 'Wypełnia 1 puste pole gwiazdą.' },
  szronowiec: { id: 'startPower', kind: 'start', name: 'Start z mocą', desc: 'Każdą wyprawę zaczynasz od wyboru 1 z 3 mocy, zanim staniesz do pierwszej walki. Otwiera też Skrót: wyprawę od Kuźni Żaru.', d23: 'Każdą wyprawę od początku zaczynasz od wyboru 1 z 3 mocy.', short: 'Przed pierwszą walką wybierasz 1 z 3 mocy.' },
  hutnik: { id: 'kowalzar', kind: 'rune', name: 'Runa: Kowal Żaru', desc: 'Nowa runa w puli: rozżarzone pole liczy się ×3 zamiast ×2.', d21: 'Nowa runa w puli: rozżarzone pole liczy się ×3 zamiast ×2. Znajdziesz ją od Kuźni Żaru, a wcześniej tylko wtedy, gdy masz Żar.', short: 'Rozżarzone pole liczy się ×3 zamiast ×2.' },
};
// 1.2: Żar (Kuźnie) — licznik akcji wroga do wypalenia, obrażenia za wypaloną runę, żużel w linii.
export const HEAT_LIFE = 2, HEAT_BURN = 2, SLAG_DMG = 3, MOLD_N = 3, WALL_MAX = 3;
// 1.2.1 (audyt): wypalona runa parzy proporcjonalnie do siły ataków piętra (HEAT_BURN_K × skala ataku), nie stałe 2.
export const HEAT_BURN_K = 2.5;
// 1.2.1 (audyt): żaden pojedynczy cios wroga nie zabierze więcej niż tej części maks. życia (było do 117%).
export const HIT_CAP = 0.6;
// Skrót (1.2): start od Kuźni z Zestawem Runołamacza. Premie poniżej średniej siły botów na piętrze 13.
// Strojone botem (słaby, N=150): ze Skrótu Kuźnie 60%, Korona 38% — nie łatwiej niż pełny bieg (59% / 48%).
export const SHORTCUT = { floor: 12, hp: 20, gold: 150, hero: 8, runes: 3 }; // bot na wejściu: 70 życia, poziom 8, 4 moce z ewolucją, ~6 run, 156 złota
export const SAFE_HEAL = 4; // 0.9: zwykła walka obok elity — odpoczynek po walce
export const ELITE_HP = 6; // 0.9: wygrana elita — trwale +6 maks. życia // zwykła walka obok elity: odpoczynek po walce
// Lód (Krypty i wyżej): po każdej akcji wroga tyle komórek run zamarza.
export const ICE_FROM_FLOOR = 3, ICE_PER_ACT = 2;
// 0.8: gracz rośnie w siłę (mistrzostwo kolorów), więc świat też musi rosnąć — ale głównie
// zachowaniami (późni wrogowie, cechy), a liczby tylko umiarkowanie.
export const FLOOR_SCALE_V8 = [1.0, 1.0, 1.1, 1.2, 1.35, 1.4, 1.55, 1.25];
// 0.8.2 „piła”: zwykłe walki zostają w tyle za siłą gracza (krótsze z piętra na piętro = czuć wzrost),
// elity i boss rosną szybciej — to one są ścianą. Nadpisywane przez env w narzędziach strojenia.
// 0.9: elity lżejsze (dają moc + maks. życie), boss i ataki mocniejsze — bez ulepszeń boss jest trudny.
// Strojone botem (słaby, 250 biegów): „zawsze elita” 82%, „zawsze bezpiecznie” 86%, mieszana 84%. Ataki na piętrach 1–3 jak w 0.8.2.
export const SAW9 = { fight: [1, 1, 1, 1, 1.05, 1, 1.05, 1], elite: [1, 1, 1.1, 1, 1.35, 1, 1.5, 1], boss: 2.3, atk: [1, 1, 1.15, 1.45, 1.7, 1.75, 1.95, 1], bossAtk: 1.75 };
export const SAW = { fight: [1, 1, 1, 1, 1.05, 1, 1.05, 1], elite: [1, 1, 1.5, 1, 2.0, 1, 2.2, 1], boss: 1.75, atk: [1, 1, 1.15, 1.2, 1.45, 1.5, 1.7, 1], bossAtk: 1.45 };

// 0.8: cechy wrogów na późnych piętrach (zwykłe walki od 5. piętra). Zmieniają, jak trzeba grać.
export const TRAITS = {
  pancerny: { name: 'Opancerzony', desc: 'Zaczyna z pancerzem (25% życia) i po każdej akcji dokłada 4. Małe ciosy grzęzną, potrzebne są duże.' },
  gruzowy: { name: 'Sypiący gruzem', desc: 'Po każdej swojej akcji rzuca 2 kamienie na planszę. Czyść szybko, nie zapychaj planszy.' },
  // 0.8.1: łagodna cecha na piętro 3 — pierwsza lekcja „wróg zmienia się w trakcie walki”.
  // 2.0: cecha-okazja i cecha-tempo, żeby drzwi nie były tylko „trudniejsze”.
  bogaty: { name: 'Bogaty', desc: 'Ma o ćwierć więcej życia, ale zostawia 20 złota więcej.' },
  zwinny: { name: 'Zwinny', desc: 'Pierwszą akcję robi o ruch wcześniej, za to ma 15% mniej życia.' },
  wsciekly: { name: 'Wściekły', desc: 'Poniżej połowy życia wpada w szał: jego ataki rosną o 3. Dobij go szybko albo zbierz pancerz na końcówkę.' },
};
export const LATE_TRAITS = ['pancerny', 'gruzowy'];
export const TRAITS20 = ['pancerny', 'gruzowy', 'bogaty', 'zwinny'];
// 0.8.2: strefy wieży — świat widocznie się zmienia, gdy idziesz wyżej (tło areny, nagłówek mapy, zapowiedź).
export const ZONES = [
  { from: 0, name: 'Piwnice', desc: 'Rozgrzewka. Poznaj swoje runy.', bricks: ['#173139', '#132a31'], band: '#0a181d' },
  { from: 3, name: 'Krypty', desc: 'Wrogowie biją mocniej, pojawiają się cechy. Ale ty też urosłeś.', bricks: ['#2a2240', '#221c36'], band: '#141024' },
  { from: 6, name: 'Szczyt Wieży', desc: 'Najgroźniejsi wrogowie i Murarz. Tu liczy się wszystko, co zebrałeś.', bricks: ['#3e221d', '#331c18'], band: '#1d0f0c' },
];
export const zoneOf = (floor) => ZONES.reduce((z, q) => (floor >= q.from ? q : z), ZONES[0]);
// Wyzwania na piętro 1: osiągalne od pierwszej walki, uczą podstaw (dwie linie, kolor, unikanie ciosów).
export const EASY_CHALLENGES = ['multi', 'jedno', 'cierpl'];

// 0.8: mistrzostwo kolorów — widoczny wzrost siły w trakcie biegu (nagroda po walce).
export const LEVEL_MAX = 3;
const obr = (n) => `${n} ${n === 1 ? 'obrażenie' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'obrażenia' : 'obrażeń'}`;
export const LEVEL_DESC = {
  r: (l) => `Komórka ognia zadaje ${obr(2 + l)}`,
  b: (l) => `Komórka lodu daje ${2 + l} pancerza`,
  g: (l) => `Komórka mchu leczy ${1 + l} życia`,
  y: (l) => `Komórka złota daje ${1 + l} złota${l ? ` i ${obr(l)}` : ''}`,
};

// 0.8: wyzwania walk — opcjonalny cel na drzwiach. Spełnione = dodatkowa nagroda do wyboru.
// Uczą combosów: każde wyzwanie to jedno combo albo styl gry.
export const CHALLENGES = {
  krzyz:  { name: 'Krzyż', desc: 'Wyczyść wiersz i kolumnę jednym ruchem', n: 1 },
  multi:  { name: 'Podwójnie', desc: 'Wyczyść 2 linie jednym ruchem', n: 1 },
  seria:  { name: 'Seria 4', desc: 'Dojdź do serii 4', n: 4 },
  przerw: { name: 'Przerwij 2', desc: 'Przerwij 2 zamiary wroga (słaby punkt)', n: 2 },
  jedno:  { name: 'Jednolita', desc: 'Wyczyść linię w jednym kolorze', n: 1 },
  burza:  { name: 'Burza', desc: 'Odpal Runiczną Burzę', n: 1 },
  szybko: { name: 'Błyskawica', desc: 'Wygraj w 9 ruchach lub mniej', n: 9 },
  cierpl: { name: 'Bez draśnięcia', desc: 'Wygraj, nie tracąc życia', n: 0 },
};

// 2.0: cel ★ placu — jedno zadanie na walkę, nagroda od ręki w złocie. Każdy plac ma cel, który pokazuje jego sztuczkę.
export const GOALS = {
  multi:   { name: 'Podwójny', desc: 'Wyczyść 2 linie jednym ruchem', n: 1 },
  multi3:  { name: 'Potrójny', desc: 'Wyczyść 3 linie jednym ruchem', n: 1 },
  krzyz:   { name: 'Krzyż', desc: 'Wyczyść rząd i kolumnę jednym ruchem', n: 1 },
  seria:   { name: 'Seria 3', desc: 'Dojdź do serii 3 czyszczeń', n: 3 },
  jedno:   { name: 'Jednolita', desc: 'Wyczyść linię w jednym kolorze', n: 1 },
  bomba:   { name: 'Saper', desc: 'Wysadź 2 bomby', n: 2 },
  gwiazda: { name: 'Gwiazdy', desc: 'Wyczyść 2 gwiazdy', n: 2 },
  gruz:    { name: 'Porządki', desc: 'Wyczyść 10 pól gruzu', n: 10 },
  lod:     { name: 'Odwilż', desc: 'Rozbij lód na 6 polach', n: 6 },
  zloto:   { name: 'Żyła', desc: 'Wyczyść 5 pól złota', n: 5 },
  zar:     { name: 'Kowal', desc: 'Wyczyść 6 rozżarzonych pól', n: 6 },
};
export const GOAL_GOLD = [12, 16, 20, 24]; // region 1–4; elita: +8

// 0.8: Księga combosów. Odkrywane w grze (profil). Siła: 1–3 (orientacyjny wpływ na cios).
export const COMBOS = [
  { id: 'linia', name: 'Linia', how: 'Wypełnij cały rząd albo kolumnę.', eff: 'Każde pole działa według koloru: ogień rani, lód daje pancerz, mech leczy, złoto to monety.', pow: 1, hint: 'Wypełnij rząd do końca.' },
  { id: 'seria', name: 'Seria', how: 'Czyść linie w kolejnych ruchach. Seria wytrzyma 2 ruchy bez czyszczenia.', eff: 'Każdy krok serii dodaje 0,5 do mnożnika (seria 3 to ×2).', pow: 2, hint: 'Czyść raz za razem.' },
  { id: 'multi', name: 'Wielolinia', how: 'Wyczyść 2 linie albo więcej jednym elementem.', eff: 'Mnożnik równy liczbie linii (2 linie to ×2, 3 linie to ×3).', pow: 2, hint: 'Co, jeśli jeden element domknie dwie linie?' },
  { id: 'krzyz', name: 'Krzyż', how: 'Rząd i kolumna naraz, jednym ruchem.', eff: 'Dodatkowo ×1,5 (z runą Krzyżownica jeszcze ×2).', pow: 3, hint: 'Pion i poziom pękające razem…' },
  { id: 'jedno', name: 'Jednolita linia', how: 'Cała wyczyszczona linia w jednym kolorze (bez gruzu).', eff: 'Dodatkowo ×1,5.', pow: 2, hint: 'Linia w jednym kolorze?' },
  { id: 'slaby', name: 'Słaby punkt', how: 'Wyczyść linię ze znacznikiem słabego punktu, zanim wróg wykona zamiar.', eff: 'Cios ×2, a zamiar wroga przepada.', pow: 3, hint: 'Znacznik przy krawędzi planszy coś znaczy.' },
  { id: 'burza', name: 'Runiczna Burza', how: 'Wyczyść linię przy pełnym pasku Burzy.', eff: 'Wybuchają wszystkie pola w kolorach tej linii, z podwójnym mnożnikiem.', pow: 3, hint: 'Napełnij pasek Burzy i wyczyść linię.',
    how21: 'Napełnij pasek Burzy, dotknij jej przycisku i wybierz kolor.', eff21: 'Wybuchają wszystkie pola tego koloru i wszystkie pieczęcie. Im dłuższa seria, tym mocniej.', hint21: 'Napełnij pasek Burzy i dotknij jej przycisku.' },
  { id: 'pusta', name: 'Czysta plansza', how: 'Opróżnij całą planszę jednym czyszczeniem.', eff: '+20 obrażeń. Z runą Czysta karta dużo więcej, a do tego leczenie.', pow: 2, hint: 'Pusta plansza to rzadki widok…' },
  { id: 'bomba', name: 'Wybuch bomby', how: 'Wyczyść linię z bombą. Bombę wkujesz w element przy ognisku, w kramie albo dostaniesz w nagrodzie.', eff: 'Bomba rozsadza pola obok (3×3), a ich efekty też się liczą.', pow: 2, hint: 'Przy ognisku da się wkuć bombę w element.',
    how23: 'Wyczyść linię z bombą. Element przekujesz w bomby przy ognisku albo w kramie, a bywa też nagrodą.', eff23: 'Bomba rani o 10 i rozsadza pola obok (3×3), a ich efekty też się liczą.', hint23: 'Przy ognisku przekujesz element w bomby.' },
  { id: 'gwiazda', name: 'Gwiazda', how: 'Wyczyść linię z gwiazdą. Gwiazdę wkujesz tak samo jak bombę.', eff: '+1 do mnożnika ciosu za każdą gwiazdę.', pow: 1, hint: 'Przy ognisku da się wkuć gwiazdę w element.',
    how23: 'Wyczyść linię z gwiazdą. Element przekujesz w gwiazdy tak samo jak w bomby.', eff23: 'Mnoży cios: jedna gwiazda ×1,5, dwie ×2, trzy ×2,5.', hint23: 'Przy ognisku przekujesz element w gwiazdy.' },
];

export const ECON = {
  fightGold: [10, 15],
  eliteGold: [25, 32],
  skipPieceGold: 8,
  shopPiece: [28, 45],
  shopRune: { 1: 55, 2: 100, 3: 150 },
  removeBase: 40, removeStep: 20,
  restHealPct: 0.35,
  stuckDamage: 6,
};

// 1.3: Ryty — runy wyryte w Runołamaczu (audyt 1.2: po Kryptach brak wzrostu w biegu, B-75).
// Tylko w głębi (Kuźnie i Korona): karta Rytu w nagrodzie za walkę, dwie za elitę. Ten sam Ryt sumuje się (stos), do `max`.
export const RYTY = {
  ostrze: { name: 'Ryt Ostrza', icon: 'blade', col: '#ff8a6b', max: 5, desc: (n) => `Czyszczenia ×${(1 + 0.06 * n).toFixed(2).replace('.', ',')}` },
  przelom: { name: 'Ryt Przełomu', icon: 'break', col: '#ffd166', max: 4, desc: (n) => `Słaby punkt ×${(2 + 0.5 * n).toFixed(1).replace('.', ',')}` },
  barwa: { name: 'Ryt Barwy', icon: 'eye', col: '#c59bff', max: 5, desc: (n) => `Pole koloru słabości: +${5 + 2 * n} obrażeń` },
  kamien: { name: 'Ryt Kamienia', icon: 'stone', col: '#c9b8a3', max: 5, desc: (n) => `+${8 * n} maks. życia` },
  tarcza: { name: 'Ryt Tarczy', icon: 'shield', col: '#7cc7ff', max: 5, desc: (n) => `Pancerz na start walki: +${5 * n}` },
  serce: { name: 'Ryt Serca', icon: 'heart', col: '#7fe0a0', max: 5, desc: (n) => `Po wygranej walce: +${4 * n} życia` },
  nawalnica: { name: 'Ryt Nawałnicy', icon: 'bolt', col: '#9fe8ff', max: 4, desc: (n) => `Burza ładuje się szybciej: ×${(1 + 0.15 * n).toFixed(2).replace('.', ',')}` },
  kowal: { name: 'Ryt Kowala', icon: 'anvil', col: '#ffb36b', max: 3, desc: (n) => `Moce zaczynają walkę z +${n} ${n === 1 ? 'ładunkiem' : 'ładunkami'}` },
  chlod: { name: 'Ryt Chłodu', icon: 'snow', col: '#bfe6ff', max: 3, desc: (n) => `Parzenie Żaru i Piorun: −${25 * n}%` },
};
export const RYT_FROM_REGION = 2; // od Kuźni Żaru

// 1.3: medale Kręgów — nazwa i barwa metalu (rysowane w js/medal.js).
export const KRAG_MEDAL = [
  { name: 'Bez kręgu', m: '#6c7a80' },
  { name: 'Krzemień', m: '#8f8a80' },
  { name: 'Brąz', m: '#c27a45' },
  { name: 'Żelazo', m: '#8fa3ad' },
  { name: 'Srebro', m: '#d8e2e8' },
  { name: 'Złoto', m: '#f2c14e' },
  { name: 'Szron', m: '#8fd8ff' },
  { name: 'Żar', m: '#ff7a45' },
  { name: 'Korona Muru', m: '#ffe08a' },
];

// 1.4: punkty kontrolne — start biegu od regionu, którego poprzedniego strażnika już pokonałeś (wzór: rozdziały Archero).
// Zestaw nadrabia to, co gracz zebrałby po drodze; liczby dobrane tak, by bot miał podobne szanse jak przy dojściu na piechotę.
// `kit`: kolejne ekrany wyboru. `need`: strażnik, którego trzeba raz pokonać.
export const CHECKPOINTS = {
  1: { need: 'murarz', floor: 6, hp: 14, gold: 80, hero: 6, runes: 1, kit: [{ k: 'powers', n: 4, picks: 2, evo: false }, { k: 'runes', n: 3, picks: 1 }, { k: 'relic', ids: ['korona', 'kamien'] }] },
  2: { need: 'szronowiec', floor: 12, hp: 20, gold: 150, hero: 8, runes: 3, kit: [{ k: 'powers', n: 5, picks: 3, evo: true }, { k: 'runes', n: 4, picks: 2 }, { k: 'relic', ids: ['korona', 'kamien'] }] },
  3: { need: 'hutnik', floor: 18, hp: 36, gold: 120, hero: 8, runes: 4, kit: [{ k: 'powers', n: 5, picks: 3, evo: true }, { k: 'runes', n: 4, picks: 2 }, { k: 'relic', ids: ['korona', 'kamien'] }, { k: 'relic', ids: ['tygiel', 'skora', 'okowy'] }, { k: 'ryty', n: 4, picks: 2 }] },
};

// 2.0: liczby nowych wrogów i walk
export const SPORE_DMG = 5, SPORE_SPREAD = 2, SPORE_LIMIT = 14, FUSE_TURNS = 5, FUSE_HIT = 0.16, MIRROR_CRACK = 0.12, LOOT_BACK = 1.5;
export const STONE_CUT = 0.25, STONE_CRACK = 1.5, TARAN_DMG = 5, RYTUAL_DMG = 12, BOMB_DMG = 5;
// Trudność 2.0: place startowe i Sploty przyspieszają ciosy, więc wrogowie mają więcej życia (strojone botem, patrz docs/balance-v20.txt).
export const SAW20 = {
  fight: [1.2, 2.6, 2.8, 1, 3, 1, 4.6, 5.2, 1, 6, 6.4, 1, 6.2, 6, 6.6, 1, 7, 1, 8.6, 8.8, 9.6, 1, 11.5, 1],
  elite: [1, 1, 1.7, 1, 2.3, 1, 1, 3.6, 1, 5, 1, 1, 1, 1, 7.2, 1, 1, 1, 1, 1, 9.4, 1, 10.8, 1],
  boss: [1.75, 3.3, 6, 12.5],
  atk: SAW10.atk.map((x, i) => +(x * (i < 6 ? 1.4 : i < 12 ? 1.35 : i < 18 ? 1.55 : 1.9)).toFixed(2)), bossAtk: [1.75, 2.9, 5.7, 9],
};
// 2.1 (F2, docs/AUDIT_8.md): opór wroga. Mnożniki życia i ataku względem SAW20 osobno dla regionów; weak: słaby punkt wymaga przygotowania.
export const T21 = {
  weak: 1, pil: 1,
  eliteHit: 0.5, // F6: elita traci od jednego ciosu najwyżej połowę życia (strażnik ⅓), więc zdąży pokazać swoją zasadę
  cap: { fight: 0.6, elite: 0.75, boss: 0.85 }, // najwięcej, ile może zabrać jedna akcja wroga (część maks. życia), liczone przed pancerzem
  rage: [0, 0, 1, 1], // o tyle ruchów szybciej działa boss danego regionu po stracie połowy życia (nie szybciej niż co 2 ruchy)
  hp: { fight: [1.15, 1.25, 1.6, 1.95], elite: [1.1, 1.15, 1.45, 1.75], boss: [1, 1.05, 1.4, 1.35] },
  atk: { fight: [1, 0.92, 0.72, 0.7], elite: [0.95, 0.97, 0.6, 0.62], boss: [0.95, 1, 0.7, 0.56] },
};
// Poprawki życia dawnych wrogów tylko dla 2.0 (1.x bez zmian): każda walka piętra ma trwać podobnie.
// 2.2 (docs/AUDYT_KONCOWY.md): opór wroga dobrany do nowych zasad (obrona z układu, poziom do końca wyprawy, pas na runy). Te same pola co T21.hp i T21.atk.
export const T22 = {
  hp: { fight: [1.1, 1.45, 1.9, 2.3], elite: [1.05, 1.1, 1.75, 2.25], boss: [1.1, 1.15, 1.9, 1.5] },
  atk: { fight: [0.85, 0.7, 0.5, 0.65], elite: [0.88, 0.76, 0.48, 0.45], boss: [0.88, 0.83, 0.6, 0.39] },
};
// 2.3 (docs/AUDYT_KONCOWY.md, rozdział 9). FRESH: ile razy liczy się pole elementu, który domyka linię. STAR_X: o ile rośnie mnożnik za każdą gwiazdę (0,5 = ×1,5).
export const FRESH = 2, STAR_X = 0.5, BOMB23 = 10;
// OPEN23: od którego regionu i w jakich walkach wróg zaczyna od swojej zasady (już na planszy) i od razu zapowiada atak.
export const OPEN23 = { from: 1, kinds: ['fight', 'elite'], hurry: 2 };
// FLAT23: runy ze stałą liczbą obrażeń. Życie wrogów w 2.3 urosło o 30–70%, a te liczby stały w miejscu, więc runy straciły połowę wartości (docs/balance-v23.txt).
export const FLAT23 = { cell: 3, thorn: 2, thornMin: 8, kolos: 4 };
// FOE23: poprawki pojedynczych wrogów w 2.3. Otwarcie walki zrównało czas do pierwszego ataku, więc ci, którzy biją mocniej, bo dawniej bili później, odstawali od reszty puli.
export const FOE23 = { gargulec: { hp: 0.85, atk: 0.75 }, odzwierny: { hp: 1, atk: 0.8 }, zwierciadlo: { hp: 1, atk: 0.85 } };
export const SMITH23 = 60; // kuźnia w kramie: cały element, więc cena zbliżona do zwykłej runy (55)
// T23: życie i siła wrogów według regionu, te same pola co T21. Życie urosło, bo Zwornik i kucie całego elementu wzmocniły gracza.
// Siła jest dobrana tak, żeby najwięcej życia zabierały ostatni region i ostatni strażnik (docs/balance-v23.txt).
export const T23 = {
  hp: { fight: [1.4, 1.95, 2.9, 3.9], elite: [1.33, 1.42, 2.3, 3.2], boss: [1.3, 1.4, 2.4, 2.5] },
  atk: { fight: [0.9, 0.56, 0.33, 0.53], elite: [0.94, 0.7, 0.5, 0.54], boss: [0.86, 0.86, 0.5, 0.42] },
};
// 2.3: Szlaki. Wyprawa z jedną zmienioną zasadą: jeden zysk i jeden koszt, każdy szlak rusza inny system gry. Otwierają się po kolei,
// gdy wszystkie runy z kolejki są już odblokowane (js/progress.js), bo po jedenastej wyprawie nie czekało nic nowego (docs/AUDYT_KONCOWY.md, P2.1).
export const SZLAKI = {
  szklany: { name: 'Szklany', icon: 'heart', col: '#9fe0ff', plus: 'Twoje ciosy są mocniejsze o połowę.', minus: 'Masz o jedną trzecią mniej życia.', hit: 1.5, hp: 0.67 },
  prochowy: { name: 'Prochowy', icon: 'bomb', col: '#ffb35c', plus: 'Wszystkie elementy w worku są z bomb albo z gwiazd.', minus: 'Wrogowie mają trzy razy więcej życia.', powder: true, foe: { hp: 3, atk: 1 } },
  burzowy: { name: 'Burzowy', icon: 'bolt', col: '#c99bff', plus: 'Burza ładuje się dwa razy szybciej.', minus: 'Nie ma żadnych mocy.', moc: 2 },
  spleciony: { name: 'Spleciony', icon: 'link', col: '#7fe0a8', plus: 'Na start wybierasz gotowy Splot: dwie runy i nową zasadę.', minus: 'Pas ma 3 miejsca do końca wyprawy.', belt: 3 },
  kamienny: { name: 'Kamienny', icon: 'pillar', col: '#d8c9a8', plus: 'Na każdej planszy stoją 4 dodatkowe filary. Linia przez filar potrzebuje mniej pól.', minus: 'Filary zabierają miejsce i nic ich nie ruszy.', pil: 4 },
  lowiecki: { name: 'Łowiecki', icon: 'skull', col: '#ff8a7a', plus: 'Po każdej walce nagroda jak za elitę.', minus: 'Nie ma zwykłych walk: każdy wróg to herszt.', foe: { hp: 2.5, atk: 1.6 } },
};
export const TRAILS = Object.keys(SZLAKI);
export const TRAIL_STEPS = [95, 112, 130, 150, 172, 196]; // odłamki zdobyte łącznie, dalszy ciąg progów run; jedna wyprawa otwiera najwyżej jedną rzecz
// 2.3: Szczelina w murze. Jedne zakryte drzwi w każdym regionie, z uczciwie podanymi szansami. Co jest w środku, losuje się przy tworzeniu mapy.
export const GAP = { odds: { skarb: 0.4, elita: 0.4, kret: 0.2 }, gold: 25, sale: 0.5, floors: [[2, 4], [7, 9, 10], [13, 14, 16], [19, 20, 22]] };
export const GAP_ELITE = { 10: 5.2, 13: 6.8, 16: 7.8, 19: 9 }; // życie elity na piętrach, na których zwykle jej nie ma (między sąsiednimi z SAW20)
// Pas na runy: tyle run nosisz naraz. Jedno miejsce więcej po każdym strażniku, jedno do kupienia w sklepie (raz na wyprawę).
export const BELT = { start: 4, max: 8, price: 120 };
export const TRAIN = { price: 50, step: 25 }; // Trening w sklepie: poziom bohatera za złoto, każdy następny droższy
export const CHECKPOINTS22 = { 1: { hero: 7 }, 2: { hero: 13 }, 3: { hero: 20 } }; // poziom z pomiaru zwykłych wypraw na wejściu do regionu
export const FOUND_LEFT = 15; // złoto za znalezioną runę, której nie bierzesz (pełny pas)
export const FOE20 = { salamandra: 0.83, mur: 0.88, skrzat: 1.25, pajak: 1.05, wiedzma: 1.05 };
export const ECON20 = {
  power: 95, evo: 110, heal: { pct: 0.25, price: 30 }, smith: 40, refresh: 15, refreshStep: 10, bogaty: 20,
};

// 1.4: Drugie podejście (Warsztat: Upór) — po śmierci walka zaczyna się od nowa ze stanem sprzed niej (życie, złoto, worek).
// Nie jest darmowe: wskrzeszenie z 40% życia podnosiło wygrane Wyprawy bota z 79% do 95%, darmowa powtórka walki do 92%.
export const RETRIES = 0;

// 1.4: Warsztat — odłamki wydawane na trwałe ulepszenia (wzór: Rogue Legacy, Hades). Małe i z limitem:
// pomagają słabszym graczom iść dalej, ale nie zastępują decyzji w biegu. Odblokowania run nadal liczą wszystkie zdobyte odłamki.
export const WARSZTAT = {
  hart: { name: 'Hart', icon: 'heart', desc: (n) => `+${3 * n} maks. życia na start`, cost: [10, 20, 32, 48, 70] },
  sakwa: { name: 'Sakiewka', icon: 'coin', desc: (n) => `+${20 * n} złota na start`, cost: [8, 20, 40] },
  iskra: { name: 'Iskra', icon: 'bolt', desc: (n) => `Wyprawę zaczynasz z Burzą naładowaną w ${15 * n}%`, cost: [12, 26, 45] },
  rzut: { name: 'Drugi rzut', icon: 'rotate', desc: (n) => `Odrzuć tackę ${1 + n}× w każdej walce`, cost: [25, 60] },
  podejscie: { name: 'Upór', icon: 'skull', desc: () => 'Raz na wyprawę przegrana walka zaczyna się od nowa', cost: [60] },
};

// 1.6: postacie — każda zmienia jedną zasadę i ma swoją cenę. Domyślna gra jak dotąd.
export const CLASSES = {
  runolamacz: { name: 'Runołamacz', icon: 'hammer', need: null, col: '#ffd36b', rule: 'Zasady bez zmian.', cost: '', hp: 0, bag: null },
  lowczyni: { name: 'Łowczyni', icon: 'sword', need: 'murarz', col: '#ff6b5a', rule: 'Wyczyszczenie słabego punktu: ×3 zamiast ×2.', cost: 'Inne czyszczenia ×0,9.', hp: 0, bag: null },
  straznik: { name: 'Strażnik Lodu', icon: 'shield', need: 'szronowiec', col: '#46b4ff', rule: 'Po ataku zostaje połowa pancerza, a jego limit to ¾ życia (zwykle ½).', cost: '−10 maks. życia.', hp: -10,
    bag: [['I4', 'r'], ['P5', 'r'], ['O4', 'r'], ['L4', 'r'], ['T4', 'b'], ['I5', 'b'], ['I3', 'b'], ['L4', 'b'], ['O4', 'b'], ['L3', 'g']] },
  burzownik: { name: 'Burzownik', icon: 'bolt', need: 'hutnik', col: '#c99bff', rule: 'Burza ładuje się dwa razy szybciej.', cost: '−4 maks. życia.', hp: -4, bag: null },
};
// 1.6: Zlecenia — jednorazowe cele za odłamki. Bez terminów i odliczania.
const boss = (id) => (run, p) => !!p.atlas?.bosses?.[id];
const wyprawa = (cls) => (run) => (run.cls || 'runolamacz') === cls && !!run.wyprawa && !run.shortcut;
export const QUESTS = [
  { id: 'linie', name: 'Rozgrzewka', desc: 'Wyczyść 10 linii w jednej wyprawie.', shards: 3, done: (r) => r.stats.clears >= 10 },
  { id: 'seria', name: 'W rytmie', desc: 'Zrób serię 4 czyszczeń.', shards: 5, done: (r) => r.stats.bestCombo >= 4 },
  { id: 'cios', name: 'Mocne uderzenie', desc: 'Zadaj 60 obrażeń jednym ciosem.', shards: 5, done: (r) => r.stats.bestHit >= 60 },
  { id: 'burze', name: 'Nawałnica', desc: 'Wywołaj 3 Burze w jednej wyprawie.', shards: 8, done: (r) => (r.stats.storms || 0) >= 3 },
  { id: 'gigant', name: 'Trzęsienie muru', desc: 'Zadaj 150 obrażeń jednym ciosem.', shards: 12, done: (r) => r.stats.bestHit >= 150 },
  { id: 'murarz', name: 'Mur pękł', desc: 'Pokonaj Pradawnego Murarza.', shards: 5, done: boss('murarz') },
  { id: 'szronowiec', name: 'Odwilż', desc: 'Pokonaj Szronowca.', shards: 8, done: boss('szronowiec') },
  { id: 'hutnik', name: 'Zgaszony piec', desc: 'Pokonaj Mistrza Hutnika.', shards: 12, done: boss('hutnik') },
  { id: 'pierwszy', name: 'Na szczycie', desc: 'Pokonaj Pierwszego Murarza.', shards: 20, done: boss('pierwszy') },
  { id: 'w_lowczyni', name: 'Celne oko', desc: 'Wygraj Wyprawę Łowczynią (od 1. piętra).', shards: 10, done: wyprawa('lowczyni') },
  { id: 'w_straznik', name: 'Zimna krew', desc: 'Wygraj Wyprawę Strażnikiem Lodu (od 1. piętra).', shards: 10, done: wyprawa('straznik') },
  { id: 'w_burzownik', name: 'Pan burzy', desc: 'Wygraj Wyprawę Burzownikiem (od 1. piętra).', shards: 10, done: wyprawa('burzownik') },
];

// 2.1: ile odłamków (zdobytych łącznie) otwiera kolejną runę. Bieg odblokowuje najwyżej jedną, więc progi hamują tylko słabsze biegi:
// gracz, który dochodzi do 4.–5. piętra, dostaje runę prawie co bieg, a wygrywający nie dostaje ich wszystkich naraz.
export const RUNE_STEPS21 = [3, 8, 14, 20, 26, 33, 41, 49, 58, 68, 80];
// 2.1: Zlecenia w trzech ścieżkach. Naraz otwarte są trzy, po jednym z każdej. Następne wchodzi po biegu, w którym spełnisz poprzednie.
// v(bieg, profil) = ile już jest, n = ile trzeba, need(profil) = kiedy zlecenie da się w ogóle zrobić. Bez terminów i bez losowania.
// Progi z rozkładu liczników botów (docs/balance-m8.txt). Identyfikatory sprzed 2.1 zostały tam, gdzie warunek jest ten sam: wykonane zostaje wykonane.
export const QTRACKS = { kunszt: { name: 'Kunszt', icon: 'goal' }, droga: { name: 'Droga', icon: 'flag' }, odkrycia: { name: 'Odkrycia', icon: 'codex' } };
const beat = (id) => (r, p) => +!!(p.atlas?.bosses?.[id] || r.bosses?.includes(id));
const winAs = (cls) => (r) => +(wyprawa(cls)(r));
const uni = (a, b) => new Set([...Object.keys(a || {}), ...(b || [])]).size;
export const QUESTS21 = [
  { track: 'kunszt', id: 'linie', name: 'Rozgrzewka', desc: 'Wyczyść 10 linii w jednej wyprawie.', shards: 3, n: 10, v: (r) => r.stats.lines || 0 },
  { track: 'kunszt', id: 'krzyz1', name: 'Skrzyżowanie', desc: 'Jednym ruchem wyczyść rząd i kolumnę.', shards: 3, n: 1, v: (r) => r.stats.cross || 0 },
  { track: 'kunszt', id: 'seria5', name: 'W rytmie', desc: 'Zrób serię 5 czyszczeń.', shards: 4, n: 5, v: (r) => r.stats.bestCombo || 0 },
  { track: 'kunszt', id: 'tarcza', name: 'Tarcza', desc: 'Zatrzymaj pancerzem 60 obrażeń w jednej wyprawie.', shards: 5, n: 60, v: (r) => r.stats.blocked || 0 },
  { track: 'kunszt', id: 'trzy', name: 'Trzy naraz', desc: 'Wyczyść 3 linie jednym ruchem.', shards: 6, n: 3, v: (r) => r.stats.maxLines || 0 },
  { track: 'kunszt', id: 'slabe', name: 'Słabe ogniwo', desc: 'Przerwij 4 zamiary słabym punktem w jednej wyprawie.', shards: 6, n: 4, v: (r) => r.stats.weak || 0 },
  { track: 'kunszt', id: 'cios500', name: 'Mocne uderzenie', desc: 'Zadaj 500 obrażeń jednym ciosem.', shards: 7, n: 500, v: (r) => r.stats.bestHit || 0 },
  { track: 'kunszt', id: 'burze12', name: 'Nawałnica', desc: 'Odpal 12 Burz w jednej wyprawie.', shards: 8, n: 12, v: (r) => r.stats.storms || 0 },
  { track: 'kunszt', id: 'czyste6', name: 'Bez draśnięcia', desc: 'Wygraj 6 walk bez straty życia w jednej wyprawie.', shards: 8, n: 6, v: (r) => r.stats.clean || 0 },
  { track: 'kunszt', id: 'puste5', name: 'Czysty stół', desc: 'Opróżnij całą planszę 5 razy w jednej wyprawie.', shards: 9, n: 5, v: (r) => r.stats.empty || 0 },
  { track: 'kunszt', id: 'seria9', name: 'Jednym tchem', desc: 'Zrób serię 9 czyszczeń.', shards: 10, n: 9, v: (r) => r.stats.bestCombo || 0 },
  { track: 'kunszt', id: 'cios1500', name: 'Trzęsienie muru', desc: 'Zadaj 1500 obrażeń jednym ciosem.', shards: 12, n: 1500, v: (r) => r.stats.bestHit || 0 },
  { track: 'droga', id: 'pietro4', name: 'Pierwsze kroki', desc: 'Dojdź do 4. piętra Podgrodzia.', shards: 3, n: 3, v: (r) => r.floor },
  { track: 'droga', id: 'elita1', name: 'Groźny przeciwnik', desc: 'Pokonaj elitę.', shards: 4, n: 1, v: (r) => r.elites?.length || 0 },
  { track: 'droga', id: 'brama', name: 'Pod bramą', desc: 'Dojdź do strażnika Podgrodzia.', shards: 4, n: 5, v: (r) => r.floor },
  { track: 'droga', id: 'murarz', name: 'Mur pękł', desc: 'Pokonaj Pradawnego Murarza.', shards: 5, n: 1, v: beat('murarz') },
  { track: 'droga', id: 'komnata', name: 'Tajne przejście', desc: 'Znajdź Ukrytą Komnatę w Podgrodziu.', shards: 6, n: 1, v: (r, p) => +!!(p.atlas?.secret || r.secret) },
  { track: 'droga', id: 'szronowiec', name: 'Odwilż', desc: 'Pokonaj Szronowca.', shards: 8, n: 1, v: beat('szronowiec') },
  { track: 'droga', id: 'w_lowczyni', name: 'Celne oko', desc: 'Pokonaj Szronowca Łowczynią, startując od Podgrodzia.', shards: 10, n: 1, v: winAs('lowczyni'), need: (p) => !!p.atlas?.bosses?.murarz },
  { track: 'droga', id: 'hutnik', name: 'Zgaszony piec', desc: 'Pokonaj Mistrza Hutnika.', shards: 12, n: 1, v: beat('hutnik') },
  { track: 'droga', id: 'w_straznik', name: 'Zimna krew', desc: 'Pokonaj Szronowca Strażnikiem Lodu, startując od Podgrodzia.', shards: 10, n: 1, v: winAs('straznik'), need: (p) => !!p.atlas?.bosses?.szronowiec },
  { track: 'droga', id: 'pierwszy', name: 'Na szczycie', desc: 'Pokonaj Pierwszego Murarza.', shards: 20, n: 1, v: beat('pierwszy') },
  { track: 'droga', id: 'w_burzownik', name: 'Pan burzy', desc: 'Pokonaj Szronowca Burzownikiem, startując od Podgrodzia.', shards: 10, n: 1, v: winAs('burzownik'), need: (p) => !!p.atlas?.bosses?.hutnik },
  { track: 'droga', id: 'krag3', name: 'Wyższy Krąg', desc: 'Pokonaj Szronowca w Kręgu 3 albo wyższym.', shards: 15, n: 1, v: (r) => +!!(r.wyprawa && !r.shortcut && (r.krag || 0) >= 3), need: (p) => (p.krag || 0) >= 3 },
  { track: 'odkrycia', id: 'cele2', name: 'Złote gwiazdki', desc: 'Spełnij 2 cele placu ★ w jednej wyprawie.', shards: 3, n: 2, v: (r) => r.stats.goals || 0 },
  { track: 'odkrycia', id: 'runy2', name: 'Para', desc: 'Miej 2 runy naraz.', shards: 3, n: 2, v: (r) => r.runes.length },
  { track: 'odkrycia', id: 'moce5', name: 'Pełne ręce', desc: 'Użyj mocy 5 razy w jednej wyprawie.', shards: 4, n: 5, v: (r) => r.stats.powers || 0 },
  { track: 'odkrycia', id: 'zdarzenia4', name: 'Ciekawość', desc: 'Zajrzyj na 4 różne wydarzenia (liczą się wszystkie wyprawy).', shards: 5, n: 4, v: (r, p) => uni(p.p21?.ev, r.seenEvents) },
  { track: 'odkrycia', id: 'splot1', name: 'Dwie w jednej', desc: 'Zbierz dwie runy, które tworzą Splot.', shards: 6, n: 1, v: (r) => r.spl?.length || 0 },
  { track: 'odkrycia', id: 'ewolucje2', name: 'Mistrz narzędzi', desc: 'Miej 2 moce po ewolucji.', shards: 6, n: 2, v: (r) => r.powers.filter((q) => q.lv > 1).length },
  { track: 'odkrycia', id: 'zakupy', name: 'Dobry klient', desc: 'Wydaj 200 złota w jednej wyprawie.', shards: 6, n: 200, v: (r) => r.stats.spent || 0 },
  { track: 'odkrycia', id: 'dzien', name: 'Wyzwanie dnia', desc: 'Przejdź 3 piętra w wyzwaniu dnia.', shards: 7, n: 3, v: (r) => (r.daily ? r.floor : 0) },
  { track: 'odkrycia', id: 'sploty6', name: 'Tkactwo', desc: 'Odkryj 6 różnych Splotów (liczą się wszystkie wyprawy).', shards: 8, n: 6, v: (r, p) => uni(p.sploty, r.spl) },
  { track: 'odkrycia', id: 'kaprysy2', name: 'Humory strażników', desc: 'Pokonaj 2 strażników z kaprysem w jednej wyprawie.', shards: 8, n: 2, v: (r) => r.kaprysy || 0, need: (p) => Object.keys(p.atlas?.bosses || {}).length >= 2 },
  { track: 'odkrycia', id: 'runy10', name: 'Pełny pas', desc: 'Załóż 10 różnych run w jednej wyprawie.', shards: 10, n: 10, v: (r) => Math.max(r.runes.length, r.had?.length || 0) },
  { track: 'odkrycia', id: 'sploty14', name: 'Mistrz Splotów', desc: 'Odkryj 14 różnych Splotów (liczą się wszystkie wyprawy).', shards: 15, n: 14, v: (r, p) => uni(p.sploty, r.spl) },
];

// 1.6: Kaprysy strażników — strażnik, którego już kiedyś pokonałeś, wraca z jedną dodatkową zasadą.
// Gracz widzi ją na mapie od początku regionu i buduje bieg pod nią. Pierwsze spotkanie i wyzwanie dnia: bez kaprysu.
export const KAPRYSY = {
  mur: { name: 'Gruby mur', desc: 'Zaczyna z pancerzem równym 20% swojego życia.' },
  gruz: { name: 'Zawalony plac', desc: 'Zaczynasz z gruzem w rogach i na środku planszy.' },
  cisza: { name: 'Cisza przed burzą', desc: 'Burza ładuje się o 40% wolniej.' },
  reka: { name: 'Twarda ręka', desc: 'Bez odrzucania tacki w tej walce.' },
  moce: { name: 'Zgaszone runy', desc: 'Twoje moce zaczynają rozładowane.' },
  pospiech: { name: 'Pośpiech', desc: 'Pierwsza akcja o ruch wcześniej, ale ma 10% mniej życia.' },
};
export const KAPRYS_NAGRODA = { gold: 25, shards: 3 };
