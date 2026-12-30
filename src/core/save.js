const KEY = 'escape-room-fuer-idioten';
const fresh = () => ({ v: 1, rooms: {}, set: { ton: true, musik: true, stimme: 'sprache', quali: 'auto', maus: 1, level: null } });
let data = fresh();
try { const d = JSON.parse(localStorage.getItem(KEY)); if (d?.v === 1) data = { ...fresh(), ...d, set: { ...fresh().set, ...d.set } }; } catch { /* privat surfende Idioten */ }
export const save = {
  get d() { return data; }, get set() { return data.set; },
  room(id) { return data.rooms[id] ?? { done: false, secret: false, best: null, falsch: null, wege: [], versuche: 0 }; },
  put(id, patch) { data.rooms[id] = { ...this.room(id), ...patch }; this.write(); },
  write() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* egal */ } },
  reset() { const s = data.set; data = fresh(); data.set = s; this.write(); },
};
