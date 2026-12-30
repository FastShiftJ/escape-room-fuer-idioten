// Baukasten: Comic-Material, Umrisse, Geometrie-Sammler, gezeichnete Texturen
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const INK = 0x1f1a2e;

/* ---------- Materialien (werden von allen Räumen geteilt) ---------- */
const steps = new Uint8Array([96, 112, 150, 176, 214, 236, 255, 255]);
const gradientMap = new THREE.DataTexture(steps, steps.length, 1, THREE.RedFormat);
gradientMap.minFilter = gradientMap.magFilter = THREE.NearestFilter;
gradientMap.needsUpdate = true;

export const MAT = {
  toon: new THREE.MeshToonMaterial({ vertexColors: true, gradientMap }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  glass: new THREE.MeshToonMaterial({ vertexColors: true, gradientMap, transparent: true, opacity: 0.38, depthWrite: false }),
};
export const toonMap = (map, extra = {}) => new THREE.MeshToonMaterial({ map, gradientMap, ...extra });

function outlineMat(color, k, min = 0) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { c: { value: new THREE.Color(color) }, k: { value: k }, m: { value: min } },
    vertexShader: `uniform float k; uniform float m;
      void main(){ vec4 p = modelViewMatrix*vec4(position,1.); vec3 n = normalize(normalMatrix*normal);
      p.xyz += n*(m + k*clamp(-p.z,.25,5.)); gl_Position = projectionMatrix*p; }`,
    fragmentShader: `uniform vec3 c; void main(){ gl_FragColor = vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  });
}
export const LINE = outlineMat(INK, 0.0028);
export const LINE_HOT = outlineMat(0xffd21f, 0.0075, 0.004);
export const LINE_VIEW = outlineMat(INK, 0.004);

/* ---------- Geometrie ---------- */
const cache = new Map();
const memo = (key, make) => {
  let g = cache.get(key);
  if (!g) {
    g = make();
    if (g.index) g = g.toNonIndexed();
    for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
    cache.set(key, g);
  }
  return g;
};
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpC = new THREE.Color();
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export class Builder {
  constructor() { this.parts = { toon: [], glow: [], glass: [] }; this.lines = []; this.stack = [new THREE.Matrix4()]; }
  at(x, y, z, ry, fn) {
    if (typeof ry === 'function') { fn = ry; ry = 0; }
    const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(m));
    fn(this); this.stack.pop(); return this;
  }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, o = {}) {
    const g = geo.clone();
    tmpM.compose(V(x, y, z), tmpQ.setFromEuler(tmpE.set(rx, ry, rz)), o.s ? V(...o.s) : V(1, 1, 1));
    g.applyMatrix4(tmpM.premultiply(this.stack[this.stack.length - 1]));
    const pos = g.attributes.position, n = pos.count, col = new Float32Array(n * 3);
    g.computeBoundingBox();
    const y0 = g.boundingBox.min.y, dy = Math.max(1e-4, g.boundingBox.max.y - y0);
    tmpC.set(color);
    for (let i = 0; i < n; i++) {
      const f = o.glow ? 1 : 0.84 + 0.16 * ((pos.getY(i) - y0) / dy); // unten etwas dunkler, wie gemalt
      col[i * 3] = tmpC.r * f; col[i * 3 + 1] = tmpC.g * f; col[i * 3 + 2] = tmpC.b * f;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.parts[o.glow ? 'glow' : o.glass ? 'glass' : 'toon'].push(g);
    if (!o.noline && !o.glass) this.lines.push(g);
    return this;
  }
  // Quader mit weichen Kanten
  box(w, h, d, c, x, y, z, rx, ry, rz, o = {}) {
    const m = Math.min(w, h, d), r = o.r ?? Math.min(0.03, m * 0.28);
    const g = m < 0.012 || r === 0
      ? memo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d))
      : memo(`r${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, r > 0.05 ? 3 : 1, r));
    return this.add(g, c, x, y, z, rx, ry, rz, o);
  }
  cyl(rt, rb, h, c, x, y, z, rx, ry, rz, o = {}) {
    const n = o.n ?? (Math.max(rt, rb) > 0.12 ? 20 : 12);
    return this.add(memo(`c${rt},${rb},${h},${n},${o.open}`, () => new THREE.CylinderGeometry(rt, rb, h, n, 1, !!o.open)), c, x, y, z, rx, ry, rz, o);
  }
  sph(r, c, x, y, z, o = {}) {
    const n = o.n ?? (r > 0.12 ? 18 : 12);
    return this.add(memo(`s${r},${n}`, () => new THREE.SphereGeometry(r, n, Math.round(n * 0.7))), c, x, y, z, o.rx, o.ry, o.rz, o);
  }
  tor(R, r, c, x, y, z, rx, ry, rz, o = {}) {
    return this.add(memo(`t${R},${r},${o.arc}`, () => new THREE.TorusGeometry(R, r, 8, 22, o.arc ?? Math.PI * 2)), c, x, y, z, rx, ry, rz, o);
  }
  cone(r, h, c, x, y, z, rx, ry, rz, o = {}) { return this.cyl(0, r, h, c, x, y, z, rx, ry, rz, o); }
  cap(r, l, c, x, y, z, rx, ry, rz, o = {}) {
    return this.add(memo(`k${r},${l}`, () => new THREE.CapsuleGeometry(r, l, 5, 12)), c, x, y, z, rx, ry, rz, o);
  }
  lathe(pts, c, x, y, z, o = {}) {
    return this.add(memo('l' + pts.join(), () => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), o.n ?? 20)), c, x, y, z, o.rx, o.ry, o.rz, o);
  }
  extr(pts, depth, c, x, y, z, rx, ry, rz, o = {}) {
    return this.add(memo('e' + pts.join() + depth, () => {
      const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
      return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
    }), c, x, y, z, rx, ry, rz, o);
  }
  build({ outline = true, center = false, cast = true, line = LINE } = {}) {
    const group = new THREE.Group();
    let off = null;
    if (center) {
      const bb = new THREE.Box3();
      for (const k in this.parts) for (const g of this.parts[k]) { g.computeBoundingBox(); bb.union(g.boundingBox); }
      off = bb.getCenter(V());
      group.userData.size = bb.getSize(V());
    }
    let lg = null;
    if (outline && this.lines.length) {
      const src = this.lines.map(g => { // Umriss: Ecken zusammenlegen, damit die Hülle nicht aufreißt
        const h = new THREE.BufferGeometry(); h.setAttribute('position', g.attributes.position.clone());
        const m = mergeVertices(h, 1e-4); m.computeVertexNormals(); return m;
      });
      lg = mergeGeometries(src); if (off) lg.translate(-off.x, -off.y, -off.z);
    }
    for (const k of ['toon', 'glow', 'glass']) {
      if (!this.parts[k].length) continue;
      const g = mergeGeometries(this.parts[k]); if (off) g.translate(-off.x, -off.y, -off.z);
      const m = new THREE.Mesh(g, MAT[k]);
      m.castShadow = cast && k === 'toon'; m.receiveShadow = k === 'toon';
      if (k === 'glass') m.renderOrder = 2;
      group.add(m);
    }
    if (lg) { const l = new THREE.Mesh(lg, line); l.raycast = () => {}; l.userData.line = true; group.add(l); }
    return group;
  }
}
export function build(fn, o) { const b = new Builder(); fn(b); return b.build(o); }

/* ---------- Leinwand-Texturen ---------- */
export const FONT = '"Luckiest Guy", "Arial Black", sans-serif';
export const BODY = '"Nunito Variable", "Trebuchet MS", sans-serif';
export function canvasTex(w, h, draw, { repeat } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
// Mehrzeiliger Text, der sich selbst einpasst
export function drawText(g, text, x, y, maxW, maxH, { font = FONT, color = '#1f1a2e', size = 200, line = 1.12, align = 'center', weight = '' } = {}) {
  const lines = String(text).split('\n');
  let s = size;
  for (;;) {
    g.font = `${weight} ${s}px ${font}`;
    if (s < 8 || (Math.max(...lines.map(l => g.measureText(l).width)) <= maxW && lines.length * s * line <= maxH)) break;
    s *= 0.94;
  }
  g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
  const top = y - (lines.length * s * line) / 2 + (s * line) / 2;
  lines.forEach((l, i) => g.fillText(l, x, top + i * s * line + (font === FONT ? s * 0.06 : 0)));
  return s;
}

const rnd = seed => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const mix = (hex, amt) => { const c = new THREE.Color(hex); amt > 0 ? c.lerp(new THREE.Color(0xffffff), amt) : c.lerp(new THREE.Color(0x17102a), -amt); return '#' + c.getHexString(); };
export { mix, rnd };

// Kachelbare Muster: [Zeichenfunktion, Kachelgröße in Metern]
export const PATTERNS = {
  holz: [2, (g, S, c) => {
    const R = rnd(7); const n = 6, h = S / n;
    for (let i = 0; i < n; i++) {
      const off = (i % 2) * S / 2;
      for (let k = 0; k < 2; k++) {
        const x = (off + k * S / 2) % S; g.fillStyle = mix(c, (R() - 0.5) * 0.18); g.fillRect(x, i * h, S / 2, h);
        g.strokeStyle = mix(c, -0.14); g.lineWidth = 2;
        for (let j = 0; j < 3; j++) { const y = i * h + h * (0.2 + R() * 0.6), a = x + R() * S * 0.2; g.beginPath(); g.moveTo(a, y); g.lineTo(a + S * 0.12 + R() * S * 0.1, y); g.stroke(); }
        g.fillStyle = mix(c, -0.4); g.fillRect(x, i * h, 3, h);
      }
      g.fillStyle = mix(c, -0.4); g.fillRect(0, i * h, S, 3);
    }
  }],
  fliesen: [1.2, (g, S, c) => {
    const R = rnd(3), n = 4, h = S / n; g.fillStyle = mix(c, -0.22); g.fillRect(0, 0, S, S);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      g.fillStyle = mix(c, (R() - 0.4) * 0.1); g.beginPath(); g.roundRect(i * h + 3, j * h + 3, h - 6, h - 6, 8); g.fill();
      g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.roundRect(i * h + 12, j * h + 12, h * 0.4, 7, 4); g.fill();
    }
  }],
  schach: [1.6, (g, S, c, c2) => {
    const n = 4, h = S / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? c : (c2 ?? mix(c, 0.7)); g.fillRect(i * h, j * h, h, h); g.strokeStyle = 'rgba(31,26,46,.14)'; g.lineWidth = 3; g.strokeRect(i * h, j * h, h, h); }
  }],
  ziegel: [1.6, (g, S, c) => {
    const R = rnd(11), n = 8, h = S / n, w = S / 4; g.fillStyle = mix(c, -0.35); g.fillRect(0, 0, S, S);
    for (let i = 0; i < n; i++) for (let j = -1; j < 5; j++) { const v = (R() - 0.5) * 0.22; g.fillStyle = mix(c, v); g.beginPath(); g.roundRect(j * w + (i % 2) * w / 2 + 3, i * h + 3, w - 6, h - 6, 5); g.fill(); }
    // Rand links/rechts gleich halten
    for (let i = 1; i < n; i += 2) { g.fillStyle = mix(c, 0); g.fillRect(-1, i * h + 3, w / 2 - 2, h - 6); g.fillRect(S - w / 2 + 3, i * h + 3, w / 2, h - 6); }
  }],
  beton: [3, (g, S, c) => {
    const R = rnd(5); g.fillStyle = c; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 70; i++) { g.fillStyle = mix(c, (R() - 0.5) * 0.14); g.beginPath(); g.ellipse(40 + R() * (S - 80), 40 + R() * (S - 80), 6 + R() * 34, 4 + R() * 16, 0, 0, 7); g.fill(); }
    g.strokeStyle = mix(c, -0.28); g.lineWidth = 3; g.strokeRect(0, 0, S, S);
    for (const [x, y] of [[24, 24], [S - 24, 24], [24, S - 24], [S - 24, S - 24]]) { g.fillStyle = mix(c, -0.3); g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
  }],
  stein: [2.4, (g, S, c) => {
    const R = rnd(23), rows = 4, h = S / rows; g.fillStyle = mix(c, -0.42); g.fillRect(0, 0, S, S);
    for (let i = 0; i < rows; i++) { const cut = i % 2 ? [0, 0.3, 0.72, 1] : [0, 0.45, 1]; for (let k = 0; k < cut.length - 1; k++) { const x = cut[k] * S, w = (cut[k + 1] - cut[k]) * S; g.fillStyle = mix(c, (R() - 0.5) * 0.2); g.beginPath(); g.roundRect(x + 4, i * h + 4, w - 8, h - 8, 12); g.fill(); g.fillStyle = mix(c, 0.13); g.beginPath(); g.roundRect(x + 14, i * h + 11, w * 0.5, 6, 3); g.fill(); } }
  }],
  metall: [2, (g, S, c) => {
    g.fillStyle = mix(c, -0.35); g.fillRect(0, 0, S, S); const h = S / 2;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const gr = g.createLinearGradient(0, j * h, 0, j * h + h); gr.addColorStop(0, mix(c, 0.12)); gr.addColorStop(1, mix(c, -0.08)); g.fillStyle = gr; g.beginPath(); g.roundRect(i * h + 4, j * h + 4, h - 8, h - 8, 14); g.fill();
      g.fillStyle = mix(c, -0.32); for (const [a, b] of [[24, 24], [h - 24, 24], [24, h - 24], [h - 24, h - 24]]) { g.beginPath(); g.arc(i * h + a, j * h + b, 6, 0, 7); g.fill(); }
    }
  }],
  streifen: [1.2, (g, S, c, c2) => { const n = 6, w = S / n; for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? c : (c2 ?? mix(c, 0.12)); g.fillRect(i * w, 0, w + 1, S); } }],
  putz: [3, (g, S, c) => { const R = rnd(9); g.fillStyle = c; g.fillRect(0, 0, S, S); for (let i = 0; i < 26; i++) { g.strokeStyle = mix(c, (R() - 0.5) * 0.14); g.lineWidth = 5; g.lineCap = 'round'; const x = 60 + R() * (S - 120), y = 30 + R() * (S - 60); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 14 + R() * 30, y - 5); g.stroke(); } }],
  teppich: [1.5, (g, S, c, c2) => { g.fillStyle = c; g.fillRect(0, 0, S, S); const n = 4, h = S / n; g.fillStyle = c2 ?? mix(c, -0.14); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = i * h + h / 2, y = j * h + h / 2; g.beginPath(); g.moveTo(x, y - h * 0.3); g.lineTo(x + h * 0.3, y); g.lineTo(x, y + h * 0.3); g.lineTo(x - h * 0.3, y); g.fill(); } }],
  damast: [1.4, (g, S, c, c2) => { g.fillStyle = c; g.fillRect(0, 0, S, S); g.fillStyle = c2 ?? mix(c, 0.1); for (const [x, y] of [[S / 4, S / 4], [S * 0.75, S * 0.75]]) { for (let k = 0; k < 4; k++) { g.save(); g.translate(x, y); g.rotate(k * Math.PI / 2); g.beginPath(); g.ellipse(0, -S * 0.09, S * 0.045, S * 0.085, 0, 0, 7); g.fill(); g.restore(); } g.beginPath(); g.arc(x, y, S * 0.03, 0, 7); g.fill(); } }],
};
export function patternTex(name, c, c2) {
  const [m, fn] = PATTERNS[name];
  const t = canvasTex(512, 512, (g, S) => fn(g, S, typeof c === 'number' ? '#' + c.toString(16).padStart(6, '0') : c, typeof c2 === 'number' ? '#' + c2.toString(16).padStart(6, '0') : c2), { repeat: [1, 1] });
  t.userData.m = m; return t;
}
