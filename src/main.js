import * as THREE from 'three';
import './style.css';
import { MAT, LINE, LINE_HOT, LINE_VIEW, FONT, BODY } from './core/build.js';
import { audio, sfx, music, musicTick } from './core/audio.js';
import { save } from './core/save.js';
import { Host } from './core/host.js';
import { Input } from './core/input.js';
import { UI } from './core/ui.js';
import { Room } from './core/room.js';
import { TYPISCH } from './core/texte.js';
import { ROOMS } from './rooms/index.js';

const pick = a => a[Math.floor(Math.random() * a.length)];
const VIEW = { toon: MAT.toon.clone(), glow: MAT.glow.clone(), glass: MAT.glass.clone() };
const LEVELS = [{ dpr: 0.7, sh: 0, line: false }, { dpr: 0.95, sh: 512, line: false }, { dpr: 1.25, sh: 1024, line: true }, { dpr: 1.6, sh: 1024, line: true }, { dpr: 2, sh: 2048, line: true }];
const TEST = new URLSearchParams(location.search).has('test');

class Game {
  constructor() {
    const cv = document.getElementById('welt');
    this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); this.r.autoClear = false; this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.shadowMap.autoUpdate = false; this.r.toneMapping = THREE.NoToneMapping;
    this.cam = new THREE.PerspectiveCamera(70, 1, 0.05, 60); this.cam.rotation.order = 'YXZ';
    this.vs = new THREE.Scene(); this.vc = new THREE.PerspectiveCamera(45, 1, 0.05, 10); this.vs.add(new THREE.HemisphereLight(0xfff4e0, 0x8a7a9a, 1.7)); const dl = new THREE.DirectionalLight(0xffffff, 2); dl.position.set(-1, 2, 2); this.vs.add(dl); this.hand = new THREE.Group(); this.vs.add(this.hand);
    this.ray = new THREE.Raycaster(); this.pl = { x: 0, z: 0, yaw: 0, pitch: 0 }; this.bob = 0; this.inv = []; this.held = null; this.kombi = null; this.inspect = false; this.spin = new THREE.Quaternion(); this.state = 'titel'; this.level = 2; this.ft = { n: 0, t: 0, good: 0 }; this.useT = 0; this.focusT = 0;
    this.host = new Host(t => this.ui?.sub(t)); this.host.silent = TEST;
    this.input = new Input(cv, { firstElementChild: null }, { key: (c, e) => this.key(c, e), look: (x, y) => this.look(x, y), use: p => this.use(p), throw: () => this.aktion('werfen'), wheel: d => this.wheel(d), gesture: () => audio.unlock(), unlocked: () => { if (this.state === 'spiel') this.pause(); }, mode: () => this.ui.mode(), spinning: () => this.inspect });
    this.ui = new UI(document.getElementById('app'), this, ROOMS); this.input.stick = document.getElementById('stick'); this.input.knob = this.input.stick.firstElementChild;
    this.ui.mode(); this.applySound(); this.setQuality(); addEventListener('resize', () => this.resize());
    for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, () => audio.unlock(), { passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.state === 'spiel') this.pause(); this.host.hush(); audio.suspend(); } else { audio.resume(); this.lastT = 0; } });
    this.r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; }); this.r.domElement.addEventListener('webglcontextrestored', () => { this.lost = false; if (this.room) this.load(this.room.def); });
    setInterval(() => musicTick(), 90);
  }
  get paused() { return this.state === 'pause' || this.state === 'titel'; }
  /* ---- Ablauf ---- */
  unlocked(d) { return d.nr === 1 || save.room(d.id).done || save.room(ROOMS[d.nr - 2].id).done; }
  nextRoom() { return ROOMS.find(d => !save.room(d.id).done) ?? ROOMS[0]; }
  titel(keep) { this.state = 'titel'; if (!keep || !this.room) this.build(this.nextRoom()); this.host.clear(); music({ root: 45, scale: 'dur', bpm: 112 }); this.ui.hud(false); this.ui.trage(); this.ui.weiss(false); this.input.setEnabled(false); this.ui.titel(); }
  build(def) {
    this.setInspect(false); this.kombi = null; for (const it of this.inv) this.hand.remove(it.mesh); this.inv = []; this.held = null; this.focus = null; this.hot(null);
    const old = this.room; this.room = new Room(this, def); if (old) old.dispose(); const s = def.spawn; Object.assign(this.pl, { x: s.x, z: s.z, yaw: s.yaw ?? 0, pitch: 0 }); this.eyeY = 1.6; this.applyLevel(); this.r.shadowMap.needsUpdate = true; this.ui.inv(); this.ui.prompt(null);
  }
  load(def) {
    this.host.clear(); this.build(def); this.last = null; this.state = 'spiel'; this.ui.hide(); this.ui.hud(true); this.ui.room(this.room); this.ui.weiss(false); this.input.setEnabled(true); this.input.lock(); music(def.musik ?? {}); this.host.say(def.intro, 2); this.idleN = 0; this.useT = 0; this.input.keys.clear();
    if (!TEST) this.r.compile(this.room.scene, this.cam);
  }
  pause() { if (this.state !== 'spiel') return; this.setInspect(false); this.state = 'pause'; this.input.setEnabled(false); this.host.hush(); this.ui.pauseMenu(); }
  resume() { this.state = 'spiel'; this.ui.hide(); this.input.setEnabled(true); this.input.lock(); this.lastT = 0; }
  choice(title, opts) { this.modal(); this.ui.choice(title, opts, i => { if (i >= 0) opts[i][1](); }); }
  keypad(title, n, cb) { this.modal(); this.ui.keypad(title, n, cb); }
  modal() { this.state = 'modal'; this.input.setEnabled(false); this.input.keys.clear(); this.setInspect(false); }
  closeModal(fn) { if (this.state !== 'modal') return; this.resume(); fn(); }
  finish(kind) {
    const r = this.room, d = r.def, s = save.room(d.id); this.state = 'ende'; this.input.setEnabled(false); this.setInspect(false);
    save.put(d.id, { done: true, main: s.main || kind === 'main', secret: s.secret || kind === 'secret', best: s.best == null ? r.time : Math.min(s.best, r.time), wege: [...new Set([...s.wege, ...r.wege])], summe: (s.summe ?? 0) + r.falsch, falsch: r.falsch });
    sfx(kind === 'secret' ? 'geheim' : 'fanfare'); this.ui.weiss(true); this.last = [r, kind]; this.host.say(d.endings[kind].spruch, 2); this.endT = 1.5;
  }
  hinweis() {
    const r = this.room; if (this.state !== 'spiel' || r.done) return; const n = Math.min(r.hint, 2); r.hint = Math.min(3, r.hint + 1); this.host.say(r.def.hints[n], 2); sfx(n === 2 ? 'pling' : 'piep'); document.getElementById('hz').textContent = `Hinweis ${n + 1}/3`;
  }
  toggleTon() { save.set.ton = !save.set.ton; save.write(); this.applySound(); if (!save.set.ton) this.host.hush(); }
  applySound() { audio.setOn(save.set.ton); audio.setMusic(save.set.musik); this.ui.ton(); }
  /* ---- Eingaben ---- */
  key(c) {
    if (this.ui.keys?.(c)) return true; if (c === 'KeyM') { this.toggleTon(); return true; }
    if (this.state === 'pause' && (c === 'Escape' || c === 'KeyP')) { this.resume(); return true; } if (this.state !== 'spiel') return false;
    const K = { KeyE: () => this.inspect ? this.aktion('ansehen') : this.use(null), Enter: () => this.use(null), KeyF: () => this.aktion('selbst'), KeyR: () => this.aktion('ansehen'), KeyC: () => this.aktion('kombi'), KeyG: () => this.aktion('werfen'), KeyH: () => this.hinweis(), KeyP: () => this.pause(), Escape: () => this.inspect ? this.aktion('ansehen') : this.kombi ? this.setKombi(null) : this.pause(), Tab: () => this.wheel(1), Space: () => this.host.say(pick(TYPISCH.springen), 0) };
    const m = c.match(/^Digit([1-6])$/); if (m) { this.slot(+m[1] - 1); return true; } if (K[c]) { K[c](); return true; } return false;
  }
  look(dx, dy) {
    if (this.inspect) { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(dy * 2.2, dx * 2.2, 0)); this.spin.premultiply(q); return; }
    const p = this.pl; p.yaw -= dx; p.pitch = THREE.MathUtils.clamp(p.pitch - dy, -1.45, 1.45);
  }
  wheel(d) { if (this.state !== 'spiel' || !this.inv.length) return; const i = this.held ? this.inv.indexOf(this.held) : -1, n = this.inv.length + 1; const k = (i + 1 + d + n) % n; this.select(k === 0 ? null : this.inv[k - 1]); }
  slot(i) { const it = this.inv[i]; if (!it || this.state !== 'spiel') return; if (this.kombi) { if (it === this.kombi) this.setKombi(null); else this.combine(this.kombi, it); return; } this.select(it === this.held ? null : it); }
  setKombi(it) { this.kombi = it; this.ui.inv(); }
  setInspect(v) { this.inspect = v; if (v) { this.spin.setFromEuler(new THREE.Euler(0.5, -0.6, 0)); sfx('dreh'); } this.ui?.ansicht(); }
  select(it) { this.held = it; this.kombi = null; if (this.inspect) this.setInspect(false); for (const x of this.inv) x.mesh.visible = x === it; this.swing = 1; sfx('dreh'); this.ui.inv(); }
  aktion(a) {
    const it = this.held, r = this.room; if (this.state !== 'spiel' || r.done) return; if (!it) return;
    if (a === 'ansehen') this.setInspect(!this.inspect);
    else if (a === 'werfen') this.throwItem(it);
    else if (a === 'selbst') { this.setInspect(false); this.swing = 1; if (it.def.self) it.def.self.fn(r, it); else r.say(pick(TYPISCH.selbst), 1); }
    else if (a === 'kombi') { const o = this.inv.filter(x => x !== it); if (!o.length) { r.say('Kombinieren braucht zwei Dinge. Du hast eins. Zähl ruhig nach.'); return; } if (o.length === 1) this.combine(it, o[0]); else this.setKombi(this.kombi ? null : it); }
  }
  combine(a, b) {
    this.setKombi(null); const r = this.room, rec = r.recipes.find(x => (x.a === a.type && x.b === b.type) || (x.a === b.type && x.b === a.type)); if (!rec) { r.say(pick(TYPISCH.kombi)); sfx('weich'); return; }
    sfx('kombi'); if (typeof rec.out === 'string') { r.consume(a); r.consume(b); r.give(rec.out); r.defs[rec.out].neu && r.say(r.defs[rec.out].neu); } else rec.out(r, a, b);
  }
  takeItem(it, quiet) {
    if (this.inv.length >= 6) { const alt = this.held ?? this.inv[0]; this.throwItem(alt, 1.2); this.host.say(TYPISCH.voll, 0); }
    const r = this.room; r.ph.removeItem(it); it.state = 'inv'; it.moved = true; this.view(it, true); this.inv.push(it); if (!quiet) sfx('nehmen'); if (it.icon === undefined) it.icon = this.icon(it); this.select(it); it.def.onTake?.(r, it); if (!quiet && it.def.nimm && !it.said) { it.said = 1; this.host.say(it.def.nimm); }
  }
  view(it, on) { it.mesh.traverse(o => { if (!o.isMesh) return; if (o.userData.line) o.material = on ? LINE_VIEW : LINE; else for (const k in MAT) if (o.material === (on ? MAT : VIEW)[k]) o.material = (on ? VIEW : MAT)[k]; }); if (on) { this.hand.add(it.mesh); it.mesh.position.set(0, 0, 0); it.mesh.quaternion.identity(); it.mesh.visible = false; } else { it.mesh.visible = true; it.mesh.scale.setScalar(1); } }
  removeFromInv(it) { const i = this.inv.indexOf(it); if (i < 0) return; this.inv.splice(i, 1); this.view(it, false); this.hand.remove(it.mesh); if (this.held === it) { this.held = null; if (this.inspect) this.setInspect(false); } this.kombi = null; this.ui.inv(); }
  throwItem(it, power = 6.4) {
    const r = this.room; this.removeFromInv(it); this.cam.updateMatrixWorld(); const f = new THREE.Vector3(); this.cam.getWorldDirection(f); const p = this.cam.position.clone().addScaledVector(f, 0.42); p.y -= 0.12;
    const m = 0.12; p.x = THREE.MathUtils.clamp(p.x, -r.w / 2 + m, r.w / 2 - m); p.z = THREE.MathUtils.clamp(p.z, -r.d / 2 + m, r.d / 2 - m); p.y = THREE.MathUtils.clamp(p.y, 0.1, r.h - 0.15);
    it.state = 'welt'; it.away = 0; it.thrown = r.t; r.place(it, p, new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 3, Math.random() * 3, 0)), f.multiplyScalar(power).add(new THREE.Vector3(0, power > 3 ? 1.1 : 0, 0))); if (power > 3) { sfx('werfen'); if (Math.random() < 0.18) this.host.say(pick(TYPISCH.wurf), 0); }
  }
  /* ---- Zielen ---- */
  aim(ndc, tol) {
    const r = this.room; this.cam.updateMatrixWorld(); this.ray.setFromCamera(ndc ?? { x: 0, y: 0 }, this.cam); this.ray.far = 9; const L = []; for (const t of r.things) if (t.on && t.group.visible) L.push(t.group); for (const i of r.items) if (i.state === 'welt' && i.on) L.push(i.mesh);
    const wall = this.ray.intersectObjects([r.staticMesh, ...r.hull], true)[0]?.distance ?? 9; let ent = null, dist = wall;
    for (const hit of this.ray.intersectObjects(L, true)) { if (hit.distance > wall + 0.02) break; let o = hit.object; while (o && !o.userData.ent) o = o.parent; const e = o?.userData.ent; if (!e || e === ent || (ent && hit.distance > e.reach)) continue; ent = e; dist = hit.distance; if (!e.durch) break; } // durch Gitter kann man hindurchgreifen
    if (!ent || ent.kind === 'ding') { // Kleinteile dürfen knapp verfehlt werden
      let best = tol; const c = new THREE.Vector3(); for (const i of r.items) { if (i.state !== 'welt' || !i.on) continue; i.mesh.getWorldPosition(c).sub(this.ray.ray.origin); const l = c.length(); if (l > i.reach || l > dist + 0.12) continue; const a = c.angleTo(this.ray.ray.direction) - Math.min(0.05, 0.03 / l); if (a < (ent ? best * 0.35 : best)) { best = a; ent = i; dist = l; } }
    }
    return ent ? { ent, dist } : null;
  }
  use(pt) {
    if (this.state !== 'spiel' || this.room.done) return; if (this.inspect) { this.setInspect(false); return; } if (this.kombi) this.setKombi(null); if (this.useT > 0) return; this.useT = 0.18;
    const h = this.aim(pt && { x: (pt.x / innerWidth) * 2 - 1, y: 1 - (pt.y / innerHeight) * 2 }, pt ? 0.1 : 0.06); if (!h) return; const e = h.ent;
    if (h.dist > e.reach) { if (pt) this.ui.toast(TYPISCH.weit, 1300); return; } this.swing = 1; const r = this.room; r.uses = (r.uses ?? 0) + 1;
    if (e.kind === 'item') { this.takeItem(e); return; } const it = this.held; r.onUse?.(e, it); if (it && e.with?.[it.type]) e.with[it.type](it); else if (it && e.withAny && e.withAny(it) !== false) { /* erledigt */ } else e.use?.(it); this.hot(null); this.focusT = 0;
  }
  hot(ent) { if (this.focus === ent) return; const set = (e, m) => e?.group.traverse(o => { if (o.userData.line && o.material !== LINE_VIEW) o.material = m; }); set(this.focus, LINE); this.focus = ent; set(ent, LINE_HOT); if (ent) sfx('hover'); }
  /* ---- Takt ---- */
  tick(dt) {
    const r = this.room, p = this.pl; if (!r) return; this.useT -= dt;
    if (this.state === 'titel') { const t = (this.att = (this.att ?? 0) + dt * 0.12), k = Math.min(r.w, r.d) * 0.22; this.cam.position.set(Math.sin(t) * k + 0.4, Math.min(1.9, r.h - 0.5), Math.cos(t * 0.8) * k + r.d * 0.16); this.cam.lookAt(Math.sin(t * 0.6) * 1.2, 1.1, -r.d / 2 + 0.6); r.update(dt); r.ph.step(dt, 50, 50); return; }
    if (this.state === 'pause') return; const go = this.state === 'spiel' && !r.done && !this.inspect;
    if (go) {
      const a = this.bot ?? this.input.axes(), sp = 3.1 * (r.tempo ?? 1), s = Math.sin(p.yaw), c = Math.cos(p.yaw); this.vx = (this.vx ?? 0) + ((a.x * c + a.y * s) * sp - (this.vx ?? 0)) * Math.min(1, dt * 13); this.vz = (this.vz ?? 0) + ((-a.x * s + a.y * c) * sp - (this.vz ?? 0)) * Math.min(1, dt * 13);
      const ox = p.x, oz = p.z; p.x += this.vx * dt; p.z += this.vz * dt; r.ph.resolve(p, 0.28, r.eye); const m = Math.hypot(p.x - ox, p.z - oz); this.bob += m * 2.1; this.stepD = (this.stepD ?? 0) + m; if (this.stepD > 1.45) { this.stepD = 0; sfx('schritt'); }
      if (this.host.idle > 26) { const L = r.def.idle; this.host.say(L[this.idleN++ % L.length], 0); this.host.idle = 0; }
    }
    r.update(dt); r.ph.step(dt, p.x, p.z); this.host.tick(dt); this.eyeY += (r.eye - this.eyeY) * Math.min(1, dt * 3);
    this.cam.position.set(p.x, this.eyeY + Math.sin(this.bob * 2) * 0.022 * r.eye / 1.6, p.z); this.cam.rotation.set(p.pitch, p.yaw, r.roll ?? 0); r.camHook?.(this.cam, dt);
    this.focusT -= dt; if (this.focusT <= 0) { this.focusT = 0.09; const h = go ? this.aim(null, 0.06) : null, e = h && h.dist <= h.ent.reach ? h.ent : null; this.hot(e); this.ui.prompt(e, this.held); } this.ui.time(r.time); this.handTick(dt);
    if (this.state === 'ende' && this.endT > 0 && (this.endT -= dt) <= 0) this.ui.diplom(...this.last);
  }
  handTick(dt) {
    this.swing = Math.max(0, (this.swing ?? 0) - dt * 3.4); const it = this.held; if (!it) return; const s = it.mesh.userData.size, m = Math.max(s.x, s.y, s.z), P = this.hand.position, asp = this.vc.aspect;
    if (this.inspect) { P.lerp(new THREE.Vector3(0, 0.03, -1), Math.min(1, dt * 12)); it.mesh.quaternion.copy(this.spin); it.mesh.scale.setScalar(Math.min(4, (asp < 1 ? 0.3 : 0.42) / m)); return; }
    const k = this.swing, q = Math.sin(k * Math.PI); P.set(Math.min(0.34, asp * 0.24), -0.25 + Math.sin(this.bob * 2) * 0.008 + q * 0.05, -0.9 - q * 0.16); it.mesh.scale.setScalar(THREE.MathUtils.clamp(0.24 / m, 0.35, 1.5)); it.mesh.rotation.set(0.45 - q * 0.5, 0.65, 0.05);
  }
  icon(it) {
    if (TEST && !this.testIcons) return null; const S = 112, R = this.r, d = Math.min(S, 512); try {
      const c = document.createElement('canvas'); c.width = c.height = d; const s = it.mesh.userData.size, k = Math.max(s.x, s.y, s.z), vis = it.mesh.visible, others = this.inv.filter(x => x !== it && x.mesh.visible); others.forEach(o => { o.mesh.visible = false; }); it.mesh.visible = true; it.mesh.scale.setScalar(0.62 / k); it.mesh.rotation.set(0.6, 0.7, 0); const pos = this.hand.position.clone(); this.hand.position.set(0, 0, -1);
      const cam = new THREE.PerspectiveCamera(42, 1, 0.1, 5), pr = R.getPixelRatio(); R.setPixelRatio(1); R.setViewport(0, 0, d, d); R.setScissor(0, 0, d, d); R.setScissorTest(true); R.setClearColor(0xffe9b8, 1); R.clear(); R.render(this.vs, cam); const el = R.domElement; c.getContext('2d').drawImage(el, 0, el.height - d, d, d, 0, 0, d, d); R.setScissorTest(false); R.setPixelRatio(pr); this.resize(); this.hand.position.copy(pos); it.mesh.visible = vis; others.forEach(o => { o.mesh.visible = true; }); return c.toDataURL();
    } catch { return null; }
  }
  /* ---- Bild & Qualität ---- */
  setQuality() { const q = save.set.quali; this.auto = q === 'auto'; this.level = this.auto ? (save.set.level ?? (matchMedia('(pointer: coarse)').matches ? 2 : 3)) : +q; this.up = this.bad = 0; this.raised = false; this.applyLevel(); }
  applyLevel() {
    const L = LEVELS[this.level], r = this.room; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, L.dpr)); if (r) { const s = r.sun; s.castShadow = L.sh > 0; if (L.sh && s.shadow.mapSize.x !== L.sh) { s.shadow.mapSize.set(L.sh, L.sh); s.shadow.map?.dispose(); s.shadow.map = null; } if (r.lineMesh) r.lineMesh.visible = L.line; } this.r.shadowMap.needsUpdate = true; this.resize();
  }
  resize() { const w = innerWidth, h = innerHeight; this.r.setSize(w, h, false); for (const c of [this.cam, this.vc]) c.aspect = w / h; this.cam.fov = w / h > 1 ? 68 : THREE.MathUtils.clamp(2 * Math.atan(Math.tan(0.52) / (w / h)) * 57.3, 68, 88); this.cam.updateProjectionMatrix(); this.vc.updateProjectionMatrix(); }
  measure(dt) {
    if (!this.auto || this.state !== 'spiel' || dt > 1) return; const f = this.ft; f.n++; f.t += dt; if (f.t < 2) return; const fps = f.n / f.t; f.n = f.t = 0; if (this.room.t < 2.5) return;
    if (fps < 43 && this.level > 0) { if (++this.bad >= 2) { this.level--; this.bad = 0; if (this.raised) this.up++; /* zweimal zu hoch probiert: dann reicht es */ this.applyLevel(); save.set.level = this.level; save.write(); } } else { this.bad = 0; if (fps > 57 && this.level < 4 && this.up < 2 && ++f.good >= 5) { f.good = 0; this.raised = true; this.level++; this.applyLevel(); save.set.level = this.level; save.write(); } else if (fps <= 57) f.good = 0; }
  }
  render() {
    if (this.lost || !this.room) return; const r = this.room, R = this.r; this.fr = (this.fr ?? 0) + 1; if (r.ph.awake || r.anim || (r.lebt && this.fr % 2 === 0) || this.fr % 30 === 0) R.shadowMap.needsUpdate = true;
    R.clear(); R.render(r.scene, this.cam); if (this.held && !this.paused) { R.clearDepth(); const su = R.shadowMap.needsUpdate; R.shadowMap.needsUpdate = false; R.render(this.vs, this.vc); R.shadowMap.needsUpdate = su && false; }
  }
  loop = t => { requestAnimationFrame(this.loop); if (this.halt) return; const dt = this.lastT ? (t - this.lastT) / 1000 : 0.016; this.lastT = t; this.tick(Math.min(dt, 0.05)); this.render(); this.measure(dt); };
}
async function boot() {
  try { await Promise.race([Promise.all([document.fonts.load(`40px ${FONT}`, 'Äß'), document.fonts.load(`800 40px ${BODY}`, 'Äß')]), new Promise(r => setTimeout(r, 2500))]); } catch { /* Ersatzschrift */ }
  try { const g = window.__spiel = new Game(); g.ROOMS = ROOMS; g.save = save; g.THREE = THREE; g.titel(); requestAnimationFrame(g.loop); }
  catch (e) { console.error(e); document.getElementById('app').innerHTML = '<div id="fehler"><h1>Kein 3D verfügbar</h1><p>Dein Browser kann kein WebGL anzeigen. Schalte die Grafikbeschleunigung ein oder öffne das Spiel in einem anderen Browser.</p></div>'; }
}
boot();
