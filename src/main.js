import * as THREE from 'three';
import { RCLink, buildDuml, crc8, crc16 } from './rc.js';
import { buildWorld, hitAt, surfaceAt, highestOnLine, colliders, terrain, BOUNDS, stZ, SHAPES } from './nyc.js';
import { makeGame } from './game.js';
import { mountGuide } from './guide.js';
import { makePost } from './post.js';
import { makeLabels, whereAt } from './labels.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (cur, tgt, tau, dt) => cur + (tgt - cur) * (1 - Math.exp(-dt / Math.max(tau, 1e-3)));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const DEG = Math.PI / 180;

// Approximate Mini-class flight behaviour. Values are representative, not a certified model.
const MODES = {
  C: { name: 'Cine', speed: 6, up: 2, down: 1.5, yaw: 45, tau: 1.1, tilt: 12, yawTau: .55, gimbal: 20 },
  N: { name: 'Normal', speed: 10, up: 4, down: 3, yaw: 90, tau: .55, tilt: 22, yawTau: .22, gimbal: 40 },
  S: { name: 'Sport', speed: 16, up: 5, down: 4, yaw: 150, tau: .3, tilt: 38, yawTau: .12, gimbal: 60 },
};
const WIND = { calm: { w: 0, label: 'Calm' }, light: { w: 2.2, label: 'Breezy' }, strong: { w: 6, label: 'Strong' } };
const MAX_ALT = 500, LEGAL = 122, RTH_ALT = 30, FLIGHT_SECONDS = 30 * 60;

/* ───────────── world ───────────── */
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: false });
let dpr = Math.min(devicePixelRatio, 1.5); renderer.setPixelRatio(dpr); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(70, 1, .08, 9000);

const world = await buildWorld(scene), sun = world.sun; world.initGpu(renderer);
const post = makePost(renderer), labels = makeLabels();
// Personal settings, kept in this browser.
const SET = { feel: 'std', wind: 35, motor: 70, city: 60, labels: true, blur: true, keys: 'game', mouse: 50, hints: true }; try { Object.assign(SET, JSON.parse(localStorage.getItem('mft-settings'))); } catch {}
const FEEL = { soft: { t: 1.35, g: .75 }, std: { t: 1, g: 1 }, quick: { t: .7, g: 1.25 } };
world.surface = (x, y, z) => surfaceAt(x, y, z).h; world.ground = terrain;
world.bestRoof = (x, z, lo, hi) => { let b = null, bd = 1e9; for (const c of colliders) { if (!c.poly || c.h < lo || c.h > hi || c.hx < 9 || c.hz < 9 || c.x < 575) continue; const d = Math.hypot(c.x - x, c.z - z); if (d < bd && surfaceAt(c.x, 999, c.z).box === c && [0, 1, 2, 3, 4, 5].every(a => !hitAt(c.x + Math.cos(a) * 5, c.h + .3, c.z + Math.sin(a) * 5) && surfaceAt(c.x + Math.cos(a) * 5, 999, c.z + Math.sin(a) * 5).box === c)) { b = c; bd = d; } } return b; };
let graphics = 'high';

// A small folding camera drone, a little larger than life so it stays readable on screen.
const drone = new THREE.Group(), props = [], leds = [];
{
  const M = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness }), body = M(0xa9adb0, .42, .2), dark = M(0x1d2022, .55), glass = M(0x06080c, .08, .6);
  const add = (geo, mat, x, y, z, p = drone) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; p.add(m); return m; };
  const hull = (w, l, h, r) => { const s = new THREE.Shape(), a = w / 2, b = l / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a * .86, b - r); s.quadraticCurveTo(a * .8, b, a * .5, b); s.lineTo(-a * .5, b); s.quadraticCurveTo(-a * .8, b, -a * .86, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); return new THREE.ExtrudeGeometry(s, { depth: h, bevelSize: .012, bevelThickness: .012, bevelSegments: 4, curveSegments: 8 }).rotateX(-Math.PI / 2).translate(0, -h / 2, 0); };
  add(hull(.085, .2, .04, .02), body, 0, 0, 0); add(hull(.06, .13, .012, .02), dark, 0, .036, .02); add(new THREE.BoxGeometry(.05, .002, .03), M(0xdfe3e6, .3), 0, .05, -.05);
  for (const x of [-.024, .024]) add(new THREE.SphereGeometry(.009, 12, 8), glass, x, .012, -.112);
  const gim = new THREE.Group(); gim.position.set(0, -.024, -.1); drone.add(gim); drone.gim = gim; add(new THREE.BoxGeometry(.05, .008, .02), dark, 0, .016, .01); add(new THREE.SphereGeometry(.021, 16, 12), dark, 0, 0, 0, gim); add(new THREE.CylinderGeometry(.013, .013, .014, 16).rotateX(Math.PI / 2), glass, 0, 0, -.017, gim);
  for (const [x, z] of [[.165, -.125], [-.165, -.125], [.165, .135], [-.165, .135]]) {
    const L = Math.hypot(x, z * .6), arm = add(new THREE.CylinderGeometry(.0085, .012, L, 8).rotateX(Math.PI / 2), body, x / 2, z < 0 ? .004 : -.004, z * .7); arm.rotation.y = Math.atan2(x, z * .6);
    add(new THREE.CylinderGeometry(.016, .014, .034, 14), dark, x, .012, z); if (z < 0) add(new THREE.CylinderGeometry(.005, .003, .05, 6), dark, x, -.03, z);
    const blade = new THREE.Group(); blade.position.set(x, .033, z); drone.add(blade); for (const q of [0, Math.PI]) { const g = new THREE.BoxGeometry(.095, .0025, .014).translate(.05, 0, 0).rotateX(.18); const m = add(g, dark, 0, 0, 0, blade); m.rotation.y = q; }
    const disc = add(new THREE.RingGeometry(.012, .098, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x30343a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }), x, .036, z); disc.castShadow = false;
    props.push({ blade, disc, dir: x * z > 0 ? 1 : -1 });
    const c = z < 0 ? 0xff2a20 : 0x2cff70; add(new THREE.SphereGeometry(.007, 8, 6), new THREE.MeshBasicMaterial({ color: c }), x, -.007, z).castShadow = false; const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: world.dot, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); h.scale.setScalar(.16); h.position.set(x, -.007, z); drone.add(h); leds.push(h);
  }
  drone.scale.setScalar(1.35); scene.add(drone);
}
const blob = new THREE.Mesh(new THREE.CircleGeometry(.3, 20), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .35, depthWrite: false }));
blob.rotation.x = -Math.PI / 2; scene.add(blob);
const beacon = new THREE.Group();
{
  const col = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, 300, 8), new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: .45 })); beacon.add(col);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, .1, 10, 40), new THREE.MeshBasicMaterial({ color: 0xffb020 })); beacon.add(ring); beacon.ring = ring;
  beacon.visible = false; scene.add(beacon);
}

/* ───────────── simulation state ───────────── */
const rc = new RCLink();
const S = {
  pos: new THREE.Vector3(0, 0, 0), vel: new THREE.Vector3(), yaw: 0, yawRate: 0, vy: 0,
  pitch: 0, roll: 0, gimbal: 0, mode: 'N', state: 'off', // off armed takeoff fly land rth crashed
  battery: 100, flightT: 0, view: 'fpv', motor: 0, wind: 'calm', gust: new THREE.Vector3(), gustT: 0,
  rec: false, recT: 0, photos: 0, cap: 'photo', recenter: false, avoid: false, sticks: { lh: 0, lv: 0, rh: 0, rv: 0, dial: 0 }, paused: 0, cscT: 0, armT: 0, downT: 0, autoLanded: false, msg: '', msgT: 0, reason: '', agl: 0, surf: 0, surfBox: null, surfWater: false, rthAlt: 30, orbs: 0, takeoffAlt: 1.2, lowWarned: 0, rthStage: 0, lost: false, spin: 0, lastBtn: {}, home: { x: 0, z: 0 }, homeYaw: 0, tumble: null, legalSaid: false,
};
const homeD = () => Math.hypot(S.pos.x - S.home.x, S.pos.z - S.home.z);
function say(text, secs = 3.5, kind = '') { const el = $('toast'); el.textContent = text; el.className = 'toast show ' + kind; S.msgT = secs; }
function setMode(m) { if (S.mode !== m) { S.mode = m; say(`${MODES[m].name} mode: up to ${MODES[m].speed} m/s${m === 'S' ? '. Obstacle sensing is OFF.' : ''}`, 2.5, m === 'S' ? 'warn' : ''); } }
function reset() {
  S.pos.set(S.home.x, surfaceAt(S.home.x, S.home.y ?? 60, S.home.z).h, S.home.z); S.vel.set(0, 0, 0); S.vy = 0; S.yaw = S.homeYaw; S.tumble = null; S.legalSaid = false; S.yawRate = 0; S.pitch = S.roll = 0; S.gimbal = 0;
  S.recenter = false; S.state = 'off'; S.battery = 100; S.flightT = 0; S.motor = 0; if (S.rec) toggleRec(); S.recT = 0; S.paused = 0; S.lost = false; S.lowWarned = 0; S.cscT = S.downT = S.armT = 0;
  $('crash').classList.remove('show');
}
function takeoff() {
  if (S.state === 'crashed') return;
  if (S.state === 'off' || S.state === 'armed') { S.state = 'takeoff'; S.takeoffAlt = S.surf + 1.2; S.autoLanded = false; say('Taking off. The drone will hover at about 1.2 m.'); }
}
function land() {
  if (['fly', 'takeoff', 'rth'].includes(S.state)) { S.state = 'land'; S.paused = 0; say('Landing. Push the left stick up to cancel.'); }
}
function rth() {
  if (S.state === 'fly' || S.state === 'land') { S.state = 'rth'; S.rthStage = 0; S.paused = 0; S.rthAlt = Math.min(MAX_ALT - 2, Math.max(RTH_ALT, S.pos.y, highestOnLine(S.pos.x, S.pos.z, S.home.x, S.home.z) + 8)); say(`Returning home. Climbing to ${Math.round(S.rthAlt)} m first to clear obstacles.`, 4); }
}
function pause() {
  if (['rth', 'land', 'takeoff'].includes(S.state)) { if (S.agl > .1) { S.state = 'fly'; } say('Flight paused. Automatic flight cancelled. You have control.', 3); }
  else if (S.state === 'fly') say('Flight paused. Braking to a hover.', 2);
  S.paused = 1.2;
}
function crash(reason) { S.state = 'crashed'; S.reason = reason; S.motor = 0; S.vel.set(0, 0, 0); S.vy = 0; if (S.rec) toggleRec(); $('crashWhy').textContent = reason; S.tumble = { v: S.vy0 || -1, x: (Math.random() - .5) * 9, z: (Math.random() - .5) * 9, t: 0, view: S.view }; if (S.view === 'fpv') S.view = 'chase'; setTimeout(() => { if (S.state === 'crashed') $('crash').classList.add('show'); }, 1300); sound.bump(); lessons.onCrash(); }
let snap = false, recorder = null;
const fileName = e => `flight-${new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 19).replace(/[:T]/g, '-')}.${e}`;
function saveBlob(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
function photo() { S.photos++; const f = $('flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); sound.click(); say('Photo taken. Click the thumbnail to save it.', 2); lessons.flags.photo = true; snap = true; game.photo(); }
// The picture is grabbed right after drawing, so it has no buttons or numbers on it.
function keepPhoto() { snap = false; canvas.toBlob(b => { if (!b) return; const u = URL.createObjectURL(b), n = fileName('png'), d = document.createElement('button'); d.title = 'Save photo'; d.style.backgroundImage = `url(${u})`; d.innerHTML = '<span>Save</span>'; d.onclick = () => { saveBlob(b, n); d.classList.add('kept'); d.firstChild.textContent = 'Saved'; d.blur(); }; const r = $('roll'); r.prepend(d); while (r.children.length > 3) r.lastChild.remove(); }, 'image/png'); }
function toggleRec() {
  S.rec = !S.rec;
  if (S.rec) { S.recT = 0; try { const t = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)), parts = []; recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: t, videoBitsPerSecond: 14e6 }); recorder.ondataavailable = e => e.data.size && parts.push(e.data); recorder.onstop = () => saveBlob(new Blob(parts, { type: t }), fileName(t.includes('mp4') ? 'mp4' : 'webm')); recorder.start(1000); } catch { recorder = null; } }
  else { try { recorder?.stop(); } catch {} recorder = null; }
  say(S.rec ? 'Recording' : 'Video saved to your Downloads folder', 2.5);
}
function shutter() { if (S.cap === 'photo') photo(); else toggleRec(); }
function toggleCap() { if (S.rec) toggleRec(); S.cap = S.cap === 'photo' ? 'video' : 'photo'; say(S.cap === 'photo' ? 'Photo mode' : 'Video mode', 1.5); }
function recenterCam() { S.recenter = true; say('Camera recentering', 1.2); }
function setView(v) { S.view = v; viewLabel(); }
function cycleView() { setView({ fpv: 'chase', chase: 'pilot', pilot: 'fpv' }[S.view]); }
function viewLabel() { $('bView').textContent = { fpv: 'View: Camera', chase: 'View: Behind', pilot: 'View: From ground' }[S.view]; $('reticle').style.display = S.view === 'fpv' ? '' : 'none'; }

/* ───────────── input ───────────── */
const keys = {}, kb = { lh: 0, lv: 0, rh: 0, rv: 0, dial: 0 };
// Two keyboard layouts. 'game': W A S D and mouse, like a city driving game. 'sticks': the keys mirror the two drone sticks.
// The remote always has priority: while it is connected, it does the flying and the keys only work as shortcuts.
const gameKeys = () => SET.keys !== 'sticks', kbFlies = () => !rc.live, modalOpen = () => ['settings', 'help', 'wizard'].some(k => $(k).classList.contains('show'));
const clearKeys = () => { for (const k in keys) keys[k] = false; };
addEventListener('blur', clearKeys);
addEventListener('keydown', e => {
  if (/INPUT|SELECT/.test(e.target.tagName) || e.ctrlKey || e.altKey || e.metaKey) return; const c = e.code;
  if (modalOpen()) { if (c === 'Escape' && !$('wizard').classList.contains('show')) for (const k of ['settings', 'help']) $(k).classList.remove('show'); return; }
  if (game.key(c, e)) { e.preventDefault(); return; }
  if (game.menu || game.done) return;
  if (/^(Arrow|Space|Tab)/.test(c)) { e.preventDefault(); document.activeElement?.blur?.(); }
  keys[c] = true; if (e.repeat) return;
  const G = gameKeys(), ground = ['off', 'armed'].includes(S.state);
  if (c === 'Digit1') setMode('C'); if (c === 'Digit2') setMode('N'); if (c === 'Digit3') setMode('S');
  if (c === 'KeyT') takeoff(); if (c === 'KeyL') land(); if (c === 'KeyH') rth(); if (c === 'KeyP') shutter(); if (c === 'KeyV') cycleView();
  if (c === 'KeyN') { SET.labels = !SET.labels; $('s-labels').checked = SET.labels; keepSet(); say(SET.labels ? 'Names on' : 'Names off', 1.2); }
  if (c === 'KeyK') { SET.hints = !SET.hints; keepSet(); }
  if (G) { if (c === 'KeyF') ground ? takeoff() : land(); if (c === 'Space' && ground && kbFlies()) takeoff(); if (c === 'KeyX') pause(); if (c === 'KeyR') recenterCam(); if (c === 'KeyB') toggleCap(); }
  else { if (c === 'Space') pause(); if (c === 'KeyR') toggleCap(); if (c === 'KeyF') recenterCam(); }
  if (c === 'Backspace') game.retry(); if (c === 'Escape' || c === 'KeyM') game.openMenu();
  sound.start();
});
addEventListener('keyup', e => { keys[e.code] = false; });
/* mouse look: click the view to start, Esc to let go */
let mx = 0, my = 0; const locked = () => document.pointerLockElement === canvas;
canvas.addEventListener('mousedown', e => { if (game.menu || game.done || S.state === 'crashed' || !gameKeys() || !kbFlies()) return; sound.start(); if (!locked()) { const p = canvas.requestPointerLock?.(); p?.catch?.(() => {}); } else if (e.button === 0) shutter(); else if (e.button === 2) toggleCap(); });
canvas.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => { if (locked()) { mx += clamp(e.movementX, -120, 120); my += clamp(e.movementY, -120, 120); } });
document.addEventListener('pointerlockchange', () => { mx = my = 0; if (locked()) say('Mouse look on. Click for a photo, Esc to free the mouse.', 2.5); });
let boost = null;
function readKeyboard(dt) {
  const ramp = (k, t, up = 2.2) => { kb[k] = t ? clamp(Math.sign(kb[k]) === -Math.sign(t) ? 0 : kb[k] + t * dt * up, -Math.abs(t), Math.abs(t)) : damp(kb[k], 0, .06, dt); if (!t && Math.abs(kb[k]) < .01) kb[k] = 0; }, ax = (p, n) => (p.some(k => keys[k]) ? 1 : 0) - (n.some(k => keys[k]) ? 1 : 0);
  if (!kbFlies()) { for (const k in kb) kb[k] = 0; if (boost) { boost = null; } if (locked()) document.exitPointerLock(); return; }
  if (!gameKeys()) { ramp('lv', ax(['KeyW'], ['KeyS'])); ramp('lh', ax(['KeyD'], ['KeyA'])); ramp('rv', ax(['ArrowUp'], ['ArrowDown'])); ramp('rh', ax(['ArrowRight'], ['ArrowLeft'])); ramp('dial', ax(['KeyE'], ['KeyQ'])); return; }
  // A and D steer like a car; once the mouse is steering, they slide sideways instead.
  const look = locked(), ad = ax(['KeyD'], ['KeyA']), down = S.state === 'fly' && S.agl < 4 ? .62 : 1;
  ramp('rv', ax(['KeyW'], ['KeyS']), 2.8); ramp('lh', .8 * clamp((look ? 0 : ad) + ax(['ArrowRight'], ['ArrowLeft']), -1, 1), 3.2); ramp('rh', clamp((look ? ad : 0) + ax(['KeyE'], ['KeyQ']), -1, 1), 2.8); const v = ax(['Space'], ['KeyC']); ramp('lv', v < 0 ? v * down : v, 2.8); ramp('dial', ax(['ArrowUp'], ['ArrowDown']));
  const sh = keys.ShiftLeft || keys.ShiftRight; if (sh && !boost && S.mode !== 'S' && S.state === 'fly') { boost = S.mode; setMode('S'); } else if (!sh && boost) { const b = boost; boost = null; if (S.mode === 'S') setMode(b); }
  if (mx || my) { const k = .0006 + .0032 * SET.mouse / 100, f = 1 - Math.exp(-dt / .045), ux = mx * f, uy = my * f; mx -= ux; my -= uy; if (Math.abs(mx) < .02) mx = 0; if (Math.abs(my) < .02) my = 0; if (S.state === 'fly') S.yaw = wrap(S.yaw - ux * k); if (uy) { S.recenter = false; S.gimbal = clamp(S.gimbal - uy * k * 48, -90, 20); } }
}
function readGamepad() {
  for (const p of (navigator.getGamepads?.() || [])) {
    if (!p || p.axes.length < 4) continue;
    const dz = v => Math.abs(v) < .06 ? 0 : v;
    return { lh: dz(p.axes[0]), lv: -dz(p.axes[1]), rh: dz(p.axes[2]), rv: -dz(p.axes[3]), dial: 0 };
  }
  return null;
}
function gatherSticks(dt) {
  if (game.menu || game.done || modalOpen()) { for (const k in kb) kb[k] = 0; clearKeys(); mx = my = 0; if (locked()) document.exitPointerLock(); } else readKeyboard(dt);
  const live = rc.live && !wiz.active, src = live ? [rc.sticks()] : [kb]; const gp = !live && readGamepad(); if (gp) src.push(gp);
  const out = { lh: 0, lv: 0, rh: 0, rv: 0, dial: 0 };
  for (const s of src) for (const k in out) if (Math.abs(s[k]) > Math.abs(out[k])) out[k] = s[k];
  S.sticks = out;
  if (rc.live && !wiz.active) {
    const m = rc.modeSwitch(); if (m) setMode(m);
    const edge = (name, fn) => { const on = rc.button(name); if (on && !S.lastBtn[name]) fn(); S.lastBtn[name] = on; };
    edge('pause', pause); edge('shutter', shutter); edge('toggle', toggleCap); edge('fn', recenterCam); edge('photo', shutter); edge('record', toggleCap);
    // Same button on the real controller: tap to pause, hold to return home.
    if (rc.button('pause')) { S.holdT = (S.holdT || 0) + dt; if (S.holdT > 1.5 && !S.holdDone) { S.holdDone = true; rth(); } } else { S.holdT = 0; S.holdDone = false; }
  }
  if (S.state !== 'off' && S.state !== 'crashed' && rc.state === 'on' && !rc.live && !S.lost && S.agl > .1 && !wiz.active) { S.lost = true; say('Controller signal lost. Returning home, as a real drone would.', 5, 'warn'); rth(); }
  if (rc.live) S.lost = false;
}

/* ───────────── physics ───────────── */
const fwd = new THREE.Vector3(), right = new THREE.Vector3(), tmp = new THREE.Vector3();
function step(dt) {
  { const f = surfaceAt(S.pos.x, S.pos.y, S.pos.z); S.surf = f.h; S.surfBox = f.box; S.surfWater = f.water; S.agl = Math.max(0, S.pos.y - f.h); }
  gatherSticks(dt);
  const st = S.sticks, M = MODES[S.mode], F = FEEL[SET.feel] || FEEL.std;
  lessons.watch(st);
  if (game.menu || game.done) { game.sticks(st, dt); S.motor = damp(S.motor, 0, .3, dt); return; }
  // Combination stick command: both sticks down and inward (or outward) starts the motors.
  const csc = st.lv < -.8 && st.rv < -.8 && ((st.lh > .6 && st.rh < -.6) || (st.lh < -.6 && st.rh > .6));
  if (S.state === 'off') {
    S.cscT = csc ? S.cscT + dt : 0;
    if (S.cscT > .5) { S.state = 'armed'; S.armT = 0; S.cscT = 0; say('Motors started. Slowly push the left stick up to lift off.', 4); }
  } else if (S.state === 'armed') {
    S.armT += dt;
    if (S.armT > .8 && st.lv > .2) { S.state = 'fly'; S.vy = .4; S.autoLanded = false; }
    if (S.armT > 12 || (S.armT > 1 && st.lv < -.8 && !csc)) { S.downT += dt; if (S.armT > 12 || S.downT > 1.2) { S.state = 'off'; S.downT = 0; say('Motors stopped.', 2); } } else S.downT = 0;
  }
  const flying = ['fly', 'takeoff', 'land', 'rth'].includes(S.state);
  if (S.paused > 0) S.paused -= dt;

  // Gimbal: dial rate, mode-limited like the real one's smoothing.
  if (st.dial) S.recenter = false;
  if (S.recenter) { S.gimbal = damp(S.gimbal, 0, .25, dt); if (Math.abs(S.gimbal) < .3) { S.gimbal = 0; S.recenter = false; } }
  S.gimbal = clamp(S.gimbal + st.dial * M.gimbal * dt, -90, 20);

  let tVx = 0, tVz = 0, tVy = 0, tYaw = 0;
  fwd.set(-Math.sin(S.yaw), 0, -Math.cos(S.yaw)); right.set(Math.cos(S.yaw), 0, -Math.sin(S.yaw));
  const expo = v => v * (.45 + .55 * v * v);
  if (S.state === 'fly') {
    const brake = S.paused > 0;
    const p = brake ? 0 : expo(st.rv), r = brake ? 0 : expo(st.rh);
    tVx = (fwd.x * p + right.x * r) * M.speed; tVz = (fwd.z * p + right.z * r) * M.speed;
    tVy = brake ? 0 : st.lv >= 0 ? expo(st.lv) * M.up : expo(st.lv) * M.down;
    tYaw = brake ? 0 : -expo(st.lh) * M.yaw * F.g * DEG;
    // Obstacle sensing in Cine and Normal: eases off as something gets close, so it never slams to a stop. Sport has none.
    S.avoid = false; S.sense = false;
    const tSp = Math.hypot(tVx, tVz), v0 = Math.hypot(S.vel.x, S.vel.z);
    const gapTo = (dx, dz, look) => { for (let d = .4; d <= look; d += .4) { const x = S.pos.x + dx * d, z = S.pos.z + dz * d; if (hitAt(x, S.pos.y, z) || terrain(x, z) > S.pos.y - .3) return d; } return 1e9; };
    if (S.mode !== 'S') {
      if (tSp > .1) { const D = gapTo(tVx / tSp, tVz / tSp, 3 + Math.max(tSp, v0) * 1.1); if (D < 1e8) { const k = Math.min(1, Math.max(0, D - 2) / tSp); tVx *= k; tVz *= k; S.sense = k < 1; S.avoid = k < .1; } }
      // Also watch where the drone is actually drifting, for example just after letting go of the stick.
      if (v0 > 1 && gapTo(S.vel.x / v0, S.vel.z / v0, 2 + v0 * .7) < 1e8) S.sense = true;
    }
  } else if (S.state === 'takeoff') {
    tVy = 1.1; if (S.pos.y >= S.takeoffAlt) { S.state = 'fly'; say('Hovering. You have control.', 2); }
  } else if (S.state === 'land') {
    tVy = S.agl > 3 ? -2 : -.75;
    if (st.lv > .4) { S.state = 'fly'; say('Landing cancelled.', 2); }
    S.autoLanded = true;
  } else if (S.state === 'rth') {
    const hd = homeD(), ox = S.pos.x - S.home.x, oz = S.pos.z - S.home.z;
    if (S.rthStage === 0) { tVy = S.pos.y < S.rthAlt - .3 ? 4 : 0; if (hd < 3) S.rthStage = 2; else if (S.pos.y >= S.rthAlt - .3) S.rthStage = 1; }
    if (S.rthStage === 1) {
      // Head toward home: yaw so forward (-sin,-cos) points at home (-x,-z)
      const want = Math.atan2(ox, oz), err = wrap(want - S.yaw); tYaw = clamp(err * 1.6, -1.6, 1.6);
      const sp = Math.min(10, hd * .7) * clamp(1 - Math.abs(err), 0, 1);
      tVx = fwd.x * sp; tVz = fwd.z * sp;
      if (hd < .25) { S.rthStage = 2; }
    }
    if (S.rthStage === 2) {
      tVx = -ox * .8; tVz = -oz * .8; tVy = S.agl > 5 ? -3 : -.75; S.autoLanded = true;
    }
    if (st.lv < -.8 && S.rthStage === 2) tVy = -1.2;
  }

  if (flying) {
    // Wind: small push that the hover system mostly (not fully) cancels.
    const W = WIND[S.wind].w; S.gustT -= dt;
    if (S.gustT <= 0) { S.gustT = 1 + Math.random() * 2.5; S.gust.set(Math.random() - .3, 0, Math.random() - .5).multiplyScalar(W); }
    const tau = S.paused > 0 ? .35 : S.state === 'fly' && S.sense && S.mode !== 'S' ? .25 : (S.state === 'fly' ? M.tau * F.t : .7);
    const prevX = S.vel.x, prevZ = S.vel.z;
    S.vel.x = damp(S.vel.x, tVx + S.gust.x * .3, tau, dt);
    S.vel.z = damp(S.vel.z, tVz + S.gust.z * .3, tau, dt);
    S.vy = damp(S.vy, tVy, S.state === 'fly' ? .35 : .4, dt);
    S.yawRate = damp(S.yawRate, tYaw, M.yawTau * F.t, dt);
    S.yaw = wrap(S.yaw + S.yawRate * dt);
    S.pos.x += S.vel.x * dt; S.pos.z += S.vel.z * dt; S.pos.y += S.vy * dt;
    if (S.pos.y > MAX_ALT) { S.pos.y = MAX_ALT; S.vy = Math.min(S.vy, 0); if (S.msgT <= 0) say(`Altitude limit: ${MAX_ALT} m.`, 3, 'warn'); }
    if (S.agl > LEGAL && !S.legalSaid && !game.on) { S.legalSaid = true; say('Above 400 ft (122 m). In real life the FAA limit stops you here.', 4, 'warn'); }
    for (const [a, lo, hi] of [['x', BOUNDS.x0, BOUNDS.x1], ['z', BOUNDS.z0, BOUNDS.z1]]) if (S.pos[a] < lo || S.pos[a] > hi) { S.pos[a] = clamp(S.pos[a], lo, hi); S.vel[a] = 0; if (S.msgT <= 0) say('Edge of the flight area.', 2, 'warn'); }

    // Tilt: acceleration plus air drag at speed.
    fwd.set(-Math.sin(S.yaw), 0, -Math.cos(S.yaw)); right.set(Math.cos(S.yaw), 0, -Math.sin(S.yaw));
    const ax = (S.vel.x - prevX) / dt, az = (S.vel.z - prevZ) / dt;
    const lim = M.tilt * DEG;
    const aF = ax * fwd.x + az * fwd.z, aR = ax * right.x + az * right.z, vF = S.vel.x * fwd.x + S.vel.z * fwd.z, vR = S.vel.x * right.x + S.vel.z * right.z;
    S.pitch = damp(S.pitch, clamp(-(aF * .1 + vF / M.speed * lim * .9), -lim, lim), .12, dt);
    S.roll = damp(S.roll, clamp(-(aR * .1 + vR / M.speed * lim * .9), -lim, lim), .12, dt);

    // Collisions: sides are fatal, tops are somewhere to land.
    const sp = Math.hypot(S.vel.x, S.vel.z);
    const hit = hitAt(S.pos.x, S.pos.y, S.pos.z);
    if (hit) { crash(`You hit ${hit.name}.`); return; }
    const moving = world.dynamicHit(S.pos.x, S.pos.y, S.pos.z); if (moving) { crash(moving); return; }
    S.vy0 = S.vy; const under = surfaceAt(S.pos.x, S.pos.y, S.pos.z); S.surf = under.h; S.surfBox = under.box; S.surfWater = under.water; S.agl = Math.max(0, S.pos.y - under.h);
    if (S.pos.y <= under.h && S.state !== 'takeoff') {
      S.pos.y = under.h;
      if (under.water) { crash('You came down in the water.'); return; }
      if (S.vy < -3.2 || sp > 3.5) { crash(sp > 3.5 ? 'You touched down while moving too fast.' : 'You came down too hard.'); return; }
      S.vel.set(0, 0, 0); S.vy = 0; S.pitch = S.roll = 0; S.yawRate = 0;
      const auto = S.state === 'land' || S.state === 'rth';
      S.state = auto ? 'off' : 'armed'; S.armT = 1; S.downT = 0;
      lessons.onLanded(auto); explore.onLanded(under.box); game.landed();
      const where = under.box ? ` on ${under.box.name}, ${Math.round(under.h)} m up` : '';
      say(auto ? `Landed${where}. Motors stopped.` : `Touchdown${where}. Keep holding the left stick down to stop the motors.`, 3.5, under.box ? 'good' : '');
    }
    if (world.collectOrbs(S.pos.x, S.pos.y, S.pos.z)) explore.onOrb();

    // Battery
    S.flightT += dt;
    S.battery = Math.max(0, S.battery - dt / FLIGHT_SECONDS * 100 * (S.mode === 'S' ? 1.25 : 1) * (sp > 1 ? 1.1 : 1));
    if (S.battery < 20 && S.lowWarned < 1) { S.lowWarned = 1; say('Low battery. Head home.', 4, 'warn'); }
    if (S.battery < 12 && S.lowWarned < 2 && S.state === 'fly') { S.lowWarned = 2; say('Critically low battery. Returning home automatically.', 4, 'warn'); rth(); }
    if (S.battery <= 3 && S.state !== 'land') { S.lowWarned = 3; land(); }
    if (S.battery <= 0 && S.agl > .3) { crash('The battery ran out in the air.'); return; }
    S.motor = damp(S.motor, .55 + S.vy * .06 + sp * .012, .2, dt);
  } else {
    S.motor = damp(S.motor, S.state === 'armed' ? .32 : 0, .25, dt);
  }
  if (S.rec) S.recT += dt;
  lessons.tick(dt); game.tick(dt);
}

/* ───────────── rendering ───────────── */
function render(dt, t) {
  drone.position.copy(S.pos); drone.position.y += .05;
  // Hover sway makes it feel alive; only while airborne.
  const air = S.agl > .05 && S.state !== 'crashed';
  if (air) { drone.position.y += Math.sin(t * 2.1) * .012; drone.position.x += Math.sin(t * 1.3) * .006; }
  drone.rotation.set(S.pitch, S.yaw, S.roll, 'YXZ');
  S.spin += S.motor * dt * 90;
  for (const p of props) { p.blade.rotation.y = S.spin * p.dir; p.disc.material.opacity = S.motor > .1 ? .3 : 0; p.blade.visible = S.motor < .4; }
  blob.position.set(S.pos.x, S.surf + .07, S.pos.z); const sc = clamp(1.1 - S.agl * .012, .2, 1.1); blob.scale.setScalar(sc); blob.material.opacity = clamp(.4 - S.agl * .004, .06, .4);
  drone.gim.rotation.x = S.gimbal * DEG - S.pitch; leds.forEach((l, i) => { l.material.opacity = S.motor > .1 ? (i < 2 ? .55 : (t * 1.2 % 1 < .12 ? 1 : .15)) : .2; });
  if (S.tumble && S.state === 'crashed') { const k = S.tumble, f = surfaceAt(S.pos.x, S.pos.y, S.pos.z).h; k.t += dt; if (S.pos.y > f + .05) { k.v -= 9.8 * dt; S.pos.y = Math.max(f + .05, S.pos.y + k.v * dt); S.pitch += k.x * dt; S.roll += k.z * dt; } }
  if (beacon.visible) beacon.ring.rotation.y += dt;

  const vw = canvas.clientWidth, vh = canvas.clientHeight;
  const fwdV = new THREE.Vector3(-Math.sin(S.yaw), 0, -Math.cos(S.yaw));
  if (game.menu) { // slow aerial tour behind the menu
    drone.visible = false; const a = t * .035 + 2.1; cam.fov = 55; cam.position.set(120 + Math.cos(a) * 420, 190, 180 + Math.sin(a) * 560); cam.lookAt(120, 60, 420);
  } else if (S.view === 'fpv') {
    drone.visible = false; cam.fov = 72; cam.position.set(S.pos.x + fwdV.x * .18, Math.max(S.pos.y + .03, S.surf + .32), S.pos.z + fwdV.z * .18);
    cam.rotation.set(S.gimbal * DEG, S.yaw, 0, 'YXZ');
  } else if (S.view === 'chase') {
    drone.visible = true; cam.fov = 62;
    const d = 2.4, h = .8;
    tmp.set(S.pos.x - fwdV.x * d, S.pos.y + h + (kbFlies() && gameKeys() ? clamp(-S.gimbal * .028, -.4, 2.2) : 0), S.pos.z - fwdV.z * d); tmp.y = Math.max(tmp.y, surfaceAt(tmp.x, tmp.y, tmp.z).h + .4);
    cam.position.lerp(tmp, 1 - Math.exp(-dt * 7)); cam.lookAt(S.pos.x + fwdV.x * .6, S.pos.y + .1, S.pos.z + fwdV.z * .6);
  } else {
    // Line of sight: where you will actually stand. Zooms a little so the drone stays findable.
    drone.visible = true; cam.position.set(S.home.x + Math.sin(S.homeYaw) * 6, surfaceAt(S.home.x, S.pos.y + 50, S.home.z).h + 1.6, S.home.z + Math.cos(S.homeYaw) * 6);
    const dist = cam.position.distanceTo(S.pos);
    cam.fov = clamp(60 - dist * .7, 16, 60); cam.lookAt(S.pos.x, S.pos.y + .1, S.pos.z);
  }
  cam.near = S.view === 'fpv' || game.menu ? clamp(S.agl * .03, .1, .8) : .12; cam.aspect = vw / vh; cam.updateProjectionMatrix(); game.marker();
  world.update(dt, t, S, cam.position);
  if (!window.__noRender) {
    cam.updateMatrixWorld(); const hi = graphics === 'high', L = world.look(); world.mirror(cam, hi);
    if (hi) post.render(scene, cam, { ...L, dt, blur: SET.blur && !game.menu ? .55 : 0, near: S.view === 'fpv' ? 0 : 5 }); else { renderer.setRenderTarget(null); renderer.render(scene, cam); }
    if (SET.labels && !game.menu) { labels.update(cam, t, vw, vh, S.agl); renderer.autoClear = false; renderer.render(labels.scene, cam); renderer.autoClear = true; }
  } if (snap) keepPhoto();
}

/* ───────────── audio ───────────── */
const sound = {
  ctx: null, on: true,
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    try {
      const A = window.AudioContext; if (!A) return; const c = this.ctx = new A();
      this.gain = c.createGain(); this.gain.gain.value = 0; this.gain.connect(c.destination);
      this.f = c.createBiquadFilter(); this.f.type = 'bandpass'; this.f.frequency.value = 500; this.f.Q.value = .8; this.f.connect(this.gain);
      this.oscs = [1, 1.5, 2.02].map(m => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 180 * m; o.connect(this.f); o.start(); return { o, m }; });
      const nb = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), nd = nb.getChannelData(0); let l = 0; for (let i = 0; i < nd.length; i++) { l = l * .97 + (Math.random() - .5) * .12; nd[i] = l; }
      const ns = (f, q) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = nb; s.loop = true; b.type = 'lowpass'; b.frequency.value = f; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(c.destination); s.start(0, q); return { b, g }; }; this.wind = ns(900, 0); this.city = ns(260, 1.4);
    } catch {}
  },
  update() {
    if (!this.ctx) return; const lvl = this.on ? S.motor : 0, c = this.ctx;
    this.gain.gain.setTargetAtTime(lvl * .07 * SET.motor / 100, c.currentTime, .08);
    const v = Math.hypot(S.vel.x, S.vel.z, S.vy); this.wind.g.gain.setTargetAtTime(this.on ? Math.min(.5, v * .022 + world.windAmt * .06) * SET.wind / 100 : 0, c.currentTime, .2); this.wind.b.frequency.setTargetAtTime(400 + v * 90, c.currentTime, .2); this.city.g.gain.setTargetAtTime(this.on ? (/Side|Midtown|Row|Harlem/.test(world.zone) ? .55 : .2) / (1 + S.agl * .01) * SET.city / 60 : 0, c.currentTime, .6);
    this.oscs.forEach(({ o, m }) => o.frequency.setTargetAtTime((90 + S.motor * 300) * m, c.currentTime, .08));
  },
  blip(f, d, type = 'square') { if (!this.ctx || !this.on) return; const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.value = .05; g.gain.exponentialRampToValueAtTime(.0005, c.currentTime + d); o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + d); },
  click() { this.blip(1600, .08); }, bump() { this.blip(90, .4, 'sawtooth'); }, ok() { this.blip(880, .12, 'sine'); setTimeout(() => this.blip(1320, .16, 'sine'), 110); }, win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.blip(f, .35, 'triangle'), i * 120)); },
};

/* ───────────── lessons ───────────── */
const KEYS_FOR = ['press <b>W A S D</b>, <b>Q E</b>, <b>Space</b> and <b>C</b> once each, holding each for a moment.', 'press <b>F</b> or <b>Space</b>.', 'hold <b>Space</b> to climb, <b>C</b> to come down.', 'hold <b>A</b> or <b>D</b>.', '<b>W</b> forward, <b>S</b> back.', '<b>W S</b> and <b>Q E</b>, without turning.', 'keys <b>1</b>, <b>2</b> and <b>3</b>, then fly with <b>W</b>.', 'hold the <b>down arrow</b>, then press <b>P</b>.', 'press <b>H</b>. <b>X</b> cancels it.', 'hold <b>C</b> to come down, and keep holding it until the motors stop.'];
const lessons = {
  i: -1, hold: 0, flags: {}, seen: {}, course: 0, done: new Set(),
  list: [
    { t: 'Meet your sticks', d: 'Move each stick all the way in all four directions. <b>Left stick</b> is up/down and turning. <b>Right stick</b> is forward/back and sideways. The drone will not move yet.', start() { lessons.seen = {}; }, check() { const s = lessons.seen; return ['lvp', 'lvn', 'lhp', 'lhn', 'rvp', 'rvn', 'rhp', 'rhn'].every(k => s[k]); }, prog() { return Object.keys(lessons.seen).length + ' of 8 directions'; } },
    { t: 'Take off', d: 'Pull <b>both sticks down and inward</b> until the motors start, then push the left stick up slowly. Or press <b>Take off</b> to rise to 1.2 m by itself.', check() { return S.state === 'fly' && S.pos.y > .8; } },
    { t: 'Hold a hover', d: 'Use only the left stick to climb. Stay between <b>3 m and 6 m</b> for 5 seconds, then let go. Notice that the drone holds itself still when you release the sticks.', hold: 5, check() { return S.pos.y > 3 && S.pos.y < 6 && S.state === 'fly'; }, prog() { return `Height ${S.pos.y.toFixed(1)} m`; } },
    { t: 'Turn on the spot', d: 'Push the left stick gently left or right and turn a <b>full circle</b>. Always look around before you fly in a new direction.', start() { lessons.turn = 0; lessons.lastYaw = S.yaw; }, check() { return lessons.turn >= 2 * Math.PI; }, prog() { return `${Math.round(lessons.turn / DEG)} of 360°`; } },
    { t: 'Fly forward and back', d: 'Right stick up flies toward where the camera points. Reach the orange ring, then pull back or turn around to come <b>back to the H</b>.', points: [[0, 5, -25], [0, 5, 0]] },
    { t: 'Fly a box', d: 'Without turning, use the right stick left, right, forward and back to reach each ring. This builds the habit for when the drone faces you and <b>the controls feel reversed</b>.', points: [[15, 6, 0], [15, 6, -20], [-15, 6, -20], [-15, 6, 0]] },
    { t: 'Feel the flight modes', d: 'Fly for 3 seconds in each mode using the switch on your controller (keys 1, 2, 3 also work). <b>Cine</b> is slow and smooth, <b>Normal</b> is the everyday mode, <b>Sport</b> is fast and needs much more room to stop.', start() { lessons.modeT = { C: 0, N: 0, S: 0 }; }, check() { return Object.values(lessons.modeT).every(v => v >= 3); }, prog() { const m = lessons.modeT; return `C ${Math.min(3, m.C).toFixed(0)}s · N ${Math.min(3, m.N).toFixed(0)}s · S ${Math.min(3, m.S).toFixed(0)}s`; } },
    { t: 'Tilt the camera', d: 'Roll the <b>left shoulder dial</b> to point the camera down to about −45°, then take a photo. Switch to the camera view if you are in another view.', start() { lessons.flags.photo = false; }, check() { return S.gimbal < -35 && lessons.flags.photo; }, prog() { return `Camera ${Math.round(S.gimbal)}°`; } },
    { t: 'Return to home', d: 'Fly at least 20 m from the H, then press <b>Return home</b>. Press Pause at any point to cancel it and take back control.', start() { lessons.far = false; lessons.flags.rthDone = false; }, check() { return lessons.flags.rthDone; }, prog() { return lessons.far ? 'Far enough. Press Return home.' : `${Math.round(Math.hypot(S.pos.x, S.pos.z))} of 20 m away`; } },
    { t: 'Land it yourself', d: 'Take off, hover over the H, and lower yourself in with the left stick, slowing down near the ground. Touch down <b>inside the circle</b>, then hold the stick down until the motors stop.', start() { lessons.flags.padLand = false; }, check() { return lessons.flags.padLand; } },
  ],
  go(i) { this.i = i; this.hold = 0; this.course = 0; const L = this.list[i]; if (!L) { this.end(); return; } L.start?.(); this.draw(); this.placeBeacon(); },
  end() { this.i = -1; beacon.visible = false; this.draw(); explore.placeBeacon(); },
  placeBeacon() { const L = this.list[this.i]; if (L?.points?.[this.course]) { const [x, y, z] = L.points[this.course]; beacon.position.set(x, y, z); beacon.visible = true; } else beacon.visible = false; },
  watch(s) { const v = this.seen, n = .7; if (s.lv > n) v.lvp = 1; if (s.lv < -n) v.lvn = 1; if (s.lh > n) v.lhp = 1; if (s.lh < -n) v.lhn = 1; if (s.rv > n) v.rvp = 1; if (s.rv < -n) v.rvn = 1; if (s.rh > n) v.rhp = 1; if (s.rh < -n) v.rhn = 1; },
  onCrash() { if (this.i >= 0) this.hold = 0; },
  onLanded(auto) {
    if (auto && this.i === 8 && this.far) this.flags.rthDone = true;
    if (!auto && this.i === 9 && Math.hypot(S.pos.x, S.pos.z) < 1.5) this.flags.padLand = true;
    else if (!auto && this.i === 9) say('Good landing, but outside the circle. Try again.', 3);
  },
  tick(dt) {
    const L = this.list[this.i]; if (!L) return;
    if (this.turn !== undefined && this.i === 3 && S.state === 'fly') { this.turn += Math.abs(wrap(S.yaw - this.lastYaw)); this.lastYaw = S.yaw; }
    if (this.i === 6 && S.state === 'fly' && Math.hypot(S.vel.x, S.vel.z) > 1) this.modeT[S.mode] += dt;
    if (this.i === 8 && Math.hypot(S.pos.x, S.pos.z) > 20) this.far = true;
    let ok;
    if (L.points) {
      const [x, y, z] = L.points[this.course];
      if (Math.hypot(S.pos.x - x, S.pos.z - z) < 3.2 && S.state !== 'crashed' && S.pos.y > .5) { this.course++; sound.ok(); if (this.course >= L.points.length) ok = true; else { this.placeBeacon(); this.draw(); } }
    } else if (L.hold) { this.hold = L.check() ? this.hold + dt : 0; ok = this.hold >= L.hold; }
    else ok = L.check();
    if (ok) { this.done.add(this.i); sound.ok(); say(`Done: ${L.t}`, 2.5, 'good'); this.go(this.i + 1 < this.list.length ? this.i + 1 : this.list.length); if (this.i === -1) say('All lessons complete. Open the menu and try a mission.', 5, 'good'); }
    if (performance.now() - (this.lastDraw || 0) > 250) { this.lastDraw = performance.now(); this.progress(); }
  },
  progress() { const L = this.list[this.i]; if (!L) return; let p = L.prog?.() || ''; if (L.points) p = `Ring ${Math.min(this.course + 1, L.points.length)} of ${L.points.length}`; if (L.hold) p += ` · held ${this.hold.toFixed(1)} of ${L.hold}s`; $('lProg').textContent = p; },
  draw() {
    const L = this.list[this.i]; const box = $('lessonBody');
    if (L) box.innerHTML = `<div class="lNum">Lesson ${this.i + 1} of ${this.list.length}</div><h3>${L.t}</h3><p>${L.d}</p>${!rc.live && gameKeys() ? `<p class="kb">Keyboard: ${KEYS_FOR[this.i]}</p>` : ''}<div id="lProg" class="lProg"></div><div class="lNav"><button id="lPrev" ${this.i ? '' : 'disabled'}>Back</button><button id="lNext">Skip</button><button id="lStop">Free flight</button></div>`;
    else box.innerHTML = `<p>Ten short lessons take you from your first takeoff to landing on the H by hand.</p><button id="lStart" class="primary wide">${this.done.size ? 'Restart lessons' : 'Start lesson 1'}</button>`;
    $('lStart')?.addEventListener('click', () => this.go(0));
    $('lPrev')?.addEventListener('click', () => this.go(this.i - 1));
    $('lNext')?.addEventListener('click', () => this.go(this.i + 1));
    $('lStop')?.addEventListener('click', () => this.end());
    this.progress();
  },
};

/* ───────────── explore ───────────── */
const explore = {
  done: new Set(), target: null,
  guide(id) { this.target = this.target === id ? null : id; if (lessons.i >= 0) lessons.end(); this.placeBeacon(); this.draw(); },
  placeBeacon() { const p = world.places.find(p => p.id === this.target); if (p && lessons.i < 0) { beacon.position.set(p.box.x, p.box.h + 3, p.box.z); beacon.visible = true; } else if (lessons.i < 0) beacon.visible = false; },
  onLanded(box) { const p = box && world.places.find(p => p.box === box); if (p && !this.done.has(p.id)) { this.done.add(p.id); sound.ok(); say(`Landing spot found: ${p.name}`, 3.5, 'good'); if (this.target === p.id) { this.target = null; this.placeBeacon(); } this.draw(); } },
  onOrb() { S.orbs++; sound.ok(); say(`Golden orb ${S.orbs} of ${world.orbs.length}`, 1.8, 'good'); this.draw(); },
  draw() {
    const rows = world.places.map(p => `<button class="place ${this.target === p.id ? 'on' : ''}" data-id="${p.id}"><span class="chk">${this.done.has(p.id) ? '✓' : ''}</span><span><b>${p.name}</b><small data-dist="${p.id}">${p.zone} · ${p.desc}</small></span></button>`).join('');
    $('exploreBody').innerHTML = `<p>Land on any flat roof. These ${world.places.length} spots are worth finding. Pick one to mark it on the map.</p>${rows}<div class="orbLine"><b>${S.orbs} of ${world.orbs.length}</b> golden orbs collected. Fly through them.</div><button id="orbReset" class="wide">Reset orbs</button>`;
    $('exploreBody').querySelectorAll('.place').forEach(b => b.addEventListener('click', () => this.guide(b.dataset.id)));
    $('orbReset').addEventListener('click', () => { world.resetOrbs(); S.orbs = 0; this.draw(); });
  },
  tickHud() { const p = world.places.find(p => p.id === this.target); if (!p) return; const e = document.querySelector(`[data-dist="${p.id}"]`); if (e) e.textContent = `${Math.round(Math.hypot(p.box.x - S.pos.x, p.box.z - S.pos.z))} m away · landing height ${Math.round(p.box.h)} m`; },
};

/* ───────────── controller setup wizard ───────────── */
const DIAL = { kind: 'dial', text: 'Take your hands off the controller for a moment…' };
const BTNS = [
  { kind: 'btn', key: 'pause', text: 'Press the <b>Pause / Return home button</b> once. Later: tap to pause, hold to return home.' },
  { kind: 'btn', key: 'fn', text: 'Press the <b>Fn button</b>. It will recenter the camera.' },
  { kind: 'btn', key: 'toggle', text: 'Press the <b>Photo/Video button</b>.' },
  { kind: 'btn', key: 'shutter', text: 'Press the <b>shutter/record button</b> all the way down.' },
];
const wiz = {
  active: false, steps: [], all: [
    { kind: 'axis', key: 'lv', text: 'Push the <b>left stick all the way UP</b> and hold it.' },
    { kind: 'axis', key: 'lh', text: 'Push the <b>left stick all the way RIGHT</b> and hold it.' },
    { kind: 'axis', key: 'rv', text: 'Push the <b>right stick all the way UP</b> and hold it.' },
    { kind: 'axis', key: 'rh', text: 'Push the <b>right stick all the way RIGHT</b> and hold it.' },
    DIAL,
    { kind: 'snap', key: 'C', text: 'Set the flight mode switch to <b>Cine (C)</b>, then press Capture.' },
    { kind: 'snap', key: 'N', text: 'Set the flight mode switch to <b>Normal (N)</b>, then press Capture.' },
    { kind: 'snap', key: 'S', text: 'Set the flight mode switch to <b>Sport (S)</b>, then press Capture.' },
    ...BTNS,
  ],
  i: 0, base: null, snaps: {}, phase: 'push', note: '',
  open(what = 'all') {
    this.steps = what === 'all' ? this.all : what === 'upgrade' ? [DIAL, ...BTNS] : [DIAL];
    if (!rc.live) { $('wizBody').innerHTML = '<p>Connect the controller first, then come back here.</p>'; $('wizard').classList.add('show'); $('wizNext').style.display = 'none'; $('wizSkip').style.display = 'none'; return; }
    this.active = true; this.i = 0; this.snaps = {}; this.note = ''; rc.map.buttons = rc.map.buttons || {}; this.begin(); $('wizard').classList.add('show');
  },
  close() { this.active = false; $('wizard').classList.remove('show'); $('wizNext').style.display = ''; $('wizSkip').style.display = ''; },
  begin() { this.base = rc.frame?.slice() || null; this.phase = this.steps[this.i].kind === 'dial' ? 'still' : 'push'; this.t = 0; this.dn = null; this.draw(); },
  draw() {
    const s = this.steps[this.i]; if (!s) return;
    const opt = s.kind === 'axis' || s.kind === 'dial' ? '' : ' <span class="muted">Skip if it does not register.</span>';
    $('wizBody').innerHTML = `<div class="lNum">Step ${this.i + 1} of ${this.steps.length}</div><p class="big">${s.text}</p><p>${opt}</p><p class="wizNote">${this.note}</p>`;
    $('wizNext').textContent = s.kind === 'snap' ? 'Capture' : 'Waiting…'; $('wizNext').disabled = s.kind !== 'snap';
  },
  next(note = '') { this.note = note; this.i++; if (this.i >= this.steps.length) return this.finish(); this.begin(); },
  setText(t) { const e = $('wizBody').querySelector('.big'); if (e) e.innerHTML = t; },
  // Finds the dial anywhere in anything the controller sends, tolerating small jitter at rest.
  updDial(dt) {
    const stick = new Set(); for (const k of ['lv', 'lh', 'rv', 'rh']) { const a = rc.map.axes[k]; stick.add(a.o); stick.add(a.o + 1); }
    const u16 = (p, o) => p[o] | (p[o + 1] << 8);
    if (this.phase === 'still') {
      this.dn ||= new Map(); this.t += dt;
      for (const [k, p] of rc.latest) {
        let n = this.dn.get(k);
        if (!n || n.lo2.length !== p.length) { n = { lo2: new Int32Array(p.length).fill(1e9), hi2: new Int32Array(p.length).fill(-1), lo1: new Int32Array(p.length).fill(1e9), hi1: new Int32Array(p.length).fill(-1) }; this.dn.set(k, n); }
        for (let o = 11; o < p.length - 2; o++) { n.lo1[o] = Math.min(n.lo1[o], p[o]); n.hi1[o] = Math.max(n.hi1[o], p[o]); if (o < p.length - 3) { const v = u16(p, o); n.lo2[o] = Math.min(n.lo2[o], v); n.hi2[o] = Math.max(n.hi2[o], v); } }
      }
      if (this.t > 1.5) { this.phase = 'roll'; this.t = 0; this.wait = 0; this.setText('Now roll the <b>camera dial</b> in the direction that should tilt the camera <b>UP</b>, and hold it there.'); }
      return;
    }
    if (this.phase === 'roll') {
      this.wait += dt; let best = null;
      for (const [k, p] of rc.latest) {
        const n = this.dn.get(k); if (!n || n.lo2.length !== p.length) continue;
        for (let o = 11; o < p.length - 3; o++) {
          if (k === '6:1' && (stick.has(o) || stick.has(o + 1))) continue;
          const lo = n.lo2[o], hi = n.hi2[o], v = u16(p, o), base = (lo + hi) / 2, range = hi - lo, delta = Math.abs(v - base);
          if (lo < 200 || hi > 1900 || v < 200 || v > 1900 || range > 40) continue;
          if (delta > range * 3 + 40 && (!best || best.w === 1 || delta > best.d)) best = { key: k, o, w: 2, n: base, e: v, d: delta };
        }
        if (!best) for (let o = 11; o < p.length - 2; o++) {
          if (k === '6:1' && stick.has(o)) continue;
          const lo = n.lo1[o], hi = n.hi1[o], base = (lo + hi) / 2, delta = Math.abs(p[o] - base);
          if (hi - lo <= 2 && hi >= 0 && delta > 15 && (!best || delta > best.d)) best = { key: k, o, w: 1, n: base, e: p[o], d: delta };
        }
      }
      if (best) { this.t += dt; if (this.t > .25) { this.found = best; this.phase = 'back'; this.t = 0; this.wait = 0; this.setText('Got it. Keep rolling to the very end, then <b>let go</b>.'); } } else this.t = 0;
      if (this.wait > 15) { this.phase = 'fail'; this.setText('The dial did not show up in the data your controller sends. Press <b>Skip</b>, then use the mouse wheel or keys Q and E for the camera. Use <b>Copy controller data</b> and send it to Claude.'); }
      return;
    }
    if (this.phase === 'back') {
      const f = this.found, p = rc.latest.get(f.key); if (!p) return;
      const v = f.w === 2 ? u16(p, f.o) : p[f.o];
      if (Math.abs(v - f.n) > Math.abs(f.e - f.n)) f.e = v;
      this.wait += dt;
      if (Math.abs(v - f.n) < Math.max(f.w === 2 ? 25 : 4, Math.abs(f.e - f.n) * .25)) this.t += dt; else this.t = 0;
      if (this.t > .2 || this.wait > 8) { rc.map.dial = { key: f.key, o: f.o, w: f.w, n: f.n, e: f.e }; rc.map.dialLearned = true; rc.save(); this.next('Camera dial saved.'); }
    }
  },
  update(dt) {
    if (!this.active || !rc.frame) return; const s = this.steps[this.i]; if (!s) return;
    if (s.kind === 'dial') return this.updDial(dt);
    if (s.kind === 'axis') {
      if (this.phase === 'push') {
        // Find the 16-bit channel furthest from where it started.
        let best = 0, bo = -1, used = new Set(['lv', 'lh', 'rv', 'rh', 'dial'].slice(0, this.i).map(k => rc.map.axes[k].o));
        for (let o = 11; o + 1 < rc.frame.length - 2; o++) {
          const a = this.base[o] | (this.base[o + 1] << 8), b = rc.frame[o] | (rc.frame[o + 1] << 8);
          if (Math.abs(a - 1024) > 150 || b < 340 || b > 1710 || used.has(o)) continue; // sticks rest near centre
          if (Math.abs(b - a) > Math.abs(best)) { best = b - a; bo = o; }
        }
        if (Math.abs(best) > 380) { this.t += dt; if (this.t > .25) { rc.map.axes[s.key] = { o: bo, s: Math.sign(best) }; this.phase = 'back'; this.t = 0; $('wizBody').querySelector('.big').innerHTML = 'Got it. <b>Let go</b> and let it return to the centre.'; } } else this.t = 0;
      } else {
        const a = rc.map.axes[s.key], v = Math.abs(rc.u16(a.o) - 1024);
        if (v < 80) { this.t += dt; if (this.t > .2) this.next(); } else this.t = 0;
      }
    } else if (s.kind === 'btn') {
      // Wait for release, so the button coming back up isn't mistaken for noise in the next step.
      if (this.held) { const h = this.held; h.t = (rc.frame[h.o] & h.x) === h.v ? 0 : h.t + dt; if (h.t > .15) { this.held = null; this.next('Button saved.'); } return; }
      // Learn which bits flicker by themselves first, so noise can't be mistaken for a button press.
      const skip = rc.stickBytes(), m = rc.map.modes; this.noise = this.t ? this.noise : new Uint8Array(rc.frame.length); this.t += dt;
      if (this.t < .6) { for (let o = 0; o < rc.frame.length; o++) this.noise[o] |= rc.frame[o] ^ this.base[o]; return; }
      for (let o = 11; o < rc.frame.length - 2; o++) {
        if (skip.has(o)) continue;
        if (this.noise[o] & ~(m && m.byte === o ? m.mask : 0)) continue; // this byte changes by itself, so it can't be a button
        let x = rc.frame[o] ^ this.base[o];
        if (m && m.byte === o) x &= ~m.mask;
        if (x) { if (this.cand?.o === o && this.cand.x === x) { this.cand.t += dt; if (this.cand.t > .08) { rc.map.buttons[s.key] = { byte: o, mask: x, value: rc.frame[o] & x }; this.cand = null; this.held = { o, x, v: rc.frame[o] & x, t: 0 }; this.setText('Got it. <b>Let go</b> of the button.'); } } else this.cand = { o, x, t: 0 }; return; }
      }
      this.cand = null;
    }
  },
  capture() {
    const s = this.steps[this.i]; if (s.kind !== 'snap') return;
    this.snaps[s.key] = rc.frame.slice();
    if (s.key === 'S') {
      const { C, N, S: Sp } = this.snaps, skip = rc.stickBytes(); let found = null;
      const bits = v => v.toString(2).replace(/0/g, '').length;
      for (let o = 11; o < Sp.length - 2; o++) {
        if (skip.has(o)) continue;
        const mask = (C[o] ^ N[o]) | (N[o] ^ Sp[o]) | (C[o] ^ Sp[o]);
        const vals = [C[o] & mask, N[o] & mask, Sp[o] & mask];
        // A real switch changes few bits; a running counter changes many. Keep the tightest match.
        if (mask && new Set(vals).size === 3 && (!found || bits(mask) < bits(found.mask))) found = { byte: o, mask, C: vals[0], N: vals[1], S: vals[2] };
      }
      rc.map.modes = found;
      return this.next(found ? 'Flight mode switch saved.' : 'The switch does not appear in this data, so use the on-screen C N S buttons instead.');
    }
    this.next();
  },
  skip() { const s = this.steps[this.i]; if (s.kind === 'snap') this.i = 7; if (s.kind === 'dial') { rc.map.dialLearned = true; rc.save(); } this.next('Skipped.'); },
  finish() { rc.map.dialLearned = true; rc.save(); this.close(); say('Controller set up and saved.', 3, 'good'); },
};

/* ───────────── HUD ───────────── */
function stickDraw(id, x, y) { const d = $(id); d.style.transform = `translate(${x * 26}px, ${-y * 26}px)`; }
const mini = $('radar').getContext('2d'), MS = 2.5, MX = -1450, MZ = -3800;
const mapC = document.createElement('canvas'); mapC.width = 3100 / MS; mapC.height = 5650 / MS;
{ // the real street map, drawn once
  const g = mapC.getContext('2d'); g.scale(1 / MS, 1 / MS); g.translate(-MX, -MZ); g.fillStyle = '#3c434b'; g.fillRect(MX, MZ, 3100, 5650); g.fillStyle = '#20262d'; g.beginPath(); for (const c of colliders) if (c.poly) { c.poly.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); } g.fill();
  g.globalCompositeOperation = 'destination-over'; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#2f5a35'; g.fillRect(-298, -3463, 833, 4095);
  const L = (P, w, c, f) => { g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); if (f) { g.closePath(); g.fillStyle = c; g.fill(); } else { g.strokeStyle = c; g.lineWidth = w; g.stroke(); } };
  SHAPES.DRIVES.forEach(P => L(P, 13, '#8f979c')); SHAPES.WATERS.forEach(P => L(P, 0, '#3a7ca8', true)); g.fillStyle = '#4b7d4a'; g.beginPath(); g.ellipse(0, 0, 112, 102, 0, 0, 7); g.ellipse(105, -1282, 95, 120, 0, 0, 7); g.fill();
}
function drawRadar() {
  const c = mini, w = 210, h = 170, m = w / 2, y0 = h * .62, R = clamp(130 + S.pos.y * 1.3 + Math.hypot(S.vel.x, S.vel.z) * 5, 130, 620), k = m / R; c.save(); c.clearRect(0, 0, w, h); c.fillStyle = '#28526e'; c.fillRect(0, 0, w, h); c.translate(m, y0); c.rotate(S.yaw); c.scale(k, k); c.translate(-S.pos.x, -S.pos.z);
  c.drawImage(mapC, MX, MZ, mapC.width * MS, mapC.height * MS); c.restore();
  const cs = Math.cos(S.yaw), sn = Math.sin(S.yaw), at = (x, z, edge) => { const a = (x - S.pos.x) * k, b = (z - S.pos.z) * k; let u = a * cs - b * sn, v = a * sn + b * cs; if (edge) { const q = Math.max(Math.abs(u) / (m - 11), v > 0 ? v / (h - y0 - 11) : -v / (y0 - 11), 1); u /= q; v /= q; } return [m + u, y0 + v]; };
  if (!game.on) { c.fillStyle = '#ffd257'; for (const o of world.orbs) if (!o.got) { const [a, b] = at(o.x, o.z); c.beginPath(); c.arc(a, b, 2.4, 0, 7); c.fill(); } }
  const pin = (x, z, col, t) => { const [a, b] = at(x, z, true); c.fillStyle = '#0009'; c.beginPath(); c.arc(a, b, 9, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(a, b, 7, 0, 7); c.fill(); c.fillStyle = '#111'; c.font = 'bold 10px system-ui'; c.textAlign = 'center'; c.fillText(t, a, b + 3.5); };
  pin(S.home.x, S.home.z, '#fff', 'H'); const g = game.target || (beacon.visible && beacon.position); if (g) pin(g.x, g.z, '#ffb52e', '');
  const [na, nb] = at(S.pos.x - 485 * 9, S.pos.z - 875 * 9, true); c.fillStyle = '#fff'; c.font = 'bold 11px system-ui'; c.textAlign = 'center'; c.fillText('N', na, nb + 4); // true north is 29 degrees off the avenues
  c.fillStyle = '#fff'; c.strokeStyle = '#000a'; c.lineWidth = 2; c.beginPath(); c.moveTo(m, y0 - 10); c.lineTo(m + 7, y0 + 7); c.lineTo(m, y0 + 3); c.lineTo(m - 7, y0 + 7); c.closePath(); c.stroke(); c.fill();
}
const fmtT = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const stateText = { off: 'Ready to take off', armed: 'Motors on', takeoff: 'Taking off', fly: 'In flight', land: 'Landing', rth: 'Returning home', crashed: 'Crashed' };
function hud() {
  $('hAlt').textContent = S.pos.y.toFixed(1); $('hDist').textContent = homeD().toFixed(0);
  $('hSpd').textContent = Math.hypot(S.vel.x, S.vel.z).toFixed(1); $('hVs').textContent = S.vy.toFixed(1);
  $('stat').textContent = stateText[S.state]; { const z = /Park|Meadow|Ramble|Reservoir|Woods/.test(world.zone) ? world.zone : whereAt(S.pos.x, S.pos.z); if ($('zone').textContent !== z) $('zone').textContent = z; } $('hAgl').textContent = S.agl.toFixed(1); explore.tickHud(); $('batt').textContent = Math.round(S.battery) + '%';
  $('battFill').style.width = S.battery + '%'; $('battFill').style.background = S.battery < 20 ? '#ff5a4d' : S.battery < 35 ? '#ffb020' : '#49d17d';
  $('fTime').textContent = fmtT(S.flightT); for (const m of 'CNS') $('m' + m).classList.toggle('on', S.mode === m);
  $('gimbalMark').style.top = ((20 - S.gimbal) / 110 * 100) + '%'; $('gimbalVal').textContent = Math.round(S.gimbal) + '°';
  { const kbd = kbFlies(), e = $('hints'), on = kbd && SET.hints && !game.menu; e.style.display = on ? '' : 'none'; $('sticks').style.display = kbd ? 'none' : ''; const L = SET.keys + (locked() ? 1 : 0); if (on && e.dataset.l !== L) { e.dataset.l = L; const row = gameKeys() ? [['W S', 'Forward, back'], locked() ? ['A D', 'Slide'] : ['A D', 'Turn'], ...(locked() ? [['Mouse', 'Look, click for photo']] : [['Q E', 'Slide'], ['Click view', 'Mouse look']]), ['Space', 'Up'], ['C', 'Down'], ['Shift', 'Fast'], ['F', 'Take off, land'], ['V', 'View'], ['K', 'Hide keys']] : [['W S', 'Up, down'], ['A D', 'Turn'], ['Arrows', 'Fly'], ['Q E', 'Camera'], ['T L', 'Take off, land'], ['K', 'Hide keys']]; e.innerHTML = row.map(([k, t]) => `<span><kbd>${k}</kbd>${t}</span>`).join(''); } }
  const s = S.sticks; stickDraw('lDot', s.lh, s.lv); stickDraw('rDot', s.rh, s.rv);
  $('bTakeoff').textContent = ['off', 'armed'].includes(S.state) ? 'Take off' : 'Land';
  $('bTakeoff').disabled = S.state === 'crashed';
  $('bPhoto').classList.toggle('rec', S.rec); $('bPhoto').textContent = S.cap === 'photo' ? 'Photo' : S.rec ? 'Stop ' + fmtT(S.recT) : 'Record'; $('bRec').textContent = S.cap === 'photo' ? 'Video mode' : 'Photo mode';
  const w = []; if (S.pos.y > 485) w.push(`Near the ${MAX_ALT} m limit`);
  const near = S.state === 'fly' && [[1,0],[-1,0],[0,1],[0,-1],[.7,.7],[-.7,.7],[.7,-.7],[-.7,-.7]].some(([a, b]) => hitAt(S.pos.x + a * 4, S.pos.y, S.pos.z + b * 4));
  if (S.state === 'fly' && S.pos.y < 30 && S.pos.y < 12 && world.peopleNear(S.pos.x, S.pos.z, 6)) w.push('People below');
  if (S.avoid) w.push('Obstacle sensing stopped the drone'); else if (near) w.push(S.mode === 'S' ? 'Obstacle close. Sensing is off in Sport' : 'Obstacle close'); if (WIND[S.wind].w > 5) w.push('Strong wind'); $('warn').textContent = w.join(' · '); $('warn').style.display = w.length ? '' : 'none';
  const dot = $('rcDot'); const live = rc.live; dot.className = 'dot ' + (live ? 'ok' : rc.state === 'wait' ? 'wait' : '');
  $('rcText').textContent = live ? 'Controller connected' : rc.state === 'wait' ? 'Waiting for sticks…' : 'Controller not connected';
  $('bConnect').textContent = rc.state === 'off' ? 'Connect controller' : 'Disconnect';
  $('rcMsg').textContent = rc.message; $('rcMsg').classList.toggle('bad', rc.state !== 'on');
  $('rcInfo').textContent = rc.frames ? `${rc.frames} packets · camera dial reading ${rc.dial().toFixed(2)}` : ''; $('rcRaw').textContent = rc.raw();
  $('rcSetup').style.display = rc.live ? '' : 'none';
  drawRadar();
}

/* ───────────── wiring ───────────── */
const on = (id, fn) => $(id).addEventListener('click', e => { sound.start(); fn(e); e.currentTarget.blur(); });
on('bTakeoff', () => ['off', 'armed'].includes(S.state) ? takeoff() : land());
world.windAmt = 0;
on('bRth', rth); on('bPause', pause); on('bPhoto', shutter); on('bRec', toggleCap); on('rcDial', () => wiz.open('dial'));
on('rcCopy', async () => { try { await navigator.clipboard.writeText(rc.diag()); say('Controller data copied. Paste it into the chat.', 3, 'good'); } catch { $('rcRaw').textContent = rc.diag(); say('Could not copy. The data is shown in this panel instead.', 3); } });
canvas.addEventListener('wheel', e => { e.preventDefault(); S.recenter = false; S.gimbal = clamp(S.gimbal - Math.sign(e.deltaY) * 3, -90, 20); }, { passive: false }); on('bView', cycleView); on('bReset', () => game.retry());
for (const m of 'CNS') on('m' + m, () => setMode(m));
on('bConnect', async () => {
  if (rc.state !== 'off') { await rc.disconnect(); return; }
  const ok = await rc.connect();
  if (ok) { const firstTime = (() => { try { return !localStorage.getItem('rcmap'); } catch { return true; } })(); $('rcPanel').classList.add('open'); waitThenWizard(firstTime ? 'all' : rc.map.dialLearned ? null : 'upgrade'); }
  else $('rcPanel').classList.add('open');
});
function waitThenWizard(what) { if (!what) return; let t = 0; const iv = setInterval(() => { t += 200; if (rc.live) { clearInterval(iv); wiz.open(what); } else if (t > 15000 || rc.state === 'off') clearInterval(iv); }, 200); }
let wasLive = false; setInterval(() => { const l = rc.live; if (l && !wasLive) { setTimeout(closeRc, 900); gHome('r'); gFull('r'); } wasLive = l; }, 200);
on('mRc', () => $('rcPanel').classList.toggle('open')); on('mHelp', () => $('help').classList.add('show'));
const gHome = mountGuide($('guideHome'), false), gFull = mountGuide($('guideFull'), true); on('gMore', () => { gFull($('guideHome').querySelector('.on').dataset.t); $('help').classList.add('show'); });
on('setOpen', () => $('settings').classList.add('show')); on('setClose', () => $('settings').classList.remove('show')); on('mSet', () => $('settings').classList.add('show'));
const keepSet = () => { try { localStorage.setItem('mft-settings', JSON.stringify(SET)); } catch {} };
for (const k of ['wind', 'motor', 'city', 'mouse']) { const e = $('s-' + k), o = $('o-' + k), u = () => { o.textContent = SET[k] ? SET[k] + '%' : 'Off'; }; e.value = SET[k]; u(); e.addEventListener('input', () => { SET[k] = +e.value; u(); keepSet(); sound.start(); }); }
$('s-feel').value = SET.feel; $('s-feel').addEventListener('change', e => { SET.feel = e.target.value; keepSet(); e.target.blur(); }); $('s-keys').value = SET.keys; $('s-keys').addEventListener('change', e => { SET.keys = e.target.value; keepSet(); lessons.draw(); e.target.blur(); });
for (const k of ['labels', 'blur']) { $('s-' + k).checked = SET[k]; $('s-' + k).addEventListener('change', e => { SET[k] = e.target.checked; keepSet(); e.target.blur(); }); }
on('rcOpen', () => $('rcPanel').classList.toggle('open'));
// The controller panel closes with its button, Esc, a click anywhere else, or by itself once the sticks are live.
const closeRc = () => $('rcPanel').classList.remove('open');
on('rcClose', closeRc);
addEventListener('pointerdown', e => { if (!e.target.closest('#rcPanel,#rcOpen,#mRc,#wizard')) closeRc(); }, true);
addEventListener('keydown', e => { if (e.code === 'Escape' && $('rcPanel').classList.contains('open')) { closeRc(); e.stopImmediatePropagation(); } }, true); on('rcSetup', () => wiz.open());
on('rcForget', () => { rc.resetMap(); say('Controller settings cleared.', 2); });
on('wizNext', () => wiz.capture()); on('wizSkip', () => wiz.skip()); on('wizClose', () => { rc.save(); wiz.close(); });
on('helpOpen', () => $('help').classList.add('show')); on('helpClose', () => $('help').classList.remove('show'));
$('s-sound').addEventListener('change', e => { sound.on = e.target.checked; sound.start(); e.target.blur(); });
$('windSel').addEventListener('change', e => { S.wind = e.target.value; world.windAmt = WIND[S.wind].w / 3; e.target.blur(); });
function setTime(k) { world.setTime(k); $('timeSel').value = k; renderer.toneMappingExposure = k === 'night' ? 1.25 : k === 'sunset' ? 1.05 : .95; }
function setWind(k) { S.wind = k; $('windSel').value = k; world.windAmt = WIND[k].w / 3; }
$('timeSel').addEventListener('change', e => { setTime(e.target.value); e.target.blur(); });
$('seaSel').addEventListener('change', e => { world.setSeason(e.target.value); e.target.blur(); });
$('gfxSel').addEventListener('change', e => { graphics = e.target.value; dpr = graphics === 'high' ? Math.min(devicePixelRatio, 1.5) : Math.min(devicePixelRatio, 1); renderer.setPixelRatio(dpr); sun.castShadow = graphics === 'high'; world.setQuality(graphics === 'high'); resize(); e.target.blur(); });
for (const t of ['lessons', 'explore']) on('tab' + t, () => { for (const k of ['lessons', 'explore']) { $('tab' + k).classList.toggle('on', k === t); $(k + 'Body').style.display = k === t ? '' : 'none'; } if (t === 'explore') explore.draw(); });
if (!rc.supported) { rc.message = 'This browser cannot reach USB ports. Open this file in Chrome or Edge.'; $('rcPanel').classList.add('open'); }

function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; renderer.setSize(w, h, false); }
addEventListener('resize', resize); resize();
const game = makeGame({ S, world, scene, cam, say, sound, reset, setView, closeRc, setTime, setWind, drone });
viewLabel(); lessons.draw(); explore.draw(); $('exploreBody').style.display = 'none';

let last = performance.now(), hudT = 0, simT = 0; const perf = { t: 0, n: 0, last: performance.now() };
function frame(now) {
  const dt = Math.min((now - last) / 1000, .2); last = now; simT += dt;
  if (S.msgT > 0 && (S.msgT -= dt) <= 0) $('toast').classList.remove('show');
  wiz.update((now - (frame.w || now)) / 1000); frame.w = now;
  for (let n = Math.max(1, Math.ceil(dt / .017)), i = 0; i < n; i++) if (S.state !== 'crashed') step(Math.max(dt / n, .0005));
  render(dt, simT); sound.update();
  // Resolution follows the frame rate: smooth flying matters more than sharpness.
  if (!window.__noAuto && !document.hidden) { perf.t += Math.min((now - perf.last) / 1000, .25); perf.n++; if (perf.t > 2) { const f = perf.n / perf.t, top = graphics === 'high' ? Math.min(devicePixelRatio, 1.5) : Math.min(devicePixelRatio, 1); let q = dpr; if (f < 42) q = Math.max(.6, dpr * .85); else if (f > 57 && dpr < top) q = Math.min(top, dpr * 1.08); if (f < 26 && dpr <= .61 && graphics === 'high') { $('gfxSel').value = 'low'; $('gfxSel').dispatchEvent(new Event('change')); q = .75; } if (q !== dpr) { dpr = q; renderer.setPixelRatio(dpr); resize(); } perf.t = perf.n = 0; } } perf.last = now;
  if ((hudT -= dt) <= 0) { hudT = .08; hud(); }
  requestAnimationFrame(frame);
}
setTime('sunset'); $('loading').remove(); requestAnimationFrame(frame);

// Exposed for automated checks.
window.__sim = { SET, labels, game, render, renderer, cam, setTime, world, explore, surfaceAt, hitAt, terrain, S, rc, lessons, wiz, kb, keys, takeoff, land, rth, reset, step, colliders, setMode, buildDuml, crc8, crc16, MODES };
