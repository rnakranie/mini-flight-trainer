import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
export const WATER_Y = -0.6;

/* ── terrain ── */
const RIVER = [[-1100, -340], [-420, -200], [-300, -90], [-220, 10], [-145, 75]];
const STREAM = [[-145, 75], [-90, 30], [-40, -35]];
const LAKE = { x: -145, z: 75, r: 42 }, POND = { x: -40, z: -35, r: 11 };
const distSeg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const distLine = (x, z, L) => { let d = 1e9; for (let i = 0; i + 1 < L.length; i++) d = Math.min(d, distSeg(x, z, L[i], L[i + 1])); return d; };
const noise = (x, z) => Math.sin(x * .013 + 1.3) * Math.sin(z * .017) + .5 * Math.sin(x * .031 + z * .023) + .25 * Math.sin(x * .067 - z * .059);
const FLATS = []; // {x,z,r,h}
function rawHeight(x, z) {
  const r = Math.hypot(x, z), jw = sm(-70, -190, x);
  let h = (noise(x, z) + 1.1) * (2.5 + 20 * jw) * sm(90, 170, r) * (1 - sm(35, 70, x));
  h += sm(820, 1200, r) * (120 + 90 * Math.sin(Math.atan2(z, x) * 7) + 30 * noise(x * 2, z * 2));
  h += 46 * Math.exp(-((x + 205) ** 2 + (z - 100) ** 2) / (2 * 38 * 38)); // waterfall hill
  return h;
}
export function terrain(x, z) {
  let h = rawHeight(x, z);
  const dr = distLine(x, z, RIVER), ds = distLine(x, z, STREAM), dl = Math.hypot(x - LAKE.x, z - LAKE.z), dp = Math.hypot(x - POND.x, z - POND.z);
  h = mix(Math.min(h, 2 + h * .2), h, sm(16, 75, dr));
  for (const f of FLATS) h = mix(f.h, h, sm(f.r, f.r * 1.6, Math.hypot(x - f.x, z - f.z)));
  h = mix(-3, h, sm(5, 11, dr));
  h = mix(-2, h, sm(1.8, 4.5, ds));
  h = mix(-3, h, sm(LAKE.r * .78, LAKE.r * 1.15, dl));
  h = mix(-2.4, h, sm(POND.r * .7, POND.r * 1.2, dp));
  return h;
}
export const zoneAt = (x, z) => (x > 62 ? 'City' : x < -85 ? 'Jungle' : 'Garden');

/* ── colliders ── */
const CELL = 16, grid = new Map(), EMPTY = [];
const key = (i, j) => i * 100003 + j;
export const colliders = [];
function addCollider(c) {
  colliders.push(c);
  const hx = (c.r || c.hx) + 1, hz = (c.r || c.hz) + 1;
  for (let i = Math.floor((c.x - hx) / CELL); i <= Math.floor((c.x + hx) / CELL); i++) for (let j = Math.floor((c.z - hz) / CELL); j <= Math.floor((c.z + hz) / CELL); j++) {
    const k = key(i, j); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(c);
  }
  return c;
}
const near = (x, z) => grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || EMPTY;
const SKIN = .2, TOP = .2;
export function hitAt(x, y, z) {
  for (const c of near(x, z)) {
    if (y > c.h) continue;
    if (c.r) { const d = Math.hypot(x - c.x, z - c.z), rad = c.cb !== undefined && y > c.cb ? c.r : c.tr ?? c.r; if (d < rad + SKIN) return c; }
    else if (y > (c.b || -9) && y < c.h - TOP && Math.abs(x - c.x) < c.hx + SKIN && Math.abs(z - c.z) < c.hz + SKIN) return c;
  }
  return null;
}
// What the drone would rest on here: terrain, water, or the top of anything flat beneath it.
export function surfaceAt(x, y, z) {
  const t = terrain(x, z); let h = Math.max(t, WATER_Y), box = null, water = t < WATER_Y;
  for (const c of near(x, z)) {
    if (c.r || Math.abs(x - c.x) > c.hx || Math.abs(z - c.z) > c.hz) continue;
    if (y >= c.h - TOP && c.h >= h) { h = c.h; box = c; water = false; }
  }
  return { h, box, water };
}
export function highestOnLine(ax, az, bx, bz) {
  const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 5); let top = 0;
  for (let i = 0; i <= n; i++) { const x = mix(ax, bx, i / n), z = mix(az, bz, i / n); top = Math.max(top, terrain(x, z)); for (const c of near(x, z)) top = Math.max(top, c.h); }
  return top;
}

/* ── helpers ── */
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function tex(size, paint, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size; paint(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v4 = new THREE.Vector3(), s4 = new THREE.Vector3(), e4 = new THREE.Euler(), col = new THREE.Color();
function setInst(mesh, i, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) { e4.set(rx, ry, rz); q4.setFromEuler(e4); m4.compose(v4.set(x, y, z), q4, s4.set(sx, sy, sz)); mesh.setMatrixAt(i, m4); }
function inst(scene, geo, mat, n, cast = true) { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = cast; m.receiveShadow = false; m.frustumCulled = false; scene.add(m); return m; }
const sway = { value: 0 }, swayStrength = { value: .25 };
function swayMat(params) {
  const mat = new THREE.MeshLambertMaterial(params);
  mat.onBeforeCompile = sh => {
    sh.uniforms.uT = sway; sh.uniforms.uW = swayStrength;
    sh.vertexShader = 'uniform float uT;uniform float uW;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      float ph = instanceMatrix[3][0] * .13 + instanceMatrix[3][2] * .09;
      transformed.x += sin(uT * 1.4 + ph) * uW * .08 * max(position.y, 0.);
      transformed.z += cos(uT * 1.1 + ph) * uW * .06 * max(position.y, 0.);
      #endif`);
  };
  return mat;
}
function boxGeo(w, h, d, x, y, z) { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; }
function solid(scene, geo, color, opts = {}) { const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, ...opts })); m.castShadow = opts.noCast ? false : true; m.receiveShadow = true; delete m.material.noCast; scene.add(m); return m; }

export const TIMES = {
  day: { label: 'Day', top: 0x4b92d8, bot: 0xcfe6f2, fog: 0xc7e0ee, sun: 0xfff1d6, sunI: 2.5, hemi: 1.45, ground: 0x5d7040, dir: [70, 170, 50], glow: 0, stars: 0, disc: 0xfff6d8 },
  sunset: { label: 'Golden hour', top: 0x41608f, bot: 0xf6b478, fog: 0xe6b48e, sun: 0xffb06a, sunI: 2.2, hemi: .95, ground: 0x6a5a40, dir: [-150, 42, 70], glow: .55, stars: 0, disc: 0xffd9a0 },
  night: { label: 'Night', top: 0x050a1c, bot: 0x18233f, fog: 0x141c30, sun: 0x8ea8d8, sunI: .55, hemi: .34, ground: 0x1a2030, dir: [-60, 130, -90], glow: 1, stars: 1, disc: 0xdfe8ff },
};

export function buildWorld(scene) {
  const W = { places: [], orbs: [], zone: 'Garden', time: 'day' };
  const hemi = new THREE.HemisphereLight(0xdcefff, 0x5d7040, 1.45), sun = new THREE.DirectionalLight(0xfff1d6, 2.5);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 520 }); sun.shadow.bias = -.0007;
  scene.add(hemi, sun, sun.target); W.sun = sun; W.hemi = hemi;
  scene.fog = new THREE.Fog(0xc7e0ee, 180, 950);

  /* sky */
  const skyU = { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, disc: { value: new THREE.Color() }, stars: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 18), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 top,bot,sunDir,disc;uniform float stars;
      float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
      void main(){vec3 n=normalize(d);float t=pow(clamp(n.y*1.3+.05,0.,1.),.55);vec3 c=mix(bot,top,t);
      float s=max(dot(n,sunDir),0.);c+=disc*(pow(s,900.)*1.6+pow(s,18.)*.22);
      if(stars>0.){vec3 g=floor(n*260.);float r=h(g);if(r>.994&&n.y>0.)c+=vec3(.9)*stars*(r-.994)/.006;}
      gl_FragColor=vec4(c,1.);}`,
  }));
  scene.add(sky); W.sky = sky;
  const clouds = [], cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: .86, fog: false });
  for (let i = 0; i < 34; i++) {
    const g = new THREE.Group(), n = 3 + Math.floor(rnd() * 4);
    for (let k = 0; k < n; k++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), cloudMat); b.scale.set(16 + rnd() * 26, 6 + rnd() * 6, 12 + rnd() * 18); b.position.set((k - n / 2) * 18, rnd() * 4, (rnd() - .5) * 16); g.add(b); }
    g.position.set((rnd() - .5) * 1800, 170 + rnd() * 110, (rnd() - .5) * 1800); scene.add(g); clouds.push(g);
  }

  /* landmark footprints flatten terrain, so register before building it */
  const TEMPLE = { x: -300, z: 80 }, TREEHOUSE = { x: -210, z: -130 }, LOOKOUT = { x: -212, z: 88 };
  FLATS.push({ x: TEMPLE.x, z: TEMPLE.z, r: 34, h: 6 }, { x: TREEHOUSE.x, z: TREEHOUSE.z, r: 12, h: 5 });

  /* ground */
  const groundGeo = new THREE.PlaneGeometry(2800, 2800, 340, 340); groundGeo.rotateX(-Math.PI / 2);
  const P = groundGeo.attributes.position, colors = new Float32Array(P.count * 3);
  const cGarden = new THREE.Color(0x76a64c), cMeadow = new THREE.Color(0x87a854), cJungle = new THREE.Color(0x355f2c), cSand = new THREE.Color(0xb7a877), cRock = new THREE.Color(0x76787a), cCity = new THREE.Color(0x5f7a4b), c = new THREE.Color();
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i), h = terrain(x, z); P.setY(i, h);
    c.copy(cGarden).lerp(cMeadow, sm(70, 200, Math.hypot(x, z))).lerp(cJungle, sm(-70, -170, x)).lerp(cCity, sm(50, 80, x));
    c.lerp(cRock, sm(70, 150, h)); c.lerp(cSand, 1 - sm(-.9, .55, h));
    const j = (Math.sin(x * .9) * Math.sin(z * 1.1) + Math.sin(x * .23 + z * .31)) * .035; colors[i * 3] = c.r + j; colors[i * 3 + 1] = c.g + j; colors[i * 3 + 2] = c.b + j;
  }
  groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3)); groundGeo.computeVertexNormals();
  const grassTex = tex(512, (g, s) => { g.fillStyle = '#d9d9d9'; g.fillRect(0, 0, s, s); for (let i = 0; i < 12000; i++) { const v = 180 + rnd() * 75 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(rnd() * s, rnd() * s, 1 + rnd() * 4, 1 + rnd() * 4); } }, 280, 280);
  const ground = new THREE.Mesh(groundGeo, new THREE.MeshLambertMaterial({ map: grassTex, vertexColors: true })); ground.receiveShadow = true; scene.add(ground);

  /* water */
  const waterTex = tex(256, (g, s) => { g.fillStyle = '#3f7fa3'; g.fillRect(0, 0, s, s); g.strokeStyle = 'rgba(210,235,250,.25)'; for (let i = 0; i < 70; i++) { g.lineWidth = 1 + rnd() * 1.5; const x = rnd() * s, y = rnd() * s; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 12, y - 4, x + 26, y); g.stroke(); } }, 90, 90);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(2800, 2800), new THREE.MeshStandardMaterial({ map: waterTex, roughness: .22, metalness: .35, transparent: true, opacity: .93 }));
  water.rotation.x = -Math.PI / 2; water.position.y = WATER_Y; scene.add(water);

  /* home pad */
  const padTex = tex(512, (g, s) => { g.fillStyle = '#31363c'; g.beginPath(); g.arc(s / 2, s / 2, s / 2, 0, 7); g.fill(); g.strokeStyle = '#f4b83f'; g.lineWidth = 14; g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 22, 0, 7); g.stroke(); g.fillStyle = '#fff'; g.font = 'bold 280px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', s / 2, s / 2 + 12); });
  const pad = new THREE.Mesh(new THREE.CircleGeometry(1.5, 48), new THREE.MeshLambertMaterial({ map: padTex, transparent: true })); pad.rotation.x = -Math.PI / 2; pad.position.y = .03; pad.receiveShadow = true; scene.add(pad);

  /* city */
  const X0 = 76, Z0 = -300, CELLSZ = 60, NX = 7, NZ = 10, ST = 14, BL = CELLSZ - ST;
  const cityTex = tex(512, (g, s) => {
    const k = s / CELLSZ, a = ST * k;
    g.fillStyle = '#44474c'; g.fillRect(0, 0, s, s); g.fillStyle = '#8c8e8c'; g.fillRect(a - 3 * k, a - 3 * k, s - a + 3 * k, s - a + 3 * k);
    g.fillStyle = '#5c6a53'; g.fillRect(a, a, s - a, s - a);
    g.fillStyle = '#e8e3c8'; for (let i = 0; i < 12; i++) { g.fillRect(a / 2 - 1, i * k * 5, 2, k * 2.4); g.fillRect(i * k * 5, a / 2 - 1, k * 2.4, 2); }
    g.fillStyle = '#f2f2f2'; for (let i = 0; i < 6; i++) { g.fillRect(a + 1 + i * 8, a - 9, 4, 8); g.fillRect(a - 9, a + 1 + i * 8, 8, 4); }
  }, NX + 1, NZ + 1);
  const cw = (NX + 1) * CELLSZ, cd = (NZ + 1) * CELLSZ, cx0 = X0 - ST - 0, cz0 = Z0 - ST - 0;
  const cityPlane = new THREE.Mesh(new THREE.PlaneGeometry(cw, cd), new THREE.MeshLambertMaterial({ map: cityTex })); cityPlane.rotation.x = -Math.PI / 2; cityPlane.position.set(cx0 + cw / 2, .03, cz0 + cd / 2); cityPlane.receiveShadow = true; scene.add(cityPlane);

  const winTex = (lit) => tex(512, (g, s) => {
    const n = 8, c = s / n; g.fillStyle = lit ? '#000' : '#fff'; g.fillRect(0, 0, s, s);
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
      if (lit) { if (rnd() < .42) { g.fillStyle = ['#ffd98a', '#fff0c4', '#ffc56b', '#cfe6ff'][(rnd() * 4) | 0]; g.fillRect(a * c + c * .2, b * c + c * .2, c * .6, c * .58); } }
      else { g.fillStyle = `rgb(${50 + rnd() * 25 | 0},${70 + rnd() * 30 | 0},${95 + rnd() * 35 | 0})`; g.fillRect(a * c + c * .2, b * c + c * .2, c * .6, c * .58); }
    }
  });
  const wallMat = new THREE.MeshLambertMaterial({ map: winTex(false), emissiveMap: winTex(true), emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true });
  const walls = [], roofs = [], parapets = [], details = [];
  const palette = [0xc9b79c, 0xa8b3bb, 0xc78f6e, 0xd9d2c1, 0xb8a48f, 0x9fa9a6, 0x8fa0ad, 0xbdc6cf, 0xa39484, 0x7f8c99];
  function addBuilding(x, z, w, d, h, color, name = 'a rooftop', { helipad = false, rooftop = true } = {}) {
    col.set(color);
    const sides = [[w, 0, d / 2, 0], [w, 0, -d / 2, Math.PI], [d, w / 2, 0, Math.PI / 2], [d, -w / 2, 0, -Math.PI / 2]];
    for (const [sw, ox, oz, ry] of sides) {
      const p = new THREE.PlaneGeometry(sw, h); const uv = p.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(sw / 3.4)) / 8, uv.getY(i) * Math.max(1, Math.round(h / 3.4)) / 8);
      p.rotateY(ry); p.translate(x + ox, h / 2, z + oz);
      const arr = new Float32Array(p.attributes.position.count * 3); for (let i = 0; i < arr.length; i += 3) { arr[i] = col.r; arr[i + 1] = col.g; arr[i + 2] = col.b; } p.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      p.deleteAttribute('normal'); p.computeVertexNormals(); walls.push(p);
    }
    const r = new THREE.PlaneGeometry(w, d); r.rotateX(-Math.PI / 2); r.translate(x, h, z); roofs.push(r);
    const t = .22, ph = .35; // low, decorative parapet
    parapets.push(boxGeo(w, ph, t, x, h + ph / 2, z + d / 2 - t / 2), boxGeo(w, ph, t, x, h + ph / 2, z - d / 2 + t / 2), boxGeo(t, ph, d, x + w / 2 - t / 2, h + ph / 2, z), boxGeo(t, ph, d, x - w / 2 + t / 2, h + ph / 2, z));
    const box = addCollider({ x, z, hx: w / 2, hz: d / 2, h, name });
    if (helipad) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(Math.min(w, d) * .38, 32), new THREE.MeshLambertMaterial({ map: padTex, transparent: true })); m.rotation.x = -Math.PI / 2; m.position.set(x, h + .03, z); scene.add(m);
    } else if (rooftop && w > 11 && d > 11) {
      const n = 1 + Math.floor(rnd() * 3);
      for (let i = 0; i < n; i++) {
        const ux = x + (rnd() - .5) * (w - 6), uz = z + (rnd() - .5) * (d - 6), ww = 1.6 + rnd() * 2, dd = 1.6 + rnd() * 2, hh = 1 + rnd() * 1.4;
        details.push(boxGeo(ww, hh, dd, ux, h + hh / 2, uz)); addCollider({ x: ux, z: uz, hx: ww / 2, hz: dd / 2, h: h + hh, name: 'a rooftop unit' });
      }
    }
    return box;
  }
  const parkBlocks = new Set(['1,2', '4,6', '5,1']);
  const blockPos = (i, j) => [X0 + i * CELLSZ + BL / 2, Z0 + j * CELLSZ + BL / 2];
  const PLAZA = { i: 3, j: 5 };
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    const k = `${i},${j}`; if (parkBlocks.has(k) || (i === PLAZA.i && j === PLAZA.j)) continue;
    const [bx, bz] = blockPos(i, j), dn = Math.hypot(bx - 270, bz - 30), tall = Math.exp(-(dn * dn) / (2 * 150 * 150));
    const split = rnd(); const cols = split < .35 ? 1 : 2, rows = split < .6 ? 1 : 2;
    for (let a = 0; a < cols; a++) for (let b = 0; b < rows; b++) {
      const w = BL / cols - 3, d = BL / rows - 3, x = bx - BL / 2 + (a + .5) * BL / cols, z = bz - BL / 2 + (b + .5) * BL / rows;
      addBuilding(x, z, w * (.8 + rnd() * .2), d * (.8 + rnd() * .2), 8 + rnd() * 10 + rnd() * rnd() * 80 * tall, palette[(rnd() * palette.length) | 0], 'a rooftop', { helipad: rnd() < .12 });
    }
  }
  const [sx, sz] = blockPos(PLAZA.i, PLAZA.j);
  W.places.push({ id: 'tower', name: 'Sky Tower helipad', desc: 'The tallest roof in the city', box: addBuilding(sx, sz, 30, 30, 104, 0x6d8499, 'the Sky Tower helipad', { helipad: true }), zone: 'City' });
  // Ferris wheel in a park block
  const [fx, fz] = blockPos(4, 6); const ferris = new THREE.Group(); ferris.position.set(fx, 22, fz);
  const steel = new THREE.MeshLambertMaterial({ color: 0xd8dde2 }); const cabinMat = new THREE.MeshLambertMaterial({ color: 0xe5564b });
  ferris.add(new THREE.Mesh(new THREE.TorusGeometry(18, .3, 8, 48), steel));
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, sp = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, 36, 5), steel); sp.rotation.z = a; ferris.add(sp); const cb = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), i % 2 ? cabinMat : new THREE.MeshLambertMaterial({ color: 0xf2b53d })); cb.position.set(Math.cos(a) * 18, Math.sin(a) * 18 - 1.2, 0); ferris.add(cb); }
  ferris.traverse(o => { o.castShadow = true; }); scene.add(ferris);
  solid(scene, mergeGeometries([boxGeo(.8, 24, .8, fx - 1, 11, fz - 1.6), boxGeo(.8, 24, .8, fx - 1, 11, fz + 1.6), boxGeo(.8, 24, .8, fx + 1, 11, fz + 1.6)]), 0x8d9299);
  addCollider({ x: fx, z: fz, hx: 19, hz: 2, h: 41, name: 'the Ferris wheel' });
  // Billboard-style neon rooftops signs add night life
  if (walls.length) { const w = new THREE.Mesh(mergeGeometries(walls), wallMat); w.castShadow = w.receiveShadow = true; scene.add(w); W.wallMat = wallMat; }
  solid(scene, mergeGeometries(roofs), 0x70747a);
  solid(scene, mergeGeometries(parapets), 0x8b8d90);
  solid(scene, mergeGeometries(details), 0xa0a4a8);

  /* lamps */
  const lampSpots = [];
  for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) { const x = X0 + i * CELLSZ - ST - 1.2 + ST + 2.2, z = Z0 + j * CELLSZ - ST - 1.2 + ST + 2.2; lampSpots.push([x - 2, z - 2]); }
  for (const [x, z] of [[-14, 14], [14, 14], [-14, -14], [14, -14], [-34, 8], [-34, -14], [34, 8]]) lampSpots.push([x, z]);
  const poles = inst(scene, new THREE.CylinderGeometry(.06, .09, 5, 6), new THREE.MeshLambertMaterial({ color: 0x3a3e42 }), lampSpots.length, false);
  W.lampMat = new THREE.MeshBasicMaterial({ color: 0x6b6b66 });
  const bulbs = inst(scene, new THREE.SphereGeometry(.22, 8, 6), W.lampMat, lampSpots.length, false);
  lampSpots.forEach(([x, z], i) => { setInst(poles, i, x, 2.5, z, 1, 1, 1); setInst(bulbs, i, x, 5.1, z, 1, 1, 1); addCollider({ x, z, r: .15, h: 5.2, name: 'a street lamp' }); });
  // Glow pools under lamps, visible at night
  const glowTex = tex(128, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, 'rgba(255,214,150,.75)'); r.addColorStop(1, 'rgba(255,214,150,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
  W.glowMat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const glows = inst(scene, new THREE.PlaneGeometry(14, 14), W.glowMat, lampSpots.length, false);
  lampSpots.forEach(([x, z], i) => setInst(glows, i, x, .06, z, 1, 1, 1, 0, -Math.PI / 2));

  /* cars */
  const carGeo = mergeGeometries([boxGeo(1.9, .6, 4.2, 0, .55, 0), boxGeo(1.6, .55, 2.2, 0, 1.1, -.1)]);
  const cars = []; const carMesh = inst(scene, carGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), 90);
  const carCols = [0xd64541, 0xf0f0f0, 0x2b2f36, 0x3f7fc4, 0xf2c14e, 0x8a9199, 0x2f8f6f];
  for (let i = 0; i < 90; i++) {
    const alongX = rnd() < .5, dir = rnd() < .5 ? 1 : -1, line = Math.floor(rnd() * (alongX ? NZ + 1 : NX + 1));
    const base = (alongX ? Z0 : X0) + line * CELLSZ - ST / 2, off = dir * (alongX ? 3.2 : -3.2);
    cars.push({ alongX, dir, c: base + off, t: rnd(), v: 7 + rnd() * 6 });
    carMesh.setColorAt(i, col.set(carCols[i % carCols.length]));
  }

  /* people */
  const people = [], personGeo = mergeGeometries([new THREE.CylinderGeometry(.2, .24, 1.1, 7).translate(0, .75, 0), new THREE.SphereGeometry(.17, 8, 6).translate(0, 1.5, 0)]);
  const peopleMesh = inst(scene, personGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), 70);
  for (let i = 0; i < 70; i++) {
    const inCity = i < 42; let x, z;
    if (inCity) { const b = blockPos(Math.floor(rnd() * NX), Math.floor(rnd() * NZ)); x = b[0] - BL / 2 - 1.5; z = b[1] + (rnd() - .5) * BL; }
    else { const a = rnd() * 6.28, r = 12 + rnd() * 26; x = Math.cos(a) * r; z = Math.sin(a) * r + 30; }
    people.push({ x, z, inCity, a: rnd() * 6.28, v: .7 + rnd() * .8, cx: x, cz: z, wait: rnd() * 3 });
    peopleMesh.setColorAt(i, col.setHSL(rnd(), .5, .35 + rnd() * .3));
  }

  /* garden */
  const hedge = [], stone = [];
  function hedgeBox(x, z, w, d, h = 1.3) { hedge.push(boxGeo(w, h, d, x, h / 2, z)); addCollider({ x, z, hx: w / 2, hz: d / 2, h, name: 'a hedge' }); }
  hedgeBox(-34, 40, 24, 1.2); hedgeBox(-34, 62, 24, 1.2); hedgeBox(-46, 51, 1.2, 23); hedgeBox(-22, 45, 1.2, 11); hedgeBox(-22, 58, 1.2, 8);
  hedgeBox(35, 58, 28, 1.2); hedgeBox(40, -40, 1.2, 40);
  solid(scene, mergeGeometries(hedge), 0x3f7a35);
  const pathMat = new THREE.MeshLambertMaterial({ color: 0xc9bb9c });
  for (const [x, z, w, d] of [[0, 28, 3.2, 50], [28, 28, 56, 3.2], [-26, 28, 52, 3.2], [55, 28, 12, 3.2]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), pathMat); p.rotation.x = -Math.PI / 2; p.position.set(x, .025, z); p.receiveShadow = true; scene.add(p); }
  // Fountain
  const fountain = { x: 0, z: 34 };
  solid(scene, new THREE.CylinderGeometry(4.2, 4.5, .8, 28).translate(fountain.x, .4, fountain.z), 0xb9b4a6);
  const fw = new THREE.Mesh(new THREE.CircleGeometry(3.8, 24), new THREE.MeshStandardMaterial({ color: 0x4f9cc6, roughness: .15, metalness: .4 })); fw.rotation.x = -Math.PI / 2; fw.position.set(fountain.x, .82, fountain.z); scene.add(fw);
  solid(scene, new THREE.CylinderGeometry(.35, .6, 2.6, 12).translate(fountain.x, 1.6, fountain.z), 0xb9b4a6);
  addCollider({ x: fountain.x, z: fountain.z, r: 4.3, h: .8, name: 'the fountain' }); addCollider({ x: fountain.x, z: fountain.z, r: .6, h: 3, name: 'the fountain' });
  const fN = 260, fPos = new Float32Array(fN * 3), fVel = [];
  for (let i = 0; i < fN; i++) { fVel.push({ t: rnd() * 1.6, a: rnd() * 6.28, r: 1 + rnd() * 1.4, u: 5 + rnd() * 1.6 }); }
  const fGeo = new THREE.BufferGeometry(); fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
  const fPts = new THREE.Points(fGeo, new THREE.PointsMaterial({ color: 0xdff2ff, size: .13, transparent: true, opacity: .85 })); fPts.frustumCulled = false; scene.add(fPts);
  // Pavilion (landable flat roof)
  const pav = { x: 32, z: 44 };
  const pavGeo = [boxGeo(13, .5, 10, pav.x, 4.6, pav.z)]; for (const [a, b] of [[-5.8, -4.4], [5.8, -4.4], [-5.8, 4.4], [5.8, 4.4]]) pavGeo.push(boxGeo(.45, 4.4, .45, pav.x + a, 2.2, pav.z + b)); solid(scene, mergeGeometries(pavGeo), 0xe6e0d2);
  const pavBox = addCollider({ x: pav.x, z: pav.z, hx: 6.5, hz: 5, h: 4.85, b: 4.3, name: 'the garden pavilion' });
  for (const [a, b] of [[-5.8, -4.4], [5.8, -4.4], [-5.8, 4.4], [5.8, 4.4]]) addCollider({ x: pav.x + a, z: pav.z + b, r: .3, h: 4.4, name: 'the pavilion' });
  W.places.push({ id: 'pav', name: 'Garden pavilion roof', desc: 'An easy first roof landing', box: pavBox, zone: 'Garden' });
  // Flowers
  const beds = [[-34, 51, 10], [20, -62, 12], [-20, 28 - 12, 6], [18, 18, 6], [50, 14, 7], [-60, 12, 9], [-14, -70, 10]];
  const fl = inst(scene, new THREE.IcosahedronGeometry(.17, 0), swayMat({ color: 0xffffff }), 1400, false);
  const flowerCols = [0xe74c6f, 0xf2c14e, 0xe8e8f0, 0x9b6fe0, 0xff8c42, 0xf56fb1]; let flI = 0;
  for (const [bx, bz, br] of beds) { const pal = flowerCols[(flI / 7 | 0) % 6]; for (let i = 0; i < 200; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * br; setInst(fl, flI, bx + Math.cos(a) * r, .25 + rnd() * .35, bz + Math.sin(a) * r, 1, 1, 1); fl.setColorAt(flI, col.set(rnd() < .75 ? flowerCols[(Math.floor(bx * bz) >>> 0) % 6] : pal)); flI++; } }
  fl.count = flI;
  // Benches
  const benchG = []; for (const [x, z, ry] of [[-6, 22, 0], [6, 22, 0], [-22, 25.5, 0], [22, 25.5, 0], [-5, 42, 0], [5, 42, 0]]) { benchG.push(boxGeo(2, .12, .6, x, .5, z), boxGeo(2, .5, .1, x, .78, z + .28), boxGeo(.12, .5, .5, x - .85, .25, z), boxGeo(.12, .5, .5, x + .85, .25, z)); addCollider({ x, z, hx: 1, hz: .35, h: 1.05, name: 'a bench' }); } solid(scene, mergeGeometries(benchG), 0x8a5b37);
  // Foot bridge over the stream, in the garden
  const dx = -66, dz = -1; const deck = solid(scene, boxGeo(9, .35, 4, dx, 1.2, dz), 0x8a6a48); deck.rotation.y = 0; addCollider({ x: dx, z: dz, hx: 4.5, hz: 2, h: 1.38, b: .85, name: 'the footbridge' });

  /* vegetation */
  const crownGeo = mergeGeometries([new THREE.IcosahedronGeometry(1, 1), new THREE.IcosahedronGeometry(.72, 1).translate(.7, -.2, .3), new THREE.IcosahedronGeometry(.68, 1).translate(-.6, -.25, -.4)]);
  const trunkGeo = new THREE.CylinderGeometry(.55, 1, 1, 7).translate(0, .5, 0);
  const crownMat = swayMat({ color: 0xffffff }), trunkMat = new THREE.MeshLambertMaterial({ color: 0x5b4330 });
  const TN = 1150; const trunks = inst(scene, trunkGeo, trunkMat, TN), crowns = inst(scene, crownGeo, crownMat, TN), upper = inst(scene, crownGeo, crownMat, TN);
  let ti = 0;
  function broadleaf(x, z, H, cr, hue, sat, l) {
    if (ti >= TN) return; const t = terrain(x, z); if (t < WATER_Y + .4) return;
    const tw = H * .045; setInst(trunks, ti, x, t, z, tw, H * .8, tw, rnd() * 6);
    setInst(crowns, ti, x, t + H * .72, z, cr, cr * .62, cr, rnd() * 6); crowns.setColorAt(ti, col.setHSL(hue, sat, l));
    setInst(upper, ti, x + (rnd() - .5) * cr * .3, t + H * .9, z + (rnd() - .5) * cr * .3, cr * .66, cr * .46, cr * .66, rnd() * 6); upper.setColorAt(ti, col.setHSL(hue + .012, sat, l + .05));
    addCollider({ x, z, r: cr * .9, tr: tw + .25, cb: t + H * .72 - cr * .55, h: t + H + cr * .1, name: 'a tree' }); ti++;
  }
  const clearOf = (x, z) => distLine(x, z, RIVER) > 13 && distLine(x, z, STREAM) > 6 && Math.hypot(x - LAKE.x, z - LAKE.z) > LAKE.r * 1.15 && Math.hypot(x - TEMPLE.x, z - TEMPLE.z) > 38 && Math.hypot(x - TREEHOUSE.x, z - TREEHOUSE.z) > 13 && Math.hypot(x - LOOKOUT.x, z - LOOKOUT.z) > 12;
  // Jungle: dense, layered. There's flyable space beneath the canopy.
  let guard = 0, jCount = 0;
  while (jCount < 900 && guard++ < 9000) {
    const x = -88 - Math.pow(rnd(), 1.15) * 480, z = (rnd() - .5) * 720; if (!clearOf(x, z)) continue;
    broadleaf(x, z, 15 + rnd() * 19, 5 + rnd() * 5, .27 + rnd() * .07, .48, .17 + rnd() * .12); jCount++;
  }
  // Garden & meadow: rounder, lighter trees placed clear of the training area
  guard = 0; let gCount = 0;
  while (gCount < 140 && guard++ < 3000) {
    const a = rnd() * 6.283, r = 42 + rnd() * 260, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (x > 50 || x < -85 || !clearOf(x, z) || Math.abs(z - 28) < 4 || (Math.abs(x) < 34 && z < 2 && z > -60) || (Math.abs(x - pav.x) < 12 && Math.abs(z - pav.z) < 11) || (x > -48 && x < -20 && z > 38 && z < 64)) continue;
    broadleaf(x, z, 7 + rnd() * 6, 2.8 + rnd() * 2.2, .25 + rnd() * .06, .5, .28 + rnd() * .1); gCount++;
  }
  // City park trees
  for (const k of parkBlocks) { const [i, j] = k.split(',').map(Number), [bx, bz] = blockPos(i, j); const n = k === '4,6' ? 6 : 14; for (let a = 0; a < n; a++) { const x = bx + (rnd() - .5) * (BL - 6), z = bz + (rnd() - .5) * (BL - 6); if (k === '4,6' && Math.abs(z - bz) < 8) continue; broadleaf(x, z, 7 + rnd() * 5, 2.8 + rnd() * 1.6, .27, .45, .28); } }
  [trunks, crowns, upper].forEach(o => { o.count = ti; });
  // Palms along the river & lake
  const frond = new THREE.ConeGeometry(.42, 3.6, 4); frond.rotateX(Math.PI / 2 + .35); frond.translate(0, -.5, 1.8); const frondSet = []; for (let i = 0; i < 7; i++) frondSet.push(frond.clone().rotateY(i / 7 * 6.283)); const palmG = mergeGeometries(frondSet);
  const PN = 170; const palmT = inst(scene, new THREE.CylinderGeometry(.14, .26, 1, 6).translate(0, .5, 0), new THREE.MeshLambertMaterial({ color: 0x7a6248 }), PN), palmL = inst(scene, palmG, swayMat({ color: 0x3f8a3a }), PN);
  let pi = 0; guard = 0;
  while (pi < PN && guard++ < 6000) {
    const onLake = rnd() < .4; let x, z;
    if (onLake) { const a = rnd() * 6.28, r = LAKE.r * 1.15 + rnd() * 16; x = LAKE.x + Math.cos(a) * r; z = LAKE.z + Math.sin(a) * r; } else { const s = RIVER[1 + Math.floor(rnd() * 3)], e = RIVER[RIVER.indexOf(s) + 1], t = rnd(), sd = (rnd() < .5 ? -1 : 1) * (13 + rnd() * 16); x = mix(s[0], e[0], t) + sd * .7; z = mix(s[1], e[1], t) + sd * .7; }
    const t = terrain(x, z); if (t < WATER_Y + .5 || t > 16 || !clearOf(x, z)) continue; const H = 7 + rnd() * 6;
    setInst(palmT, pi, x, t, z, 1, H, 1, 0, (rnd() - .5) * .14, (rnd() - .5) * .14); setInst(palmL, pi, x, t + H, z, 1.1, 1.1, 1.1, rnd() * 6); addCollider({ x, z, r: 2.6, tr: .35, cb: t + H - 1.4, h: t + H + .6, name: 'a palm' }); pi++;
  }
  palmT.count = palmL.count = pi;
  // Undergrowth
  const BN = 1400; const bush = inst(scene, new THREE.IcosahedronGeometry(1, 0), swayMat({ color: 0xffffff }), BN); let bi = 0; guard = 0;
  while (bi < BN && guard++ < 7000) { const jungle = rnd() < .8, x = jungle ? -80 - rnd() * 460 : (rnd() - .55) * 260, z = jungle ? (rnd() - .5) * 720 : (rnd() - .5) * 260; if (!clearOf(x, z) || x > 50 || (!jungle && Math.hypot(x, z) < 26)) continue; const t = terrain(x, z); if (t < .2) continue; const s = jungle ? .7 + rnd() * 1.5 : .5 + rnd() * .9; setInst(bush, bi, x, t + s * .4, z, s, s * .7, s, rnd() * 6); bush.setColorAt(bi, col.setHSL(.26 + rnd() * .1, .45, jungle ? .17 + rnd() * .1 : .28 + rnd() * .12)); bi++; }
  bush.count = bi;
  const VN = 420; const vines = inst(scene, new THREE.CylinderGeometry(.035, .02, 1, 4).translate(0, -.5, 0), swayMat({ color: 0x4a6b2a }), VN, false); let vi = 0;
  for (let i = 0; i < colliders.length && vi < VN; i++) { const c = colliders[i]; if (c.name !== 'a tree' || c.x > -88 || rnd() > .7) continue; for (let k = 0; k < 2 && vi < VN; k++) { const a = rnd() * 6.28, r = c.r * (.3 + rnd() * .6); setInst(vines, vi++, c.x + Math.cos(a) * r, c.cb + .6, c.z + Math.sin(a) * r, 1, 3 + rnd() * 6, 1); } }
  vines.count = vi;
  const RN = 240; const rocks = inst(scene, new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0x7c7f80 }), RN); let ri = 0; guard = 0;
  while (ri < RN && guard++ < 2000) { const x = -100 - rnd() * 450, z = (rnd() - .5) * 700, t = terrain(x, z); if (t < WATER_Y) continue; const s = .5 + rnd() * rnd() * 3; setInst(rocks, ri++, x, t + s * .25, z, s, s * .7, s * .9, rnd() * 6); }
  rocks.count = ri;

  /* jungle landmarks */
  const tBase = 6, stoneTex = tex(256, (g, s) => { g.fillStyle = '#857f6e'; g.fillRect(0, 0, s, s); g.strokeStyle = '#5b5648'; g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(0, i * s / 6); g.lineTo(s, i * s / 6); g.stroke(); for (let k = 0; k < 6; k++) { const o = i % 2 ? s / 12 : 0; g.beginPath(); g.moveTo(k * s / 6 + o, i * s / 6); g.lineTo(k * s / 6 + o, (i + 1) * s / 6); g.stroke(); } } g.fillStyle = 'rgba(64,105,50,.3)'; for (let i = 0; i < 30; i++) g.fillRect(rnd() * s, rnd() * s, 8 + rnd() * 26, 4 + rnd() * 10); }, 3, 1);
  const stoneMat = new THREE.MeshLambertMaterial({ map: stoneTex }); let topBox;
  for (let i = 0; i < 6; i++) { const w = 44 - i * 6.6, ht = 3, top = tBase + (i + 1) * ht, m = new THREE.Mesh(new THREE.BoxGeometry(w, ht, w), stoneMat); m.position.set(TEMPLE.x, top - ht / 2, TEMPLE.z); m.castShadow = m.receiveShadow = true; scene.add(m); topBox = addCollider({ x: TEMPLE.x, z: TEMPLE.z, hx: w / 2, hz: w / 2, h: top, name: 'the temple' }); }
  const shrine = new THREE.Mesh(new THREE.BoxGeometry(2, 2.2, 2), stoneMat); shrine.position.set(TEMPLE.x + 3.5, topBox.h + 1.1, TEMPLE.z + 3.5); scene.add(shrine); addCollider({ x: TEMPLE.x + 3.5, z: TEMPLE.z + 3.5, hx: 1, hz: 1, h: topBox.h + 2.2, name: 'the shrine' });
  W.places.push({ id: 'temple', name: 'Jungle temple summit', desc: 'A hidden ruin deep in the jungle', box: topBox, zone: 'Jungle' });
  // Treehouse
  const th = TREEHOUSE, tg = terrain(th.x, th.z), deckH = tg + 16; const hugeTrunk = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.2, 24, 10), trunkMat); hugeTrunk.position.set(th.x, tg + 12, th.z); hugeTrunk.castShadow = true; scene.add(hugeTrunk);
  addCollider({ x: th.x, z: th.z, r: 2.2, h: tg + 24, name: 'the giant tree' });
  const hc = new THREE.Mesh(new THREE.IcosahedronGeometry(10, 1), swayMat({ color: 0x38702f })); hc.scale.y = .5; hc.position.set(th.x, tg + 28, th.z); hc.castShadow = true; scene.add(hc); addCollider({ x: th.x, z: th.z, r: 9.5, tr: 2.2, cb: tg + 23, h: tg + 33, name: 'the giant tree' });
  const planks = solid(scene, boxGeo(9, .4, 9, th.x + 6, deckH - .2, th.z), 0x8a6a48); void planks;
  const thBox = addCollider({ x: th.x + 6, z: th.z, hx: 4.5, hz: 4.5, h: deckH, b: deckH - .7, name: 'the treehouse deck' });
  W.places.push({ id: 'treehouse', name: 'Treehouse deck', desc: 'A small platform under the canopy', box: thBox, zone: 'Jungle' });
  // Waterfall and lookout
  const fallTex = tex(128, (g, s) => { g.fillStyle = '#d7ecf5'; g.fillRect(0, 0, s, s); for (let i = 0; i < 240; i++) { g.fillStyle = `rgba(90,150,190,${.1 + rnd() * .3})`; g.fillRect(rnd() * s, rnd() * s, 1 + rnd() * 3, 8 + rnd() * 28); } }, 2, 3);
  const lt = terrain(LOOKOUT.x, LOOKOUT.z);
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(14, lt + 6, 1, 1), new THREE.MeshLambertMaterial({ map: fallTex, transparent: true, opacity: .93, side: THREE.DoubleSide })); fall.position.set(LAKE.x - LAKE.r * .86, (lt + 5) / 2 + WATER_Y, LAKE.z + 8); fall.rotation.y = Math.PI / 2 - .25; scene.add(fall);
  const cliff = []; for (let i = 0; i < 9; i++) { const g = new THREE.DodecahedronGeometry(8 + rnd() * 6, 0); g.scale(1, 1.8, 1); g.translate(fall.position.x - 11 - rnd() * 5, 7 + i % 3 * 8, LAKE.z + 8 + (i - 4) * 5.5); cliff.push(g.toNonIndexed ? g : g); }
  solid(scene, mergeGeometries(cliff), 0x72746f); addCollider({ x: fall.position.x - 14, z: LAKE.z + 8, hx: 9, hz: 24, h: 30, name: 'the cliff' });
  const lookH = Math.max(lt + 1.2, 33);
  const lookG = [boxGeo(9, .5, 9, LOOKOUT.x, lookH - .25, LOOKOUT.z), boxGeo(.5, lookH, .5, LOOKOUT.x - 3.5, lookH / 2 - .25, LOOKOUT.z - 3.5), boxGeo(.5, lookH, .5, LOOKOUT.x + 3.5, lookH / 2 - .25, LOOKOUT.z + 3.5)]; solid(scene, mergeGeometries(lookG), 0x8a6a48);
  const lookBox = addCollider({ x: LOOKOUT.x, z: LOOKOUT.z, hx: 4.5, hz: 4.5, h: lookH, b: lookH - .8, name: 'the waterfall lookout' });
  W.places.push({ id: 'lookout', name: 'Waterfall lookout', desc: 'High above the lake', box: lookBox, zone: 'Jungle' });
  // Road bridge over the river: can be landed on or flown under.
  const brX = -252, brZ = -48, brEnds = Math.max(terrain(brX - 19, brZ), terrain(brX + 19, brZ), 1), brH = brEnds + 2.4;
  solid(scene, mergeGeometries([boxGeo(38, .6, 5.5, brX, brH - .3, brZ), boxGeo(.8, brH + 3, .8, brX - 6, brH / 2 - 1.5, brZ - 2), boxGeo(.8, brH + 3, .8, brX + 6, brH / 2 - 1.5, brZ + 2), boxGeo(38, .7, .2, brX, brH + .35, brZ - 2.6), boxGeo(38, .7, .2, brX, brH + .35, brZ + 2.6)]), 0x8d8a7f);
  const brBox = addCollider({ x: brX, z: brZ, hx: 19, hz: 2.75, h: brH, b: brH - .8, name: 'the river bridge' });
  W.places.push({ id: 'bridge', name: 'River bridge', desc: 'Land on top, or fly underneath', box: brBox, zone: 'Jungle' });

  /* golden orbs: a path that shows off each area */
  const orbSpots = [[-20, 8, 30], [32, 9, 44], [0, 7, 34], [-66, 4, -1], [-145, 8, 75], [-195, 18, 80], [-252, brH - 2.5, -48], [-300, topBox.h + 6, 80], [-222, 8, -100], [-170, 10, -60], [76 - 7, 10, 28], [152, 22, -10], [fx, 46, fz], [sx, 112, sz], [320, 40, -120], [100, 16, 180]];
  const orbGeo = new THREE.IcosahedronGeometry(.75, 2), orbMat = new THREE.MeshBasicMaterial({ color: 0xffcf4a }), haloMat = new THREE.MeshBasicMaterial({ color: 0xffcf4a, transparent: true, opacity: .25, depthWrite: false });
  for (const [x, y, z] of orbSpots) { const g = new THREE.Group(); g.add(new THREE.Mesh(orbGeo, orbMat)); const halo = new THREE.Mesh(orbGeo, haloMat); halo.scale.setScalar(1.8); g.add(halo); g.position.set(x, y, z); scene.add(g); W.orbs.push({ g, x, y, z, got: false }); }

  /* birds and butterflies */
  const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .2, 0, 0, -.25, .7, .15, 0, 0, 0, .2, 0, 0, -.25, -.7, .15, 0], 3)); wing.computeVertexNormals();
  const birdMesh = inst(scene, wing, new THREE.MeshLambertMaterial({ color: 0x2b2b30, side: THREE.DoubleSide }), 72, false); const birds = [];
  const roosts = [[-180, 34, -40], [-330, 40, 40], [-260, 42, -210], [-30, 26, 80], [190, 70, -60], [-120, 32, 180]];
  for (let i = 0; i < 72; i++) { const r = roosts[i % roosts.length]; birds.push({ cx: r[0], cy: r[1], cz: r[2], a: rnd() * 6.28, rad: 14 + rnd() * 24, h: rnd() * 8, v: .35 + rnd() * .35, fx: 0, fy: 0, fz: 0, ph: rnd() * 6, x: r[0], y: r[1], z: r[2] }); }
  const flyMesh = inst(scene, wing, new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), 34, false); const flies = [];
  for (let i = 0; i < 34; i++) { const bed = beds[i % beds.length]; flies.push({ cx: bed[0], cz: bed[1], a: rnd() * 6.28, ph: rnd() * 6, r: bed[2] * .6 }); flyMesh.setColorAt(i, col.set(flowerCols[i % 6])); }

  /* fireflies (night) */
  const ffN = 300, ffP = new Float32Array(ffN * 3), ffB = []; for (let i = 0; i < ffN; i++) { const x = -92 - rnd() * 260, z = (rnd() - .5) * 340, y = Math.max(terrain(x, z), 0) + .8 + rnd() * 3.5; ffB.push({ x, y, z, p: rnd() * 6 }); }
  const ffG = new THREE.BufferGeometry(); ffG.setAttribute('position', new THREE.BufferAttribute(ffP, 3));
  const ffM = new THREE.PointsMaterial({ color: 0xc8ff6a, size: .25, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); const ffPts = new THREE.Points(ffG, ffM); ffPts.frustumCulled = false; scene.add(ffPts);

  /* downwash: dust, leaves or spray kicked up beneath the drone */
  const dN = 80, dP = new Float32Array(dN * 3).fill(-1000), dust = []; for (let i = 0; i < dN; i++) dust.push({ life: 0, vx: 0, vy: 0, vz: 0 });
  const dG = new THREE.BufferGeometry(); dG.setAttribute('position', new THREE.BufferAttribute(dP, 3));
  const softDot = tex(64, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
  const dM = new THREE.PointsMaterial({ color: 0xc4b892, size: .1, map: softDot, transparent: true, opacity: .6, depthWrite: false }); const dPts = new THREE.Points(dG, dM); dPts.frustumCulled = false; scene.add(dPts);
  const ripple = new THREE.Mesh(new THREE.RingGeometry(.75, 1, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); ripple.rotation.x = -Math.PI / 2; scene.add(ripple);
  let dustI = 0, rippleT = 0;

  /* time of day */
  const c1 = new THREE.Color(), fogBase = new THREE.Color(), fogGreen = new THREE.Color(0x77a07a), fogCity = new THREE.Color(0xc4c8cc);
  W.setTime = key => {
    const T = TIMES[key]; W.time = key; sun.color.set(T.sun); sun.intensity = T.sunI; hemi.intensity = T.hemi; hemi.groundColor.set(T.ground);
    skyU.top.value.set(T.top); skyU.bot.value.set(T.bot); skyU.disc.value.set(T.disc); skyU.stars.value = T.stars; skyU.sunDir.value.set(...T.dir).normalize(); fogBase.set(T.fog);
    if (W.wallMat) W.wallMat.emissiveIntensity = T.glow * 1.25;
    W.lampMat.color.set(T.glow > .5 ? 0xffe3a8 : 0x6b6b66); W.glowMat.opacity = T.glow > .9 ? .7 : T.glow * .35;
    cloudMat.opacity = key === 'night' ? .25 : .86; cloudMat.color.set(key === 'sunset' ? 0xffd9c4 : 0xffffff); ffM.opacity = key === 'night' ? .95 : 0;
    W.sunDir = T.dir;
  };
  W.setTime('day');

  /* per-frame life */
  const scratch = new THREE.Object3D();
  W.update = (dt, t, S, camPos) => {
    sway.value = t; swayStrength.value = .22 + (W.windAmt || 0) * .22;
    grassTex; waterTex.offset.x = t * .012; waterTex.offset.y = t * .007; fallTex.offset.y = t * .9;
    sky.position.copy(camPos);
    for (const g of clouds) { g.position.x += dt * (1.2 + (W.windAmt || 0)); if (g.position.x > 950) g.position.x = -950; }
    ferris.rotation.z = t * .1;
    W.zone = zoneAt(S.pos.x, S.pos.z);
    // Fog thickens in the jungle and hazes up in the city
    const jn = sm(-60, -150, camPos.x), ct = sm(60, 130, camPos.x), night = W.time === 'night';
    scene.fog.near = mix(mix(190, 55, jn), 130, ct); scene.fog.far = mix(mix(1000, 430, jn), 720, ct);
    c1.copy(fogBase); if (!night) { c1.lerp(fogGreen, jn * .4); c1.lerp(fogCity, ct * .3); } scene.fog.color.copy(c1);
    // Traffic
    for (let i = 0; i < cars.length; i++) {
      const k = cars[i]; k.t = (k.t + k.v * dt / (k.alongX ? cw : cd)) % 1;
      const u = k.dir > 0 ? k.t : 1 - k.t, along = (k.alongX ? cx0 : cz0) + u * (k.alongX ? cw : cd);
      const x = k.alongX ? along : k.c, z = k.alongX ? k.c : along; k.x = x; k.z = z;
      setInst(carMesh, i, x, .03, z, 1, 1, 1, k.alongX ? (k.dir > 0 ? -Math.PI / 2 : Math.PI / 2) : (k.dir > 0 ? Math.PI : 0));
    }
    carMesh.instanceMatrix.needsUpdate = true;
    // People wander
    for (let i = 0; i < people.length; i++) {
      const p = people[i];
      if (p.wait > 0) p.wait -= dt; else { p.x += Math.cos(p.a) * p.v * dt; p.z += Math.sin(p.a) * p.v * dt; if (Math.hypot(p.x - p.cx, p.z - p.cz) > 10) { p.a = Math.atan2(p.cz - p.z, p.cx - p.x) + (rnd() - .5); p.wait = rnd() * 4; } }
      // People stop and look up when the drone hovers close by
      const d = Math.hypot(p.x - S.pos.x, p.z - S.pos.z); if (d < 9 && S.pos.y < 20) p.wait = Math.max(p.wait, .4);
      setInst(peopleMesh, i, p.x, Math.sin(t * 7 + i) * (p.wait > 0 ? 0 : .025), p.z, 1, 1, 1, -p.a);
    }
    peopleMesh.instanceMatrix.needsUpdate = true;
    // Birds scatter from the drone
    for (let i = 0; i < birds.length; i++) {
      const b = birds[i]; b.a += b.v * dt;
      const hx = b.cx + Math.cos(b.a) * b.rad, hy = b.cy + b.h + Math.sin(b.a * 2.2) * 1.4, hz = b.cz + Math.sin(b.a) * b.rad;
      const dx = hx + b.fx - S.pos.x, dy = hy + b.fy - S.pos.y, dz = hz + b.fz - S.pos.z, d = Math.hypot(dx, dy, dz) || 1;
      const scare = clamp(1 - d / 22, 0, 1);
      if (scare > 0) { const k = scare * 36 * dt / d; b.fx += dx * k; b.fy += Math.abs(dy) * k + scare * 8 * dt; b.fz += dz * k; }
      b.fx *= 1 - dt * .28; b.fy *= 1 - dt * .28; b.fz *= 1 - dt * .28;
      const x = hx + b.fx, y = hy + b.fy, z = hz + b.fz; const fl = (Math.sin(t * (9 + scare * 12) + b.ph) * .7 + .35); scratch.position.set(x, y, z); scratch.rotation.set(0, -b.a, 0); scratch.scale.set(1.15, 1 + fl * 3.2, 1.15); scratch.updateMatrix(); birdMesh.setMatrixAt(i, scratch.matrix);
    }
    birdMesh.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < flies.length; i++) { const f = flies[i]; f.a += dt * .4; const x = f.cx + Math.cos(f.a + f.ph) * f.r + Math.sin(t * 1.5 + f.ph) * 1.5, z = f.cz + Math.sin(f.a * 1.3 + f.ph) * f.r, y = 1 + Math.sin(t * 2 + f.ph) * .5; scratch.position.set(x, y, z); scratch.rotation.set(0, f.a * 2, 0); scratch.scale.set(.22, .22 + Math.abs(Math.sin(t * 16 + f.ph)) * .9, .22); scratch.updateMatrix(); flyMesh.setMatrixAt(i, scratch.matrix); }
    flyMesh.instanceMatrix.needsUpdate = true;
    // Fountain
    for (let i = 0; i < fN; i++) { const f = fVel[i]; f.t += dt; if (f.t > 1.55) f.t -= 1.55; const y = 3 + f.u * f.t - 4.9 * f.t * f.t; const r = f.r * f.t; fPos[i * 3] = fountain.x + Math.cos(f.a) * r; fPos[i * 3 + 1] = Math.max(y, .85); fPos[i * 3 + 2] = fountain.z + Math.sin(f.a) * r; }
    fGeo.attributes.position.needsUpdate = true;
    if (night) { for (let i = 0; i < ffN; i++) { const f = ffB[i]; ffP[i * 3] = f.x + Math.sin(t * .4 + f.p) * 1.5; ffP[i * 3 + 1] = f.y + Math.sin(t * 1.3 + f.p); ffP[i * 3 + 2] = f.z + Math.cos(t * .5 + f.p) * 1.5; } ffG.attributes.position.needsUpdate = true; }
    // Downwash
    const agl = S.agl, on = S.motor > .2 && agl < 3.2;
    const overWater = S.surfWater;
    dM.color.set(overWater ? 0xe6f4ff : W.zone === 'Jungle' ? 0x5f8a3e : W.zone === 'City' ? 0xb6b6b0 : 0xcbbf97);
    if (on) { const n = Math.ceil((3.2 - agl) * 1.2); for (let e = 0; e < n; e++) { const d = dust[dustI], a = Math.random() * 6.283, sp = 1.5 + Math.random() * 3; d.life = .7 + Math.random() * .4; d.vx = Math.cos(a) * sp; d.vz = Math.sin(a) * sp; d.vy = .5 + Math.random(); dP[dustI * 3] = S.pos.x + Math.cos(a) * .7; dP[dustI * 3 + 1] = S.surf + .06; dP[dustI * 3 + 2] = S.pos.z + Math.sin(a) * .7; dustI = (dustI + 1) % dN; } }
    for (let i = 0; i < dN; i++) { const d = dust[i]; if (d.life > 0) { d.life -= dt; dP[i * 3] += d.vx * dt; dP[i * 3 + 1] += d.vy * dt; dP[i * 3 + 2] += d.vz * dt; if (d.life <= 0) dP[i * 3 + 1] = -1000; } }
    dG.attributes.position.needsUpdate = true;
    if (overWater && on) { rippleT = (rippleT + dt * .9) % 1; ripple.position.set(S.pos.x, WATER_Y + .02, S.pos.z); ripple.scale.setScalar(.5 + rippleT * 3.5); ripple.material.opacity = (1 - rippleT) * .6; } else ripple.material.opacity = 0;
    for (const o of W.orbs) if (!o.got) { o.g.position.y = o.y + Math.sin(t * 1.6 + o.x) * .25; o.g.rotation.y += dt; }
  };

  W.setQuality = high => { upper.visible = high; bush.count = high ? bi : bi >> 1; vines.visible = high; rocks.castShadow = bush.castShadow = high; };

  /* moving things the drone can hit */
  W.dynamicHit = (x, y, z) => {
    if (y < 1.9) for (const k of cars) if (k.x !== undefined && Math.abs(k.x - x) < 2.4 && Math.abs(k.z - z) < 2.4) return 'You hit a car. Stay above traffic.';
    if (y < 1.9) for (const p of people) if (Math.hypot(p.x - x, p.z - z) < .55) return 'You hit a person. Never fly low over people.';
    return null;
  };
  W.peopleNear = (x, z, r) => people.some(p => Math.hypot(p.x - x, p.z - z) < r);
  W.collectOrbs = (x, y, z) => { let got = 0; for (const o of W.orbs) if (!o.got && Math.hypot(o.x - x, o.y - y, o.z - z) < 2.6) { o.got = true; o.g.visible = false; got++; } return got; };
  W.resetOrbs = () => { for (const o of W.orbs) { o.got = false; o.g.visible = true; } };
  return W;
}
