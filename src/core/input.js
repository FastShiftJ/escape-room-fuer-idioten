// Tastatur + Maus (Pointer Lock, mit Zieh-Ersatz) und Touch (Joystick links, Umsehen rechts, Antippen)
import { save } from './save.js';
export class Input {
  constructor(canvas, stick, cb) {
    this.c = canvas; this.cb = cb; this.keys = new Set(); this.move = { x: 0, y: 0 }; this.touch = matchMedia('(pointer: coarse)').matches; this.enabled = false; this.lockOk = 'requestPointerLock' in canvas; this.locked = false; this.ptr = new Map(); this.stick = stick; this.knob = stick.firstElementChild;
    addEventListener('keydown', e => {
      if (e.target.closest?.('input,select')) return;
      if (e.repeat) { if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault(); return; }
      this.keys.add(e.code); if (cb.key(e.code, e)) e.preventDefault();
    });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.endStick(); });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('pointerdown', e => this.down(e)); addEventListener('pointermove', e => this.moveEv(e)); addEventListener('pointerup', e => this.up(e)); addEventListener('pointercancel', e => this.up(e, true));
    canvas.addEventListener('wheel', e => { e.preventDefault(); cb.wheel(Math.sign(e.deltaY)); }, { passive: false });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; if (was) this.lastUnlock = performance.now(); else this.lockErr = 0; this.locked = document.pointerLockElement === canvas; if (was && !this.locked && !this.wantUnlock) cb.unlocked(); this.wantUnlock = false; });
    document.addEventListener('pointerlockerror', () => { if (performance.now() - (this.lastUnlock ?? -9e9) > 1800 && ++this.lockErr >= 2) this.lockOk = false; });
    for (const ev of ['gesturestart', 'dblclick']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });
    this.lockErr = 0;
  }
  lock() {
    if (this.touch || !this.lockOk || this.locked) return;
    try { this.c.requestPointerLock()?.catch?.(() => {}); } catch { this.lockOk = false; }
  }
  unlock() { if (this.locked) { this.wantUnlock = true; document.exitPointerLock(); } }
  down(e) {
    this.cb.gesture();
    if (e.pointerType === 'touch') { if (!this.touch) { this.touch = true; this.cb.mode(); } } else if (e.pointerType === 'mouse' && this.touch) { this.touch = false; this.cb.mode(); }
    if (!this.enabled) return;
    if (e.pointerType === 'mouse') {
      if (this.locked) { if (e.button === 0) this.cb.use(null); else if (e.button === 2) this.cb.throw(); return; }
      if (this.lockOk) this.lock();
      if (e.button === 2) { this.cb.throw(); return; }
    }
    const left = e.pointerType === 'touch' && e.clientX < innerWidth * 0.42 && e.clientY > innerHeight * 0.3 && ![...this.ptr.values()].some(p => p.stick);
    const p = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), stick: left, far: 0, mouse: e.pointerType === 'mouse', lockTry: e.pointerType === 'mouse' && this.lockOk };
    this.ptr.set(e.pointerId, p);
    if (left) { const m = 62; p.x0 = Math.max(m, p.x0); p.y0 = Math.min(innerHeight - m, p.y0); this.stick.style.transform = `translate(${p.x0 - 60}px,${p.y0 - 60}px)`; this.stick.classList.add('an'); this.knob.style.transform = ''; }
  }
  moveEv(e) {
    if (this.locked && e.pointerType === 'mouse') { if (this.enabled || this.cb.spinning()) this.cb.look(e.movementX * 0.0023 * save.set.maus, e.movementY * 0.0023 * save.set.maus); return; }
    const p = this.ptr.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; p.far = Math.max(p.far, Math.hypot(p.x - p.x0, p.y - p.y0));
    if (p.stick) {
      let x = p.x - p.x0, y = p.y - p.y0; const l = Math.hypot(x, y), R = 46; if (l > R) { x *= R / l; y *= R / l; }
      this.knob.style.transform = `translate(${x}px,${y}px)`; const m = Math.min(1, l / R), k = m < 0.16 ? 0 : 1; this.move.x = k * x / R; this.move.y = k * y / R;
    } else if (this.enabled) { const s = (p.mouse ? 0.004 : 0.0052) * save.set.maus; this.cb.look(dx * s, dy * s); }
  }
  up(e, cancel) {
    const p = this.ptr.get(e.pointerId); if (!p) return; this.ptr.delete(e.pointerId); if (p.stick) this.endStick();
    if (!cancel && !p.lockTry && this.enabled && p.far < 12 && performance.now() - p.t < 330) this.cb.use({ x: e.clientX, y: e.clientY });
  }
  endStick() { this.move.x = this.move.y = 0; this.stick.classList.remove('an'); for (const [k, p] of this.ptr) if (p.stick) this.ptr.delete(k); }
  setEnabled(v) { this.enabled = v; if (!v) { this.ptr.clear(); this.endStick(); } }
  axes() {
    const k = this.keys; let x = this.move.x, y = this.move.y;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1; if (k.has('KeyD') || k.has('ArrowRight')) x += 1; if (k.has('KeyW') || k.has('ArrowUp')) y -= 1; if (k.has('KeyS') || k.has('ArrowDown')) y += 1;
    const l = Math.hypot(x, y); return l > 1 ? { x: x / l, y: y / l } : { x, y };
  }
}
