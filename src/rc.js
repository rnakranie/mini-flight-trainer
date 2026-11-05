// DJI remote-controller link over Web Serial.
// Protocol (DUML) per the open-source RC-N1 reader: github.com/Miniontoby/DJI_RC-N1_SIMULATOR_FLY_DCL
const crc8T = new Uint8Array(256), crc16T = new Uint16Array(256);
for (let i = 0; i < 256; i++) {
  let a = i, b = i;
  for (let j = 0; j < 8; j++) { a = a & 1 ? (a >>> 1) ^ 0x8c : a >>> 1; b = b & 1 ? (b >>> 1) ^ 0x8408 : b >>> 1; }
  crc8T[i] = a; crc16T[i] = b;
}
export function crc8(buf, n, seed = 0x77) { let c = seed; for (let i = 0; i < n; i++) c = crc8T[(buf[i] ^ c) & 255]; return c; }
export function crc16(buf, n, seed = 0x3692) { let v = seed; for (let i = 0; i < n; i++) v = (v >>> 8) ^ crc16T[(buf[i] ^ v) & 255]; return v & 0xffff; }

export function buildDuml(src, dst, type, set, id, payload = [], seq = 0x34eb) {
  const len = 13 + payload.length, p = new Uint8Array(len);
  p[0] = 0x55; p[1] = len & 255; p[2] = (len >> 8) | 4; p[3] = crc8(p, 3);
  p[4] = src; p[5] = dst; p[6] = seq & 255; p[7] = (seq >> 8) & 255; p[8] = type; p[9] = set; p[10] = id;
  p.set(payload, 11);
  const c = crc16(p, len - 2); p[len - 2] = c & 255; p[len - 1] = c >> 8;
  return p;
}

const DEFAULT_MAP = {
  axes: { rh: { o: 13, s: 1 }, rv: { o: 16, s: 1 }, lv: { o: 19, s: 1 }, lh: { o: 22, s: 1 }, dial: { o: 25, s: 1 } },
  modes: null, // {byte, mask, C, N, S}
  buttons: {}, // name -> {byte, mask, value}
};
const load = () => { try { return JSON.parse(localStorage.getItem('rcmap')) || null; } catch { return null; } };

export class RCLink {
  constructor() {
    this.map = load() || structuredClone(DEFAULT_MAP);
    this.state = 'off'; this.message = 'Not connected';
    this.frame = null; this.lastFrame = 0; this.frames = 0; this.badCrc = 0; this.other = 0;
    this.buf = new Uint8Array(0); this.seq = 0x34eb; this.latest = new Map();
  }
  save() { try { localStorage.setItem('rcmap', JSON.stringify(this.map)); } catch {} }
  resetMap() { this.map = structuredClone(DEFAULT_MAP); this.save(); }
  get supported() { return 'serial' in navigator; }
  get live() { return this.state === 'on' && performance.now() - this.lastFrame < 1000; }

  async connect() {
    if (!this.supported) { this.message = 'This browser cannot reach USB ports. Open this file in Chrome or Edge.'; return false; }
    let port;
    try { port = await navigator.serial.requestPort(); }
    catch { this.message = 'No port was chosen. If the list was empty, see the troubleshooting tips.'; return false; }
    try { await port.open({ baudRate: 115200 }); }
    catch (e) { this.message = 'That port is busy. Close DJI Assistant or any other drone app, then try again.'; return false; }
    this.port = port; this.state = 'wait'; this.message = 'Port open. Waiting for stick data…'; this.frames = 0;
    this.writer = port.writable.getWriter();
    this.running = true;
    this.readLoop();
    this.opened = performance.now();
    this.lastEnable = performance.now(); this.send(0x40, 0x06, 0x24, [1]); // always request fast stick reports first
    this.timer = setInterval(() => this.tick(), 50);
    return true;
  }
  async disconnect() {
    this.running = false; clearInterval(this.timer);
    try { await this.reader?.cancel(); } catch {}
    try { this.writer?.releaseLock(); } catch {}
    try { await this.port?.close(); } catch {}
    this.state = 'off'; this.message = 'Not connected'; this.frame = null;
  }
  send(type, set, id, payload) {
    const pkt = buildDuml(0x0a, 0x06, type, set, id, payload, this.seq++);
    return this.writer.write(pkt).catch(() => {});
  }
  tick() {
    const now = performance.now();
    // Without simulator mode the RC reports sticks very slowly, so keep asking until data flows.
    if (now - this.lastFrame > 1000 && (!this.lastEnable || now - this.lastEnable > 1000)) { this.lastEnable = now; this.send(0x40, 0x06, 0x24, [1]); }
    this.send(0x40, 0x06, 0x01, []);
    if (this.state === 'wait' && now - this.opened > 4000) this.message = 'No stick data on this port. Disconnect and pick the other DJI COM port, and check the cable is in the bottom USB-C socket.';
    if (this.state === 'on' && now - this.lastFrame > 1500) this.message = 'Signal lost. Check the controller is still on.';
    else if (this.state === 'on') this.message = 'Controller connected';
  }
  async readLoop() {
    try {
      while (this.running && this.port.readable) {
        this.reader = this.port.readable.getReader();
        try {
          for (;;) { const { value, done } = await this.reader.read(); if (done) break; if (value) this.push(value); }
        } finally { this.reader.releaseLock(); }
      }
    } catch { /* unplugged */ }
    if (this.running) { this.state = 'off'; this.message = 'Controller unplugged. Reconnect the cable and press Connect.'; clearInterval(this.timer); this.running = false; try { await this.port.close(); } catch {} }
  }
  push(chunk) {
    const j = new Uint8Array(this.buf.length + chunk.length); j.set(this.buf); j.set(chunk, this.buf.length);
    let b = j, i = 0;
    while (i + 4 <= b.length) {
      if (b[i] !== 0x55) { i++; continue; }
      const len = b[i + 1] | ((b[i + 2] & 3) << 8);
      if (len < 13 || crc8(b.subarray(i, i + 3), 3) !== b[i + 3]) { i++; continue; }
      if (i + len > b.length) break;
      const pkt = b.subarray(i, i + len), c = crc16(pkt, len - 2);
      if (c !== (pkt[len - 2] | (pkt[len - 1] << 8))) { this.badCrc++; i++; continue; }
      this.latest.set(pkt[9] + ':' + pkt[10], pkt.slice());
      if (pkt[9] === 0x06 && pkt[10] === 0x01 && len >= 27) this.onFrame(pkt.slice());
      else this.other++;
      i += len;
    }
    this.buf = b.slice(i);
    if (this.buf.length > 4096) this.buf = this.buf.slice(-1024);
  }
  onFrame(pkt) {
    this.frame = pkt; this.lastFrame = performance.now(); this.frames++;
    if (this.state !== 'on') { this.state = 'on'; this.message = 'Controller connected'; }
  }
  u16(o) { return this.frame && o + 1 < this.frame.length ? this.frame[o] | (this.frame[o + 1] << 8) : 1024; }
  axis(name) {
    const a = this.map.axes[name]; if (!a) return 0;
    const v = (this.u16(a.o) - 1024) / 660 * a.s;
    const c = Math.max(-1, Math.min(1, v));
    return Math.abs(c) < 0.04 ? 0 : c;
  }
  // Camera dial: position learned from the user's own controller, in whichever packet carries it.
  dial() {
    const d = this.map.dial; if (!d) return this.axis('dial');
    const p = this.latest.get(d.key); if (!p || d.o + d.w > p.length) return 0;
    const val = d.w === 2 ? p[d.o] | (p[d.o + 1] << 8) : p[d.o];
    const v = Math.max(-1, Math.min(1, (val - d.n) / (d.e - d.n)));
    return Math.abs(v) < .08 ? 0 : v;
  }
  diag() {
    const o = { frames: this.frames, map: this.map, packets: {} };
    for (const [k, p] of this.latest) o.packets[k] = [...p].map(x => x.toString(16).padStart(2, '0')).join(' ');
    return JSON.stringify(o);
  }
  sticks() { return { lh: this.axis('lh'), lv: this.axis('lv'), rh: this.axis('rh'), rv: this.axis('rv'), dial: this.dial() }; }
  button(name) { const b = this.map.buttons[name]; return !!(b && this.frame && (this.frame[b.byte] & b.mask) === b.value); }
  modeSwitch() {
    const m = this.map.modes; if (!m || !this.frame) return null;
    const v = this.frame[m.byte] & m.mask;
    return v === m.C ? 'C' : v === m.S ? 'S' : v === m.N ? 'N' : null;
  }
  // bytes used by stick channels: never treat those as switches
  stickBytes() { const s = new Set(); for (const k of ['lv', 'lh', 'rv', 'rh']) { const a = this.map.axes[k]; s.add(a.o); s.add(a.o + 1); } const d = this.map.dial; if (d && d.key === '6:1') { s.add(d.o); s.add(d.o + d.w - 1); } return s; }
  raw() { return this.frame ? [...this.frame].map(x => x.toString(16).padStart(2, '0')).join(' ') : ''; }
}
