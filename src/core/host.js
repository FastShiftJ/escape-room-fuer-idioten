// Der Spielleiter: Warteschlange für Sprüche, Untertitel, Sprachausgabe oder Gebrabbel
import { audio, babble, stopBabble, sfx } from './audio.js';
import { save } from './save.js';

export const HOST_NAME = 'Prof. Dr. Überlegen';
let voice = null, voiceTried = false;
function findVoice() {
  if (!('speechSynthesis' in window)) return;
  const vs = speechSynthesis.getVoices().filter(v => /^de/i.test(v.lang)); voiceTried = vs.length > 0 || voiceTried;
  const good = /markus|conrad|killian|stefan|martin|yannick|viktor|google deutsch|male/i;
  voice = vs.find(v => good.test(v.name) && !/female/i.test(v.name)) ?? vs.find(v => v.localService) ?? vs[0] ?? null;
}
if ('speechSynthesis' in window) { findVoice(); speechSynthesis.addEventListener?.('voiceschanged', findVoice); }

export class Host {
  constructor(onSub) { this.onSub = onSub; this.q = []; this.cur = null; this.silent = false; this.idle = 0; }
  get talking() { return !!this.cur && this.cur.t < this.cur.dur; }
  // prio 2: unterbricht · 1: ersetzt Wartendes · 0: nur wenn sonst Ruhe ist
  say(text, prio = 1) {
    if (!text) return;
    if (prio === 0 && (this.cur || this.q.length)) return;
    const lines = Array.isArray(text) ? text : [text];
    if (prio === 2) { this.q = []; this.cur = null; this.hush(); }
    else if (prio === 1) { this.q = []; if (this.cur && this.cur.t > 0.9) { this.cur = null; this.hush(); } else if (this.cur) this.cur.dur = Math.min(this.cur.dur, 1.4); }
    this.q.push(...lines); this.idle = 0;
  }
  hush() { stopBabble(); if ('speechSynthesis' in window) { this.utt = null; try { speechSynthesis.cancel(); } catch { /* */ } } }
  clear() { this.q = []; this.cur = null; this.hush(); this.onSub(null); }
  start(text) {
    const dur = 1.3 + text.length * 0.058; this.cur = { text, dur, t: 0 }; this.onSub(text); sfx('knack');
    const mode = save.set.stimme;
    if (this.silent || !save.set.ton || mode === 'aus') return;
    if (mode === 'sprache' && !voice) findVoice();
    if (mode === 'sprache' && voice) {
      const u = new SpeechSynthesisUtterance(text.replace(/…/g, '...').replace(/[»«„“]/g, '')); u.voice = voice; u.lang = voice.lang; u.rate = 1.06; u.pitch = 0.82; u.volume = 1;
      const cur = this.cur; cur.dur = dur * 1.7; this.utt = u; // Referenz halten, sonst bricht Chrome ab
      u.onend = () => { if (this.cur === cur) cur.dur = cur.t + 0.45; };
      u.onerror = () => { if (this.cur === cur) cur.dur = Math.max(cur.t + 0.4, dur); };
      try { speechSynthesis.speak(u); } catch { cur.dur = dur; babble(text, dur); }
    } else if (audio.ready) babble(text, dur);
  }
  tick(dt) {
    if (this.cur) { this.cur.t += dt; if (this.cur.t >= this.cur.dur) { this.cur = null; if (!this.q.length) this.onSub(null); } }
    if (!this.cur && this.q.length) this.start(this.q.shift());
    if (!this.cur) this.idle += dt;
  }
}
