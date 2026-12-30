// Alle Töne werden live erzeugt – keine Audiodateien.
let ac = null, master, sfxBus, musicBus, voiceBus, noiseBuf;
const S = { on: true, music: true, volume: 0.9 };

export const audio = {
  get ready() { return !!ac && ac.state === 'running'; },
  get ctx() { return ac; },
  unlock() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      try { ac = new AC(); } catch { return; }
      const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.connect(ac.destination);
      master = ac.createGain(); master.gain.value = S.on ? S.volume : 0; master.connect(comp);
      sfxBus = gain(0.8, master); musicBus = gain(S.music ? 0.22 : 0, master); voiceBus = gain(0.5, master);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state !== 'running') ac.resume().catch(() => {});
  },
  setOn(v) { S.on = v; if (ac) master.gain.setTargetAtTime(v ? S.volume : 0, ac.currentTime, 0.02); },
  setMusic(v) { S.music = v; if (ac) musicBus.gain.setTargetAtTime(v ? 0.22 : 0, ac.currentTime, 0.1); },
  suspend() { ac?.suspend().catch(() => {}); },
  resume() { ac?.resume().catch(() => {}); },
};
function gain(v, to) { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; }
function env(t, a, d, v, to = sfxBus) { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0002), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(to); return g; }
function tone(f, { t = 0, d = 0.15, a = 0.005, v = 0.3, type = 'sine', to = f, bus } = {}) {
  const s = ac.currentTime + t, o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, s);
  if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), s + a + d);
  o.connect(env(s, a, d, v, bus)); o.start(s); o.stop(s + a + d + 0.05);
}
function noise({ t = 0, d = 0.15, a = 0.003, v = 0.3, f = 1200, to = f, q = 1, type = 'bandpass', bus } = {}) {
  const s = ac.currentTime + t, n = ac.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
  const b = ac.createBiquadFilter(); b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, s); b.frequency.exponentialRampToValueAtTime(Math.max(30, to), s + a + d);
  n.connect(b); b.connect(env(s, a, d, v, bus)); n.start(s, Math.random() * 0.5); n.stop(s + a + d + 0.05);
}
const seq = (notes, step, o) => notes.forEach((n, i) => n && tone(n, { t: i * step, d: step * 1.4, ...o }));

const FX = {
  klick: () => tone(700, { d: 0.04, v: 0.2, type: 'square', to: 420 }),
  hover: () => tone(900, { d: 0.02, v: 0.05 }),
  nehmen: () => { tone(420, { d: 0.08, v: 0.25, type: 'triangle', to: 840 }); },
  werfen: () => noise({ d: 0.2, v: 0.25, f: 500, to: 1800, q: 1.5 }),
  dreh: () => noise({ d: 0.09, v: 0.12, f: 1500, to: 900 }),
  kombi: () => seq([523, 659, 784, 1047], 0.06, { type: 'triangle', v: 0.22 }),
  poof: () => { noise({ d: 0.35, v: 0.3, f: 900, to: 200, q: 0.7 }); tone(300, { d: 0.2, v: 0.12, to: 900 }); },
  falsch: () => { [311, 294, 277].forEach((f, i) => tone(f, { t: i * 0.19, d: 0.17, v: 0.16, type: 'sawtooth' })); tone(262, { t: 0.57, d: 0.55, v: 0.18, type: 'sawtooth', to: 233 }); },
  tuerzu: () => { for (let i = 0; i < 3; i++) { noise({ t: i * 0.09, d: 0.06, v: 0.4, f: 260, q: 2 }); tone(120, { t: i * 0.09, d: 0.07, v: 0.35, type: 'triangle' }); } },
  tuerauf: () => { tone(190, { d: 0.7, v: 0.1, type: 'sawtooth', to: 330 }); noise({ d: 0.5, v: 0.14, f: 700, to: 300 }); seq([523, 659, 784], 0.12, { type: 'triangle', v: 0.25 }); },
  fanfare: () => { seq([392, 392, 392, 523, 0, 659, 784], 0.13, { type: 'square', v: 0.13 }); [523, 659, 784, 1047].forEach(f => tone(f, { t: 0.95, d: 0.9, v: 0.12, type: 'sawtooth' })); },
  geheim: () => seq([587, 740, 880, 1109, 1175, 1480], 0.1, { type: 'triangle', v: 0.22 }),
  stempel: () => { tone(90, { d: 0.16, v: 0.7, to: 45 }); noise({ d: 0.09, v: 0.5, f: 700, q: 0.6 }); },
  metall: () => [820, 1310, 2170].forEach((f, i) => tone(f * (0.96 + Math.random() * 0.08), { d: 0.28 - i * 0.05, v: 0.12 })),
  holz: () => { tone(210 + Math.random() * 60, { d: 0.07, v: 0.35, type: 'triangle', to: 120 }); noise({ d: 0.04, v: 0.2, f: 900 }); },
  glas: () => [1800, 2600, 3400].forEach(f => tone(f * (0.95 + Math.random() * 0.1), { d: 0.16, v: 0.07 })),
  klirr: () => { for (let i = 0; i < 9; i++) tone(1500 + Math.random() * 3500, { t: Math.random() * 0.3, d: 0.12, v: 0.1 }); noise({ d: 0.25, v: 0.35, f: 4500, q: 0.7 }); },
  weich: () => noise({ d: 0.07, v: 0.22, f: 320, q: 0.8 }),
  papier: () => { noise({ d: 0.09, v: 0.18, f: 3200, q: 0.8 }); noise({ t: 0.09, d: 0.08, v: 0.12, f: 2400, q: 0.8 }); },
  quietsch: () => { tone(900, { d: 0.1, v: 0.2, type: 'square', to: 1500 }); tone(1400, { t: 0.12, d: 0.12, v: 0.16, type: 'square', to: 800 }); },
  schritt: () => { noise({ d: 0.045, v: 0.09, f: 240 + Math.random() * 120, q: 1 }); },
  mampf: () => { for (let i = 0; i < 4; i++) noise({ t: i * 0.15, d: 0.08, v: 0.3, f: 700 + Math.random() * 500, q: 1.4 }); },
  schluck: () => { for (let i = 0; i < 3; i++) tone(260, { t: i * 0.18, d: 0.1, v: 0.3, to: 480 }); },
  ruelps: () => { tone(95, { d: 0.6, v: 0.4, type: 'sawtooth', to: 62 }); },
  wasser: () => { noise({ d: 1.4, a: 0.15, v: 0.28, f: 2600, to: 1700, q: 0.6 }); },
  spuelung: () => { noise({ d: 2.0, a: 0.1, v: 0.4, f: 1600, to: 260, q: 0.8 }); for (let i = 0; i < 6; i++) tone(200 + Math.random() * 180, { t: 1.4 + i * 0.12, d: 0.08, v: 0.13, to: 420 }); },
  zisch: () => noise({ d: 0.9, a: 0.02, v: 0.28, f: 5200, to: 2600, q: 0.7 }),
  alarm: () => { for (let i = 0; i < 4; i++) { tone(880, { t: i * 0.36, d: 0.15, v: 0.14, type: 'square' }); tone(620, { t: i * 0.36 + 0.18, d: 0.15, v: 0.14, type: 'square' }); } },
  piep: () => tone(1250, { d: 0.07, v: 0.16, type: 'square' }),
  tick: () => tone(1000, { d: 0.03, v: 0.13, type: 'square' }),
  pling: () => { tone(1568, { d: 0.9, v: 0.3 }); tone(3136, { d: 0.5, v: 0.1 }); },
  strom: () => { noise({ d: 0.35, v: 0.3, f: 3000, to: 900, q: 2 }); tone(110, { d: 0.3, v: 0.2, type: 'sawtooth' }); },
  aus: () => tone(440, { d: 1.1, v: 0.25, type: 'sawtooth', to: 40 }),
  telefon: () => { for (let k = 0; k < 2; k++) for (let i = 0; i < 8; i++) tone(i % 2 ? 1300 : 1050, { t: k * 0.75 + i * 0.05, d: 0.04, v: 0.1, type: 'square' }); },
  freizeichen: () => tone(425, { d: 0.7, a: 0.01, v: 0.16 }),
  klopf: () => { for (let i = 0; i < 3; i++) { tone(150, { t: i * 0.17, d: 0.07, v: 0.5, to: 90 }); noise({ t: i * 0.17, d: 0.04, v: 0.25, f: 700 }); } },
  boing: () => { tone(160, { d: 0.35, v: 0.35, type: 'triangle', to: 520 }); tone(520, { t: 0.18, d: 0.3, v: 0.18, type: 'triangle', to: 180 }); },
  geist: () => { tone(300, { d: 1.2, a: 0.25, v: 0.2, to: 620 }); tone(304, { t: 0.5, d: 1.2, a: 0.2, v: 0.2, to: 210 }); },
  donner: () => { noise({ d: 1.6, v: 0.6, f: 140, to: 50, q: 0.5, type: 'lowpass' }); noise({ d: 0.2, v: 0.35, f: 1400 }); },
  orgel: () => { const n = [440, 392, 440, 0, 392, 349, 330, 294, 277, 294]; n.forEach((f, i) => f && [1, 2, 3.02].forEach(k => tone(f * k * (Math.random() < 0.25 ? 1.06 : 1), { t: i * 0.16, d: i === 2 || i === 9 ? 0.5 : 0.16, v: 0.07, type: 'square' }))); },
  mundharmonika: () => [[330, 392], [392, 494], [330, 392], [294, 370], [247, 330]].forEach((p, i) => p.forEach(f => tone(f, { t: i * 0.27, d: 0.3, a: 0.05, v: 0.1, type: 'sawtooth' }))),
  sonar: () => { tone(1100, { d: 1.6, v: 0.25, to: 1060 }); tone(1100, { t: 0.7, d: 1.2, v: 0.08, to: 1060 }); },
  schredder: () => { tone(85, { d: 0.9, v: 0.25, type: 'sawtooth' }); noise({ d: 0.9, v: 0.35, f: 1800, q: 0.6 }); },
  motor: () => { tone(70, { d: 1.1, a: 0.1, v: 0.3, type: 'sawtooth', to: 130 }); noise({ d: 1.1, a: 0.1, v: 0.18, f: 900 }); },
  applaus: () => { for (let i = 0; i < 40; i++) noise({ t: Math.random() * 1.6, d: 0.03, v: 0.22, f: 900 + Math.random() * 1600 }); },
  furz: () => { for (let i = 0; i < 9; i++) tone(88 - i * 3, { t: i * 0.045, d: 0.05, v: 0.35, type: 'sawtooth' }); },
  schieben: () => noise({ d: 1.1, a: 0.1, v: 0.35, f: 220, to: 160, q: 0.8 }),
  knister: () => { for (let i = 0; i < 6; i++) noise({ t: Math.random() * 0.4, d: 0.02, v: 0.2, f: 2500 }); },
  graben: () => { noise({ d: 0.18, v: 0.35, f: 1000, to: 400 }); noise({ t: 0.2, d: 0.15, v: 0.2, f: 500 }); },
  knack: () => { noise({ d: 0.05, v: 0.12, f: 1800, q: 1 }); noise({ t: 0.05, d: 0.12, v: 0.05, f: 2600, q: 0.6 }); },
};
let last = {};
export function sfx(name, minGap = 0.05) {
  if (!audio.ready || !S.on || !FX[name]) return;
  const n = ac.currentTime; if (n - (last[name] ?? -9) < minGap) return; last[name] = n; FX[name]();
}
export const SFX_NAMES = Object.keys(FX);

/* ---------- Lautsprecher-Gebrabbel des Spielleiters ---------- */
let babbleGain = null;
export function babble(text, dur) {
  stopBabble(); if (!audio.ready || !S.on) return;
  const out = babbleGain = gain(0.9, voiceBus); const hp = ac.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 1300; hp.Q.value = 0.55; hp.connect(out);
  const vow = { a: [800, 1250], e: [450, 2100], i: [300, 2400], o: [450, 850], u: [320, 750], ä: [650, 1800], ö: [420, 1550], ü: [300, 1850] };
  const syl = (text.toLowerCase().match(/[aeiouäöü]+|[.,!?…–]/g) ?? ['a']).slice(0, 90); const step = Math.min(0.17, (dur * 0.82) / syl.length); let t = ac.currentTime + 0.1;
  syl.forEach((s, i) => {
    if (/[.,!?…–]/.test(s)) { t += step * 0.7; return; }
    const [f1, f2] = vow[s[0]] ?? vow.a, up = syl[i + 1] === '?' ? 1.45 : 1; const o = ac.createOscillator(); o.type = 'sawtooth';
    const p = 118 * (1 + 0.16 * Math.sin(i * 1.7) + 0.05 * Math.random()) * up; o.frequency.setValueAtTime(p * 1.07, t); o.frequency.linearRampToValueAtTime(p * 0.94, t + step);
    const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.55, t + step * 0.25); g.gain.linearRampToValueAtTime(0, t + step * 0.92);
    for (const [f, v] of [[f1, 1], [f2, 0.5]]) { const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 7; const bg = ac.createGain(); bg.gain.value = v * 2.2; o.connect(b); b.connect(bg); bg.connect(g); }
    g.connect(hp); o.start(t); o.stop(t + step); t += step;
  });
}
export function stopBabble() { if (babbleGain) { const g = babbleGain; g.gain.setTargetAtTime(0, ac.currentTime, 0.015); setTimeout(() => g.disconnect(), 120); babbleGain = null; } }

/* ---------- Hintergrundmusik: schleichendes Pizzicato, je Raum anders ---------- */
const SC = { moll: [0, 2, 3, 5, 7, 8, 11], dur: [0, 2, 4, 5, 7, 9, 11], wueste: [0, 1, 4, 5, 7, 8, 11], all: [0, 2, 4, 7, 9] };
let mus = null, radio = false;
const hz = n => 440 * 2 ** ((n - 69) / 12);
export function music(m) { mus = m ? { root: 45, scale: 'moll', bpm: 104, wave: 'triangle', ...m, i: 0, t: 0, seed: (m.root ?? 45) * 31 } : null; }
export function setRadio(v) { radio = v; if (mus) { mus.i = 0; mus.t = 0; } }
export function musicTick() {
  if (!audio.ready || !S.on || !S.music || (!mus && !radio)) return;
  const m = mus ?? { i: 0, t: 0 }; const now = ac.currentTime; if (m.t < now - 0.2) m.t = now + 0.05;
  while (m.t < now + 0.25) {
    const t = m.t - now, i = m.i;
    if (radio) { // Schlager, garantiert gebührenfrei
      const ch = [[48, 52, 55], [53, 57, 60], [55, 59, 62], [48, 52, 55]][(i >> 3) % 4], b = i % 4;
      if (b === 0) tone(hz(ch[(i >> 2) % 2 ? 2 : 0] - 12), { t, d: 0.2, v: 0.6, type: 'triangle', bus: musicBus });
      if (b === 2) ch.forEach(n => tone(hz(n + 12), { t, d: 0.09, v: 0.2, type: 'sawtooth', bus: musicBus }));
      const mel = [76, 0, 76, 74, 72, 0, 74, 76, 77, 0, 77, 76, 74, 0, 72, 74, 79, 0, 79, 77, 76, 74, 71, 74, 72, 0, 76, 0, 72, 0, 0, 0][i % 32]; if (mel) tone(hz(mel), { t, d: 0.2, v: 0.35, type: 'square', bus: musicBus });
      if (b % 2 === 0) noise({ t, d: 0.03, v: 0.3, f: 7000, bus: musicBus }); m.t += 60 / 138 / 2;
    } else {
      const sc = SC[m.scale], bar = i >> 3, rand = k => { const x = Math.sin(m.seed + k * 12.9898) * 43758.5453; return x - Math.floor(x); };
      const deg = [0, 0, 3, 4][(bar >> 1) % 4], note = d => m.root + sc[((d % sc.length) + sc.length) % sc.length] + 12 * Math.floor(d / sc.length);
      if (i % 4 === 0) tone(hz(note(deg) - 12), { t, d: 0.28, v: 0.55, type: 'triangle', bus: musicBus });
      if (i % 4 === 2) tone(hz(note(deg + 4)), { t, d: 0.12, v: 0.26, type: m.wave, bus: musicBus });
      const k = (bar % 4) * 8 + (i % 8); if (rand(k) > 0.52) tone(hz(note(deg + Math.floor(rand(k + 50) * 6)) + 24), { t, d: 0.16, v: 0.24, type: m.wave, bus: musicBus });
      m.t += 60 / m.bpm / 2 * (i % 2 ? 0.84 : 1.16);
    }
    m.i++;
  }
}
