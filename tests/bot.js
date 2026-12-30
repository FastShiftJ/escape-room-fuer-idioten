// Läuft im Browser: spielt mit echten Tastendrücken – gehen, zielen, E drücken. Kein Teleportieren.
window.makeBot = g => {
  const T = 1 / 60, key = (t, code) => window.dispatchEvent(new KeyboardEvent(t, { code, bubbles: true })), press = c => { key('keydown', c); key('keyup', c); };
  const step = n => { for (let i = 0; i < n; i++) g.tick(T); g.room.scene.updateMatrixWorld(); /* macht sonst das Zeichnen */ }; const V = g.THREE.Vector3; const R = 0.15;
  const fail = m => { throw new Error(`${m} [Raum ${g.room.def.id}, Spieler ${g.pl.x.toFixed(2)}/${g.pl.z.toFixed(2)}, Zustand ${g.state}]`); };
  const find = id => id.startsWith?.('#') ? g.room.items.find(i => i.type === id.slice(1) && i.state === 'welt') : g.room.things.find(t => t.id === id && t.on && t.group.visible);
  const punkte = e => { const bb = new g.THREE.Box3().setFromObject(e.group), c = bb.getCenter(new V()), s = bb.getSize(new V()), o = []; if (e.kind === 'item') return [e.mesh.position.clone()]; for (const [a, b, d] of [[0, 0, 0], [0, 0.3, 0], [0, -0.25, 0], [0.3, 0, 0], [-0.3, 0, 0], [0, 0, 0.3], [0, 0, -0.3], [0.3, 0.3, 0.3], [-0.3, 0.3, -0.3], [0.45, 0.1, 0], [-0.45, 0.1, 0]]) o.push(new V(c.x + a * s.x, c.y + b * s.y, c.z + d * s.z)); return o; };
  const aimAt = (x, z, p) => { const y = g.eyeY, dx = p.x - x, dz = p.z - z; return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(p.y - y, Math.hypot(dx, dz)) }; };
  const trifft = (x, z, e, ps, luft = 0.05) => { for (const p of ps) { const d = Math.hypot(p.x - x, p.y - g.eyeY, p.z - z); if (d > e.reach + 0.6) continue; const a = aimAt(x, z, p); if (Math.abs(a.pitch) > 1.44) continue; g.cam.position.set(x, g.eyeY, z); g.cam.rotation.set(a.pitch, a.yaw, 0); const h = g.aim(null, 0.06); if (h && h.ent === e && h.dist <= e.reach - luft) return a; } return null; };
  function route(ziel) { // Breitensuche über freie Bodenfelder
    const r = g.room, K = (i, j) => i + ',' + j, sx = Math.round(g.pl.x / R), sz = Math.round(g.pl.z / R), prev = new Map([[K(sx, sz), null]]), q = [[sx, sz]]; let n = 0;
    while (q.length) { const [i, j] = q.shift(); if (++n > 9000) break; const x = i * R, z = j * R; const ok = ziel(x, z, n); if (ok) { const w = []; let k = K(i, j); while (k) { w.unshift(k.split(',').map(v => +v * R)); k = prev.get(k); } return { w, ok }; }
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = K(i + a, j + b); if (prev.has(k)) continue; const X = (i + a) * R, Z = (j + b) * R; if (Math.abs(X) > r.w / 2 || Z > r.d / 2 || Z < -r.d / 2 - 1.2 || !r.ph.free(X, Z, 0.285, r.eye)) continue; prev.set(k, K(i, j)); q.push([i + a, j + b]); } }
    return null;
  }
  function lauf(w) { key('keydown', 'KeyW'); for (const [x, z] of w.length > 1 ? w.slice(1) : w) { let n = 0; while (Math.hypot(x - g.pl.x, z - g.pl.z) > 0.09 && g.state === 'spiel') { g.pl.yaw = Math.atan2(-(x - g.pl.x), -(z - g.pl.z)); step(1); if (++n > 90) { key('keyup', 'KeyW'); return false; } } } key('keyup', 'KeyW'); step(12); return true; }
  function use(id) {
    for (let v = 0; v < 6; v++) { const e = find(id); if (!e) { step(60); continue; } const ps = punkte(e), rt = route((x, z) => trifft(x, z, e, ps, 0.12 + v * 0.12)); if (!rt) { step(40); continue; } if (!lauf(rt.w)) continue; step(14); const a = trifft(g.pl.x, g.pl.z, e, punkte(e)); if (!a) { step(20); continue; } Object.assign(g.pl, a); step(8); /* wie ein Mensch: erst drücken, wenn der Name eingeblendet ist */ if (g.focus !== e) { step(20); continue; } press('KeyE'); step(3); return; }
    fail(`„${id}“ nicht erreichbar`);
  }
  const wahl = n => { const b = document.querySelectorAll('#modal [data-do=wahl]')[n - 1]; if (!b) fail('Auswahl fehlt'); b.click(); step(3); };
  const hat = t => g.inv.findIndex(i => i.type === t);
  const halte = t => { const i = hat(t); if (i < 0) fail(`„${t}“ nicht im Inventar`); if (g.held !== g.inv[i]) press('Digit' + (i + 1)); if (g.held !== g.inv[i]) fail('Auswahl klappt nicht'); };
  const S = {
    use: id => { if (g.held) press('Digit' + (g.inv.indexOf(g.held) + 1)); use(id); }, nimm: t => { if (hat(t) >= 0) return; use('#' + t); if (hat(t) < 0) fail(`„${t}“ nicht aufgehoben`); }, mit: (t, id) => { S.nimm(t); halte(t); use(id); }, wahl, selbst: t => { S.nimm(t); halte(t); press('KeyF'); step(3); }, warte: s => step(Math.round(s * 60)),
    kombi: (a, b) => { S.nimm(a); S.nimm(b); halte(a); press('KeyC'); if (g.kombi) press('Digit' + (hat(b) + 1)); step(3); },
    code: async c => { for (const z of c === 'echt' ? g.room.code : c) { press('Digit' + z); } await new Promise(r => setTimeout(r, 260)); step(3); },
    geh: (x, z) => { const rt = route((a, b) => Math.hypot(a - x, b - z) < 0.16); if (!rt) fail(`Weg zu ${x}/${z} versperrt`); lauf(rt.w); },
    raus: () => { const r = g.room, D = r.def.door; for (let v = 0; v < 8; v++) { const rt = route((x, z) => z < -r.d / 2 - 0.62 && Math.abs(x - D.x) < 0.3); if (rt) { lauf(rt.w); key('keydown', 'KeyW'); g.pl.yaw = 0; for (let i = 0; i < 60 && g.state === 'spiel'; i++) step(1); key('keyup', 'KeyW'); return; } step(60); } fail('Ausgang nicht begehbar'); },
    leer: () => { while (g.inv.length) { if (!g.held) press('Digit1'); g.pl.pitch = -0.7; press('KeyG'); step(12); } step(60); },
  };
  const lade = id => { g.halt = true; g.auto = false; for (const d of g.ROOMS) if (!g.save.room(d.id).done) g.save.put(d.id, {}); g.load(g.ROOMS.find(d => d.id === id)); step(40); };
  const spiel = async weg => { for (const [a, ...p] of weg) { if (g.state === 'ende') break; try { await S[a](...p); } catch (e) { throw new Error(`Schritt ${JSON.stringify([a, ...p])}: ${e.message}`); } } };
  const ende = kind => { for (let i = 0; i < 40 && g.state !== 'ende'; i++) step(30); if (g.state !== 'ende') fail('Raum nicht beendet'); if (g.last[1] !== kind) fail(`falsches Ende: ${g.last[1]} statt ${kind}`); step(140); const t = document.querySelector('#modal .urkunde')?.textContent ?? ''; if (!/Diplom/.test(t) || !/Falsche Versuche/.test(t) || !/Zeit/.test(t)) fail('Kein Diplom'); return { zeit: Math.round(g.room.time * 10) / 10, falsch: g.room.falsch }; };
  // Für den Bedienungstest: nur Weg und Blickrichtung berechnen, gespielt wird dort mit echter Maus und echten Fingern
  const plan = id => { const e = find(id), ps = e && punkte(e), rt = e && route((x, z) => trifft(x, z, e, ps, 0.3)); return rt && { w: rt.w, ziel: rt.ok }; };
  const blick = id => { const e = find(id); return e && trifft(g.pl.x, g.pl.z, e, punkte(e), 0.05); };
  return { plan, blick, S, lade, spiel, ende, step, press, fail };
};
