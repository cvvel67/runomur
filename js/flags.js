// Warianty do testów porównawczych i powrotu. A = wersja bazowa 0.6, B = 0.8.2 (flaga v8), C = 0.9 (flaga v9: moce na planszy),
// D = 1.x (v10: wyprawa), E = 2.0 (v20: place, Sploty, nowi wrogowie), F = 2.1 (v21: poprawki z audytu, docs/AUDIT_8.md),
// G = 2.2 (v22: pas na runy, poziom do końca wyprawy, obrona z układu; docs/AUDYT_KONCOWY.md),
// H = 2.3 (v23: element domykający ×2, kucie całego elementu, groźniejsza głębia, odmiany wyprawy; docs/AUDYT_KONCOWY.md, rozdział 9).
// Każdą zmianę da się włączyć osobno, żeby wiedzieć, która rzeczywiście pomogła.
export const VARIANTS = {
  A: { boss2: false, art2: false, music: false, stuck2: false, v8: false, v9: false, v10: false, v20: false, v21: false, v22: false, v23: false },
  B: { boss2: true, art2: true, music: true, stuck2: true, v8: true, v9: false, v10: false, v20: false, v21: false, v22: false, v23: false },
  C: { boss2: true, art2: true, music: true, stuck2: true, v8: true, v9: true, v10: false, v20: false, v21: false, v22: false, v23: false },
  D: { boss2: true, art2: true, music: true, stuck2: true, v8: true, v9: true, v10: true, v20: false, v21: false, v22: false, v23: false },
  E: { boss2: true, art2: true, music: true, stuck2: true, v8: true, v9: true, v10: true, v20: true, v21: false, v22: false, v23: false },
  F: { boss2: true, art2: true, music: true, stuck2: true, v8: true, v9: true, v10: true, v20: true, v21: true, v22: false, v23: false },
  G: { boss2: true, art2: true, music: true, stuck2: true, v8: true, v9: true, v10: true, v20: true, v21: true, v22: true, v23: false },
  H: { boss2: true, art2: true, music: true, stuck2: true, v8: true, v9: true, v10: true, v20: true, v21: true, v22: true, v23: true },
};
export const FLAG_NAMES = { boss2: 'Nowy boss (pieczęcie)', art2: 'Nowa grafika wrogów', music: 'Muzyka', stuck2: 'Zatory: wyjaśnienie przyczyny, tańszy zator z pecha, łagodne losowanie', v8: 'Progresja 0.8: mistrzostwo kolorów, combosy, wyzwania, późni wrogowie', v9: 'Prototyp 0.9: moce na planszy, lód w Kryptach, prostsze nagrody, prawdziwy wybór drogi', v10: '1.0: wyprawa przez 2 regiony z mapą, boss Szronowiec, relikty, Atlas i trwałe odblokowania', v20: '2.0: place startowe i cele ★, Sploty run, nowi wrogowie, moce i zdarzenia, większy sklep', v21: '2.1: Burzę odpala gracz', v22: '2.2: pas na runy z wymianą, poziom bez końca, obrona tylko z układu', v23: '2.3: element domykający linię liczy się podwójnie, kucie całego elementu, wróg w głębi atakuje od początku, odmiany wyprawy' };
// Normalna gra: H (2.3). G = 2.2, F = 2.1, E = 2.0, D = 1.x, C = 0.9, B = 0.8.2, A = 0.6 — powrót do poprzednich wersji przez wybór wariantu.
export const FLAGS = { ...VARIANTS.H };
export function setFlags(f) { Object.assign(FLAGS, VARIANTS.H, f || {}); }
