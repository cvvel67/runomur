// Ankieta po teście. Wspólna dla gry, raportu (tools/ptreport.mjs) i wydruku (tools/pakiet.mjs).
// Sesje sprzed 2.1 mają pytania z pierwszej wersji, więc każda sesja pamięta numer swojej ankiety (sv).
const V1 = [
  { id: 'fun', q: 'Co najbardziej Ci się podobało?', type: 'text' },
  { id: 'dull', q: 'Co było najbardziej nudne?', type: 'text' },
  { id: 'clear', q: 'Czy zasady były zrozumiałe?', type: 'scale' },
  { id: 'control', q: 'Czy miałeś(-aś) poczucie kontroli nad rozgrywką?', type: 'scale' },
  { id: 'fair', q: 'Czy losowość była sprawiedliwa?', type: 'scale' },
  { id: 'boss', q: 'Czy walka z bossem była interesująca?', type: 'scale', na: 'Nie doszedłem(-am)' },
  { id: 'upgrades', q: 'Czy ulepszenia (runy, kuźnia) były atrakcyjne?', type: 'scale' },
  { id: 'annoy', q: 'Czy coś Cię frustrowało?', type: 'text' },
  { id: 'want', q: 'Czy chciał(a)byś zagrać ponownie?', type: 'choice', opts: ['Tak, teraz', 'Może kiedyś', 'Nie'] },
  { id: 'change', q: 'Co zmienił(a)byś jako pierwsze?', type: 'text' },
];
// Najpierw pytania otwarte, żeby odpowiedzi z zamkniętych niczego nie podsuwały.
const V2 = [
  { id: 'fun', q: 'Co było najfajniejsze?', type: 'text' },
  { id: 'dull', q: 'Co było najbardziej nudne?', type: 'text' },
  { id: 'quit', q: 'W którym momencie pojawiła się ochota, żeby skończyć grę?', type: 'text' },
  { id: 'memo', q: 'Co najbardziej zapadło Ci w pamięć?', type: 'text' },
  { id: 'clear', q: 'Czy było jasne, co robią Twoje umiejętności: moce, runy i Burza?', type: 'scale', ends: ['nic', 'wszystko'], why: 'Co było niejasne?' },
  { id: 'want', q: 'Czy chcesz zagrać ponownie jutro?', type: 'choice', opts: ['Tak', 'Może', 'Nie'], why: 'Dlaczego?' },
  { id: 'change', q: 'Co musiałoby się zmienić, żeby chciało Ci się wrócić?', type: 'text' },
  { id: 'hard', q: 'Jak trudna była gra?', type: 'choice', opts: ['Za łatwa', 'W sam raz', 'Za trudna'] },
  { id: 'fair', q: 'Od czego bardziej zależał wynik?', type: 'scale', ends: ['od szczęścia', 'od decyzji'] },
  { id: 'boss', q: 'Jak wypadła walka ze strażnikiem?', type: 'scale', ends: ['słabo', 'świetnie'], na: 'Nie było do niego okazji' },
];
export const SURVEYS = { 1: V1, 2: V2 }, SV = 2, SURVEY = V2;
export const surveyOf = (s) => SURVEYS[s?.sv || 1];
// Odpowiedź na pytanie po nazwie, niezależnie od wersji ankiety.
export const answer = (s, id) => { const i = surveyOf(s).findIndex((q) => q.id === id); return i < 0 ? null : (s.survey || s.surveyData)?.[`q${i + 1}`] || null; };

// Pytania zadawane na głos po ankiecie. Prowadzący zaznacza, czy ktoś umie to powiedzieć własnymi słowami.
export const CHECKS = [
  { id: 'goal', q: 'O co chodzi w tej grze?' },
  { id: 'storm', q: 'Co robi Burza i kiedy się ją odpala?' },
  { id: 'intent', q: 'Skąd wiadomo, co i kiedy zrobi wróg?' },
];
export const CHECK_OPTS = ['tak', 'częściowo', 'nie'];
