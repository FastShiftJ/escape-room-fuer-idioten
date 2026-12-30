// Oberfläche: HUD, Untertitel, Inventar, Menüs, Diplom
import { save } from './save.js';
import { HOST_NAME } from './host.js';
import { RANG } from './texte.js';
import { sfx } from './audio.js';

const I = {
  ton: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.500 8.500a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12"/>', stumm: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="m17 9.500 5 5m0-5-5 5"/>',
  pause: '<path d="M8 5v14M16 5v14"/>', hinweis: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900c.6.500 1 1.200 1 2.100h5c0-.9.400-1.600 1-2.100A6 6 0 0 0 12 3z"/>',
  schloss: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', box: '<path d="M4 9v6h4l5 4V5L8 9H4z"/>',
};
const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const zeit = s => s == null ? '–' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export class UI {
  constructor(root, game, defs) {
    this.g = game; this.defs = defs; root.innerHTML = `
    <div id="trage"></div><div id="weiss"></div>
    <div id="hud" hidden>
      <div id="info"><b id="rname"></b><span><i id="rzeit">0:00</i><i id="rfalsch">0 falsch</i></span></div>
      <div id="knoepfe"><button id="bhinweis" aria-label="Hinweis">${icon('hinweis')}<em id="hz">Hinweis</em></button><button id="bton" aria-label="Ton an oder aus"></button><button id="bpause" aria-label="Pause">${icon('pause')}</button></div>
      <div id="kreuz"></div><button id="prompt" tabindex="-1" hidden></button><div id="stick"><i></i></div>
      <div id="unten"><div id="akt"></div><div id="inv"></div></div>
      <div id="toast" role="status"></div>
      <div id="ansicht" hidden><h3></h3><p></p><small></small><div class="reihe"></div></div>
    </div>
    <div id="sub" hidden aria-live="polite"><b>${icon('box')}${HOST_NAME}</b><span></span></div>
    <div id="modal" hidden></div>`;
    const $ = this.$ = id => document.getElementById(id); this.modal = $('modal');
    $('bhinweis').onclick = () => { game.hinweis(); $('bhinweis').blur(); }; $('bton').onclick = () => { game.toggleTon(); $('bton').blur(); }; $('bpause').onclick = () => game.pause();
    $('prompt').onpointerdown = e => { e.preventDefault(); e.stopPropagation(); if (game.input.touch) game.use(null); };
    this.modal.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) { game.input.cb.gesture(); sfx('klick'); this.act(b.dataset.do, b.dataset.arg); } });
    this.modal.addEventListener('input', e => this.inp(e.target)); this.modal.addEventListener('change', e => this.inp(e.target));
    this.ton();
  }
  inp(t) { const s = save.set; if (t.name === 'name') s.name = t.value.slice(0, 28); else if (t.name === 'maus') s.maus = +t.value; else if (t.name === 'stimme') { s.stimme = t.value; this.g.host.hush(); } else if (t.name === 'quali') { s.quali = t.value; this.g.setQuality(); } else if (t.name === 'musik') { s.musik = t.checked; this.g.applySound(); } else if (t.name === 'ton') { s.ton = t.checked; this.g.applySound(); } save.write(); }
  ton() { this.$('bton').innerHTML = icon(save.set.ton ? 'ton' : 'stumm'); this.$('bton').setAttribute('aria-pressed', save.set.ton); }
  mode() { document.body.classList.toggle('touch', this.g.input.touch); this.inv(); this.ansicht(); this.lastP = null; }
  hud(on) { this.$('hud').hidden = !on; }
  sub(t) { const s = this.$('sub'); s.hidden = !t; if (t) s.lastElementChild.textContent = t; }
  room(r) { this.$('rname').textContent = `Raum ${r.def.nr} · ${r.def.title}`; this.$('rfalsch').textContent = '0 falsch'; this.$('hz').textContent = 'Hinweis'; this.$('trage').className = ''; this.$('toast').className = ''; }
  time(t) { const z = zeit(t); if (z !== this.lz) this.$('rzeit').textContent = this.lz = z; }
  falsch(n, neu, k, m) { const e = this.$('rfalsch'); e.textContent = n + ' falsch'; e.classList.remove('huepf'); void e.offsetWidth; e.classList.add('huepf'); if (neu) this.toast(`<b>Falscher Weg ${k} von ${m}</b>${esc(neu)}`); }
  toast(html, dur = 3200) { const t = this.$('toast'); t.innerHTML = html; t.className = 'an'; clearTimeout(this.tt); this.tt = setTimeout(() => { t.className = ''; }, dur); }
  prompt(ent, held) {
    const p = this.$('prompt'), touch = this.g.input.touch; const key = ent ? ent.name + '|' + (ent.kind === 'item' ? '' : held?.name ?? ent.verb) + touch : ''; if (key === this.lastP) return; this.lastP = key; p.hidden = !ent; this.$('kreuz').classList.toggle('an', !!ent); if (!ent) return;
    const v = ent.kind === 'item' ? 'Aufheben' : held ? `Mit „${held.name}“` : ent.verb; p.innerHTML = `${touch ? '' : '<kbd>E</kbd>'}<span><b>${esc(ent.name)}</b>${esc(v)}</span>`;
  }
  inv() {
    const g = this.g, box = this.$('inv'), akt = this.$('akt'); if (!box) return; const L = g.inv;
    box.innerHTML = Array.from({ length: 6 }, (_, i) => { const it = L[i]; return `<button data-i="${i}" class="${it ? 'voll' : ''} ${it && it === g.held ? 'wahl' : ''} ${g.kombi && it && it !== g.kombi ? 'blink' : ''}" ${it ? `aria-label="${esc(it.name)}"` : 'disabled aria-label="Leer"'}>${it ? (it.icon ? `<img src="${it.icon}" alt="">` : `<span>${esc(it.name.slice(0, 2))}</span>`) : ''}<small>${i + 1}</small></button>`; }).join('');
    box.querySelectorAll('button').forEach(b => { b.onclick = () => { g.slot(+b.dataset.i); b.blur(); }; }); box.hidden = !L.length; document.body.classList.toggle('hat', !!L.length);
    const h = g.held, t = g.input?.touch; akt.hidden = !h; if (!h) { akt.innerHTML = ''; return; }
    if (g.kombi) { akt.innerHTML = `<p>Womit kombinieren? Zweiten Gegenstand wählen.</p>`; return; }
    const B = [['selbst', 'F', h.def.self?.label ?? 'Anwenden'], ['ansehen', 'R', 'Drehen'], ['kombi', 'C', 'Kombinieren'], ['werfen', 'G', 'Werfen']].filter(b => b[0] !== 'kombi' || L.length > 1);
    akt.innerHTML = `<p>${esc(h.name)}</p>` + B.map(b => `<button data-a="${b[0]}">${t ? '' : `<kbd>${b[1]}</kbd>`}${esc(b[2])}</button>`).join(''); akt.querySelectorAll('button').forEach(b => { b.onclick = () => { g.aktion(b.dataset.a); b.blur(); }; });
  }
  ansicht(it = this.g.inspect ? this.g.held : null) {
    const a = this.$('ansicht'); a.hidden = !it; document.body.classList.toggle('dreht', !!it); if (!it) return; a.children[0].textContent = it.name; a.children[1].textContent = it.def.desc ?? ''; a.children[2].textContent = this.g.input.touch ? 'Wischen zum Drehen' : 'Maus bewegen zum Drehen – R zum Beenden';
    a.children[3].innerHTML = `<button data-a="selbst">${esc(it.def.self?.label ?? 'Anwenden')}</button><button data-a="ansehen" class="haupt">Fertig</button>`; a.querySelectorAll('button').forEach(b => { b.onclick = () => this.g.aktion(b.dataset.a); });
  }
  trage(cls) { this.$('trage').className = cls ?? ''; }
  weiss(on) { this.$('weiss').classList.toggle('an', on); }
  /* ---- Fenster ---- */
  show(html, cls = '') { const m = this.modal; m.className = cls; m.innerHTML = `<div class="karte">${html}</div>`; m.hidden = false; m.scrollTop = 0; this.g.input?.unlock(); m.querySelector('[data-fokus]')?.focus({ preventScroll: true }); }
  hide() { this.modal.hidden = true; this.modal.innerHTML = ''; this.keys = null; }
  titel() {
    const n = this.defs.filter(d => save.room(d.id).done).length, next = this.g.nextRoom(), neu = !n;
    this.show(`<h1><span>Escape Room</span><span>für Idioten</span></h1><p class="lead">12 Räume. 12 schwere Rätsel. 12 Lösungen, für die du dich schämen wirst.</p>
      <div class="menue"><button class="gross" data-do="start" data-fokus><b>${neu ? 'Drücken' : 'Weiter'}</b><small>${neu ? '(nicht ziehen)' : `Raum ${next.nr}: ${next.title}`}</small></button>
      <div class="reihe"><button data-do="raeume">Raumauswahl</button><button data-do="hilfe">Steuerung</button><button data-do="einst">Einstellungen</button></div></div>
      ${n ? `<p class="stand">${n} von 12 Diplomen · ${this.defs.filter(d => save.room(d.id).secret).length} von 12 geheimen Enden</p>` : ''}`, 'titel'); this.zur = 'titel';
  }
  raeume() {
    this.show(`<header><h2>Raumauswahl</h2><button data-do="zurueck">Zurück</button></header><div class="tueren">${this.defs.map(d => { const s = save.room(d.id), auf = this.g.unlocked(d); return `<button class="tuer ${s.done ? 'fertig' : ''}" style="--c:${d.farbe}" data-do="raum" data-arg="${d.id}" ${auf ? '' : 'disabled'}><b>${d.nr}</b><span>${auf ? esc(d.title) : 'Verschlossen'}</span><small>${s.done ? `Beste Zeit ${zeit(s.best)}<br>${s.wege.length} von ${Object.keys(d.wrong).length} falschen Wegen` : auf ? 'Noch kein Diplom' : 'Erst den Raum davor schaffen'}</small>${s.done ? `<i class="stern ${s.secret ? 'an' : ''}">${s.secret ? 'Geheimes Ende gefunden' : 'Geheimes Ende fehlt'}</i>` : ''}${auf ? '' : `<u>${icon('schloss')}</u>`}</button>`; }).join('')}</div>${this.defs.every(d => save.room(d.id).done) ? '<button class="gross" data-do="gross"><b>Großes Diplom ansehen</b></button>' : ''}`, 'breit');
  }
  hilfe() {
    const z = (a, b) => `<tr><td>${a}</td><td>${b}</td></tr>`, k = s => s.split(' ').map(x => `<kbd>${x}</kbd>`).join('');
    this.show(`<header><h2>Steuerung</h2><button data-do="zurueck">Zurück</button></header><div class="zwei"><section><h3>Computer</h3><table>${z(k('W A S D'), 'Gehen')}${z('Maus', 'Umsehen')}${z(k('E') + ' oder Linksklick', 'Benutzen, Aufheben')}${z(k('1') + '–' + k('6') + ' oder Mausrad', 'Gegenstand wählen')}${z(k('F'), 'Gegenstand selbst anwenden')}${z(k('R'), 'Ansehen und drehen')}${z(k('C'), 'Kombinieren')}${z(k('G') + ' oder Rechtsklick', 'Werfen')}${z(k('H'), 'Hinweis')}${z(k('M'), 'Ton an/aus')}${z(k('Esc'), 'Pause')}</table></section><section><h3>iPad und Handy</h3><table>${z('Linke Seite ziehen', 'Gehen')}${z('Rechte Seite wischen', 'Umsehen')}${z('Antippen', 'Benutzen, Aufheben')}${z('Inventar antippen', 'Gegenstand wählen, dann Ziel antippen')}${z('Knöpfe daneben', 'Anwenden, Drehen, Kombinieren, Werfen')}</table><p>Am schönsten im Querformat.</p></section></div>`, 'breit');
  }
  einst() {
    const s = save.set, o = (v, t, c) => `<option value="${v}" ${v === c ? 'selected' : ''}>${t}</option>`;
    this.show(`<header><h2>Einstellungen</h2><button data-do="zurueck">Zurück</button></header><div class="form"><label>Name auf dem Diplom<input name="name" id="f-name" maxlength="28" placeholder="Unbekannter Idiot" value="${esc(s.name ?? '')}"></label><label class="an-aus">Ton<input type="checkbox" name="ton" id="f-ton" ${s.ton ? 'checked' : ''}></label><label class="an-aus">Musik<input type="checkbox" name="musik" id="f-musik" ${s.musik ? 'checked' : ''}></label><label>Stimme des Spielleiters<select name="stimme" id="f-stimme">${o('sprache', 'Vorlesen (Stimme des Geräts)', s.stimme)}${o('gebrabbel', 'Lautsprecher-Gebrabbel', s.stimme)}${o('aus', 'Nur Untertitel', s.stimme)}</select></label><label>Umsehen: Tempo<input type="range" name="maus" id="f-maus" min="0.3" max="2.5" step="0.1" value="${s.maus}"></label><label>Grafik<select name="quali" id="f-quali">${o('auto', 'Automatisch', s.quali)}${o('4', 'Hoch', s.quali)}${o('2', 'Mittel', s.quali)}${o('0', 'Niedrig', s.quali)}</select></label><button data-do="loeschen">Spielstand löschen</button></div>`);
  }
  pauseMenu() { this.zur = 'pause'; const d = this.g.room.def; this.show(`<h2>Pause</h2><p>Raum ${d.nr}: ${esc(d.title)}. Der Spielleiter wartet. Ungeduldig.</p><div class="menue"><button class="gross" data-do="weiter" data-fokus><b>Weiter</b></button><button data-do="neu">Raum neu starten</button><button data-do="raeume">Raumauswahl</button><button data-do="hilfe">Steuerung</button><button data-do="einst">Einstellungen</button><button data-do="titel">Zum Titelbild</button></div>`); }
  choice(title, opts, cb) { this.cb = cb; this.keys = c => { const n = c.match(/^(?:Digit|Numpad)(\d)$/); if (n && opts[+n[1] - 1]) { this.act('wahl', +n[1] - 1); return true; } if (c === 'Escape') { this.act('wahl', -1); return true; } return false; }; this.show(`<h2>${esc(title)}</h2><div class="menue">${opts.map((o, i) => `<button data-do="wahl" data-arg="${i}">${this.g.input.touch ? '' : `<kbd>${i + 1}</kbd>`}${esc(o[0])}</button>`).join('')}<button class="leise" data-do="wahl" data-arg="-1">Lieber nicht</button></div>`, 'wahl'); }
  keypad(title, n, cb) {
    this.cb = cb; this.code = ''; const draw = () => { this.modal.querySelector('output').textContent = this.code.padEnd(n, '–'); }; this.padPress = k => { if (k === 'C') this.code = ''; else if (this.code.length < n) this.code += k; sfx('piep'); draw(); if (this.code.length === n) { const c = this.code; this.padPress = null; setTimeout(() => this.g.closeModal(() => cb(c)), 220); } };
    this.keys = c => { const m = c.match(/^(?:Digit|Numpad)(\d)$/); if (m) { this.padPress?.(m[1]); return true; } if (c === 'Backspace') { this.padPress?.('C'); return true; } if (c === 'Escape') { this.act('padzu'); return true; } return false; };
    this.show(`<h2>${esc(title)}</h2><output></output><div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 'C', 0].map(k => `<button data-do="pad" data-arg="${k}">${k}</button>`).join('')}<button class="leise" data-do="padzu">Weg</button></div>`, 'keypad'); draw();
  }
  diplom(r, kind, neuSecret) {
    this.zur = 'diplom'; const d = r.def, e = d.endings[kind], next = this.defs[d.nr], alle = Object.keys(d.wrong).length, s = save.room(d.id);
    this.show(`<div class="urkunde ${kind}"><p class="amt">Institut für angewandte Selbstüberschätzung</p><h2>Idioten-Diplom</h2><p class="fuer">Verliehen an</p><input name="name" id="d-name" maxlength="28" aria-label="Name auf dem Diplom" placeholder="Unbekannter Idiot" value="${esc(save.set.name ?? '')}"><p class="rang">${RANG(r.falsch)}</p><p class="grund">für den Raum <b>${esc(d.title)}</b><br>${esc(e.text)}</p>
      <dl><div><dt>Zeit</dt><dd>${zeit(r.time)}</dd></div><div><dt>Falsche Versuche</dt><dd>${r.falsch}</dd></div><div><dt>Hinweise</dt><dd>${r.hint}</dd></div><div><dt>Falsche Wege entdeckt</dt><dd>${s.wege.length}/${alle}</dd></div></dl>
      <div class="fuss"><span class="unter">Überlegen<small>Prof. Dr. Überlegen, Spielleitung</small></span><span class="siegel">${kind === 'secret' ? 'Geheimes<br>Ende' : 'Amtlich<br>doof'}</span></div></div>
      <p class="mehr">${kind === 'secret' ? (s.main ? 'Beide Enden gefunden. Das ist fast schon verdächtig.' : 'Das normale Ende hast du übrigens übersehen.') : s.secret ? 'Beide Enden gefunden. Das ist fast schon verdächtig.' : 'Dieser Raum hat noch ein geheimes zweites Ende. Du hast es nicht bemerkt.'}</p>
      <div class="reihe">${next ? `<button class="gross" data-do="raum" data-arg="${next.id}" data-fokus><b>Nächster Raum</b><small>${esc(next.title)}</small></button>` : `<button class="gross" data-do="gross" data-fokus><b>Großes Diplom</b><small>Die ganze Schande auf einen Blick</small></button>`}<button data-do="neu">Nochmal</button><button data-do="raeume">Raumauswahl</button></div>`, 'ende');
  }
  gross() {
    const S = this.defs.map(d => [d, save.room(d.id)]), sum = f => S.reduce((a, x) => a + f(x), 0);
    this.show(`<div class="urkunde grosses"><p class="amt">Institut für angewandte Selbstüberschätzung</p><h2>Großes Idioten-Diplom</h2><p class="fuer">mit Eichenlaub und Bedienungsanleitung für</p><input name="name" id="g-name" maxlength="28" aria-label="Name auf dem Diplom" placeholder="Unbekannter Idiot" value="${esc(save.set.name ?? '')}"><p class="grund">hat zwölf Räume verlassen, obwohl die Türen fast alle offen waren – und dabei den Spielleiter befreit, der noch viel dümmer war.</p>
      <dl><div><dt>Beste Zeiten zusammen</dt><dd>${zeit(sum(x => x[1].best ?? 0))}</dd></div><div><dt>Falsche Versuche insgesamt</dt><dd>${sum(x => x[1].summe ?? 0)}</dd></div><div><dt>Falsche Wege</dt><dd>${sum(x => x[1].wege.length)}/${sum(x => Object.keys(x[0].wrong).length)}</dd></div><div><dt>Geheime Enden</dt><dd>${sum(x => x[1].secret ? 1 : 0)}/12</dd></div></dl><div class="fuss"><span class="unter">Überlegen<small>Prof. Dr. Überlegen, jetzt auf freiem Fuß</small></span><span class="siegel">Amtlich<br>frei</span></div></div><div class="reihe"><button class="gross" data-do="raeume" data-fokus><b>Fehlende Enden suchen</b></button><button data-do="titel">Zum Titelbild</button></div>`, 'ende');
  }
  frage(title, text, ja, fn) { this.fr = fn; this.show(`<h2>${title}</h2><p>${text}</p><div class="reihe"><button class="gross" data-do="ja"><b>${ja}</b></button><button data-do="zurueck">Abbrechen</button></div>`); }
  act(a, arg) {
    const g = this.g;
    if (a === 'start') g.load(g.nextRoom()); else if (a === 'raum') g.load(this.defs.find(d => d.id === arg)); else if (a === 'neu') g.load(g.room.def); else if (a === 'weiter') g.resume(); else if (a === 'titel') g.titel(); else if (['raeume', 'hilfe', 'einst', 'gross'].includes(a)) this[a]();
    else if (a === 'zurueck') { if (this.zur === 'pause') this.pauseMenu(); else if (this.zur === 'diplom' && g.last) this.diplom(...g.last); else g.titel(true); }
    else if (a === 'wahl') { const cb = this.cb; g.closeModal(() => cb(+arg)); } else if (a === 'pad') this.padPress?.(arg); else if (a === 'padzu') g.closeModal(() => {});
    else if (a === 'loeschen') this.frage('Spielstand löschen?', 'Alle Diplome, Zeiten und geheimen Enden sind dann weg. Das ist endgültig.', 'Löschen', () => { save.reset(); g.titel(); }); else if (a === 'ja') this.fr();
  }
}
