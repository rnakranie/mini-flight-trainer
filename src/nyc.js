// Central Park and the blocks around it. Uptown is -z, east is +x, origin is Sheep Meadow. Units are metres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CITY, FAR } from './citydata.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const WATER_Y = -0.7;
export const BOUNDS = { x0: -1300, x1: 1500, z0: -3750, z1: 1750 };
// Street centre lines measured from the gaps between real buildings; wide streets make the spacing uneven.
const SA = [[45, 1766], [52, 1210], [56, 893], [57, 808], [58, 722.5], [59, 644], [71, -305.5], [72, -392], [73, -478], [78, -879.5], [79, -966], [80, -1052], [85, -1453.5], [86, -1540], [87, -1625], [95, -2260], [96, -2346], [97, -2431], [105, -3067], [106, -3154], [107, -3237], [109, -3397], [110, -3480], [130, -5070]];
const lerpT = (v, a, b) => { let i = 0; while (i < SA.length - 2 && (SA[i + 1][a] - v) * (SA[1][a] - SA[0][a]) < 0) i++; const p = SA[i], q = SA[i + 1]; return p[b] + (q[b] - p[b]) * (v - p[a]) / (q[a] - p[a]); };
export const stZ = n => lerpT(n, 0, 1);
export const streetNo = z => lerpT(z, 1, 0);
export const BROADWAY = [[-36, 1766], [-311, 644], [-580, 172], [-853, -392], [-985, -880], [-985, -3480]];
const bwD = (x, z) => { let d = 1e9; for (let i = 0; i < 5; i++) d = Math.min(d, segD(x, z, ...BROADWAY[i], ...BROADWAY[i + 1])); return d; };
const stD = z => Math.abs(z - stZ(Math.round(lerpT(z, 1, 0)))); // distance to the nearest cross street

/* ── map ── */
const PX0 = -298, PX1 = 535, PZ0 = -3463, PZ1 = 632, G = 7;
const curve = (pts, closed, n = 8) => new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], 0, p[1])), closed).getPoints(pts.length * n).map(p => [p.x, p.z]);
const LAKE = curve([[-225, -400], [-180, -375], [-110, -400], [-60, -440], [-20, -470], [10, -494], [40, -498], [90, -470], [150, -455], [215, -470], [250, -520], [252, -578], [222, -598], [170, -562], [110, -545], [60, -537], [25, -538], [-10, -550], [-50, -585], [-70, -640], [-110, -700], [-160, -690], [-170, -620], [-215, -560], [-250, -480]], true, 3);
const RES = curve([[-60, -1560], [60, -1500], [230, -1490], [390, -1540], [465, -1680], [478, -1860], [455, -2050], [370, -2190], [210, -2245], [40, -2225], [-85, -2140], [-140, -1990], [-150, -1800], [-120, -1650]], true, 4);
const WATERS = [LAKE, RES,
  curve([[300, 560], [350, 585], [430, 575], [480, 520], [490, 455], [455, 440], [425, 490], [380, 520], [320, 525]], true, 3),
  curve([[415, -505], [441, -495], [466, -505], [472, -540], [464, -575], [441, -585], [417, -575], [410, -540]], true, 3),
  curve([[0, -1022], [50, -1008], [110, -1012], [135, -1035], [100, -1050], [40, -1048], [5, -1040]], true, 3),
  curve([[270, -3300], [330, -3250], [430, -3240], [490, -3290], [480, -3350], [400, -3375], [310, -3365]], true, 3),
  curve([[-262, -2890], [-220, -2865], [-175, -2885], [-180, -2915], [-225, -2920]], true, 3)];
const LAWNS = [[0, 0, 118, 108], [105, -1282, 100, 125], [40, -2640, 200, 150], [440, -2420, 55, 95], [-71, 394, 105, 85], [255, 356, 48, 38], [380, -830, 60, 70], [-215, -1330, 40, 60], [166, -417, 38, 34], [150, -3080, 60, 80], [390, 200, 45, 60], [214, -100, 24, 240]];
const DRIVES = [ // the loop, plus cross drives
  curve([[250, 560], [330, 410], [345, 250], [320, 80], [300, -120], [325, -330], [350, -520], [365, -760], [345, -960], [360, -1180], [440, -1380], [500, -1600], [508, -1860], [490, -2080], [440, -2260], [380, -2480], [350, -2760], [330, -2980], [300, -3150], [180, -3330], [20, -3340], [-90, -3230], [-190, -3060], [-235, -2800], [-215, -2560], [-200, -2330], [-205, -2100], [-215, -1800], [-200, -1500], [-215, -1250], [-225, -1000], [-215, -800], [-265, -600], [-268, -420], [-235, -260], [-200, -60], [-205, 140], [-190, 330], [-120, 500], [40, 560], [150, 575]], true, 8),
  curve([[-268, -400], [-160, -345], [0, -345], [130, -340], [300, -330]], false), curve([[-215, -2420], [0, -2400], [200, -2395], [410, -2380]], false)];
const TRANSVERSE = [[65, .02], [79, -.03], [85, .02], [97, -.02]].map(([n, b]) => curve([[PX0 - 5, stZ(n)], [-60, stZ(n) - 30 + b * 900], [280, stZ(n) + 25], [PX1 + 5, stZ(n)]], false));
const PATHS = [[[225, 130], [203, -321], [166, -385], [166, -450]], [[-290, -388], [-218, -368], [-120, -330], [60, -350], [166, -417]], [[24, -480], [60, -440], [166, -417]], [[24, -560], [40, -640], [-20, -760], [30, -880], [26, -970]], [[60, -640], [140, -700], [90, -800], [180, -880], [200, -960]], [[-128, -110], [-128, 100], [-60, 125], [80, 125], [132, 60], [132, -90], [60, -122], [-80, -122], [-128, -110]], [[105, -1145], [215, -1200], [218, -1370], [105, -1425], [-10, -1370], [-8, -1200], [105, -1145]], [[-290, 480], [-180, 440], [-60, 300], [100, 250], [225, 130]], [[530, 630], [440, 610], [300, 600], [255, 420], [260, 300], [225, 130]], [[525, 160], [400, 120], [225, 60]], [[530, -388], [440, -450], [390, -540], [440, -620], [530, -650]], [[289, -1110], [289, -1200]], [[-295, -940], [-180, -960], [26, -985], [150, -985], [289, -1110], [380, -1170]], [[-290, -2290], [-100, -2300], [150, -2330], [420, -2300], [530, -2290]], [[-290, -3000], [-150, -2990], [-60, -3080], [60, -2960], [200, -2900], [330, -2960]], [[-100, -3150], [0, -3080], [100, -3180], [250, -3220]]].map(p => curve(p, false, 10));
export const SHAPES = { LAKE, RES, DRIVES, WATERS };

const inPoly = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const segD = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
const sdf = (x, z, P) => { let d = 1e9; for (let i = 0, j = P.length - 1; i < P.length; j = i++) d = Math.min(d, segD(x, z, P[j][0], P[j][1], P[i][0], P[i][1])); return inPoly(x, z, P) ? -d : d; };
const BB = WATERS.map(P => [Math.min(...P.map(p => p[0])), Math.max(...P.map(p => p[0])), Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[1]))]);
function waterD(x, z) { let d = 90; WATERS.forEach((P, i) => { const b = BB[i]; if (x > b[0] - 60 && x < b[1] + 60 && z > b[2] - 60 && z < b[3] + 60) d = Math.min(d, sdf(x, z, P)); }); return d; }

const NXG = Math.round((PX1 - PX0) / G) + 1, NZG = Math.round((PZ1 - PZ0) / G) + 1, HG = new Float32Array(NXG * NZG);
{
  const nz = (x, z) => Math.sin(x * .021 + 1.3) * Math.sin(z * .017) + .6 * Math.sin(x * .043 + z * .031) + .35 * Math.sin(x * .09 - z * .07);
  for (let j = 0; j < NZG; j++) for (let i = 0; i < NXG; i++) {
    const x = PX0 + i * G, z = PZ0 + j * G, wd = waterD(x, z);
    const edge = sm(0, 70, Math.min(x - PX0, PX1 - x, z - PZ0, PZ1 - z));
    const wild = 1.6 + 2.2 * Math.exp(-(((x - 60) / 130) ** 2 + ((z + 760) / 130) ** 2)) + 3.5 * sm(-2850, -3050, z) * sm(250, 50, x);
    let h = (nz(x, z) + 1.5) * wild * edge * sm(2, 60, wd);
    for (const [lx, lz, rx, rz] of LAWNS) h *= sm(1, 1.7, Math.hypot((x - lx) / rx, (z - lz) / rz));
    h += 11 * sm(46, 14, Math.hypot(x - 26, (z + 978) * 1.25)); // Vista Rock, under the castle
    HG[j * NXG + i] = wd < 3 ? mix(-3.2, Math.min(h, .1), sm(-7, 3, wd)) : h;
  }
}
export function terrain(x, z) {
  const u = (x - PX0) / G, v = (z - PZ0) / G; if (u < 0 || v < 0 || u >= NXG - 1 || v >= NZG - 1) return x < -1420 || x > 1640 ? -4 : 0;
  const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * NXG + i;
  return (HG[k] * (1 - a) + HG[k + 1] * a) * (1 - b) + (HG[k + NXG] * (1 - a) + HG[k + NXG + 1] * a) * b;
}
const inPark = (x, z) => x > PX0 && x < PX1 && z > PZ0 && z < PZ1;
export const zoneAt = (x, z) => inPark(x, z) ? (z < -2800 ? 'North Woods' : z < -1440 && z > -2280 ? 'The Reservoir' : z > -960 && z < -600 && x > -100 && x < 260 ? 'The Ramble' : Math.hypot(x, z) < 150 ? 'Sheep Meadow' : 'Central Park') : z > 640 ? (z < 900 && x > -330 && x < 900 ? "Billionaires' Row" : 'Midtown') : z < PZ0 ? 'Harlem' : x < 0 ? 'Upper West Side' : 'Upper East Side';

/* ── colliders ── */
const CELL = 24, grid = new Map(), EMPTY = [], key = (i, j) => i * 100003 + j;
export const colliders = [];
function addCollider(c) {
  colliders.push(c); const hx = (c.r || c.hx) + 1, hz = (c.r || c.hz) + 1;
  for (let i = Math.floor((c.x - hx) / CELL); i <= Math.floor((c.x + hx) / CELL); i++) for (let j = Math.floor((c.z - hz) / CELL); j <= Math.floor((c.z + hz) / CELL); j++) { const k = key(i, j); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(c); }
  return c;
}
const near = (x, z) => grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || EMPTY;
const SKIN = .2, TOP = .25;
export function hitAt(x, y, z) {
  for (const c of near(x, z)) {
    if (y > c.h) continue;
    if (c.r) { const rad = c.cb !== undefined && y > c.cb ? c.r : c.tr ?? c.r; if (Math.hypot(x - c.x, z - c.z) < rad + SKIN) return c; }
    else if (y > (c.b ?? -9) && y < c.h - TOP && Math.abs(x - c.x) < c.hx + SKIN && Math.abs(z - c.z) < c.hz + SKIN && (!c.poly || sdf(x, z, c.poly) < SKIN)) return c;
  }
  return null;
}
export function surfaceAt(x, y, z) {
  const t = terrain(x, z); let h = Math.max(t, WATER_Y), box = null, water = t < WATER_Y;
  for (const c of near(x, z)) {
    if (c.r || c.h < h || y < c.h - TOP || Math.abs(x - c.x) > c.hx || Math.abs(z - c.z) > c.hz || (c.poly && !inPoly(x, z, c.poly))) continue;
    h = c.h; box = c; water = false;
  }
  return { h, box, water };
}
export function highestOnLine(ax, az, bx, bz) {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 8) + 1; let top = 0;
  for (let i = 0; i <= n; i++) for (const c of near(mix(ax, bx, i / n), mix(az, bz, i / n))) top = Math.max(top, c.h);
  return top;
}

/* ── shared looks ── */
export const TIMES = {
  day: { mid: 0x86b4e2, zen: 0x2f6fc4, hor: 0xbcd4e6, sun: 0xfff0d8, sunI: 3.1, amb: 1.25, gnd: 0x6d6f5e, dir: [-.38, .72, .5], night: 0, cloud: 0xffffff },
  sunset: { mid: 0xc3d3d6, zen: 0x2a78cf, hor: 0xffd7a6, sun: 0xffb574, sunI: 4.2, amb: 1.25, gnd: 0x6b5d50, dir: [-.86, .27, .3], night: .35, cloud: 0xfff0dc },
  night: { mid: 0x1b2444, zen: 0x0a1230, hor: 0x4a4a62, sun: 0x9db4e6, sunI: .8, amb: .9, gnd: 0x2a2620, dir: [.4, .7, .45], night: 1, cloud: 0x2b3148 },
};
const U = { uT: { value: 0 }, uWind: { value: .3 }, uNight: { value: 0 }, uAut: { value: 0 }, uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uSunC: { value: new THREE.Color() }, uSunD: { value: new THREE.Vector3(0, 1, 0) }, uCloud: { value: new THREE.Color() }, uO: { value: null }, uSunL: { value: new THREE.Color() } };
const GL = `uniform sampler2D uO;uniform vec3 uSunL;uniform float uT,uWind,uNight,uAut;uniform vec3 uZen,uMid,uHor,uSunC,uSunD,uCloud;
float h21(vec2 p){vec3 q=fract(vec3(mod(p,4096.).xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec3 lampL(vec3 w){return vec3(1.,.66,.34)*texture2D(uO,vec2((w.x-(${PX0}.))/${PX1 - PX0}.,(w.z-(${PZ0}.))/${PZ1 - PZ0}.)).b*uNight*uNight*exp(-max(w.y,0.)*.13);}
vec3 skyc(vec3 d){float t=pow(clamp(d.y,0.,1.),.5);vec3 c=mix(mix(uHor,uMid,smoothstep(0.,.42,t)),uZen,smoothstep(.36,1.,t));float s=max(dot(d,uSunD),0.);return c+uSunC*(pow(s,8.)*.12+pow(s,60.)*.25);}
`;
const SPEC = `if(rgh<.94){vec3 L=normalize(mat3(viewMatrix)*uSunD),E=normalize(-(viewMatrix*vec4(vW,1.)).xyz),Hh=normalize(L+E);float nl=max(dot(normal,L),0.),nh=max(dot(normal,Hh),0.),a2=pow(rgh,4.);
  float lit=clamp(dot(reflectedLight.directDiffuse,vec3(1.))/max(dot(diffuseColor.rgb*uSunL,vec3(1.))*nl*.3183,1e-4),0.,1.);float k=nh*nh*(a2-1.)+1.;outgoingLight+=uSunL*min(a2/(3.1416*k*k)*(.04+.96*pow(1.-max(dot(E,Hh),0.),5.))*.25,3.)*nl*lit;}`;
// Extends a stock Lambert material, so shadows and fog keep working for free.
function patch(mat, { vh = '', v = '', fh = '', f = '', e = '', n = '' }, k) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, mat.userData.u || {});
    s.vertexShader = GL + 'varying vec3 vW;\n' + vh + '\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + v).replace('#include <fog_vertex>', `#include <fog_vertex>
      vec4 wq=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      wq=instanceMatrix*wq;
      #endif
      vW=(modelMatrix*wq).xyz;`);
    s.fragmentShader = GL + `varying vec3 vW;vec3 em=vec3(0.);float bh=0.,rgh=.95;vec3 bmp(vec3 n,float h){vec3 q=(viewMatrix*vec4(vW,1.)).xyz,px=dFdx(q),py=dFdy(q),r1=cross(py,n),r2=cross(n,px);float d=dot(px,r1);return normalize(abs(d)*n-sign(d)*(dFdx(h)*r1+dFdy(h)*r2));}\n` + fh + '\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + f).replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n' + n + '\nif(bh!=0.)normal=bmp(normal,bh);').replace('#include <opaque_fragment>', SPEC + '\n#include <opaque_fragment>').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + e + '\ntotalEmissiveRadiance+=em;');
  };
  mat.customProgramCacheKey = () => k; return mat;
}
const lam = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
function canvas(w, h, paint) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); paint(g, w, h); return c; }
function tex(w, h, paint, srgb = true) { const t = new THREE.CanvasTexture(canvas(w, h, paint)); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const box = (w, h, d, x, y, z, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y, z); return g; };
const paintGeo = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; };
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v4 = new THREE.Vector3(), s4 = new THREE.Vector3(), e4 = new THREE.Euler(), col = new THREE.Color();
function setI(m, i, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) { m4.compose(v4.set(x, y, z), q4.setFromEuler(e4.set(rx, ry, rz, 'YXZ')), s4.set(sx, sy, sz)); m.setMatrixAt(i, m4); }

async function unpack() {
  const bin = Uint8Array.from(atob(CITY), c => c.charCodeAt(0));
  const buf = await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
  const d = new DataView(buf); let o = 2; const out = [];
  for (let n = d.getUint16(0, true); n--;) { const h = d.getUint16(o, true) / 10, c = d.getUint8(o + 2); o += 3; const p = []; for (let i = 0; i < c; i++, o += 4) p.push([d.getInt16(o, true) / 5, d.getInt16(o + 2, true) / 5]); out.push({ h, p }); }
  return out;
}

export const AVENUES = [[-1127, 7, -3560, 1450, 0], [-853, 8, -3560, 1450, -1], [-580, 8, -3560, 1450, 1], [-311, 8, -3560, 1450, 0], [-36, 8, 650, 1450, 1], [236, 8, 650, 1450, -1], [546, 8, -3560, 1450, 1], [705, 6.5, -3560, 1450, -1], [857, 13, -3560, 1450, 0], [1016, 6.5, -3560, 1450, 1], [1171, 8, -3560, 1450, -1], [1387, 8, -3560, 1450, 1]];
const AV = AVENUES;
export async function buildWorld(scene) {
  const W = { places: [], orbs: [], zone: '', time: 'day', windAmt: 0 };
  const B = await unpack();
  const hemi = new THREE.HemisphereLight(0xffffff, 0x666655, 1), sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0009; sun.shadow.normalBias = .5; scene.add(hemi, sun, sun.target); W.sun = sun;
  scene.fog = new THREE.FogExp2(0xffffff, .0004);

  /* sky with moving cloud */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(5000, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: GL + `varying vec3 d;void main(){vec3 n=normalize(d);vec3 c=skyc(n);float s=max(dot(n,uSunD),0.);
      c+=uSunC*smoothstep(.99955,.9998,s)*6.;
      if(n.y>.0){vec2 g=floor(n.xz/(n.y+.3)*240.);float r=h21(g);c+=vec3(.8)*step(.9988,r)*(.4+.6*fract(r*7e3))*smoothstep(.6,1.,uNight)*smoothstep(.05,.3,n.y);
      vec2 p=n.xz/(n.y+.14)*1.5+vec2(uT*.004,uT*.002);float f=vn(p)*.5+vn(p*2.1+3.)*.27+vn(p*4.3)*.15+vn(p*9.)*.08;
      float k=smoothstep(.53,.8,f)*smoothstep(.02,.22,n.y);vec3 cc=uCloud*(.74+.42*smoothstep(.85,.5,f))+uSunC*pow(s,6.)*.25;c=mix(c,cc,k*.8);}
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` }));
  sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

  /* park ground: one mask picture says where drives, paths and dirt go; the shader adds the detail */
  const MW = 1024, MH = 4096, mx = x => (x - PX0) / (PX1 - PX0) * MW, mz = z => (z - PZ0) / (PZ1 - PZ0) * MH;
  const mc = canvas(MW, MH, g => {
    g.fillStyle = '#000'; g.fillRect(0, 0, MW, MH); g.globalCompositeOperation = 'lighter'; g.lineJoin = g.lineCap = 'round';
    const kx = MW / (PX1 - PX0), kz = MH / (PZ1 - PZ0);
    const st = (P, w, c, close) => { g.save(); g.scale(kx, kz); g.translate(-PX0, -PZ0); g.strokeStyle = c; g.lineWidth = w; g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); if (close) g.closePath(); g.stroke(); g.restore(); };
    const el = (x, z, rx, rz, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(mx(x), mz(z), rx * kx, rz * kz, 0, 0, 7); g.fill(); };
    DRIVES.forEach((P, i) => st(P, 11, '#f00', !i)); TRANSVERSE.forEach(P => st(P, 10, '#f00'));
    PATHS.forEach((P, i) => st(P, i ? 4.5 : 13, '#00f')); el(166, -417, 30, 26, '#00f'); el(-218, -368, 9, 9, '#00f');
    st(RES, 0, '#000'); const ring = RES.map(([x, z]) => { const l = Math.hypot(x - 165, z + 1870); return [x + (x - 165) / l * 14, z + (z + 1870) / l * 14]; }); st(ring, 5, '#0f0', true);
    for (const [cx, cz, a, r] of [[60, -1220, 0, 24], [150, -1220, 1, 24], [60, -1350, 3, 24], [150, -1350, 2, 24], [-120, 350, 0, 22], [-20, 440, 2, 22], [-60, -2580, 0, 24], [60, -2580, 1, 24], [140, -2700, 2, 24], [-40, -2700, 3, 24]]) { g.fillStyle = '#0f0'; g.beginPath(); g.save(); g.translate(mx(cx), mz(cz)); g.scale(kx, kz); g.rotate(a * Math.PI / 2 + .6); g.moveTo(0, 0); g.arc(0, 0, r, 0, 1.57); g.fill(); g.restore(); }
    g.globalCompositeOperation = 'source-over'; el(255, 356, 30, 22, '#fff');
  });
  const mdat = mc.getContext('2d').getImageData(0, 0, MW, MH).data;
  const mask = (x, z) => { const i = mx(x) | 0, j = mz(z) | 0; if (i < 0 || j < 0 || i >= MW || j >= MH) return [0, 0, 0]; const k = (j * MW + i) * 4; return [mdat[k], mdat[k + 1], mdat[k + 2]]; };
  const mt = new THREE.CanvasTexture(mc); mt.flipY = false; mt.anisotropy = 8;
  const pg = new THREE.PlaneGeometry(PX1 - PX0, PZ1 - PZ0, NXG - 1, NZG - 1); pg.rotateX(-Math.PI / 2); pg.translate((PX0 + PX1) / 2, 0, (PZ0 + PZ1) / 2);
  { const P = pg.attributes.position; for (let k = 0; k < P.count; k++) P.setY(k, HG[k]); pg.computeVertexNormals(); }
  const oc = canvas(512, 2520, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); }), og2 = oc.getContext('2d'), ot = new THREE.CanvasTexture(oc); ot.flipY = false; og2.globalCompositeOperation = 'lighter';
  const shade = (x, z, r) => { const k = 512 / (PX1 - PX0), a = (x - PX0) * k, b = (z - PZ0) * 2520 / (PZ1 - PZ0), R = r * k * 1.35, q = og2.createRadialGradient(a, b, 0, a, b, R); q.addColorStop(0, 'rgba(150,150,150,1)'); q.addColorStop(.6, 'rgba(90,90,90,1)'); q.addColorStop(1, 'rgba(0,0,0,1)'); og2.fillStyle = q; og2.fillRect(a - R, b - R, R * 2, R * 2); };
  const pool = (x, z) => { const k = 512 / (PX1 - PX0), a = (x - PX0) * k, b = (z - PZ0) * 2520 / (PZ1 - PZ0), R = 13 * k, q = og2.createRadialGradient(a, b, 0, a, b, R); q.addColorStop(0, 'rgb(0,0,235)'); q.addColorStop(.35, 'rgb(0,0,95)'); q.addColorStop(1, 'rgb(0,0,0)'); og2.fillStyle = q; og2.fillRect(a - R, b - R, R * 2, R * 2); };
  const pm = lam(0xffffff); pm.userData.u = { uM: { value: mt }}; U.uO.value = ot;
  patch(pm, { fh: `uniform sampler2D uM;
float hex(vec2 p){const vec2 s=vec2(1.,1.7320508);vec4 c=floor(vec4(p,p-vec2(.5,1.))/s.xyxy)+.5;vec4 h=vec4(p-c.xy*s,p-(c.zw+.5)*s);vec2 q=abs(dot(h.xy,h.xy)<dot(h.zw,h.zw)?h.xy:h.zw);return .5-max(dot(q,s*.5),q.x);}
vec4 leaf(vec2 p){vec2 i=floor(p),f=fract(p)-.5;float r=h21(i),a=h21(i+9.7)*6.28;f-=(vec2(h21(i+3.1),h21(i+5.3))-.5)*.5;f=mat2(cos(a),-sin(a),sin(a),cos(a))*f;float d=length(f*vec2(1.,1.9))-.05*f.x;return vec4(mix(vec3(.5,.24,.04),mix(vec3(.55,.38,.07),vec3(.3,.09,.03),step(.6,r)),step(.35,r))*(.6+.7*h21(i+1.7)),1.-smoothstep(.27,.33,d));}`, f: `vec3 m=texture2D(uM,vec2((vW.x-(${PX0}.))/${PX1 - PX0}.,(vW.z-(${PZ0}.))/${PZ1 - PZ0}.)).rgb;m=smoothstep(.32,.62,m);
    float d=length(vW-cameraPosition),nr=smoothstep(90.,8.,d);float a=vn(vW.xz*.035),b=vn(vW.xz*.31),c=vn(vW.xz*2.3),e=vn(vW.xz*vec2(19.,23.));
    vec3 gr=mix(vec3(.085,.17,.032),vec3(.19,.27,.07),a*.65+b*.35)*(.8+.35*c+.5*(e-.5)*nr);gr=mix(gr,gr*vec3(1.35,1.08,.75),uAut*.8);
    float oc=texture2D(uO,vec2((vW.x-(${PX0}.))/${PX1 - PX0}.,(vW.z-(${PZ0}.))/${PZ1 - PZ0}.)).r;gr*=mix(1.,.62,oc);
    vec3 dirt=vec3(.36,.24,.13)*(.8+.3*c),road=vec3(.075,.077,.082)*(.85+.25*b+.3*(e-.5)*nr),pav=vec3(.25,.245,.235)*(.78+.28*b+.14*(e-.5)*nr+.12*(vn(vW.xz*7.)-.5)*nr);float hx=hex(vW.xz*4.6),hn=smoothstep(26.,6.,d);pav*=mix(1.,.62+.38*smoothstep(.02,.07,hx),hn);float hard=clamp(m.b+m.r,0.,1.);bh=((smoothstep(.0,.09,hx)*.012+vn(vW.xz*9.)*.004)*m.b+(1.-hard)*c*.03+m.r*e*.004)*smoothstep(45.,12.,d);rgh=mix(.95,mix(.42,.8,b),hard);
    float ice=m.r*m.g*m.b;vec3 g=mix(gr,dirt,m.g);g=mix(g,pav,m.b);g=mix(g,road,m.r);g*=1.-.22*oc;{float dn=uAut*(.1+.75*oc)*(1.-.65*max(m.b,m.r))*(.55+.9*vn(vW.xz*.4)),fl=smoothstep(70.,16.,d);vec2 q=mat2(.8,-.6,.6,.8)*vW.xz;vec4 l1=leaf(vW.xz*6.5),l2=leaf(q*8.3+17.);float k1=step(h21(floor(vW.xz*6.5)+2.2),dn),k2=step(h21(floor(q*8.3+17.)+4.4),dn);g=mix(g,vec3(.4,.21,.05)*(.7+.5*c),clamp(dn*.55,0.,.6)*(1.-fl));g=mix(g,l1.rgb,l1.a*k1*fl);g=mix(g,l2.rgb,l2.a*k2*fl);}g=mix(g,vec3(.75,.82,.88),ice);
    g=mix(g,vec3(.13,.11,.07),smoothstep(.25,-.5,vW.y)*step(vW.y,.25));diffuseColor.rgb=g;em=g*lampL(vW)*.85;` }, 'park');
  const park = new THREE.Mesh(pg, pm); park.receiveShadow = true; scene.add(park);

  /* water, reflecting the same sky */
  const wm = new THREE.ShaderMaterial({ fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...U, uRf: { value: null }, uRM: { value: new THREE.Matrix4() }, uRon: { value: 0 } },
    vertexShader: 'varying vec3 vW;\n#include <fog_pars_vertex>\nvoid main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: GL + `varying vec3 vW;uniform sampler2D uRf;uniform mat4 uRM;uniform float uRon;\n#include <fog_pars_fragment>\nvoid main(){vec3 V=vW-cameraPosition;float d=length(V);V/=d;float f=1./(1.+d*.012);
      vec2 p=vW.xz;float t=uT*.9;vec2 g=vec2(vn(p*.9+t)-vn(p*.9+t+7.1)+.6*(vn(p*2.7-t)-.5),vn(p*.8-t+3.)-vn(p*.8-t+9.)+.6*(vn(p*2.5+t)-.5));
      vec3 N=normalize(vec3(g.x*.09*f,1.,g.y*.09*f));vec3 R=reflect(V,N);R.y=abs(R.y);float fr=.05+.95*pow(1.-max(dot(-V,N),0.),4.);
      vec3 s=skyc(R);float far=step(-1400.,vW.x)*step(vW.x,1620.);s=mix(s,mix(vec3(.05,.085,.03),vec3(.2,.1,.03),uAut)*(1.-.85*uNight)*(uHor+.2),far*smoothstep(.22,.05,R.y+vn(p*.05)*.09)*.75);
      if(uRon>0.){vec4 rp=uRM*vec4(vW,1.);vec2 ru=rp.xy/rp.w+N.xz*vec2(.55,.9)*(.3+.7*f);s=mix(s,min(texture2D(uRf,clamp(ru,.003,.997)).rgb,vec3(4.)),uRon*.92);}
      vec3 c=mix(vec3(.018,.05,.045)*(1.-.8*uNight),s,fr);c+=uSunC*pow(max(dot(R,uSunD),0.),420.)*5.;gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
      }` });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(12000, 14000), wm); water.rotation.x = -Math.PI / 2; water.position.y = WATER_Y; scene.add(water);

  /* city ground and streets */
  const slab = patch(lam(0xffffff), { f: `float a=vn(vW.xz*.22),c=vn(vW.xz*3.);vec2 q=abs(fract(vW.xz/1.5)-.5);float d=length(vW-cameraPosition);diffuseColor.rgb=vec3(.33,.325,.31)*(.75+.25*a+.12*c)*(1.-.28*smoothstep(.47,.49,max(q.x,q.y))*smoothstep(60.,15.,d));bh=(-.012*smoothstep(.46,.49,max(q.x,q.y))+.004*vn(vW.xz*14.))*smoothstep(40.,12.,d);rgh=.6+.3*c;` }, 'slab');
  for (const [x0, x1, z0, z1] of [[-1420, PX0, -5200, 5200], [PX1, 1640, -5200, 5200], [PX0, PX1, -5200, PZ0], [PX0, PX1, PZ1, 5200], [-5200, -2700, -7000, 7000], [2350, 5200, -7000, 7000]]) { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2); const m = new THREE.Mesh(g, slab); m.receiveShadow = true; scene.add(m); }
  const roadTex = lanes => tex(256, 256, (g, s) => {
    g.fillStyle = '#4a4b4f'; g.fillRect(0, 0, s, s); for (let i = 0; i < 5000; i++) { const v = 60 + rnd() * 38 | 0; g.fillStyle = `rgba(${v},${v},${v + 3},.5)`; g.fillRect(rnd() * s, rnd() * s, 2, 2); }
    g.fillStyle = 'rgba(30,30,32,.4)'; for (let l = 0; l < lanes; l++) g.fillRect((l + .5) * s / lanes - 8, 0, 16, s);
    g.fillStyle = '#d9d7cf'; for (let l = 1; l < lanes; l++) g.fillRect(l * s / lanes - 2, 0, 4, s * .4);
    g.fillStyle = '#7d7c78'; g.fillRect(0, 0, 4, s); g.fillRect(s - 4, 0, 4, s);
  });
  const mkRoad = (lanes) => patch(new THREE.MeshLambertMaterial({ map: roadTex(lanes), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { f: 'vec2 lq=(fract(vW.xz/34.)-.5)*34.;em=vec3(1.,.62,.32)*uNight*uNight*(.02+.075*exp(-dot(lq,lq)/70.))*(.6+.6*vn(vW.xz*1.3));diffuseColor.rgb*=.8+.35*vn(vW.xz*.12);float dd=length(vW-cameraPosition);bh=vn(vW.xz*17.)*.006*smoothstep(40.,10.,dd);rgh=mix(.38,.85,vn(vW.xz*vec2(.35,.5)));' }, 'road');
  const strips = { 2: [], 4: [] };
  const strip = (lanes, x0, x1, z0, z1, alongX) => { const g = new THREE.PlaneGeometry(1, 1), L = alongX ? x1 - x0 : z1 - z0, uv = g.attributes.uv; g.rotateX(-Math.PI / 2); for (let i = 0; i < 4; i++) { const u = uv.getX(i), v = uv.getY(i); alongX ? uv.setXY(i, v, u * L / 9) : uv.setXY(i, u, v * L / 9); } g.scale(x1 - x0, 1, z1 - z0); g.translate((x0 + x1) / 2, .03, (z0 + z1) / 2); strips[lanes].push(g); };
  // x centre, half width, z range, direction (+1 downtown, -1 uptown, 0 both)

  const lines = [];
  for (const [x, w, z0, z1, dir] of AV) { if (w > 10) { strip(2, x - 13, x - 3.5, z0, z1); strip(2, x + 3.5, x + 13, z0, z1); } else strip(4, x - w, x + w, z0, z1); for (const o of w > 10 ? [-10.5, -6, 6, 10.5] : [-w * .74, -w * .25, w * .25, w * .74]) lines.push({ ax: 0, c: x + o, a: z0, b: z1, dir: dir || (o < 0 ? 1 : -1), busy: 1 }); }
  for (let n = 49; n <= 112; n++) {
    const z = stZ(n), wide = [57, 59, 72, 79, 86, 96, 106, 110].includes(n), w = wide ? 7 : 4.2, d = n % 2 ? -1 : 1, segs = n < 60 || n > 109 ? [[-1400, 1620]] : [[-1400, -311], [546, 1620]];
    for (const [a, b] of segs) { strip(wide ? 4 : 2, a, b, z - w, z + w, true); for (const o of wide ? [-5, -1.8, 1.8, 5] : [-1.6]) lines.push({ ax: 1, c: z + o, a, b, dir: wide ? (o > 0 ? 1 : -1) : d, busy: wide ? 1 : .35 }); }
  }
  for (let i = 0; i < 5; i++) { const [ax, az] = BROADWAY[i], [bx, bz] = BROADWAY[i + 1], L = Math.hypot(bx - ax, bz - az), g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv; for (let k = 0; k < 4; k++) uv.setY(k, uv.getY(k) * L / 9); g.scale(15, 1, L + 8); g.rotateY(Math.atan2(ax - bx, az - bz)); g.translate((ax + bx) / 2, .032, (az + bz) / 2); strips[4].push(g); }
  for (const l of [2, 4]) { const m = new THREE.Mesh(mergeGeometries(strips[l]), mkRoad(l)); m.receiveShadow = true; m.renderOrder = 1; scene.add(m); }
  { // crosswalks
    const g = []; const cw = (x, z, w, d) => { const p = new THREE.PlaneGeometry(w, d); p.rotateX(-Math.PI / 2); const uv = p.attributes.uv, L = Math.max(w, d) / 1.6; for (let i = 0; i < 4; i++) uv.setXY(i, (w > d ? uv.getX(i) : uv.getY(i)) * L, 0); p.translate(x, .045, z); g.push(p); };
    for (const [x, w, z0] of AV) for (let n = 49; n <= 112; n++) { const z = stZ(n); if (z < z0) continue; const h = [57, 59, 72, 79, 86, 96, 106, 110].includes(n) ? 7 : 4.2; cw(x, z - h - 2.4, w * 2, 3); cw(x, z + h + 2.4, w * 2, 3); if (n < 60 || x !== 546) cw(x - w - 2.4, z, 3, h * 2); if (n < 60 || x !== -311) cw(x + w + 2.4, z, 3, h * 2); }
    const m = new THREE.Mesh(mergeGeometries(g), new THREE.MeshLambertMaterial({ map: tex(64, 4, (c, a, b) => { c.clearRect(0, 0, a, b); c.fillStyle = '#d8d6ce'; c.fillRect(16, 0, 32, b); }), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.receiveShadow = true; m.renderOrder = 2; scene.add(m);
  }

  /* buildings: every wall is one flat quad; windows, reflections and lights are drawn in the shader */
  const TINT = [[0x86584a, 0x9a7360, 0x75564a, 0xab8f78, 0x6b5249, 0xb59c84], [0xc9bba0, 0xd3c8b2, 0xb8aa90, 0xc2b49c], [0x5f7f96, 0x4f6f80, 0x6d8894, 0x3f5b70, 0x7b8f98], [0xcfcac0, 0xc4bfb4, 0xb5aa9c, 0xd8d5ce], [0xdedcd6]];
  const chunks = new Map();
  function prism(P, H, style, tint, y0 = -3) {
    let cx = 0, cz = 0; for (const p of P) { cx += p[0]; cz += p[1]; } cx /= P.length; cz /= P.length;
    const k = Math.floor(cx / 320) + ',' + Math.floor(cz / 320); let c = chunks.get(k); if (!c) chunks.set(k, c = { p: [], n: [], u: [], c: [], i: [] });
    col.set(tint); const C = [col.r * 255, col.g * 255, col.b * 255, style * 40 + 10]; let u = (cx * 7.3 + cz * 3.1) % 50 + 60; u -= u % 1;
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < .05) continue; const o = c.p.length / 3;
      c.p.push(a[0], y0, a[1], b[0], y0, b[1], b[0], H, b[1], a[0], H, a[1]); for (let q = 0; q < 4; q++) { c.n.push(dz / L * 127, 0, -dx / L * 127); c.c.push(...C); }
      c.u.push(u, y0, H, u + L, y0, H, u + L, H, H, u, H, H); u += L + 7; c.i.push(o, o + 2, o + 1, o, o + 3, o + 2);
    }
    const o = c.p.length / 3; for (const p of P) { c.p.push(p[0], H, p[1]); c.n.push(0, 127, 0); c.u.push(p[0], p[1], H); c.c.push(...C); }
    for (const t of THREE.ShapeUtils.triangulateShape(P.map(p => new THREE.Vector2(p[0], p[1])), [])) c.i.push(o + t[0], o + t[2], o + t[1]);
    return [cx, cz];
  }
  const rect = (x, z, w, d) => [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];
  function tier(x, z, w, d, H, style, tint, name, solid = true) { prism(rect(x, z, w, d), H, style, tint); return solid ? addCollider({ x, z, hx: w / 2, hz: d / 2, h: H, name }) : null; }
  function polyCol(P, h, name) { const xs = P.map(p => p[0]), zs = P.map(p => p[1]), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...zs), d = Math.max(...zs); return addCollider({ x: (a + b) / 2, z: (c + d) / 2, hx: (b - a) / 2, hz: (d - c) / 2, h, name, poly: P }); }
  const tanks = [], units = [];
  for (const { h, p } of B) {
    let A = 0, cx = 0, cz = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; A += a[0] * b[1] - b[0] * a[1]; cx += a[0]; cz += a[1]; }); A = Math.abs(A) / 2; cx /= p.length; cz /= p.length;
    const pk = inPark(cx, cz) && cx < 520 && cx > -290, r = rnd(), mid = cz > 640;
    let st = pk ? 1 : h > 110 ? (r < .72 ? 2 : 1) : mid && h > 45 ? (r < .5 ? 2 : r < .8 ? 1 : 3) : h > 60 ? (r < .3 ? 0 : r < .5 ? 1 : 3) : h > 26 ? (r < .5 ? 0 : r < .8 ? 1 : 3) : (r < .72 ? 0 : 1);
    if (cx > -400 && cx < -315 && cz < 640) st = r < .75 ? 1 : 0;
    const T = TINT[st], tint = T[(rnd() * T.length) | 0];
    if (h > 85 && cx < -315 && cx > -400 && A > 1200 && cz < 520) { // twin-towered Central Park West apartment houses
      prism(p, 58, 1, 0xd0c09c); polyCol(p, 58, 'a Central Park West building'); for (const s of [-1, 1]) { tier(cx + 8, cz + s * 21, 17, 15, h - 14, 1, 0xd0c09c, 'a twin tower'); tier(cx + 8, cz + s * 21, 10, 9, h, 1, 0xbfae8a, 'a twin tower'); } continue;
    }
    if (h > 75 && A > 1100) { const base = Math.min(48, h * .35), k = h > 150 ? .72 : .8, q = p.map(a => [cx + (a[0] - cx) * k, cz + (a[1] - cz) * k]); prism(p, base, st, tint); polyCol(p, base, 'a building'); prism(q, h, st, tint); polyCol(q, h, 'a tower'); }
    else { prism(p, h, st, tint); polyCol(p, h, pk ? 'a park building' : 'a building'); }
    if (!pk && h > 16 && A > 180 && Math.abs(cx) < 1100) { const s = 1.5, ok = q => inPoly(q[0], q[1], p) && sdf(q[0], q[1], p) < -2.6; for (let k = 0; k < 2; k++) { const q = [cx + (rnd() - .5) * 12, cz + (rnd() - .5) * 12]; if (!ok(q) || (h > 75 && A > 1100 && k)) continue; if (st !== 2 && h < 75 && h > 24 && !k && rnd() < .55) { tanks.push([q[0], h, q[1]]); addCollider({ x: q[0], z: q[1], r: 1.9, h: h + 7, name: 'a rooftop water tank' }); } else if (rnd() < .6) { units.push([q[0], h, q[1], s + rnd() * 2, 1 + rnd() * 1.6, s + rnd() * 2]); const e = units[units.length - 1]; addCollider({ x: q[0], z: q[1], hx: e[3] / 2, hz: e[5] / 2, h: h + e[4], b: h - 1, name: 'a rooftop unit' }); } } }
  }
  const T = {}; // named towers, modelled by hand because the data only gives one height per lot
  const named = (id, name, x, z, style, tint, tiers) => { let b; for (const [dx, dz, w, d, h] of tiers) b = tier(x + dx, z + dz, w, d, h, style, tint, name); T[id] = b; };
  named('cpt', 'Central Park Tower', -161, 761, 2, 0x5b7f9a, [[0, 0, 82, 58, 28], [6, 6, 40, 40, 200], [4, 2, 36, 34, 330], [2, 0, 32, 28, 472]]);
  named('stein', '111 West 57th', 176, 766, 1, 0xa98a68, [[0, 0, 28, 58, 24], [0, 4, 19, 44, 170], [0, -2, 19, 34, 250], [0, -6, 19, 26, 320], [0, -9, 19, 19, 380], [0, -12, 19, 13, 435]]);
  named('432', '432 Park Avenue', 793, 858, 4, 0xdedcd6, [[0, 0, 28.5, 28.5, 426]]);
  named('57', 'One57', 42, 766, 2, 0x3f6f9c, [[0, 0, 52, 56, 24], [0, 4, 29, 46, 180], [0, 0, 29, 36, 250], [0, -4, 29, 26, 306]]);
  named('220', '220 Central Park South', -157, 684, 1, 0xd8cdb8, [[0, 0, 54, 40, 58], [0, 0, 34, 30, 190], [0, 0, 28, 25, 250], [0, 0, 22, 20, 290]]);
  named('53', '53 West 53rd', 304, 1089, 2, 0x37434f, [[0, 0, 38, 56, 70], [0, 4, 32, 42, 160], [0, 8, 25, 30, 240], [0, 11, 18, 20, 320]]);
  named('esb', 'the Empire State Building', 432, 2693, 1, 0xc4bba8, [[0, 0, 126, 56, 26], [0, 0, 84, 48, 90], [0, 0, 56, 40, 320], [0, 0, 34, 28, 373], [0, 0, 11, 11, 415], [0, 0, 3, 3, 443]]);
  for (let i = 0; i < FAR.length; i += 5) { const [x, z, w, d, h] = FAR.slice(i, i + 5), s = rnd() < .65 ? 2 : 1, t = TINT[s][(rnd() * 4) | 0]; if (h > 150) tier(x, z, w, d, h * .4, s, t, '', false); tier(x, z, h > 150 ? w * .72 : w, h > 150 ? d * .72 : d, h, s, t, '', false); }
  for (let i = 0; i < 1500; i++) { // low filler blocks past the edge of the real data
    const e = rnd(), x = e < .3 ? 1205 + rnd() * 420 : e < .5 ? -1400 + rnd() * 370 : -1350 + rnd() * 2900, z = e < .5 ? -3500 + rnd() * 4900 : e < .75 ? -3600 - rnd() * 1300 : 1480 + rnd() * 2700; if (stD(z) < 19 || Math.abs(x - 1387) < 26 || Math.abs(x + 1127) < 22) continue;
    const s = [0, 0, 1, 3][(rnd() * 4) | 0], w = 14 + rnd() * 22, d = 14 + rnd() * 18, h = 12 + rnd() * rnd() * 70; tier(x, z, w, d, h, s, TINT[s][(rnd() * 4) | 0], 'a building');
  }
  const cityM = patch(new THREE.MeshLambertMaterial({ color: 0xffffff }), {
    vh: 'attribute vec3 aU;attribute vec4 aC;varying vec3 vU;varying vec4 vC;varying float vRoof;', v: 'vU=aU;vC=aC;vRoof=normal.y;', fh: 'varying vec3 vU;varying vec4 vC;varying float vRoof;',
    f: `vec3 tn=vC.rgb;float sty=floor(vC.a*255./40.);float dc=length(vW-cameraPosition);
    if(vRoof>.5){float a=vn(vW.xz*.35),b=vn(vW.xz*4.);float k=h21(vec2(floor(vU.z*1.37+.31),sty));vec3 r=k<.45?vec3(.16,.155,.15):k<.8?vec3(.36,.35,.33):vec3(.24,.21,.18);diffuseColor.rgb=r*(.72+.4*a+.15*b);}
    else{vec2 cell=vec2(2.9,3.3),win=vec2(.42,.55);if(sty==1.){cell=vec2(3.1,3.6);win=vec2(.4,.6);}else if(sty==2.){cell=vec2(1.55,3.9);win=vec2(.93,.84);}else if(sty==3.){cell=vec2(3.7,2.9);win=vec2(.64,.5);}else if(sty==4.){cell=vec2(4.75,4.75);win=vec2(.66,.66);}
      vec2 g=vU.xy/cell,id=floor(g),f=fract(g),fw=max(fwidth(vU.xy)/cell,1e-4);float shop=step(vU.y,4.6)*step(12.,vU.z);if(shop>.5){g=vec2(vU.x/5.2,vU.y/4.6);id=floor(g);f=fract(g);win=vec2(.86,.68);}
      vec2 q=smoothstep(win*.5+fw,win*.5-fw,abs(f-.5));float lod=clamp(max(fw.x,fw.y)*1.6-.35,0.,1.),w=mix(q.x*q.y,win.x*win.y,lod);
      w*=step(vU.y,vU.z-1.1);float r1=h21(id+floor(vU.z*1.37+.31)),r2=h21(id*1.7+3.3);
      vec3 V=normalize(vW-cameraPosition),N=normalize(cross(dFdx(vW),dFdy(vW)));N.xz+=(vec2(r1,r2)-.5)*(sty==2.?.035:.012)*(1.-lod);N=normalize(N);vec3 R=reflect(V,N);
      float bl=smoothstep(.05,.16,R.y+(vn(vec2(vU.x*.05+R.x*6.,R.z*6.))-.6)*.35);vec3 sk=mix(uHor*.32+vec3(.012),skyc(vec3(R.x,max(R.y,0.),R.z)),bl);float fr=(sty==2.?.34:.16)+.66*pow(1.-abs(dot(V,N)),3.);
      vec3 gl=mix(sty==2.?tn*.16:vec3(.03,.036,.042),vec3(.3,.28,.24)*tn*1.6,step(.66,r2)*step(1.-r1*.8,f.y+.2)*(1.-lod)*(sty==2.?.25:.7));
      if(sty!=2.&&shop<.5){vec2 wq=(f-.5)/win+.5;float nl=1.-lod;float fr2=1.-step(.07,wq.x)*step(wq.x,.93)*step(.05,wq.y)*step(wq.y,.95);float sash=step(abs(wq.y-.5),.028)+step(abs(wq.x-.5),sty==3.?.02:.0);float rev=smoothstep(.72,.97,wq.y)*.75+smoothstep(.2,.03,wq.x)*.35;gl*=1.-rev*nl;gl=mix(gl,sty==0.?vec3(.32,.31,.28):vec3(.2,.2,.19),clamp(fr2+sash,0.,1.)*nl*.85);fr*=1.-clamp(fr2+sash+rev*.8,0.,1.)*nl;}
      vec3 wall=tn*(.86+.2*vn(vU.xy*vec2(.13,.03))+.1*vn(vU.xy*1.7));float br=smoothstep(26.,7.,dc);if(sty==0.)wall*=1.-.2*br*step(.86,fract(vU.y/.09));if(sty==1.)wall*=1.-.18*smoothstep(45.,15.,dc)*step(.95,fract(vU.y/.9));
      if(sty<2.){float si=step(abs(f.x-.5),win.x*.6)*step(.5-win.y*.5-.07,f.y)*step(f.y,.5-win.y*.5);wall=mix(wall,wall*1.4,si*(1.-lod));wall*=1.-.25*step(vU.z-1.4,vU.y)*step(vU.y,vU.z-.9);wall*=1.+.14*step(.93,fract(id.y/5.))*0.;}
      if(sty==2.)wall=tn*.55;float nb=1.-smoothstep(25.,90.,dc);bh=(-.07*q.x*q.y*(sty==2.?.25:1.)+(sty==0.?-.008*step(.86,fract(vU.y/.09)):0.)+vn(vU.xy*3.)*.012*(1.-w))*nb*(1.-lod);rgh=mix(.88,sty==2.?.16:.24,w);wall*=mix(.62,1.,smoothstep(0.,14.,vU.y));diffuseColor.rgb=mix(wall,gl*(1.-fr),w);em=sk*fr*w*(1.-.55*uNight);
      float lit=step(1.-(sty==2.?.3:.36)*smoothstep(.1,1.,uNight),r1);lit=max(mix(lit,.3*uNight,lod),shop*step(.25,r2)*smoothstep(.05,.4,uNight));
      vec3 wc=mix(vec3(1.,.58,.24),vec3(.9,.86,.72),step(.7,r2));em+=wc*lit*w*(.35+.75*r2)*(shop>.5?.75:.62);em+=wall*(1.-w)*vec3(1.,.6,.3)*uNight*(.4*exp(-max(vU.y,0.)/7.)+.012);}`, }, 'city');
  for (const c of chunks.values()) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(c.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(c.n), 3, true)); g.setAttribute('aU', new THREE.Float32BufferAttribute(c.u, 3)); g.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(c.c), 4, true)); g.setIndex(c.i);
    const m = new THREE.Mesh(g, cityM); m.castShadow = m.receiveShadow = true; scene.add(m);
  }
  const wood = 0x5d4330, vcol = new THREE.MeshLambertMaterial({ vertexColors: true });
  const inst = (geo, mat, n, cast = true) => { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
  const tankM = inst(mergeGeometries([paintGeo(new THREE.CylinderGeometry(1.7, 1.75, 3.4, 12).translate(0, 4.2, 0), wood), paintGeo(new THREE.ConeGeometry(1.9, 1.2, 12).translate(0, 6.5, 0), 0x3a3634), ...[[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => paintGeo(box(.18, 2.6, .18, a * 1.1, 1.3, b * 1.1), 0x2c2c2e))]), vcol, tanks.length); tanks.forEach((t, i) => setI(tankM, i, t[0], t[1], t[2], 1, 1, 1));
  const unitM = inst(box(1, 1, 1, 0, .5, 0), lam(0x9a9c9c), units.length); units.forEach((t, i) => setI(unitM, i, ...t));

  /* park landmarks */
  const S = [], st = 0xb7a98c, add = (g, c) => S.push(paintGeo(g, c)), cyl = (a, b, h, x, y, z, n = 24) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z);
  add(cyl(15, 15, .7, 166, .35, -417, 40), st); add(cyl(13.8, 13.8, .06, 166, .74, -417, 40), 0x35525c); add(cyl(4, 4.4, 1.2, 166, 1.2, -417), 0xa89a7e); add(cyl(2.6, .8, .5, 166, 3.4, -417), 0xa89a7e); add(cyl(.5, .8, 1.8, 166, 2.6, -417), 0xa89a7e); add(cyl(.3, .5, 1.9, 166, 4.6, -417, 10), 0x4d6156); add(box(2.6, 1, .25, 166, 5.3, -417), 0x4d6156); add(new THREE.SphereGeometry(.26, 10, 8).translate(166, 5.8, -417), 0x4d6156);
  addCollider({ x: 166, z: -417, r: 15, h: .7, name: 'Bethesda Fountain' }); addCollider({ x: 166, z: -417, r: 2.6, h: 6.1, name: 'the Angel of the Waters' });
  add(box(46, 4.6, 12, 166, 2.2, -378), 0xb39c74); for (let i = -3; i <= 3; i++) add(box(3.4, 3.2, .3, 166 + i * 5.6, 1.7, -384.1), 0x2b2620); addCollider({ x: 166, z: -378, hx: 23, hz: 6, h: 4.5, name: 'Bethesda Terrace' });
  let bow; for (let i = 0; i < 13; i++) { const t = (i - 6) / 6.5, z = -517 + t * 25, y = 1 + 2.8 * (1 - t * t); const c = addCollider({ x: 24, z, hx: 2.5, hz: 2.1, h: y, b: y - .5, name: 'Bow Bridge' }); if (i === 6) bow = c; }
  { const yT = t => 1 + 2.8 * (1 - t * t), pts = (f, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const t = -1.08 + i / n * 2.16; return new THREE.Vector2(t * 25, f(t)); });
    const ext = (sh, d, x, c) => add(new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 6 }).rotateY(-Math.PI / 2).translate(x, 0, -517), c);
    const slabS = new THREE.Shape([...pts(yT), ...pts(t => yT(t) - .35).reverse()]); ext(slabS, 4.8, 26.4, 0x9a7f5c);
    const web = new THREE.Shape([...pts(t => yT(t) + .02), ...pts(t => Math.min(yT(t) - .5, -.9 + 3.6 * (1 - t * t))).reverse()]);
    const cap = new THREE.Shape([...pts(t => yT(t) + 1.22), ...pts(t => yT(t) + 1.08).reverse()]);
    for (const x of [26.6, 21.5]) { ext(web, .16, x, 0xe6dfce); for (let i = -30; i <= 30; i++) { const t = i * .84 / 25; add(new THREE.TorusGeometry(.45, .045, 5, 14).rotateY(Math.PI / 2).translate(x - .08, yT(t) + .56, -517 + i * .84), 0xe6dfce); } ext(cap, .24, x + .04, 0xf1ebdc); for (const z of [-543, -491]) { add(box(.7, 2.6, .7, x - .08, 1.4, z), 0xd9d0bb); add(cyl(.42, .2, .5, x - .08, 2.95, z, 12), 0xe6dfce); } } }
  const cy = terrain(26, -983) - .4; add(box(30, 6, 18, 26, cy - 1, -983), 0x8b8577); add(box(12, 7, 9, 20, cy + 5.4, -981), 0x97907f); add(cyl(2.5, 2.7, 15, 28, cy + 9, -979, 14), 0x97907f); add(new THREE.ConeGeometry(3.1, 5, 14).translate(28, cy + 19, -979), 0x4c5a55); for (let i = 0; i < 9; i++) add(box(1.4, .9, .5, 13 + i * 3.2, cy + 2.4, -991.6), 0x97907f);
  const cast = addCollider({ x: 26, z: -983, hx: 15, hz: 9, h: cy + 2, name: 'Belvedere Castle' }); addCollider({ x: 20, z: -981, hx: 6, hz: 4.5, h: cy + 8.9, name: 'Belvedere Castle' }); addCollider({ x: 28, z: -979, r: 2.8, h: cy + 21, name: 'the castle tower' });
  add(cyl(1, 1.5, 19, 289, 11, -1153, 4), 0xc2a98a); add(new THREE.ConeGeometry(1.4, 2, 4).translate(289, 21.4, -1153), 0xc2a98a); add(box(5, 1.6, 5, 289, .9, -1153), 0x9b9384); addCollider({ x: 289, z: -1153, r: 1.6, h: 22, name: "Cleopatra's Needle" });
  add(cyl(12, 12, .5, -311, .25, 643, 36), 0xa7a294); add(cyl(1, 1.2, 20, -311, 11, 643, 14), 0xcfc8b8); add(cyl(.5, .7, 3.2, -311, 22.5, 643, 8), 0xdad4c6); addCollider({ x: -311, z: 643, r: 1.3, h: 24, name: 'the Columbus column' });
  const lm = new THREE.Mesh(mergeGeometries(S), vcol); lm.castShadow = lm.receiveShadow = true; scene.add(lm);
  { const gx = 583, gz = (stZ(58) + stZ(59)) / 2, gl = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshStandardMaterial({ color: 0xbfd8e2, transparent: true, opacity: .28, roughness: .04, metalness: .85, side: THREE.DoubleSide, depthWrite: false })); gl.position.set(gx, 5.1, gz); scene.add(gl); const e = []; for (const a of [-5, -1.67, 1.67, 5]) { for (const b of [-5, 5]) e.push(box(.06, 10, .06, gx + a, 5.1, gz + b), box(.06, 10, .06, gx + b, 5.1, gz + a), box(.06, .06, 10, gx + a, 5.1 + b, gz)); for (const y of [.1, 3.4, 6.7, 10.1]) e.push(box(10, .06, .06, gx, y, gz + (a < 0 ? -5 : 5)), box(.06, .06, 10, gx + (a < 0 ? -5 : 5), y, gz)); } const em2 = new THREE.Mesh(mergeGeometries(e), lam(0xd7e0e4)); scene.add(em2); addCollider({ x: gx, z: gz, hx: 5, hz: 5, h: 10.1, name: 'the glass cube' }); }
  { // schist boulders and the park wall
    const R = inst(new THREE.IcosahedronGeometry(1, 1), patch(lam(0x7a7770), { f: 'diffuseColor.rgb*=.7+.6*vn(vW.xz*1.3+vW.y);', v: 'transformed*=.82+.36*vn(position.xy*2.3+position.z);' }, 'rock'), 340); let i = 0, g = 0;
    while (i < 340 && g++ < 6000) { const x = mix(PX0 + 12, PX1 - 12, rnd()), z = mix(PZ0 + 12, PZ1 - 12, rnd()), m = mask(x, z); if (m[0] + m[1] + m[2] > 30 || waterD(x, z) < 3 || LAWNS.some(l => Math.hypot((x - l[0]) / l[2], (z - l[1]) / l[3]) < 1.05)) continue; const s = 1 + rnd() * rnd() * 5; setI(R, i++, x, terrain(x, z) - s * .1, z, s * 1.5, s * .7, s, rnd() * 6); if (s > 2) addCollider({ x, z, r: s, h: terrain(x, z) + s * .5, name: 'a boulder' }); } R.count = i;
    const g2 = []; for (const [x0, x1, z0, z1] of [[PX0 + 1, PX0 + 1.6, PZ0, PZ1], [PX1 - 1.6, PX1 - 1, PZ0, PZ1], [PX0, PX1, PZ1 - 1.6, PZ1 - 1], [PX0, PX1, PZ0 + 1, PZ0 + 1.6]]) g2.push(box(x1 - x0, 1.2, z1 - z0, (x0 + x1) / 2, .6, (z0 + z1) / 2)); const w = new THREE.Mesh(mergeGeometries(g2), lam(0x77736a)); w.receiveShadow = true; scene.add(w);
  }

  /* trees: leaf cards with rounded normals. Near cells use the full crown, far cells a lighter one. */
  const leafT = tex(512, 512, (g, s) => {
    g.clearRect(0, 0, s, s); g.strokeStyle = 'rgb(92,74,60)'; for (let i = 0; i < 9; i++) { const a = rnd() * 6.28, l = 120 + rnd() * 90; g.lineWidth = 2 + rnd() * 2; g.beginPath(); g.moveTo(256, 256); g.quadraticCurveTo(256 + Math.cos(a) * l * .5 + 20 * (rnd() - .5), 256 + Math.sin(a) * l * .5, 256 + Math.cos(a + .3) * l, 256 + Math.sin(a + .3) * l); g.stroke(); }
    const cl = Array.from({ length: 11 }, () => { const a = rnd() * 6.28, r = 50 + rnd() * 120; return [256 + Math.cos(a) * r, 256 + Math.sin(a) * r, 34 + rnd() * 40]; });
    for (let i = 0; i < 1500; i++) { const c = cl[i % 11], a = rnd() * 6.28, r = Math.sqrt(rnd()) * c[2] * 1.25, x = c[0] + Math.cos(a) * r, y = c[1] + Math.sin(a) * r, v = (120 + 135 * (i / 1500) * (.6 + .4 * rnd())) | 0, L = 8 + rnd() * 6; g.save(); g.translate(x, y); g.rotate(rnd() * 6.28); g.fillStyle = `rgb(${v},${v},${v * .92 | 0})`; g.beginPath(); g.moveTo(-L, 0); g.quadraticCurveTo(-L * .2, -L * .62, L, 0); g.quadraticCurveTo(-L * .2, L * .62, -L, 0); g.fill(); g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-L, 0); g.lineTo(L * .8, 0); g.stroke(); g.restore(); }
    g.fillStyle = '#fff'; g.fillRect(0, 0, 20, 20); });
  function crown(lobes, per, size, hi) {
    const out = [], up = new THREE.Vector3(0, 0, 1), d = new THREE.Vector3(), w = new THREE.Vector3();
    const tr = g => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, .015, .985); g.setAttribute('aK', new THREE.Float32BufferAttribute(new Array(uv.count).fill(0), 1)); out.push(g); };
    const limb = (a, b, r0, r1, n) => { const L = a.distanceTo(b), g = new THREE.CylinderGeometry(r1, r0, L, n, 1, true).translate(0, L / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), w.copy(b).sub(a).normalize())); g.translate(a.x, a.y, a.z); tr(g); };
    const V = (x, y, z) => new THREE.Vector3(x, y, z), fork = V(.02, .34, .01); limb(V(0, -.02, 0), fork, hi ? .062 : .055, .04, hi ? 9 : 4); if (hi) limb(V(0, -.03, 0), V(0, .05, 0), .1, .058, 9);
    for (let i = 0; i < lobes; i++) {
      const t = i / lobes, a = i * 2.4 + .4, ring = i === 0 ? 0 : i < lobes * .62 ? .56 : .34, y = i === 0 ? .92 : i < lobes * .62 ? .56 + .07 * Math.sin(i * 5) : .78, c = V(Math.cos(a) * ring, y, Math.sin(a) * ring), R = (i === 0 ? .4 : .44) * (.88 + .25 * rnd());
      if (hi || i % 2) limb(fork, V(c.x * .8, c.y - .06, c.z * .8), .024, .008, hi ? 5 : 3);
      for (let k = 0; k < per; k++) {
        const q = 1 - 2 * (k + .5) / per, b = k * 2.39996 + i, r = Math.sqrt(1 - q * q); d.set(Math.cos(b) * r, q, Math.sin(b) * r); if (c.x * d.x + c.z * d.z < -.32) continue; // skip cards buried in the crown
        const g = new THREE.PlaneGeometry(size, size * (.8 + rnd() * .25)); g.rotateZ(rnd() * 6.28); const j = d.clone(); j.x += (rnd() - .5) * .55; j.y += (rnd() - .5) * .55; g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, j.normalize())); const K = R * (.5 + rnd() * .3), px = c.x + d.x * K, py = c.y + d.y * K * .62, pz = c.z + d.z * K; g.translate(px, py, pz);
        const uvc = g.attributes.uv; for (let e = 0; e < 4; e++) uvc.setX(e, .055 + uvc.getX(e) * .94); const P = g.attributes.position, N = g.attributes.normal, sh = (.62 + .5 * clamp((py - .4) / .6, 0, 1)) * (.86 + rnd() * .28) * (d.y < -.3 ? .72 : 1); for (let e = 0; e < 4; e++) { w.set(P.getX(e) - c.x, (P.getY(e) - c.y) * 1.5, P.getZ(e) - c.z).normalize(); d.set(P.getX(e), (P.getY(e) - .5) * 1.6, P.getZ(e)).normalize(); w.lerp(d, .45).normalize(); N.setXYZ(e, w.x, w.y, w.z); } g.setAttribute('aK', new THREE.Float32BufferAttribute([sh, sh, sh, sh], 1)); out.push(g);
      }
    }
    return mergeGeometries(out);
  }
  const hiG = crown(9, 13, .5, true), loG = crown(6, 5, .72, false);
  const leafM = patch(new THREE.MeshLambertMaterial({ map: leafT, alphaTest: .42, side: THREE.DoubleSide }), {
    vh: 'attribute float aK;varying float vK;varying float vS;varying float vY;', v: `vK=aK;vY=position.y;vec2 ip=vec2(instanceMatrix[3][0],instanceMatrix[3][2]);vS=h21(ip*.37);float sw=max(position.y-.2,0.)*uWind;transformed.x+=sin(uT*1.3+ip.x*.2+position.y*3.)*sw*.05;transformed.z+=cos(uT*1.7+ip.y*.2+position.x*4.)*sw*.04;`,
    fh: 'varying float vK;varying float vS;varying float vY;', n: 'normal=normalize(vNormal);',
    f: `if(vK>.05)diffuseColor.rgb/=max(diffuseColor.a,.04);vec2 px=fwidth(vMapUv)*512.;diffuseColor.a*=1.+.22*max(0.,log2(max(px.x,px.y)));float lum=min(diffuseColor.r,1.)*1.55;vec3 su=mix(vec3(.07,.15,.025),vec3(.2,.27,.05),vS);float s2=fract(vS*7.3);vec3 au=vS<.34?mix(vec3(.13,.19,.04),vec3(.3,.3,.05),s2):vS<.66?mix(vec3(.6,.4,.05),vec3(.62,.3,.04),s2):vS<.9?mix(vec3(.55,.22,.035),vec3(.45,.15,.03),s2):vec3(.38,.075,.03);
    vec3 lf=mix(su,au,uAut)*lum*vK*1.25*(.85+.3*vn(vW.xz*.5+vW.y*.6));float bk=vn(vec2(atan(vNormal.x,vNormal.z)*9.,vW.y*1.6))*.6+vn(vW.xz*14.+vW.y*3.)*.4;if(vK<.05)bh=bk*.05;diffuseColor.rgb=vK<.05?vec3(.17,.135,.1)*(.45+.95*bk):lf;`,
    e: 'em=diffuseColor.rgb*uSunC*pow(max(dot(normalize(vW-cameraPosition),uSunD),0.),2.5)*.7*step(.05,vK)+diffuseColor.rgb*lampL(vW)*.8;' }, 'leaf');
  const cells = new Map(), pts = [];
  const tree = (x, z, H, r) => { if (inPark(x, z)) shade(x, z, r); const t = terrain(x, z), k = Math.floor(x / 180) + ',' + Math.floor(z / 180); let c = cells.get(k); if (!c) cells.set(k, c = []); c.push([x, t - .1, z, H, r]); addCollider({ x, z, r: r * .82, tr: H * .05 + .15, cb: t + H * .36, h: t + H * 1.02, name: 'a tree' }); };
  const PADS = [[224, 118, 7], [150, -988, 9], [186, -1462, 9], [225, 320, 9], [255, 356, 6], [519, -300, 9], [-60, 420, 8], [-71, 384, 6], [192, -345, 7]];
  const clear = (x, z, m) => { for (const c of near(x, z)) if (!c.r && Math.abs(x - c.x) < c.hx + m && Math.abs(z - c.z) < c.hz + m) return false; return true; };
  for (let g = 0, n = 0; n < 9000 && g < 60000; g++) {
    const x = mix(PX0 + 5, PX1 - 5, rnd()), z = mix(PZ0 + 5, PZ1 - 5, rnd()); if (PADS.some(p => Math.hypot(x - p[0], z - p[1]) < p[2] + 6) || LAWNS.some(l => Math.hypot((x - l[0]) / l[2], (z - l[1]) / l[3]) < 1.02) || waterD(x, z) < 5) continue;
    const m = mask(x, z), m2 = mask(x + 3, z + 3), m3 = mask(x - 3, z - 3); if (m[0] + m[1] + m[2] + m2[0] + m2[2] + m3[0] + m3[2] > 40 || !clear(x, z, 5) || Math.hypot(x - 26, z + 983) < 26 || (Math.abs(x - 24) < 12 && Math.abs(z + 517) < 45) || (Math.abs(x - 214) < 30 && z < 130 && z > -330)) continue;
    const wild = (z > -960 && z < -600 && x < 260) || z < -2850; if (!wild && vnj(x, z) < .26 + rnd() * .3) continue; const H = 10 + rnd() * 12; tree(x, z, H, H * (.4 + rnd() * .16)); n++;
  }
  function vnj(x, z) { return .5 + .25 * Math.sin(x * .031 + z * .017) + .25 * Math.sin(z * .043 - x * .021); }
  for (let z = 110; z > -310; z -= 11) for (const o of [-16, -9.5, 9.5, 16]) tree(214 + (z + 100) * .05 + o, z + rnd() * 2, 20 + rnd() * 3, 6.4); // the elms of the Mall
  for (let n = 50; n <= 110; n++) for (const s of [-6.3, 6.3]) for (let x = -1000; x < 1180; x += 17 + rnd() * 16) { if ((x > -330 && x < 570 && n > 58) || AV.some(a => Math.abs(x - a[0]) < a[1] + 6) || [57, 59, 72, 79, 86, 96, 106].includes(n)) continue; const z = stZ(n) + s; if (bwD(x, z) > 11 && clear(x, z, .6)) tree(x, z, 7 + rnd() * 4, 2.3 + rnd()); }
  const treeCells = [];
  for (const [, c] of cells) { const mk = (g, share) => { const m = new THREE.InstancedMesh(g, leafM, c.length); if (share) m.instanceMatrix = share.instanceMatrix; else c.forEach((t, i) => setI(m, i, t[0], t[1], t[2], t[4], t[3], t[4], t[0] * 7 % 6)); m.computeBoundingSphere(); m.castShadow = m.receiveShadow = true; scene.add(m); return m; }; const hi = mk(hiG), lo = mk(loG, hi); treeCells.push({ hi, lo, x: c.reduce((a, t) => a + t[0], 0) / c.length, z: c.reduce((a, t) => a + t[2], 0) / c.length }); }

  /* grass blades that follow the camera */
  const GN = 9000, bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([-.03, 0, 0, .03, 0, 0, .012, .2, 0, -.05, 0, .03, 0, 0, .05, -.05, .15, .06], 3)); bg.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  const grassM = inst(bg, patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), { vh: 'varying float vY;', v: 'vY=position.y*5.;transformed.x+=sin(uT*2.+instanceMatrix[3][0]*2.)*position.y*uWind*.35;', fh: 'varying float vY;', n: 'normal=normalize(vNormal);', f: 'diffuseColor.rgb=mix(vec3(.09,.17,.03),vec3(.24,.33,.09),vY)*(.8+.4*vn(vW.xz*.31));diffuseColor.rgb*=mix(vec3(1.),vec3(1.35,1.08,.75),uAut*.8);em=diffuseColor.rgb*(lampL(vW)*.85+uSunC*pow(max(dot(normalize(vW-cameraPosition),uSunD),0.),3.)*.6*vY);' }, 'grass'), GN, false); const gp = []; for (let i = 0; i < GN; i++) gp.push([rnd(), rnd(), .6 + rnd(), rnd() * 6]);
  let gcx = 1e9, gcz = 1e9;
  let gq = GN; function placeGrass() { const cx = gcx, cz = gcz, R = 34, end = Math.min(GN, gq + 1200); for (let i = gq; i < end; i++) { const p = gp[i], x = Math.floor((cx - p[0] * R) / R + 1) * R + p[0] * R - R / 2, z = Math.floor((cz - p[1] * R) / R + 1) * R + p[1] * R - R / 2, m = mask(x, z), t = terrain(x, z); setI(grassM, i, x, inPark(x, z) && m[0] + m[1] + m[2] < 60 && t > -.1 ? t : -50, z, p[2], p[2], p[2], p[3]); } gq = end; grassM.instanceMatrix.needsUpdate = true; }

  /* street and park lamps, seen at night */
  const lp = []; for (const [x, w, z0, z1] of AV) for (let z = z0; z < z1; z += 34) lp.push(x - w - 1, 7.5, z, x + w + 1, 7.5, z + 17); for (const P of [...DRIVES, ...PATHS]) for (let i = 0; i < P.length; i += 3) lp.push(P[i][0] + 6, terrain(P[i][0] + 6, P[i][1]) + 3.6, P[i][1]);
  const dot = tex(64, 64, (g, s) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.15, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
  const lampG = new THREE.BufferGeometry(); lampG.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); const lampM = new THREE.PointsMaterial({ map: dot, color: 0xffb765, size: 7, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }); const lamps = new THREE.Points(lampG, lampM); lamps.frustumCulled = false; scene.add(lamps);
  for (let i = 0; i < lp.length; i += 3) if (lp[i + 1] < 7 && inPark(lp[i], lp[i + 2])) pool(lp[i], lp[i + 2]);
  const LN = 320, poles = inst(mergeGeometries([new THREE.CylinderGeometry(.032, .05, 1, 8).translate(0, .5, 0), new THREE.CylinderGeometry(.06, .11, .12, 8).translate(0, .06, 0)]), lam(0x23292a), LN);
  const headG = mergeGeometries([paintGeo(new THREE.CylinderGeometry(.15, .09, .34, 8).translate(0, .06, 0), 0xffe9c0), paintGeo(new THREE.CylinderGeometry(.03, .21, .16, 8).translate(0, .31, 0), 0x1c2323), paintGeo(new THREE.CylinderGeometry(.11, .05, .1, 8).translate(0, -.15, 0), 0x1c2323)]), heads = inst(headG, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x4a3a22 }), LN, false);
  const placeLamps = cam => { let n = 0; for (let i = 0; i < lp.length && n < LN; i += 3) { if (Math.abs(lp[i] - cam.x) > 170 || Math.abs(lp[i + 2] - cam.z) > 170) continue; const y = lp[i + 1], h = y > 7 ? 7.5 : 3.6, k = y > 7 ? 1.5 : 1.15; setI(poles, n, lp[i], y - h, lp[i + 2], 1, h, 1); setI(heads, n++, lp[i], y, lp[i + 2], k, k, k); } poles.count = heads.count = cam.y < 160 ? n : 0; poles.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true; };

  /* traffic: cars live in a window around the drone, so a few hundred feel like a whole city */
  const wheels = [[.85, 1.35], [-.85, 1.35], [.85, -1.35], [-.85, -1.35]].map(([a, b]) => paintGeo(new THREE.CylinderGeometry(.34, .34, .25, 10).rotateZ(Math.PI / 2).translate(a, .34, b), 0x111111));
  const shell = (pts) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: 1.5, bevelSize: .14, bevelThickness: .14, bevelSegments: 1 }); g.translate(0, 0, -.75); g.rotateY(-Math.PI / 2); g.deleteAttribute('uv'); return g; };
  const strp = g => { g.deleteAttribute('uv'); return g; };
  const carG = mergeGeometries([paintGeo(shell([[-2.2, .3], [2.2, .3], [2.25, .72], [1.3, .92], [-2.15, .95]]), 0xffffff), paintGeo(shell([[-1.75, .95], [1.25, .92], [.5, 1.42], [-1.2, 1.44]]), 0x14181c), paintGeo(box(1.35, .06, 1.5, 0, 1.5, .35), 0xffffff), ...wheels].map(strp));
  const CN = 230, carM = inst(carG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .28, metalness: .25, envMapIntensity: .9 }), CN), carL = inst(mergeGeometries([paintGeo(box(.42, .16, .08, .6, .7, -2.38), 0xfff2d0), paintGeo(box(.42, .16, .08, -.6, .7, -2.38), 0xfff2d0), paintGeo(box(.42, .14, .08, .6, .8, 2.33), 0xff1a10), paintGeo(box(.42, .14, .08, -.6, .8, 2.33), 0xff1a10)]), new THREE.MeshBasicMaterial({ vertexColors: true }), CN, false); carL.instanceMatrix = carM.instanceMatrix;
  const CC = [0xf2b705, 0xf2b705, 0xf2b705, 0x16181b, 0x16181b, 0xe8e8e6, 0x8b9298, 0x26405e, 0x7c1f1f, 0xdadcdc], cars = []; for (let i = 0; i < CN; i++) { cars.push({ L: null, s: 0, v: 7 + rnd() * 6, x: 1e6, z: 0, taxi: i % 10 < 3 }); carM.setColorAt(i, col.set(CC[i % 10])); }
  const pickLine = (k, cx, cz, R) => { for (let t = 0; t < 14; t++) { const L = lines[(Math.random() * lines.length) | 0], d = L.ax ? cz : cx; if (Math.abs(L.c - d) < R && Math.random() < L.busy) { k.L = L; k.s = (L.ax ? cx : cz) + (Math.random() - .5) * R * 2; return; } } k.L = null; };

  /* people, on paths, lawns and sidewalks near the drone */
  const PN = 130, skin = [0xc98f6b, 0x8d5a3b, 0xe0b08c, 0x5e3b28], ppl = [];
  const lm2 = (g, k, c) => { const n = g.attributes.position.count; g = paintGeo(g, c); g.deleteAttribute('uv'); g.setAttribute('aL', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count).fill(k), 1)); return g; }, cap = (r, l, x, y, z, s = 10) => new THREE.CapsuleGeometry(r, l, 4, s).translate(x, y, z);
  const pMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { vh: 'attribute float aL;', v: 'vec2 pi=vec2(instanceMatrix[3][0],instanceMatrix[3][2]);float ph=(pi.x+pi.y)*3.4,ang=sin(ph)*.5*sign(aL)*(abs(aL)>1.5?-.8:1.);float pv=abs(aL)>1.5?1.38:.88;if(aL!=0.&&transformed.y<pv){float yy=transformed.y-pv,cc=cos(ang),ss=sin(ang);transformed.yz=vec2(pv+yy*cc-transformed.z*ss,yy*ss+transformed.z*cc);}', e: 'em=diffuseColor.rgb*(lampL(vW)*.9+vec3(.04)*uNight);' }, 'ppl');
  const pm1 = inst(mergeGeometries([lm2(cap(.165, .3, 0, 1.17, 0).scale(1.12, 1, .78), 0, 0xffffff), lm2(cap(.15, .1, 0, .93, 0).scale(1.05, 1, .85), 0, 0x23262d), lm2(cap(.075, .66, .085, .47, 0, 7), 1, 0x23262d), lm2(cap(.075, .66, -.085, .47, 0, 7), -1, 0x23262d), lm2(box(.095, .07, .25, .085, .035, -.05), 1, 0x15120f), lm2(box(.095, .07, .25, -.085, .035, -.05), -1, 0x15120f), lm2(cap(.05, .5, .235, 1.12, 0, 6), 2, 0xf0f0f0), lm2(cap(.05, .5, -.235, 1.12, 0, 6), -2, 0xf0f0f0), lm2(new THREE.CylinderGeometry(.05, .06, .12, 8).translate(0, 1.5, 0), 0, skin[0]), lm2(new THREE.SphereGeometry(.105, 12, 10).scale(.9, 1.15, 1).translate(0, 1.635, -.01), 0, skin[0]), lm2(new THREE.SphereGeometry(.115, 12, 8, 0, 6.3, 0, 1.75).scale(.95, 1.1, 1.02).translate(0, 1.655, .018), 0, 0x2a1c14)]), pMat, PN);
  for (let i = 0; i < PN; i++) { ppl.push({ x: 1e6, z: 0, a: 0, v: 0 }); pm1.setColorAt(i, col.setHSL(rnd(), .1 + rnd() * .35, .08 + rnd() * rnd() * .5)); }
  const walkable = (x, z, lawn) => { if (inPark(x, z)) { const m = mask(x, z); if (Math.hypot(x - 166, z + 417) < 16) return false; return m[2] > 128 || m[0] > 128 || (lawn && terrain(x, z) > -.2 && Math.hypot(x, z) > 9 && Math.hypot(x - 166, z + 417) > 16); } return !AV.some(a => Math.abs(x - a[0]) < a[1]) && stD(z) > 5 && !near(x, z).some(c => !c.r && Math.abs(x - c.x) < c.hx && Math.abs(z - c.z) < c.hz && (!c.poly || inPoly(x, z, c.poly))); };

  /* rowboats, birds */
  const boatM = inst(mergeGeometries([paintGeo(new THREE.SphereGeometry(1, 12, 6, 0, 6.3, Math.PI / 2, Math.PI / 2).scale(.75, .55, 2.1).translate(0, .42, 0), 0x3f6b4c), paintGeo(box(1.2, .06, .35, 0, .3, .2), 0x9a7650), paintGeo(new THREE.CapsuleGeometry(.2, .4, 3, 8).translate(0, .75, .2), 0xc8553d), paintGeo(new THREE.SphereGeometry(.14, 8, 6).translate(0, 1.2, .2), skin[2]), paintGeo(box(3.6, .05, .08, 0, .5, -.1), 0xb89a6a)].map(strp)), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 9);
  const row = curve([[-190, -430], [-120, -440], [-60, -500], [-90, -590], [-130, -650], [-185, -560], [-205, -480]], true, 20), row2 = curve([[90, -500], [150, -485], [215, -500], [225, -560], [160, -530], [110, -515]], true, 20); W.boats = []; for (let i = 0; i < 9; i++) W.boats.push({ P: i % 3 === 2 ? row2 : row, u: i * 17.3, v: .7 + rnd() * .5, x: 1e6, z: 0 });
  const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .2, 0, 0, -.25, .6, .12, 0, 0, 0, .2, 0, 0, -.25, -.6, .12, 0], 3)); wing.computeVertexNormals();
  const birdM = inst(wing, new THREE.MeshLambertMaterial({ color: 0x4a4a52, side: THREE.DoubleSide }), 60, false), birds = []; const roost = [[60, 26, -120], [166, 22, -417], [0, 30, -700], [105, 26, -1282], [186, 24, -1840], [400, 40, 560]]; for (let i = 0; i < 60; i++) { const r = roost[i % 6]; birds.push({ c: r, a: rnd() * 6.28, r: 14 + rnd() * 30, h: rnd() * 9, v: .35 + rnd() * .3, f: [0, 0, 0], p: rnd() * 6 }); }
  // Bethesda jets
  const FN = 160, fP = new Float32Array(FN * 3), fV = []; for (let i = 0; i < FN; i++) fV.push([rnd() * 1.1, rnd() * 6.28, 1.4 + rnd() * 1.6]); const fG = new THREE.BufferGeometry(); fG.setAttribute('position', new THREE.BufferAttribute(fP, 3)); const fPt = new THREE.Points(fG, new THREE.PointsMaterial({ map: dot, color: 0xe8f4ff, size: .35, transparent: true, opacity: .8, depthWrite: false })); fPt.frustumCulled = false; scene.add(fPt);

  /* downwash */
  const dN = 90, dP = new Float32Array(dN * 3).fill(-1000), dust = Array.from({ length: dN }, () => [0, 0, 0, 0]), dG = new THREE.BufferGeometry(); dG.setAttribute('position', new THREE.BufferAttribute(dP, 3)); const dM = new THREE.PointsMaterial({ map: dot, size: .16, transparent: true, opacity: .55, depthWrite: false }), dPt = new THREE.Points(dG, dM); dPt.frustumCulled = false; scene.add(dPt); let dI = 0;
  const rip = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); rip.rotation.x = -Math.PI / 2; scene.add(rip); let ripT = 0;

  /* places to find, orbs to collect */
  const roof = (x, z) => { const s = surfaceAt(x, 999, z); return s.box || { x, z, h: s.h }; }; W.roof = roof; W.T = T;
  const met = roof(440, -1222);
  W.places = [['bow', 'Bow Bridge', 'Land on the crown of the bridge', bow], ['castle', 'Belvedere Castle', 'The terrace on Vista Rock', cast], ['terrace', 'Bethesda Terrace', 'Above the fountain', roof(166, -378)], ['met', 'The Met rooftop', 'Fifth Avenue at 82nd', met], ['220', '220 Central Park South', '290 m up, facing the park', T['220']], ['57', 'One57', 'The blue glass tower', T['57']], ['432', '432 Park Avenue', 'The white grid, 426 m', T['432']], ['stein', '111 West 57th', 'The skinniest roof in the city', T.stein], ['cpt', 'Central Park Tower', 'The top of the park, 472 m', T.cpt]].map(([id, name, desc, b]) => ({ id, name, desc, box: b, zone: zoneAt(b.x, b.z) }));
  const og = new THREE.IcosahedronGeometry(.8, 2), om = new THREE.MeshBasicMaterial({ color: 0xffd257 }), oh = new THREE.SpriteMaterial({ map: dot, color: 0xffc23c, transparent: true, opacity: .8, depthWrite: false, blending: THREE.AdditiveBlending });
  for (const [x, y, z] of [[60, 8, -90], [214, 5, -100], [166, 11, -417], [24, 7, -517], [-160, 6, -520], [80, 28, -760], [26, cy + 27, -983], [105, 12, -1282], [289, 28, -1153], [186, 10, -1840], [441, 7, -540], [390, 9, 500], [-311, 32, 643], [-60, 30, 643], [546, 25, 300], [380, -0 + 8, -3305], [117, 190, 720], [793, 440, 858], [-161, 490, 761], [-100, 25, 380]]) { const g = new THREE.Group(); g.add(new THREE.Mesh(og, om)); const s = new THREE.Sprite(oh); s.scale.setScalar(5); g.add(s); g.position.set(x, y, z); scene.add(g); W.orbs.push({ g, x, y, z, got: false }); }

  W.setTime = k => {
    const t = TIMES[k]; W.time = k; U.uNight.value = t.night; U.uZen.value.set(t.zen); U.uMid.value.set(t.mid); U.uHor.value.set(t.hor); U.uSunC.value.set(t.sun).multiplyScalar(k === 'night' ? .15 : 1); U.uSunD.value.set(...t.dir).normalize(); U.uCloud.value.set(t.cloud);
    sun.color.set(t.sun); U.uSunL.value.set(t.sun).multiplyScalar(t.sunI); sun.intensity = t.sunI; hemi.color.set(t.hor).lerp(col.set(t.zen), .35); hemi.groundColor.set(t.gnd); hemi.intensity = t.amb * 2; scene.fog.color.set(t.hor); scene.fog.density = k === 'sunset' ? .00027 : .00024;
    lampM.opacity = t.night > .9 ? .95 : t.night * 1.2; carL.material.color.setScalar(t.night > .2 ? 1 : .55); bakeSky();
  };
  /* falling leaves, animated entirely on the graphics card */
  const LF = 150, lg = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(.11, .07)); lg.instanceCount = LF; lg.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(LF * 4).map(() => rnd()), 4));
  const lfm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, uC: { value: new THREE.Vector3() } }, vertexShader: GL + 'attribute vec4 aS;uniform vec3 uC;varying vec4 s;void main(){s=aS;vec3 B=vec3(46.,16.,46.);vec3 p=aS.xyz*B;p.y-=uT*(.7+aS.w*.6);p.x+=uT*uWind*1.6+sin(uT*1.3+aS.w*30.)*.8;p.z+=cos(uT*1.1+aS.w*20.)*.7;p=mod(p-uC,B)-B*.5+uC;float a=uT*(2.+aS.w*3.)+aS.x*20.,b=uT*1.7+aS.y*9.;vec3 q=position;q.xy=mat2(cos(b),-sin(b),sin(b),cos(b))*q.xy;q.yz=mat2(cos(a),-sin(a),sin(a),cos(a))*q.yz;gl_Position=projectionMatrix*viewMatrix*vec4(p+q,1.);}', fragmentShader: GL + 'varying vec4 s;void main(){vec3 c=mix(vec3(.62,.36,.05),vec3(.55,.16,.03),s.w);gl_FragColor=vec4(c*(uSunL*.32+uHor*.5),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const fallL = new THREE.Mesh(lg, lfm); fallL.frustumCulled = false; scene.add(fallL);
  /* sky as the light source for shiny things, and the planar mirror */
  let pm9, env, rdr, mir, mc2, frameN = 0; W.initGpu = r => { rdr = r; pm9 = new THREE.PMREMGenerator(r); mir = new THREE.WebGLRenderTarget(640, 360, { type: THREE.HalfFloatType, samples: 0 }); mc2 = new THREE.PerspectiveCamera(); wm.uniforms.uRf.value = mir.texture; bakeSky(); };
  function bakeSky() { if (!pm9) return; const s2 = new THREE.Scene(), k = sky.clone(); k.position.set(0, 0, 0); s2.add(k); env?.dispose(); env = pm9.fromScene(s2, 0, 1, 9000); scene.environment = env.texture; }
  const rd = new THREE.Vector3(), rx = new THREE.Matrix4();
  W.mirror = (cam, on) => {
    const wet = on && cam.position.y < 140 && cam.position.y > WATER_Y && BB.some(b => cam.position.x > b[0] - 240 && cam.position.x < b[1] + 240 && cam.position.z > b[2] - 240 && cam.position.z < b[3] + 240); wm.uniforms.uRon.value = wet ? 1 : 0; if (!wet || (frameN++ & 1)) return;
    cam.updateMatrixWorld(); cam.getWorldDirection(rd); mc2.position.set(cam.position.x, 2 * WATER_Y - cam.position.y, cam.position.z); mc2.up.set(0, 1, 0).applyQuaternion(cam.quaternion); mc2.up.y *= -1; mc2.lookAt(mc2.position.x + rd.x, mc2.position.y - rd.y, mc2.position.z + rd.z); mc2.projectionMatrix.copy(cam.projectionMatrix); mc2.projectionMatrixInverse.copy(cam.projectionMatrixInverse); mc2.near = cam.near; mc2.far = cam.far; mc2.updateMatrixWorld();
    wm.uniforms.uRM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(mc2.projectionMatrix).multiply(mc2.matrixWorldInverse);
    const hid = [water, grassM, pm1, fallL, poles, heads, lamps, birdM].filter(o => o.visible), sw = rdr.shadowMap.autoUpdate; hid.forEach(o => { o.visible = false; }); const hv = treeCells.filter(k => k.hi.visible); hv.forEach(k => { k.hi.visible = false; k.lo.visible = true; }); rdr.shadowMap.autoUpdate = false; rdr.setRenderTarget(mir); rdr.render(scene, mc2); rdr.setRenderTarget(null); rdr.shadowMap.autoUpdate = sw; hid.forEach(o => { o.visible = true; }); hv.forEach(k => { k.hi.visible = true; k.lo.visible = false; });
  };
  W.look = () => ({ sunDir: U.uSunD.value, sunCol: U.uSunC.value, night: U.uNight.value });
  W.setSeason = k => { U.uAut.value = k === 'autumn' ? 1 : 0; };
  let hiD = 135, shN = 0, far = 1; W.setQuality = high => { hiD = high ? 135 : 55; grassM.visible = fallL.visible = high; fallL.on = high; pm1.count = high ? PN : 60; carM.count = carL.count = high ? CN : 120; far = high ? 1 : .6; };
  W.setTime('sunset'); W.setSeason('autumn');

  const o3 = new THREE.Object3D(), sv = new THREE.Vector3();
  W.update = (dt, t, S, cam) => {
    U.uT.value = t; U.uWind.value = .3 + W.windAmt * .5; sky.position.copy(cam); lfm.uniforms.uC.value.copy(cam); fallL.visible = fallL.on !== false && U.uAut.value > 0 && inPark(cam.x, cam.z) && cam.y < 45; W.zone = zoneAt(S.pos.x, S.pos.z);
    // Shadow box follows the drone and widens with height; snapping stops the edges crawling.
    const hs = clamp(75 + S.agl * 1.3, 75, 420), c = sun.shadow.camera, st = hs * 2 / 2048; if (Math.abs(c.right - hs) > hs * .08) { c.left = c.bottom = -hs; c.right = c.top = hs; c.near = 1; c.far = 2200; c.updateProjectionMatrix(); }
    const q = c.right * 2 / 2048 * 8 || st; sun.target.position.set(Math.round(S.pos.x / q) * q, Math.round(S.surf / 4) * 4, Math.round(S.pos.z / q) * q); sun.position.copy(sv.copy(U.uSunD.value).multiplyScalar(1100)).add(sun.target.position);
    if (shN % 24 === 0) placeLamps(cam); if (shN++ % 12 === 0) for (const k of treeCells) { const d = Math.hypot(k.x - cam.x, k.z - cam.z, cam.y * .8); k.hi.visible = d < hiD; k.lo.visible = !k.hi.visible && d < 2600 * far; }
    if (grassM.visible) { const on = cam.y - terrain(cam.x, cam.z) < 25; grassM.count = on ? GN : 0; const ax = Math.round(cam.x / 6) * 6, az = Math.round(cam.z / 6) * 6; if (on && (ax !== gcx || az !== gcz)) { gcx = ax; gcz = az; gq = 0; } if (on && gq < GN) placeGrass(); }
    const R = clamp(260 + S.pos.y, 260, 520);
    for (let i = 0; i < carM.count; i++) {
      const k = cars[i]; if (k.lock) { setI(carM, i, k.x, .03, k.z, 1, 1, 1, k.ry || 0); continue; } if (!k.L || Math.abs(k.L.c - (k.L.ax ? S.pos.z : S.pos.x)) > R + 60) pickLine(k, S.pos.x, S.pos.z, R); const L = k.L; if (!L) { k.x = 1e6; setI(carM, i, 0, -99, 0, .01, .01, .01); continue; }
      const ctr = L.ax ? S.pos.x : S.pos.z; k.s += L.dir * k.v * dt; if (k.s > ctr + R) k.s -= 2 * R; if (k.s < ctr - R) k.s += 2 * R; const vis = k.s > L.a && k.s < L.b; k.x = L.ax ? k.s : L.c; k.z = L.ax ? L.c : k.s; if (!vis) k.x = 1e6;
      setI(carM, i, vis ? k.x : 0, vis ? .03 : -99, k.z, 1, 1, 1, L.ax ? (L.dir > 0 ? -Math.PI / 2 : Math.PI / 2) : (L.dir > 0 ? Math.PI : 0));
    }
    carM.instanceMatrix.needsUpdate = true;
    let sp = 0; for (let i = 0; i < pm1.count; i++) {
      const p = ppl[i], d = Math.hypot(p.x - S.pos.x, p.z - S.pos.z);
      if (d > 150 && sp < 6) { sp++; const a = Math.random() * 6.28, r = p.x > 9e5 ? 12 + Math.random() * 130 : 90 + Math.random() * 50, x = S.pos.x + Math.cos(a) * r, z = S.pos.z + Math.sin(a) * r; if (walkable(x, z, i % 4 === 0)) { p.x = x; p.z = z; p.a = Math.random() * 6.28; p.v = i % 4 ? (i % 9 === 0 ? 3 : 1 + Math.random() * .5) : 0; p.l = i % 4 === 0; } else { setI(pm1, i, 0, -99, 0, 1, 1, 1); p.x = 1e6; continue; } }
      const look = d < 9 && S.agl < 15; if (p.v && !look) { const nx = p.x - Math.sin(p.a) * p.v * dt, nz = p.z - Math.cos(p.a) * p.v * dt; if (walkable(nx - Math.sin(p.a) * .6, nz - Math.cos(p.a) * .6, p.l)) { p.x = nx; p.z = nz; } else p.a += (Math.random() - .5) * 2.5; } else if (look) p.a = Math.atan2(p.x - S.pos.x, p.z - S.pos.z);
      setI(pm1, i, p.x, p.x > 9e5 ? -99 : terrain(p.x, p.z) + (p.v && !look ? Math.abs(Math.sin(t * 6 + i)) * .04 : 0), p.z, 1, 1, 1, p.a);
    }
    pm1.instanceMatrix.needsUpdate = true;
    W.boats.forEach((b, i) => { b.u = (b.u + b.v * dt / 4) % b.P.length; const n = b.P.length, a = b.P[b.u | 0], e = b.P[((b.u | 0) + 1) % n], f = b.u % 1; b.x = mix(a[0], e[0], f); b.z = mix(a[1], e[1], f); setI(boatM, i, b.x, WATER_Y + Math.sin(t + i) * .03, b.z, 1, 1, 1, Math.atan2(a[0] - e[0], a[1] - e[1]), 0, Math.sin(t * 1.3 + i) * .03); }); boatM.instanceMatrix.needsUpdate = true;
    birds.forEach((b, i) => { b.a += b.v * dt; const hx = b.c[0] + Math.cos(b.a) * b.r, hy = b.c[1] + b.h + Math.sin(b.a * 2) * 1.5, hz = b.c[2] + Math.sin(b.a) * b.r, dx = hx + b.f[0] - S.pos.x, dy = hy + b.f[1] - S.pos.y, dz = hz + b.f[2] - S.pos.z, d = Math.hypot(dx, dy, dz) || 1, s = clamp(1 - d / 22, 0, 1), k = s * 36 * dt / d; b.f[0] = (b.f[0] + dx * k) * (1 - dt * .28); b.f[1] = (b.f[1] + Math.abs(dy) * k + s * 8 * dt) * (1 - dt * .28); b.f[2] = (b.f[2] + dz * k) * (1 - dt * .28); setI(birdM, i, hx + b.f[0], hy + b.f[1], hz + b.f[2], 1, 1 + (Math.sin(t * (9 + s * 12) + b.p) * .7 + .35) * 3, 1, -b.a); }); birdM.instanceMatrix.needsUpdate = true;
    if (Math.hypot(S.pos.x - 166, S.pos.z + 417) < 260) { for (let i = 0; i < FN; i++) { const f = fV[i]; f[0] = (f[0] + dt) % 1.1; fP[i * 3] = 166 + Math.cos(f[1]) * (2.4 + f[2] * f[0]); fP[i * 3 + 1] = Math.max(3.6 + .8 * f[0] - 4.9 * f[0] * f[0], .8); fP[i * 3 + 2] = -417 + Math.sin(f[1]) * (2.4 + f[2] * f[0]); } fG.attributes.position.needsUpdate = true; }
    const on = S.motor > .2 && S.agl < 3.2; dM.color.set(S.surfWater ? 0xe6f4ff : inPark(S.pos.x, S.pos.z) ? (U.uAut.value ? 0xb8742c : 0x7f9a4e) : 0xb6b2a8); if (U.uNight.value > .9) dM.color.multiplyScalar(.12);
    if (on) for (let e = Math.ceil((3.2 - S.agl) * 1.2); e--;) { const d = dust[dI], a = Math.random() * 6.28, v = 1.5 + Math.random() * 3; d[0] = .7 + Math.random() * .4; d[1] = Math.cos(a) * v; d[2] = .5 + Math.random(); d[3] = Math.sin(a) * v; dP.set([S.pos.x + Math.cos(a) * .7, S.surf + .06, S.pos.z + Math.sin(a) * .7], dI * 3); dI = (dI + 1) % dN; }
    for (let i = 0; i < dN; i++) { const d = dust[i]; if (d[0] > 0) { d[0] -= dt; for (let a = 0; a < 3; a++) dP[i * 3 + a] += d[a + 1] * dt; if (d[0] <= 0) dP[i * 3 + 1] = -1000; } } dG.attributes.position.needsUpdate = true;
    if (S.surfWater && on) { ripT = (ripT + dt * .9) % 1; rip.position.set(S.pos.x, WATER_Y + .03, S.pos.z); rip.scale.setScalar(.5 + ripT * 3.5); rip.material.opacity = (1 - ripT) * .5; } else rip.material.opacity = 0;
    for (const o of W.orbs) if (!o.got) o.g.position.y = o.y + Math.sin(t * 1.6 + o.x) * .25;
  };
  W.dynamicHit = (x, y, z) => { if (y < 1.7) { for (const k of cars) if (Math.abs(k.x - x) < 2.4 && Math.abs(k.z - z) < 2.4) return 'You hit a car. Stay above traffic.'; for (const p of ppl) if (Math.hypot(p.x - x, p.z - z) < .5 && y < terrain(x, z) + 1.8) return 'You hit a person. Never fly low over people.'; for (const b of W.boats) if (y < .8 && Math.hypot(b.x - x, b.z - z) < 1.6) return 'You hit a rowboat.'; } return null; };
  W.peopleNear = (x, z, r) => ppl.some(p => Math.hypot(p.x - x, p.z - z) < r);
  W.collectOrbs = (x, y, z) => { let n = 0; for (const o of W.orbs) if (!o.got && Math.hypot(o.x - x, o.y - y, o.z - z) < 3) { o.got = true; o.g.visible = false; n++; } return n; };
  W.resetOrbs = () => { for (const o of W.orbs) { o.got = false; o.g.visible = true; } };
  W.taxi = cars[0]; W.taxiMesh = carM; W.dot = dot; return W;
}
