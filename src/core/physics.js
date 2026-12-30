import * as C from 'cannon-es';
import * as THREE from 'three';

export class Physics {
  constructor(onHit) {
    this.w = new C.World({ gravity: new C.Vec3(0, -11, 0), allowSleep: true });
    this.w.broadphase = new C.SAPBroadphase(this.w); this.w.solver.iterations = 7;
    this.w.defaultContactMaterial.friction = 0.42; this.w.defaultContactMaterial.restitution = 0.22;
    this.w.defaultContactMaterial.contactEquationStiffness = 5e6; this.w.defaultContactMaterial.contactEquationRelaxation = 4;
    this.cols = []; this.items = new Set(); this.acc = 0; this.hits = []; this.onHit = onHit; this.awake = 0;
    this.player = new C.Body({ mass: 0, type: C.Body.KINEMATIC, shape: new C.Sphere(0.3) }); this.w.addBody(this.player);
  }
  // Hindernis: Mitte x,z – Maße w,d – Höhe y0..y1 – Drehung um y
  col(x, z, w, d, y1 = 1, { y0 = 0, rot = 0, walk = true, phys = true, tag = null } = {}) {
    const c = { x, z, hw: w / 2, hd: d / 2, y0, y1, cos: Math.cos(rot), sin: Math.sin(rot), rot, walk, on: true, tag };
    if (phys) {
      c.body = new C.Body({ mass: 0, shape: new C.Box(new C.Vec3(w / 2, (y1 - y0) / 2, d / 2)), position: new C.Vec3(x, (y0 + y1) / 2, z) });
      c.body.quaternion.setFromEuler(0, rot, 0); c.body.tag = tag; this.w.addBody(c.body);
    }
    this.cols.push(c); return c;
  }
  toggle(c, on) { if (!c || c.on === on) return; c.on = on; if (c.body) on ? this.w.addBody(c.body) : this.w.removeBody(c.body); this.wakeAll(); }
  addItem(it, vel) {
    const s = it.mesh.userData.size, d = it.def;
    const shape = d.shape === 'sphere' ? new C.Sphere(Math.max(s.x, s.y, s.z) / 2) : new C.Box(new C.Vec3(Math.max(s.x / 2, 0.014), Math.max(s.y / 2, 0.012), Math.max(s.z / 2, 0.014)));
    const b = new C.Body({ mass: d.mass ?? 0.3, shape, linearDamping: 0.06, angularDamping: d.shape === 'sphere' ? 0.3 : 0.18, allowSleep: true, sleepSpeedLimit: 0.16, sleepTimeLimit: 0.35 });
    b.position.copy(it.mesh.position); b.quaternion.copy(it.mesh.quaternion);
    if (vel) { b.velocity.set(vel.x, vel.y, vel.z); b.angularVelocity.set((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9); }
    b.addEventListener('collide', e => { const v = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (v > 1.2) this.hits.push([it, v, e.body]); });
    b.it = it; it.body = b; this.w.addBody(b); this.items.add(it);
  }
  removeItem(it) { if (it.body) { this.w.removeBody(it.body); it.body = null; } this.items.delete(it); }
  wakeAll() { for (const it of this.items) it.body.wakeUp(); }
  step(dt, px, pz) {
    const p = this.player.position; const k = 1 / Math.max(dt, 1e-3);
    this.player.velocity.set((px - p.x) * k * 0.4, 0, (pz - p.z) * k * 0.4); p.set(px, 0.32, pz);
    this.acc = Math.min(this.acc + dt, 0.07);
    while (this.acc >= 1 / 60) {
      this.acc -= 1 / 60;
      for (const it of this.items) { const v = it.body.velocity, l = v.length(); if (l > 8) v.scale(8 / l, v); }
      this.w.step(1 / 60);
    }
    const H = this.hits; this.hits = []; for (const h of H) if (h[0].body) this.onHit(...h); // erst nach dem Rechnen, sonst stolpert cannon über entfernte Körper
    this.awake = 0;
    for (const it of this.items) { if (it.body.sleepState === C.Body.SLEEPING) continue; this.awake++; it.mesh.position.copy(it.body.position); it.mesh.quaternion.copy(it.body.quaternion); }
  }
  // Spieler (Kreis) aus Hindernissen schieben
  resolve(p, r, head) {
    for (let n = 0; n < 3; n++) for (const c of this.cols) {
      if (!c.on || !c.walk || c.y0 > head || c.y1 < 0.12) continue;
      const dx = p.x - c.x, dz = p.z - c.z, lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
      const qx = THREE.MathUtils.clamp(lx, -c.hw, c.hw), qz = THREE.MathUtils.clamp(lz, -c.hd, c.hd); let ex = lx - qx, ez = lz - qz; const d2 = ex * ex + ez * ez;
      if (d2 >= r * r) continue;
      if (d2 > 1e-9) { const d = Math.sqrt(d2), f = (r - d) / d; ex *= f; ez *= f; }
      else { const ax = c.hw - Math.abs(lx), az = c.hd - Math.abs(lz); if (ax < az) { ex = (ax + r) * Math.sign(lx || 1); ez = 0; } else { ez = (az + r) * Math.sign(lz || 1); ex = 0; } }
      p.x += ex * c.cos + ez * c.sin; p.z += -ex * c.sin + ez * c.cos;
    }
  }
  free(x, z, r, head = 1.6) { const p = { x, z }; this.resolve(p, r, head); return Math.abs(p.x - x) + Math.abs(p.z - z) < 1e-6; }
}
