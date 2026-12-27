// Street names and places, laid over the view the way a satellite map does. Names only, no logos.
import * as THREE from 'three';
import { stZ, streetNo, AVENUES, BROADWAY, hitAt, terrain } from './nyc.js';
const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const FIFTH = 546, AVN = [['11th Ave', 'West End Ave'], ['10th Ave', 'Amsterdam Ave'], ['9th Ave', 'Columbus Ave'], ['8th Ave', 'Central Park West'], ['7th Ave'], ['6th Ave'], ['5th Ave'], ['Madison Ave'], ['Park Ave'], ['Lexington Ave'], ['3rd Ave'], ['2nd Ave']];
const avName = (i, z) => AVN[i][1] && z < 644 ? AVN[i][1] : AVN[i][0];
const stName = (n, x) => n === 59 && x > -311 && x < FIFTH ? 'Central Park South' : `${x < FIFTH ? 'W' : 'E'} ${ord(n)} St`;
export function whereAt(x, z) { let b = 0; AVENUES.forEach((a, i) => { if (Math.abs(a[0] - x) < Math.abs(AVENUES[b][0] - x)) b = i; }); return `${avName(b, z)} & ${stName(Math.round(streetNo(z)), x)}`; }
// kind, name, x, street (or z when given as [z]), height above ground
const P = (k, n, x, s, y = 9) => ({ k, n, x, z: Array.isArray(s) ? s[0] : stZ(s), y });
export const PLACES = [
  P('shop', 'Apple Fifth Avenue', 583, 58.5, 12), P('shop', 'Bergdorf Goodman', 522, 57.5, 14), P('shop', 'Tiffany & Co.', 574, 56.75, 16), P('shop', 'Louis Vuitton', 622, 56.8, 14), P('shop', 'Dior', 660, 57.2, 14), P('shop', 'Nordstrom', -140, 57.45, 16), P('shop', "Bloomingdale's", 1092, 59.5, 16), P('shop', 'Nike', 524, 52.3, 14), P('shop', 'Uniqlo', 524, 53.2, 14), P('shop', 'Cartier', 572, 52, 14), P('shop', 'Rolex', 572, 53.2, 14), P('shop', 'LEGO Store', 524, 51.3, 14), P('shop', 'Saks Fifth Avenue', 578, 49.5, 16), P('shop', 'Hermès', 688, 63, 12), P('shop', 'Ralph Lauren', 722, 71.8, 12), P('shop', 'Apple Upper East Side', 690, 74, 12), P('shop', 'Apple Upper West Side', -655, 67.3, 12), P('shop', "Zabar's", -1010, 80.4, 10), P('shop', 'The Shops at Columbus Circle', -350, 59.4, 20),
  P('see', 'The Plaza', 478, 58.6, 40), P('see', 'Carnegie Hall', -12, 56.6, 16), P('see', 'MoMA', 440, 53.5, 18), P('see', 'Rockefeller Center', 420, 49.6, 40), P('see', 'Radio City Music Hall', 268, 50.4, 18), P('see', "St. Patrick's Cathedral", 590, 50.5, 40), P('see', 'Lincoln Center', -700, 63.7, 20), P('see', 'American Museum of Natural History', -400, 79, 22), P('see', 'The Metropolitan Museum of Art', 455, 82, 22), P('see', 'Guggenheim Museum', 582, 88.5, 16), P('see', 'The Frick Collection', 588, 70.5, 12), P('see', 'The Dakota', -345, 72.45, 34), P('see', 'The San Remo', -360, 74.5, 120), P('see', 'Beacon Theatre', -915, 74.5, 14), P('see', 'Columbus Circle', -311, 59, 26),
  P('see', '432 Park Avenue', 793, [858], 430), P('see', 'Central Park Tower', -161, [761], 476), P('see', '111 West 57th St', 176, [757], 440), P('see', 'One57', 42, [762], 310), P('see', '220 Central Park South', -157, [684], 294), P('see', '53 West 53rd', 304, [1089], 324), P('see', 'Empire State Building', 432, [2693], 448),
  P('park', 'Sheep Meadow', 0, [0], 6), P('park', 'The Mall', 214, [-100], 26), P('park', 'Bethesda Fountain', 166, [-417], 9), P('park', 'The Lake', -130, [-560], 4), P('park', 'Bow Bridge', 24, [-517], 7), P('park', 'Strawberry Fields', -218, [-368], 8), P('park', 'The Ramble', 90, [-780], 26), P('park', 'Belvedere Castle', 26, [-983], 32), P('park', 'Great Lawn', 105, [-1282], 5), P('park', 'Jacqueline Kennedy Onassis Reservoir', 170, [-1865], 5), P('park', 'Wollman Rink', 255, [356], 7), P('park', 'Tavern on the Green', -219, [59], 14), P('park', 'Conservatory Water', 441, [-540], 6), P('park', 'Central Park Zoo', 430, [270], 12), P('park', 'Harlem Meer', 380, [-3305], 5), P('park', 'North Meadow', 40, [-2640], 6), P('park', 'The Pond', 420, [545], 5)];
const COL = { shop: '#3f8cff', see: '#c77dff', park: '#37b26c' };

export function makeLabels() {
  const scene = new THREE.Scene(), cache = new Map(), pool = [], N = 46, v = new THREE.Vector3(), w = new THREE.Vector3(), dir = new THREE.Vector3(); let t0 = 0, list = [];
  function tex(l, low) {
    const k = l.n + l.k + low, c = cache.get(k); if (c) return c; const el = document.createElement('canvas'), g = el.getContext('2d'), st = l.k === 'st' || l.k === 'av', f = `600 ${st ? 40 : 38}px "Segoe UI",system-ui,sans-serif`; g.font = f; const tw = g.measureText(l.n).width, pw = Math.ceil(tw + (st ? 44 : 78)), ph = 64; el.width = pw; el.height = ph; g.font = f; g.textBaseline = 'middle'; g.lineJoin = 'round';
    if (st && low) { g.fillStyle = '#0b6b43'; g.beginPath(); g.roundRect(3, 5, pw - 6, 54, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#fff'; g.fillText(l.n, 22, 34); }
    else { let x = 22; if (!st) { g.fillStyle = '#fff'; g.beginPath(); g.arc(25, 32, 17, 0, 7); g.fill(); g.fillStyle = COL[l.k]; g.beginPath(); g.arc(25, 32, 13, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(25, 32, 5, 0, 7); g.fill(); x = 52; } g.strokeStyle = 'rgba(8,12,16,.86)'; g.lineWidth = 9; g.strokeText(l.n, x, 33); g.fillStyle = '#fff'; g.fillText(l.n, x, 33); }
    const T = new THREE.CanvasTexture(el); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 4; const o = { T, a: pw / ph }; cache.set(k, o); if (cache.size > 260) { const [q, r] = cache.entries().next().value; r.T.dispose(); cache.delete(q); } return o;
  }
  for (let i = 0; i < N; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, sizeAttenuation: false, toneMapped: false, fog: false, opacity: 0 })); s.visible = false; scene.add(s); pool.push({ s, id: null, on: false }); }
  const blocked = (c, x, y, z) => { if (c.y > 460) return false; const L = Math.hypot(x - c.x, y - c.y, z - c.z), n = Math.min(60, Math.ceil(L / 9)); for (let i = 1; i < n; i++) { const f = i / n * .97, Y = c.y + (y - c.y) * f; const h = hitAt(c.x + (x - c.x) * f, Y, c.z + (z - c.z) * f); if (h && !h.r) return true; } return false; };
  function candidates(c, agl) {
    const out = [], R = Math.min(2600, 330 + agl * 7), gap = agl < 60 ? 1 : agl < 160 ? 2 : agl < 320 ? 4 : 8, n0 = Math.round(streetNo(c.z)), ns = Math.ceil(R / 79);
    for (const p of PLACES) { const d = Math.hypot(p.x - c.x, p.z - c.z); if (d < (p.y > 200 ? 3200 : R * (p.k === 'park' ? 1.5 : 1))) out.push({ ...p, id: p.n, y: (p.k === 'park' ? Math.max(terrain(p.x, p.z), 0) : 0) + p.y, d, pr: (p.k === 'shop' ? 0 : 60) + d * (p.y > 200 ? .3 : 1) }); }
    for (let n = Math.max(49, n0 - ns); n <= Math.min(110, n0 + ns); n++) {
      const z = stZ(n), zm = (stZ(n) + stZ(n + 1)) / 2;
      AVENUES.forEach((a, i) => { const d = Math.hypot(a[0] - c.x, zm - c.z); if (d < R && zm > a[2] && zm < a[3] && n % gap === 0) out.push({ k: 'av', n: avName(i, zm), id: 'a' + i + ',' + n, x: a[0], y: 5, z: zm, d, pr: 90 + d * 1.05 }); });
      if (agl < 330 && (agl < 160 || n % 2 === 0)) for (let i = 0; i < AVENUES.length - 1; i++) { const x = (AVENUES[i][0] + AVENUES[i + 1][0]) / 2; if (n > 59 && n < 110 && x > -311 && x < FIFTH) continue; const d = Math.hypot(x - c.x, z - c.z); if (d < R * .8) out.push({ k: 'st', n: stName(n, x), id: 's' + n + ',' + i, x, y: 5, z, d, pr: 130 + d * 1.2 }); }
    }
    for (let i = 0; i < BROADWAY.length - 1; i++) { const a = BROADWAY[i], b = BROADWAY[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 60; s < L; s += 160 * Math.sqrt(gap)) { const x = a[0] + (b[0] - a[0]) * s / L, z = a[1] + (b[1] - a[1]) * s / L, d = Math.hypot(x - c.x, z - c.z); if (d < R) out.push({ k: 'av', n: 'Broadway', id: 'b' + i + ',' + (s | 0), x, y: 5, z, d, dx: b[0] - a[0], dz: b[1] - a[1], pr: 80 + d }); } }
    return out.sort((p, q) => p.pr - q.pr);
  }
  return {
    scene, on: true,
    update(cam, t, W, H, agl) {
      const steep = cam.getWorldDirection(dir).y < -.42, low = !steep;
      if (t - t0 > .22 || t < t0) {
        t0 = t; const boxes = [], used = {}; list = []; const ph = Math.max(17, Math.min(25, H / 38));
        for (const l of candidates(cam.position, agl)) {
          if (list.length >= N) break; if (l.d < 6) continue; v.set(l.x, l.y, l.z); w.copy(v).sub(cam.position); if (w.dot(dir) < 4) continue; v.project(cam); if (Math.abs(v.x) > .97 || Math.abs(v.y) > .9) continue; if ((used[l.n] || 0) >= (l.k === 'av' ? 3 : 2)) continue;
          const T = tex(l, low), hh = ph * (l.k === 'st' ? .86 : 1), ww = T.a * hh; let rot = 0; if (steep && (l.k === 'av' || l.k === 'st')) { const x0 = v.x, y0 = v.y; w.set(l.x + (l.dx ? Math.sign(l.dx) * 8 : l.k === 'st' ? 10 : 0), l.y, l.z + (l.dx ? l.dz / Math.abs(l.dx) * 8 : l.k === 'av' ? 10 : 0)).project(cam); rot = Math.atan2((w.y - y0) * H, (w.x - x0) * W); if (rot > Math.PI / 2) rot -= Math.PI; if (rot < -Math.PI / 2) rot += Math.PI; }
          const cs = Math.abs(Math.cos(rot)), sn = Math.abs(Math.sin(rot)), bw = (ww * cs + hh * sn) / 2 + 5, bh = (ww * sn + hh * cs) / 2 + 3, X = (v.x + 1) / 2 * W, Y = (1 - v.y) / 2 * H; if (boxes.some(b => Math.abs(b[0] - X) < b[2] + bw && Math.abs(b[1] - Y) < b[3] + bh)) continue; if (blocked(cam.position, l.x, l.y + 2, l.z)) continue;
          boxes.push([X, Y, bw, bh]); used[l.n] = (used[l.n] || 0) + 1; list.push({ ...l, T, hh, rot });
        }
        const want = new Map(list.map(l => [l.id, l])); for (const p of pool) { p.on = want.has(p.id); if (p.on) { p.l = want.get(p.id); want.delete(p.id); } } for (const l of want.values()) { const p = pool.find(p => !p.on && p.s.material.opacity < .03) || pool.find(p => !p.on); if (!p) break; p.id = l.id; p.l = l; p.on = true; p.s.material.opacity = 0; }
      }
      const u = 2 * Math.tan(cam.fov * Math.PI / 360) / H; for (const p of pool) { const m = p.s.material; m.opacity += ((p.on ? 1 : 0) - m.opacity) * .16; p.s.visible = m.opacity > .02 && !!p.l; if (!p.s.visible) continue; if (m.map !== p.l.T.T) { m.map = p.l.T.T; m.needsUpdate = true; } p.s.position.set(p.l.x, p.l.y, p.l.z); m.rotation = p.l.rot; p.s.scale.set(p.l.hh * p.l.T.a * u, p.l.hh * u, 1); }
    },
  };
}
