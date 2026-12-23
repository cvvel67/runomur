// Dźwięki i muzyka syntezowane w WebAudio — zero plików z zewnątrz (własne, bez licencji),
// natychmiastowa reakcja. Dwa osobne tory: efekty i muzyka, każdy z własną głośnością.
let ctx = null, master = null, sfxBus = null, musicBus = null, muted = false;
const vol = { music: 0.6, sfx: 0.8 };
// Poziom całości. Do 1.6 było 0.5: muzyka miała średnio −37 dBFS, a stuk elementu tonął pod nią. Pomiar: tools/audio.mjs.
const MASTER = 1.25;

// Telefon daje dźwięk dopiero po geście, a iPhone tylko po stuknięciu: przeciągnięcie palcem nie wystarcza (WebKit 149367, 212117, 248265).
// Dlatego main.js woła to przy naciśnięciu, puszczeniu i kliknięciu. Stan „interrupted” (rozmowa, blokada ekranu) też wymaga wznowienia.
let born = 0;
export function initAudio() {
  if (ctx) { if (ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {}); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)(); born = performance.now();
    master = ctx.createGain(); master.gain.value = muted ? 0 : MASTER;
    // Ogranicznik na wyjściu: Burza + muzyka + trafienie naraz nie przesterują głośnika telefonu.
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -6; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.2;
    master.connect(lim); lim.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = vol.sfx; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = vol.music * MUSIC_LEVEL; musicBus.connect(master);
    // Telefon zablokowany lub karta w tle: muzyka nie gra w tle.
    document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {}); });
  } catch { ctx = null; }
}
// Zegar uśpionego dźwięku stoi: wszystko, co by się w tym czasie ustawiło w kolejce, zagrałoby naraz przy pierwszym stuknięciu (B-143).
const deaf = () => !ctx || muted || (ctx.state !== 'running' && performance.now() - born > 300);
export function setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : MASTER, ctx.currentTime, 0.03); }
export function isMuted() { return muted; }
export function setVolume(kind, v) {
  if (!(kind in vol) || !Number.isFinite(v)) return;
  vol[kind] = Math.max(0, Math.min(1, v));
  if (kind === 'sfx' && sfxBus) sfxBus.gain.setTargetAtTime(vol.sfx, ctx.currentTime, 0.03);
  if (kind === 'music' && musicBus) musicBus.gain.setTargetAtTime(vol.music * MUSIC_LEVEL, ctx.currentTime, 0.05);
}
export function getVolumes() { return { ...vol }; }

function tone({ f = 440, f2 = null, d = 0.12, type = 'sine', v = 0.3, at = 0, attack = 0.005 }) {
  if (deaf()) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, t); // bez wartości startowej pierwsza próbka szła z pełną głośnością (trzask)
  g.gain.exponentialRampToValueAtTime(v, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + d + 0.02);
}
function noise({ d = 0.15, v = 0.3, at = 0, lp = 1200 }) {
  if (deaf()) return;
  const t = ctx.currentTime + at;
  const len = Math.max(1, Math.floor(ctx.sampleRate * d));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
  const s = ctx.createBufferSource(); s.buffer = buf;
  const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = lp;
  const g = ctx.createGain(); g.gain.value = v;
  s.connect(filt); filt.connect(g); g.connect(sfxBus); s.start(t);
}

// Świst: szum przez ruchomy filtr pasmowy (cięcie, pocisk, przesunięcie kamienia).
function sweep({ d = 0.18, v = 0.2, from = 400, to = 2200, at = 0, q = 1.1 }) {
  if (deaf()) return;
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = getNoise(ctx); s.loop = true; bp.type = 'bandpass'; bp.Q.value = q;
  bp.frequency.setValueAtTime(from, t); bp.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + d * 0.35); g.gain.linearRampToValueAtTime(0.0001, t + d);
  s.connect(bp); bp.connect(g); g.connect(sfxBus); s.start(t, Math.random() * 0.3); s.stop(t + d + 0.02);
}
// Dzwonek z kamienia: podstawowy ton i nieharmoniczny alikwot, jak uderzenie w płytkę.
function chime(f, at = 0, v = 0.12, d = 0.5) { tone({ f, d, v, at, type: 'sine' }); tone({ f: f * 2.76, d: d * 0.4, v: v * 0.35, at, type: 'sine' }); }

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const note = (base, step) => base * 2 ** (SCALE[Math.min(step, SCALE.length - 1)] / 12);

export const sfx = {
  pick() { tone({ f: 520, f2: 660, d: 0.08, type: 'triangle', v: 0.2 }); },
  rotate() { tone({ f: 700, f2: 940, d: 0.07, type: 'triangle', v: 0.2 }); },
  place(n) { tone({ f: 190 - n * 8, f2: 105, d: 0.13, type: 'triangle', v: 0.25 }); noise({ d: 0.075, v: 0.43, lp: 950 }); },
  invalid() { tone({ f: 200, f2: 150, d: 0.14, type: 'sawtooth', v: 0.11 }); },
  clear(lines, streak) {
    const base = 392;
    for (let i = 0; i < 3 + lines; i++) tone({ f: note(base, streak - 1 + i), d: 0.22, type: 'triangle', v: 0.14, at: i * 0.045 });
    noise({ d: 0.25, v: 0.18, lp: 3000 });
  },
  hit(big) { noise({ d: big ? 0.35 : 0.18, v: big ? 0.6 : 0.4, lp: big ? 700 : 1100 }); tone({ f: big ? 110 : 160, f2: 50, d: 0.25, type: 'sine', v: 0.4 }); },
  block() { tone({ f: 900, f2: 1300, d: 0.14, type: 'triangle', v: 0.19 }); tone({ f: 1350, d: 0.22, type: 'sine', v: 0.1, at: 0.03 }); },
  heal() { tone({ f: 523, d: 0.2, v: 0.14 }); tone({ f: 784, d: 0.28, v: 0.14, at: 0.08 }); },
  coin() { tone({ f: 1318, d: 0.09, type: 'square', v: 0.075 }); tone({ f: 1760, d: 0.16, type: 'square', v: 0.075, at: 0.06 }); },
  hurt() { tone({ f: 220, f2: 70, d: 0.3, type: 'sawtooth', v: 0.28 }); noise({ d: 0.22, v: 0.65, lp: 650 }); },
  gruz() { noise({ d: 0.3, v: 0.4, lp: 400 }); tone({ f: 90, f2: 60, d: 0.25, type: 'square', v: 0.08 }); },
  warn() { tone({ f: 660, d: 0.09, type: 'square', v: 0.09 }); },
  win() { [0, 4, 7, 12].forEach((s, i) => tone({ f: 392 * 2 ** (s / 12), d: 0.35, type: 'triangle', v: 0.15, at: i * 0.1 })); },
  lose() { [7, 4, 0, -5].forEach((s, i) => tone({ f: 330 * 2 ** (s / 12), d: 0.4, type: 'triangle', v: 0.12, at: i * 0.15 })); },
  ui() { tone({ f: 600, f2: 560, d: 0.07, type: 'triangle', v: 0.17 }); },
  // Moc pełna: wznoszący się akord z „brzęczeniem”.
  charged() { [0, 4, 7, 12, 16].forEach((st, i) => tone({ f: 330 * 2 ** (st / 12), d: 0.3, type: 'triangle', v: 0.1, at: i * 0.05 })); tone({ f: 110, f2: 220, d: 0.5, type: 'sawtooth', v: 0.04 }); },
  // Burza: grzmot + kaskada nut w dół i w górę.
  storm(n) {
    duckMusic(1.2);
    noise({ d: 0.9, v: 0.7, lp: 500 }); noise({ d: 0.4, v: 0.4, lp: 4000, at: 0.05 });
    tone({ f: 70, f2: 35, d: 0.9, type: 'sine', v: 0.5 });
    const k = Math.min(14, 6 + Math.floor(n / 3));
    for (let i = 0; i < k; i++) tone({ f: note(523, i % 11) * (i > 10 ? 2 : 1), d: 0.18, type: 'triangle', v: 0.09, at: 0.12 + i * 0.035 });
  },
  buy() { this.coin(); tone({ f: 880, d: 0.15, type: 'triangle', v: 0.1, at: 0.1 }); },

  // ---------- 2.0 ----------
  // Runy pękają jedna po drugiej, każda o stopień wyżej. Dłuższa seria zaczyna z wyższej nuty.
  pop(k, streak = 1) { const f = note(294, Math.min(10, streak - 1 + k)); tone({ f, d: 0.17, type: 'triangle', v: 0.2, attack: 0.003 }); tone({ f: f * 2, d: 0.08, v: 0.08, attack: 0.003 }); noise({ d: 0.045, v: 0.25, lp: 2400 }); },
  // Mnożnik wskakuje na licznik: suche kamienne uderzenie i coraz wyższy ton.
  mult(k) { const f = note(262, Math.min(10, k * 2 + 3)); tone({ f, d: 0.14, type: 'square', v: 0.06 }); chime(f * 2, 0, 0.17, 0.32); noise({ d: 0.07, v: 0.5, lp: 1300 }); },
  whoosh() { sweep({ d: 0.18, v: 0.42, from: 500, to: 2800 }); },
  // Trafienie zależne od siły (p = część życia wroga zabrana ciosem).
  impact(p) { noise({ d: 0.12 + p * 0.3, v: 0.34 + p * 0.3, lp: 1300 - p * 650 }); tone({ f: 175 - p * 65, f2: 44, d: 0.16 + p * 0.24, v: 0.34 + p * 0.2 }); if (p > 0.4) noise({ d: 0.55, v: 0.2, lp: 320, at: 0.05 }); },
  lunge() { sweep({ d: 0.16, v: 0.42, from: 260, to: 1500, q: 0.8 }); },
  throwIt() { sweep({ d: 0.2, v: 0.27, from: 1500, to: 500 }); },
  land() { noise({ d: 0.08, v: 0.45, lp: 800 }); tone({ f: 135, f2: 74, d: 0.12, type: 'triangle', v: 0.22 }); },
  armor() { chime(620, 0, 0.15, 0.28); noise({ d: 0.05, v: 0.28, lp: 3200 }); },
  frost() { [0, 1, 2].forEach((i) => chime(1250 + i * 310, i * 0.045, 0.055, 0.35)); noise({ d: 0.12, v: 0.1, lp: 5200 }); },
  sizzle() { sweep({ d: 0.34, v: 0.15, from: 3600, to: 900, q: 0.6 }); tone({ f: 120, f2: 70, d: 0.2, type: 'square', v: 0.04 }); },
  tick() { tone({ f: 1500, d: 0.045, type: 'square', v: 0.06 }); tone({ f: 990, d: 0.06, type: 'square', v: 0.05, at: 0.045 }); },
  coinTick(k = 0) { tone({ f: 1320 + Math.min(8, k) * 70, d: 0.09, type: 'square', v: 0.055 }); },
  goal() { [0, 4, 7, 12].forEach((s, i) => chime(523 * 2 ** (s / 12), i * 0.07, 0.11, 0.4)); },
  splot() { [0, 7, 12, 19].forEach((s, i) => { chime(294 * 2 ** (s / 12), i * 0.09, 0.13, 0.7); }); tone({ f: 73, f2: 147, d: 0.7, type: 'triangle', v: 0.12 }); },
  shatter(big) { noise({ d: big ? 0.95 : 0.5, v: big ? 0.6 : 0.45, lp: big ? 520 : 800 }); for (let i = 0; i < (big ? 10 : 6); i++) noise({ d: 0.055, v: 0.2, lp: 2400 - i * 130, at: 0.07 + i * 0.055 + Math.random() * 0.03 }); tone({ f: 95, f2: 36, d: big ? 0.8 : 0.4, v: 0.42 }); },
  kill() { [0, 7, 12].forEach((s, i) => { tone({ f: 392 * 2 ** (s / 12), d: 0.3, type: 'triangle', v: 0.14, at: i * 0.085 }); }); },
  bossKill() { duckMusic(2.6); [[0, 4, 7], [5, 9, 12], [7, 11, 14], [12, 16, 19]].forEach((c, i) => c.forEach((s) => tone({ f: 262 * 2 ** (s / 12), d: i === 3 ? 1.2 : 0.32, type: 'triangle', v: 0.09, at: i * 0.21 }))); tone({ f: 65, d: 1.4, type: 'triangle', v: 0.16, at: 0.63 }); },
  collapse() { duckMusic(2.2); for (let i = 0; i < 9; i++) noise({ d: 0.12, v: 0.3, lp: 700 - i * 45, at: i * 0.075 }); [7, 3, 0, -5].forEach((s, i) => tone({ f: 294 * 2 ** (s / 12), d: 0.5, type: 'triangle', v: 0.11, at: 0.15 + i * 0.2 })); },
  // Nagrody i ekrany: im rzadsza rzecz, tym dłuższe odsłonięcie.
  reveal(tier = 1) { const n = [0, 3, 4, 6][tier] || 3; for (let i = 0; i < n; i++) chime(note(392, i * 2 + tier), i * 0.055, 0.075 + tier * 0.012, 0.35 + tier * 0.12); },
  take(tier = 1) { chime(note(523, 1 + tier), 0, 0.13, 0.4); chime(note(523, 4 + tier), 0.07, 0.12, 0.6); noise({ d: 0.06, v: 0.2, lp: 1500 }); },
  slam() { noise({ d: 0.2, v: 0.42, lp: 520 }); tone({ f: 105, f2: 48, d: 0.2, v: 0.34 }); },
  region(i = 0) { [0, 7, 12, 15].forEach((s, k) => tone({ f: [220, 196, 247, 262][i] * 2 ** (s / 12), d: 0.9 - k * 0.1, type: 'triangle', v: 0.1, at: k * 0.16 })); },
  page() { sweep({ d: 0.13, v: 0.24, from: 900, to: 1900 }); },
  back() { sweep({ d: 0.12, v: 0.22, from: 1700, to: 800 }); },
};

let haptics = true;
export function setHaptics(on) { haptics = !!on; }
export const canBuzz = () => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
export function buzz(ms) { if (!haptics) return; try { navigator.vibrate?.(ms); } catch { /* ramka może blokować */ } }

// ---------- muzyka ----------
// Styl: „kamienna kraina run”: ciepłe, miękkie brzmienia, tonacja a-moll / d-moll,
// marimbowe szarpnięcia + pady. Menu spokojne, walka z pulsem, boss ciemniejszy i szybszy.
// Pomiar offline (tools/audio.mjs): przy MASTER 1.25 muzyka ma średnio −27…−31 dBFS, a stuk elementu,
// pękanie runy i trafienie są kolejno coraz głośniejsze i wszystkie słychać ponad nią.
const MUSIC_LEVEL = 1.4;
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
let noiseBuf = null;
function getNoise(ac) {
  if (noiseBuf && noiseBuf.sampleRate === ac.sampleRate) return noiseBuf;
  const b = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate); const d = b.getChannelData(0);
  let seed = 7; for (let i = 0; i < d.length; i++) { seed = (seed * 16807) % 2147483647; d[i] = (seed / 2147483647) * 2 - 1; }
  return (noiseBuf = b);
}
export function makeSynth(ac, dest) {
  const env = (g, t, a, peak, dec) => { g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); };
  return {
    pad(notes, t, dur, v = 0.035) {
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 0.4; lp.connect(dest);
      const g = ac.createGain(); g.connect(lp);
      g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + dur * 0.35); g.gain.linearRampToValueAtTime(v * 0.8, t + dur * 0.75); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      for (const n of notes) for (const det of [-6, 6]) {
        const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = midi(n); o.detune.value = det;
        o.connect(g); o.start(t); o.stop(t + dur + 0.05);
      }
    },
    pluck(n, t, v = 0.05) {
      const g = ac.createGain(); g.connect(dest); env(g, t, 0.004, v, 0.45);
      const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = midi(n); o.connect(g);
      const g2 = ac.createGain(); g2.gain.value = 0.25; g2.connect(g);
      const o2 = ac.createOscillator(); o2.type = 'sine'; o2.frequency.value = midi(n) * 4; o2.connect(g2);
      o.start(t); o2.start(t); o.stop(t + 0.5); o2.stop(t + 0.15);
    },
    bass(n, t, dur, v = 0.08) {
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.connect(dest);
      const g = ac.createGain(); g.connect(lp); env(g, t, 0.01, v, dur);
      const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = midi(n); o.connect(g);
      o.start(t); o.stop(t + dur + 0.05);
    },
    kick(t, v = 0.16) {
      const g = ac.createGain(); g.connect(dest); env(g, t, 0.003, v, 0.2);
      const o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      o.connect(g); o.start(t); o.stop(t + 0.25);
    },
    hat(t, v = 0.02) {
      const s = ac.createBufferSource(); s.buffer = getNoise(ac);
      const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6500;
      const g = ac.createGain(); env(g, t, 0.002, v, 0.05);
      s.connect(hp); hp.connect(g); g.connect(dest); s.start(t, Math.random() * 0.4, 0.08);
    },
    tom(t, v = 0.08) {
      const g = ac.createGain(); g.connect(dest); env(g, t, 0.004, v, 0.3);
      const o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(80, t + 0.25);
      o.connect(g); o.start(t); o.stop(t + 0.35);
    },
  };
}
// Akordy (MIDI) i wzory na 16 kroków (szesnastki).
export const MOODS = {
  menu: { bpm: 70, barsPerChord: 2, chords: [[57, 60, 64], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62]] },
  fight: { bpm: 96, barsPerChord: 1, chords: [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59]] },
  boss: { bpm: 104, barsPerChord: 1, chords: [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 49, 52]] },
  // 2.0: każdy region ma swój rytm i brzmienie, a postoje (ognisko, kram, wydarzenia) własny spokojny temat.
  camp: { bpm: 76, barsPerChord: 2, chords: [[53, 57, 60, 64], [48, 55, 60, 64], [50, 57, 62, 65], [55, 59, 62, 67]], pad: 0.03, pluck: { 0: 0, 3: 2, 6: 1, 10: 3 }, oct: 12, vol: 0.042 },
  krypty: { bpm: 84, barsPerChord: 2, chords: [[57, 60, 64, 71], [53, 60, 64, 69], [50, 57, 60, 65], [52, 59, 62, 67]], pad: 0.03, bass: [0, 8], bassV: 0.085, kicks: [0], hats: [], pluck: { 0: 3, 5: 2, 10: 0, 13: 1 }, oct: 24, vol: 0.034 },
  kuznie: { bpm: 106, barsPerChord: 1, chords: [[50, 53, 57], [51, 55, 58], [50, 53, 57], [48, 51, 55]], pad: 0.018, bass: [0, 3, 6, 8, 11, 14], bassV: 0.08, kicks: [0, 6, 8], toms: [4, 12, 15], hats: [2, 6, 10, 14], pluck: { 0: 0, 3: 1, 6: 2, 10: 1, 14: 2 }, oct: 12, vol: 0.032 },
  korona: { bpm: 98, barsPerChord: 1, chords: [[57, 60, 64], [56, 59, 64], [53, 57, 60], [52, 56, 59]], pad: 0.026, bass: [0, 4, 8, 12], bassV: 0.08, kicks: [0, 10], toms: [14], hats: [4, 12], pluck: { 0: 0, 2: 1, 4: 2, 8: 2, 10: 1, 12: 0 }, oct: 24, vol: 0.026 },
};
// Strażnicy grają ten sam ciemny temat w innej tonacji i tempie: region da się poznać z zamkniętymi oczami.
for (const [id, tr, bpm] of [['krypty', -3, 98], ['kuznie', 2, 112], ['korona', -5, 108]]) MOODS[`boss_${id}`] = { ...MOODS.boss, bpm, chords: MOODS.boss.chords.map((c) => c.map((n) => n + tr)), boss: true };
export function playStep(syn, mood, step, t, intense = false) {
  const M = MOODS[mood], spb = 60 / M.bpm / 4; // sekundy na szesnastkę
  const bar = Math.floor(step / 16), s = step % 16;
  const ch = M.chords[Math.floor(bar / M.barsPerChord) % M.chords.length];
  const root = ch[0];
  if (M.pluck) { // nastroje opisane danymi (2.0)
    if (s === 0 && bar % M.barsPerChord === 0) syn.pad(ch, t, spb * 16 * M.barsPerChord, M.pad);
    if (M.bass?.includes(s)) syn.bass(root - 24 + (s === 14 ? 12 : 0), t, spb * (M.bass.length > 3 ? 2.2 : 6), M.bassV);
    if (M.kicks?.includes(s)) syn.kick(t, 0.13);
    if (M.toms?.includes(s)) syn.tom(t, 0.07);
    if (M.hats?.includes(s)) syn.hat(t, 0.016);
    if (s in M.pluck && (bar * 5 + s) % 7 !== 3) syn.pluck(ch[(M.pluck[s] + (bar & 1)) % ch.length] + M.oct, t, M.vol);
    if (intense && s % 4 === 2) syn.pluck(ch[(s >> 2) % ch.length] + 24, t, 0.018);
    return;
  }
  if (M.boss) mood = 'boss';
  if (mood === 'menu') {
    if (s === 0 && bar % M.barsPerChord === 0) syn.pad(ch, t, spb * 16 * M.barsPerChord, 0.03);
    const pat = { 0: 12, 6: 19, 10: 16, 13: 24 };
    if (s in pat && (bar + s) % 3 !== 2) syn.pluck(ch[(s / 3 | 0) % ch.length] + 12 + (pat[s] > 16 ? 12 : 0), t, 0.04);
    return;
  }
  if (s === 0) syn.pad(ch, t, spb * 16, mood === 'boss' ? 0.022 : 0.018);
  // bas: ósemki na korzeniu, oktawa w górę na 6 i 14
  if (s % 2 === 0) syn.bass(root - 24 + (s === 6 || s === 14 ? 12 : 0), t, spb * 1.8, mood === 'boss' ? 0.085 : 0.075);
  const kicks = mood === 'boss' ? [0, 6, 8, 14] : [0, 8];
  if (kicks.includes(s)) syn.kick(t, 0.14);
  if (mood === 'boss' ? true : s % 4 === 2) syn.hat(t, mood === 'boss' ? 0.012 : 0.018);
  if (mood === 'boss' && s === 12) syn.tom(t, 0.07);
  const arp = mood === 'boss' ? [0, 3, 6, 10, 12] : [0, 3, 6, 8, 11, 14];
  if (arp.includes(s)) syn.pluck(ch[(s + bar) % ch.length] + 12, t, 0.035);
  if (intense && s % 2 === 1) syn.pluck(ch[(s >> 1) % ch.length] + 24, t, 0.018);
}

let musicOn = true, mood = null, moodGain = null, step = 0, nextT = 0, timer = null, intense = false;
export function setMusicEnabled(on) { musicOn = on; if (!on) stopMusic(); }
function stopMusic() {
  if (timer) { clearInterval(timer); timer = null; }
  if (moodGain && ctx) { const g = moodGain; g.gain.setTargetAtTime(0, ctx.currentTime, 0.3); setTimeout(() => g.disconnect(), 1500); }
  moodGain = null; mood = null;
}
// Wołane co klatkę: przełącza nastrój z płynnym przejściem.
export function setMusicMood(m, hot = false) {
  intense = hot;
  if (!ctx || !musicOn || ctx.state !== 'running') return;
  if (m === mood) return;
  stopMusic();
  mood = m; step = 0; nextT = ctx.currentTime + 0.15;
  moodGain = ctx.createGain(); moodGain.gain.setValueAtTime(0, ctx.currentTime); moodGain.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.2);
  moodGain.connect(musicBus);
  const syn = makeSynth(ctx, moodGain), myMood = m;
  timer = setInterval(() => {
    if (!ctx || mood !== myMood) return;
    const spb = 60 / MOODS[myMood].bpm / 4;
    if (nextT < ctx.currentTime - 1) nextT = ctx.currentTime + 0.05; // po wybudzeniu karty nie nadrabiamy nut
    while (nextT < ctx.currentTime + 0.25) { playStep(syn, myMood, step++, nextT, intense); nextT += spb; }
  }, 90);
}
function duckMusic(sec) {
  if (!ctx || !musicBus) return;
  const t = ctx.currentTime, base = vol.music * MUSIC_LEVEL;
  musicBus.gain.cancelScheduledValues(t); musicBus.gain.setValueAtTime(musicBus.gain.value, t);
  musicBus.gain.linearRampToValueAtTime(base * 0.35, t + 0.05); musicBus.gain.linearRampToValueAtTime(base, t + sec);
}
