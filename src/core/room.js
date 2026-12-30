// Ein laufender Raum: Hülle, Licht, Dinge, Gegenstände, Rezepte, Fehlversuche, Enden
import * as THREE from 'three';
import { Builder, build, canvasTex, drawText, patternTex, toonMap, LINE, LINE_HOT, INK, FONT, BODY } from './build.js';
import { Physics } from './physics.js';
import { sfx, setRadio } from './audio.js';
import { ITEMS } from './items.js';
import { TYPISCH } from './texte.js';

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
export const back = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
const pick = a => a[Math.floor(Math.random() * a.length)];

export class Room {
  constructor(game, def) {
    this.game = game; this.def = def; this.scene = new THREE.Scene(); this.t = 0; this.time = 0; this.falsch = 0; this.wege = new Set(); this.hint = 0;
    this.things = []; this.items = []; this.recipes = []; this.jobs = []; this.timers = []; this.ticks = []; this.exits = []; this.flags = {}; this.repeat = {}; this.exitKind = null; this.done = false; this.tex = []; this.anim = 0;
    [this.w, this.h, this.d] = def.size; this.ph = new Physics((it, v, other) => this.hit(it, v, other));
    this.defs = { ...ITEMS, ...def.items }; this.s = new Builder(); this.u = new Builder(); this.eye = 1.6;
    this.shell(); def.build(this); this.speaker();
    const st = this.s.build({ outline: true }); this.staticMesh = st; this.lineMesh = st.children.find(c => c.userData.line); this.scene.add(st); if (this.u.lines.length || this.u.parts.glow.length) this.scene.add(this.u.build({ cast: false }));
    this.fx = new Particles(this.scene);
  }
  /* ---- Hülle ---- */
  shell() {
    const { w, h, d, def } = this, L = def.light ?? {}, D = def.door, T = 2.6;
    this.scene.background = new THREE.Color(L.bg ?? 0x2a2440);
    this.hemi = new THREE.HemisphereLight(L.sky ?? 0xfff4e0, L.ground ?? 0x8a7a9a, L.hemi ?? 1.5); this.scene.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight(L.color ?? 0xfff0d6, L.sun ?? 2.1); const [sx, sz] = L.dir ?? [0.28, 0.34];
    sun.position.set(sx * h * 2.2, h * 2.2, sz * h * 2.2); sun.castShadow = true; const c = sun.shadow.camera, R = Math.hypot(w, d) / 2 + 0.6; c.left = c.bottom = -R; c.right = c.top = R; c.near = 0.5; c.far = h * 2.2 + R + 6; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.025; sun.shadow.radius = 3; this.scene.add(sun, sun.target);
    const plane = (pw, ph, x, y, z, rx, ry, pat, side) => {
      const [name, c1, c2] = pat, t = patternTex(name, c1, c2); this.tex.push(t); const m = t.userData.m; const g = new THREE.PlaneGeometry(pw, ph), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * pw / m, uv.getY(i) * ph / m);
      const me = new THREE.Mesh(g, toonMap(t)); me.position.set(x, y, z); me.rotation.set(rx, ry, 0, 'YXZ'); me.receiveShadow = true; this.scene.add(me); this.hull.push(me); return me;
    };
    this.hull = [];
    plane(w, d, 0, 0, 0, -Math.PI / 2, 0, def.floor); const ce = this.ceil = plane(w, d, 0, h, 0, Math.PI / 2, 0, def.ceil ?? ['putz', 0xf3ead8]); ce.material = new THREE.MeshBasicMaterial({ map: ce.material.map, color: L.decke ?? 0xd9d2cc, toneMapped: false });
    plane(w, h, 0, h / 2, d / 2, 0, Math.PI, def.wall); plane(d, h, -w / 2, h / 2, 0, 0, Math.PI / 2, def.wall); plane(d, h, w / 2, h / 2, 0, 0, -Math.PI / 2, def.wall);
    const P = this.ph; P.col(0, 0, w + 6, d + 8, 0, { y0: -1, walk: false }); P.col(0, 0, w + 2, d + 2, h + 1, { y0: h, walk: false });
    P.col(0, d / 2 + 0.5, w + 2, 1, h, { tag: 'wand' }); P.col(-w / 2 - 0.5, 0, 1, d, h, { tag: 'wand' }); P.col(w / 2 + 0.5, 0, 1, d, h, { tag: 'wand' });
    if (!D) { plane(w, h, 0, h / 2, -d / 2, 0, 0, def.wall); P.col(0, -d / 2 - 0.5, w + 2, 1, h, { tag: 'wand' }); }
    else {
      const dw = D.w ?? 1.15, dh = D.h ?? 2.25, x0 = D.x - dw / 2, x1 = D.x + dw / 2, z = -d / 2; this.dw = dw; this.dh = dh;
      const seg = (a, b, y0, y1) => { const m = plane(b - a, y1 - y0, (a + b) / 2, (y0 + y1) / 2, z, 0, 0, def.wall); return m; };
      seg(-w / 2, x0, 0, h); seg(x1, w / 2, 0, h); seg(x0, x1, dh, h);
      P.col((-w / 2 - 1 + x0) / 2, z - T / 2, x0 + w / 2 + 1, T, h, { tag: 'wand' }); P.col((w / 2 + 1 + x1) / 2, z - T / 2, w / 2 + 1 - x1, T, h, { tag: 'wand' }); P.col(D.x, z - 0.1, dw, 0.2, h, { y0: dh, walk: false }); P.col(D.x, z - T, dw + 1, 0.4, h);
      // Gang hinter der Tür
      const s = this.s, k = D.gang ?? 0xffe9b0; s.box(0.05, dh + 0.1, T, k, x0 - 0.03, dh / 2, z - T / 2, 0, 0, 0, { r: 0, noline: true }); s.box(0.05, dh + 0.1, T, k, x1 + 0.03, dh / 2, z - T / 2, 0, 0, 0, { r: 0, noline: true }); s.box(dw + 0.1, 0.05, T, k, D.x, dh + 0.03, z - T / 2, 0, 0, 0, { r: 0, noline: true }); s.box(dw + 0.1, 0.04, T, 0xd8a95a, D.x, -0.018, z - T / 2, 0, 0, 0, { r: 0, noline: true });
      s.box(dw, dh, 0.04, 0xfff7d2, D.x, dh / 2, z - T + 0.25, 0, 0, 0, { glow: true, noline: true });
      const f = D.frame ?? 0x7a4a2a, fw = 0.12; if (f !== null) { s.box(fw, dh + fw, 0.16, f, x0 - fw / 2, (dh + fw) / 2, z + 0.02); s.box(fw, dh + fw, 0.16, f, x1 + fw / 2, (dh + fw) / 2, z + 0.02); s.box(dw + fw * 2, fw, 0.16, f, D.x, dh + fw / 2, z + 0.02); }
      if (D.schild !== false) this.sign('AUSGANG', 0.62, 0.2, D.x, dh + 0.33, z + 0.05, 0, { bg: '#1d9a5b', fg: '#ffffff', glow: true, tief: 0.08 });
      this.doorLight = this.light(0xffe2a0, 0, D.x, 1.6, z + 0.3, 6);
      this.exits.push({ in: p => p.z < z - 0.55, kind: () => this.exitKind ?? 'main' });
    }
    if (def.sockel !== null) { const c = def.sockel ?? 0x6b4a34, s = this.s, y = 0.07, q = 0.14; s.box(w, q, 0.05, c, 0, y, d / 2 - 0.02); s.box(0.05, q, d, c, -w / 2 + 0.02, y, 0); s.box(0.05, q, d, c, w / 2 - 0.02, y, 0); if (D) { const x0 = D.x - this.dw / 2 - 0.12, x1 = D.x + this.dw / 2 + 0.12; s.box(x0 + w / 2, q, 0.05, c, (x0 - w / 2) / 2, y, -d / 2 + 0.02); s.box(w / 2 - x1, q, 0.05, c, (w / 2 + x1) / 2, y, -d / 2 + 0.02); } else s.box(w, q, 0.05, c, 0, y, -d / 2 + 0.02); }
  }
  // Lautsprecher und Kamera des Spielleiters
  speaker() {
    const { w, h, d } = this, [x, z, ry] = this.def.box ?? [-w / 2 + 0.32, -d / 2 + 0.3, Math.PI / 4]; const y = h - 0.42;
    this.s.at(x, y, z, ry, b => { b.box(0.44, 0.54, 0.26, 0x37324a, 0, 0, 0); b.box(0.36, 0.46, 0.02, 0x4b4563, 0, 0, 0.135); b.cyl(0.03, 0.03, 0.3, 0x37324a, 0, 0.3, -0.05); });
    this.cone = new THREE.Group(); this.cone.add(build(b => { b.cyl(0.135, 0.06, 0.05, 0xd9d2c4, 0, -0.06, 0.15, Math.PI / 2); b.sph(0.05, 0x37324a, 0, -0.06, 0.16); b.cyl(0.06, 0.03, 0.03, 0xd9d2c4, 0, 0.15, 0.15, Math.PI / 2); })); this.cone.position.set(x, y, z); this.cone.rotation.y = ry; this.scene.add(this.cone);
    const cx = -x, cz = z; this.s.cyl(0.03, 0.03, 0.22, 0x37324a, cx, h - 0.1, cz); this.cam = new THREE.Group(); this.cam.add(build(b => { b.box(0.16, 0.15, 0.3, 0xe9e2d2, 0, 0, 0); b.cyl(0.065, 0.075, 0.1, 0x2b2740, 0, 0, 0.18, Math.PI / 2); b.sph(0.05, 0x6fc3e8, 0, 0, 0.215); b.sph(0.016, 0xff3b30, 0.05, 0.085, 0.1, { glow: true, noline: true }); })); this.cam.position.set(cx, h - 0.27, cz); this.scene.add(this.cam);
  }
  /* ---- Bauen ---- */
  col(x, z, w, d, y1, o) { return this.ph.col(x, z, w, d, y1, o); }
  mob(fn, x, z, ry, w, d, h, o = {}) { this.s.at(x, o.y ?? 0, z, ry, fn); if (h) this.col(x, z, w, d, h, { rot: ry, ...o }); }
  sign(text, w, h, x, y, z, ry = 0, { bg = '#fff8e6', fg = '#1f1a2e', glow = false, font = FONT, rand = true, tief = 0.03, rx = 0, rz = 0, draw = null, pad = 0.1, parent = null, px = 260, kante = 0x37324a, align } = {}) {
    const t = canvasTex(Math.min(1024, Math.round(w * px)), Math.min(1024, Math.round(h * px)), (g, W, H) => {
      if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); } if (draw) { draw(g, W, H); return; }
      if (rand) { g.strokeStyle = fg; g.lineWidth = Math.max(2, H * 0.035); const p = H * 0.05; g.strokeRect(p, p, W - 2 * p, H - 2 * p); }
      drawText(g, text, align === 'left' ? W * pad : W / 2, H / 2, W * (1 - 2 * pad), H * (1 - 1.6 * pad), { color: fg, font, size: H * 0.8, weight: font === BODY ? 800 : '', align });
    }); this.tex.push(t);
    const grp = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow ? new THREE.MeshBasicMaterial({ map: t, toneMapped: false }) : toonMap(t, bg ? {} : { transparent: true })); m.receiveShadow = !glow; m.position.z = tief / 2 + 0.003; grp.add(m); if (tief && bg) { const k = build(b => b.box(w + 0.03, h + 0.03, tief, kante, 0, 0, 0, 0, 0, 0, { r: 0 }), { cast: false }); grp.add(k); }
    grp.position.set(x, y, z); grp.rotation.set(rx, ry, rz, 'YXZ'); (parent ?? this.scene).add(grp); grp.userData.tex = t; grp.userData.plane = m; return grp;
  }
  redraw(sign, draw) { const t = sign.userData.tex, c = t.image, g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); draw(g, c.width, c.height); t.needsUpdate = true; }
  light(color, power, x, y, z, dist = 6) { const l = new THREE.PointLight(color, power, dist, 1.6); l.position.set(x, y, z); l.userData.p = power; this.scene.add(l); (this.lights ??= []).push(l); return l; }
  // Ding zum Benutzen. use(held) bzw. with:{typ:fn}
  thing(o) {
    const group = o.group ?? (o.make ? build(o.make) : new THREE.Group()); if (!o.group) { group.position.set(...(o.pos ?? [0, 0, 0])); group.rotation.y = o.rot ?? 0; (o.parent ?? this.scene).add(group); }
    const t = { kind: 'ding', verb: 'Benutzen', on: true, reach: 2.7, ...o, group }; group.userData.ent = t; this.things.push(t);
    if (o.size) { const m = new THREE.Mesh(new THREE.BoxGeometry(...o.size), HITMAT); if (o.sizeAt) m.position.set(...o.sizeAt); group.add(m); }
    if (o.solid) { group.updateMatrixWorld(true); const bb = new THREE.Box3(), rot = group.rotation.y; group.rotation.y = 0; group.updateMatrixWorld(true); bb.setFromObject(group); group.rotation.y = rot; const cx = (bb.min.x + bb.max.x) / 2 - group.position.x, cz = (bb.min.z + bb.max.z) / 2 - group.position.z; t.col = this.col(group.position.x + cx * Math.cos(rot) + cz * Math.sin(rot), group.position.z - cx * Math.sin(rot) + cz * Math.cos(rot), bb.max.x - bb.min.x, bb.max.z - bb.min.z, bb.max.y, { y0: Math.max(0, bb.min.y), rot, tag: t }); }
    return t;
  }
  item(type, x, y, z, ry = 0, { home = true, vel = null, rx = 0, rz = 0 } = {}) {
    const def = this.defs[type]; if (!def) throw new Error('Unbekannter Gegenstand: ' + type);
    const mesh = def.mesh ? def.mesh(this) : build(def.make, { center: true }); if (def.mesh && !mesh.userData.size) mesh.userData.size = new THREE.Box3().setFromObject(mesh).getSize(v3());
    mesh.position.set(x, y + mesh.userData.size.y / 2 + 0.004, z); mesh.rotation.set(rx, ry, rz, 'YXZ');
    const it = { kind: 'item', type, def, name: def.name, mesh, group: mesh, on: true, reach: 2.7, state: 'welt', home: home ? { p: mesh.position.clone(), q: mesh.quaternion.clone() } : null, away: 0 }; mesh.userData.ent = it; this.scene.add(mesh); this.items.push(it); this.ph.addItem(it, vel); return it;
  }
  recipe(a, b, out) { this.recipes.push({ a, b, out }); }
  door(o) { // Ausgangstür mit Drehangel ('hinge'), seitlich ('slide') oder nach oben ('up')
    const { x } = this.def.door, z = -this.d / 2, kind = o.kind ?? 'hinge', piv = new THREE.Group(); piv.position.set(kind === 'hinge' ? x - this.dw / 2 : x, 0, z - 0.02); this.scene.add(piv);
    const leaf = this.thing({ id: 'tuer', name: 'Tür', verb: 'Öffnen', ...o, make: null, group: build(b => b.at(kind === 'hinge' ? this.dw / 2 : 0, 0, 0, bb => o.make(bb, this.dw, this.dh))) }); piv.add(leaf.group); leaf.piv = piv; leaf.kindT = kind; leaf.col = this.col(x, z - 0.06, this.dw, 0.14, this.dh, { tag: leaf }); this.exitDoor = leaf; return leaf;
  }
  wackel(ent, amt = 0.03, dur = 0.35) { const g = ent.piv ?? ent.group, x = g.position.x, z = g.position.z; if (ent.wob) return; ent.wob = true; this.tween(dur, t => { const k = Math.sin(t * 34) * amt * (1 - t); g.position.x = x + k * 0.4; g.position.z = z + k; if (t >= 1) { g.position.set(x, g.position.y, z); ent.wob = false; } }); }
  /* ---- Ablauf ---- */
  say(t, p) { this.game.host.say(t, p); }
  sfx(n) { sfx(n); }
  // Falscher Weg: Texte steigern sich bei Wiederholung
  wrong(id, texts, snd = 'falsch') {
    if (this.done) return; if (!(id in this.def.wrong) && id !== '_') console.error('Unbekannter falscher Weg', this.def.id, id);
    this.falsch++; const neu = id !== '_' && !this.wege.has(id); if (neu) this.wege.add(id); const list = Array.isArray(texts) ? texts : [texts], n = this.repeat[id] = (this.repeat[id] ?? 0) + 1; if (snd) sfx(snd);
    this.say(list[Math.min(n, list.length) - 1], 1); this.game.ui.falsch(this.falsch, neu ? this.def.wrong[id] : null, this.wege.size, Object.keys(this.def.wrong).length);
  }
  after(s, fn) { const t = { t: s, fn }; this.timers.push(t); return t; }
  tween(dur, fn, done) { this.anim++; this.jobs.push({ t: 0, dur, fn, done }); }
  tick(fn) { this.ticks.push(fn); }
  choice(title, opts) { this.game.choice(title, opts); }
  keypad(title, n, cb) { this.game.keypad(title, n, cb); }
  poof(x, y, z, color, n = 14) { sfx('poof'); this.fx.burst(x, y, z, n, color ? [color, 0xffffff] : [0xffffff, 0xe8def5, 0xcfc3e6], 1.7, 0.6); }
  konfetti(x, y, z, n = 60) { this.fx.burst(x, y, z, n, [0xff5a4d, 0xffd21f, 0x35c2a1, 0x4d9bff, 0xff8ad1], 4.2, 2.2); }
  open(kind = 'main') { // Ausgang öffnen
    if (this.exitKind === 'secret') return; const first = !this.exitKind; this.exitKind = kind; if (!first) return; const L = this.exitDoor; sfx('tuerauf');
    if (this.doorLight) this.tween(0.8, t => { this.doorLight.intensity = 9 * t; });
    if (!L) return; L.on = false; this.ph.toggle(L.col, false); const p = L.piv, x = p.position.x;
    this.tween(L.kindT === 'hinge' ? 1.0 : 1.3, t => { const k = L.kindT === 'hinge' ? back(t) : ease(t); if (L.kindT === 'hinge') p.rotation.y = (this.def.door.nachInnen ? -1.75 : 1.65) * k; else if (L.kindT === 'slide') p.position.x = x + (this.dw - 0.06) * k * (this.def.door.richtung ?? 1); else p.position.y = (this.dh - 0.1) * k; });
  }
  finish(kind = 'main') { if (this.done) return; this.done = true; setRadio(false); this.game.finish(kind); }
  /* ---- Gegenstände ---- */
  consume(it, { back = true, wait = 3.5 } = {}) { // verbrauchen; Wichtiges taucht wieder auf
    this.game.removeFromInv(it); this.ph.removeItem(it); this.scene.remove(it.mesh); it.state = 'weg'; if (it.def.wichtig && back && !this.done) this.after(wait, () => this.revive(it));
  }
  revive(it) {
    if (it.state !== 'weg') return; const h = it.home; if (!h) { this.items = this.items.filter(i => i !== it); return; }
    it.state = 'welt'; it.away = 0; it.moved = false; this.place(it, h.p, h.q); this.poof(h.p.x, h.p.y, h.p.z);
  }
  place(it, p, q, vel) { it.mesh.position.copy(p); if (q) it.mesh.quaternion.copy(q); it.mesh.scale.setScalar(1); if (it.mesh.parent !== this.scene) this.scene.add(it.mesh); this.ph.removeItem(it); this.ph.addItem(it, vel); }
  goHome(it) { if (!it.home) { const d = this.recipeBase(it); if (!d) { this.consume(it, { back: false }); return; } it.home = d; } const p = it.mesh.position; this.poof(p.x, Math.max(0.1, p.y), p.z, null, 8); it.away = 0; it.moved = false; this.place(it, it.home.p, it.home.q); this.poof(it.home.p.x, it.home.p.y, it.home.p.z, null, 8); }
  recipeBase(it) { return this.items.find(i => i.home && i !== it)?.home ?? null; }
  give(type) { const g = this.game, it = this.item(type, 0, 1, 0, 0, { home: false }); g.takeItem(it, true); return it; }
  has(type) { return this.items.some(i => i.type === type && i.state !== 'weg'); }
  held() { return this.game.held; }
  hit(it, v, other) {
    const now = this.t; if (now < 1 || now - (it.lastHit ?? -1) < 0.09) return; it.lastHit = now; sfx(it.def.ton ?? 'holz', 0.04);
    if (it.thrown && now - it.thrown < 1.6) { const tag = other?.tag; it.def.onHit?.(this, it, v, tag); if (tag && tag.kind === 'ding' && it.state === 'welt') { it.thrown = 0; if (tag.wurf) tag.wurf(it); else if (tag === this.exitDoor && !this.exitKind) this.say(pick(TYPISCH.wurfTuer), 0); } }
  }
  update(dt) {
    this.t += dt; if (!this.done && !this.game.paused) this.time += dt;
    for (const t of [...this.timers]) if ((t.t -= dt) <= 0) { this.timers.splice(this.timers.indexOf(t), 1); t.fn(); }
    this.jobs = this.jobs.filter(j => { j.t += dt; const k = Math.min(1, j.t / j.dur); j.fn(k); if (k >= 1) { this.anim--; j.done?.(); return false; } return true; });
    for (const f of this.ticks) f(dt, this.t);
    const p = this.game.pl, talk = this.game.host.talking; const k = talk ? 1 + 0.12 * Math.abs(Math.sin(this.t * 19) * Math.sin(this.t * 7.3)) : 1; this.cone.scale.set(k, k, talk ? 1 + (k - 1) * 0.6 : 1);
    this.cam.lookAt(p.x, this.eye - 0.2, p.z); this.fx.update(dt);
    for (const it of this.items) {
      if (it.state !== 'welt' || !it.body) continue; const q = it.mesh.position;
      if (q.y < -0.6 || q.y > this.h + 0.3 || Math.abs(q.x) > this.w / 2 + 0.25 || q.z > this.d / 2 + 0.25 || q.z < -this.d / 2 - (this.exitKind ? 2.6 : 0.25)) { this.goHome(it); continue; }
      if (it.def.wichtig && it.home && it.moved) { // Wichtiges, das irgendwo herumliegt, findet allein zurück
        const far = Math.hypot(q.x - p.x, q.z - p.z) > 1.6; it.away += dt; if (it.away > (q.y > 2 ? 4 : 30) && far) { this.goHome(it); this.say(pick(TYPISCH.zurueck), 0); }
      }
    }
    if (!this.done) for (const e of this.exits) if (e.in(p, this)) { this.finish(e.kind()); break; }
  }
  dispose() {
    setRadio(false); this.tex.forEach(t => t.dispose()); const shared = new Set([LINE, LINE_HOT]);
    this.scene.traverse(o => { if (o.isMesh || o.isInstancedMesh) { o.geometry.dispose(); if (o.material.map && !shared.has(o.material)) o.material.dispose(); } if (o.isLight) o.dispose?.(); });
  }
}
const HITMAT = new THREE.MeshBasicMaterial({ visible: false });

class Particles {
  constructor(scene) {
    this.n = 160; this.m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), this.n); this.m.frustumCulled = false; this.m.raycast = () => {}; this.p = Array.from({ length: this.n }, () => ({ l: 0 })); this.i = 0; this.live = 0; this.o = new THREE.Object3D(); this.o.scale.setScalar(0); this.o.updateMatrix(); for (let i = 0; i < this.n; i++) { this.m.setMatrixAt(i, this.o.matrix); this.m.setColorAt(i, new THREE.Color(1, 1, 1)); } this.m.visible = false; scene.add(this.m);
  }
  burst(x, y, z, n, colors, speed = 2, life = 0.8, { g = 3, dir = null, size = 0.045 } = {}) {
    for (let k = 0; k < n; k++) { const i = this.i = (this.i + 1) % this.n, p = this.p[i], a = Math.random() * 6.28, u = Math.random() * 2 - 1, s = Math.sqrt(1 - u * u), v = speed * (0.35 + Math.random() * 0.65); Object.assign(p, { x, y, z, vx: Math.cos(a) * s * v + (dir?.[0] ?? 0), vy: u * v + 0.5 + (dir?.[1] ?? 0), vz: Math.sin(a) * s * v + (dir?.[2] ?? 0), l: life * (0.6 + Math.random() * 0.5), L: life, g, s: size * (0.6 + Math.random() * 0.9), r: Math.random() * 6 }); this.m.setColorAt(i, tmpC.set(pick(colors))); }
    this.m.instanceColor.needsUpdate = true; this.m.visible = true;
  }
  update(dt) {
    if (!this.m.visible) return; let live = 0; const o = this.o;
    for (let i = 0; i < this.n; i++) { const p = this.p[i]; if (p.l <= 0) { if (p.on) { p.on = false; o.scale.setScalar(0); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); } continue; } live++; p.on = true; p.l -= dt; p.vy -= p.g * dt; const d = 1 - 1.6 * dt; p.vx *= d; p.vz *= d; if (p.vy < -1.4) p.vy = -1.4; p.x += p.vx * dt; p.y = Math.max(0.01, p.y + p.vy * dt); p.z += p.vz * dt; o.position.set(p.x, p.y, p.z); o.rotation.set(p.r + p.l * 5, p.r + p.l * 3, 0); const s = p.s * Math.min(1, p.l / (p.L * 0.4)); o.scale.set(s, s, s * 0.4); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); }
    this.m.instanceMatrix.needsUpdate = true; if (!live) this.m.visible = false;
  }
}
const tmpC = new THREE.Color();
