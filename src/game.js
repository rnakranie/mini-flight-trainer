// Career mode: missions, stars, XP, waypoints. Everything it needs from the simulator comes in through `x`.
import * as THREE from 'three';
const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const LEVELS = [['Park Rookie', 0], ['Park Pro', 3], ['City Courier', 7], ["Billionaires' Row", 12]];
const RANKS = [[0, 'Rookie'], [400, 'Park Pilot'], [1100, 'City Pilot'], [2200, 'Commercial Pilot'], [3400, 'Skyline Ace']];

export function missions(W) {
  const T = W.T, top = (b, u = 0) => ({ x: b.x, z: b.z, y: b.h + u });
  const up = W.bestRoof(640, 250, 14, 38), res = [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = Math.PI * (.5 - i / 4); return [170 + Math.cos(a) * 195, 7 + (i % 2) * 5, -1865 + Math.sin(a) * 265]; });
  const spiral = [0, 1, 2, 3, 4, 5].map(i => { const a = i * 1.15 + 2.6; return [176 + Math.cos(a) * 30, 330 + i * 19, 757 + Math.sin(a) * 30]; });
  return [
    { id: 'first', lvl: 0, name: 'First Flight', at: 'Sheep Meadow', blurb: 'Lift off, fly the four rings, then come back and land on the H.', start: [0, 0, 0], time: 'day', par: [50, 85], steps: [{ t: 'rings', say: 'Fly through the rings', pts: [[0, 6, -30], [32, 9, -50], [46, 9, 0], [0, 8, 40]] }, { t: 'land', say: 'Land back on the H', x: 0, z: 0, r: 4 }] },
    { id: 'mall', lvl: 0, name: 'Tunnel of Elms', at: 'The Mall', blurb: 'Fly low under the American elms, then hop up onto Bethesda Terrace.', start: [224, 118, 0], time: 'sunset', par: [95, 150], steps: [{ t: 'rings', say: 'Stay under the trees', pts: [[222, 3.6, 70], [218, 3.6, -20], [213, 3.6, -120], [208, 3.6, -220], [204, 4, -300], [192, 12, -345]] }, { t: 'land', say: 'Land on Bethesda Terrace', x: 166, z: -378, r: 14, roof: 1 }] },
    { id: 'post', lvl: 0, name: 'Postcard Shots', at: 'Bethesda Fountain', blurb: 'Three photos for a travel magazine. Frame each landmark in the centre circle and press the shutter.', start: [166, -441, .9], time: 'sunset', par: [70, 120], steps: [{ t: 'photo', say: 'Photograph Bow Bridge', p: [24, 3.5, -517], d: 100 }, { t: 'photo', say: 'Photograph the Angel of the Waters', p: [166, 5, -417], d: 60 }, { t: 'photo', say: 'Photograph Belvedere Castle', p: [28, 20, -980], d: 300 }] },
    { id: 'dog', lvl: 1, name: 'Lost in the Ramble', at: 'The Ramble', blurb: 'Biscuit slipped his leash. Follow the collar signal, hover over him, then send a photo to his owner.', start: [150, -988, 0], time: 'day', par: [55, 100], steps: [{ t: 'find', say: 'Follow the collar signal' }, { t: 'photo', say: 'Photograph Biscuit from above', dog: 1, d: 30 }] },
    { id: 'boat', lvl: 1, name: 'Row, Row, Row', at: 'The Lake', blurb: 'Film a proposal on the lake. Keep the rowboat within 25 m for 25 seconds without buzzing it.', start: [166, -441, .9], time: 'sunset', par: [65, 110], steps: [{ t: 'follow', say: 'Stay within 25 m of the rowboat', what: 'boat', d: 25, secs: 25 }, { t: 'photo', say: 'Get the ring shot', what: 'boat', d: 40 }] },
    { id: 'res', lvl: 1, name: 'Reservoir Grand Prix', at: 'The Reservoir', blurb: 'One fast lap over the water. Sport mode has no obstacle sensing, so watch the shoreline.', start: [186, -1462, 0], time: 'day', par: [125, 200], steps: [{ t: 'rings', say: 'Fly the lap', pts: res, r: 5 }] },
    { id: 'coffee', lvl: 2, name: 'Hot Delivery', at: 'Wollman Rink', blurb: 'Pick up a coffee at the rink and set it down on a rooftop across Fifth Avenue before it gets cold.', start: [225, 320, 0], time: 'day', par: [80, 130], steps: [{ t: 'hover', say: 'Hover low to pick up the coffee', x: 255, z: 356, secs: 2.5, load: 1 }, { t: 'land', say: 'Deliver to the rooftop', x: up.x, z: up.z, r: 9, roof: 1 }] },
    { id: 'cab', lvl: 2, name: 'Follow That Cab', at: 'Fifth Avenue', blurb: 'A passenger left a violin in a taxi heading downtown. Keep the cab within 45 m for 40 seconds.', start: [519, -300, Math.PI], time: 'sunset', par: [55, 80], steps: [{ t: 'follow', say: 'Stay within 45 m of the cab', what: 'taxi', d: 45, secs: 40 }] },
    { id: 'night', lvl: 2, name: 'Midtown After Dark', at: 'Sixth Avenue', blurb: 'Thread the avenues at night and return to the ballfields.', start: [-60, 420, 0], time: 'night', par: [135, 210], steps: [{ t: 'rings', say: 'Follow the avenue', pts: [[236, 55, 590], [236, 26, 690], [236, 22, 860], [236, 22, 1040], [236, 22, 1210], [100, 22, 1210], [-36, 22, 1210], [-36, 22, 1000], [-36, 24, 800], [-36, 40, 640]], r: 4 }, { t: 'land', say: 'Land at the ballfields', x: -60, z: 420, r: 6 }] },
    { id: 'pent', lvl: 3, name: 'Penthouse Service', at: '220 Central Park South', blurb: 'Carry a birthday cake 290 m up to the roof. There is a breeze up there.', start: [-60, 420, 0], time: 'sunset', wind: 'light', par: [125, 190], steps: [{ t: 'hover', say: 'Pick up the cake', x: -71, z: 384, secs: 2.5, load: 1 }, { t: 'land', say: 'Deliver to the roof', x: T['220'].x, z: T['220'].z, r: 10, roof: 1 }] },
    { id: 'skinny', lvl: 3, name: 'The Skinny One', at: '111 West 57th', blurb: 'Spiral up the thinnest skyscraper in the world, then land on its tiny roof.', start: [T['57'].x, T['57'].z, -1.5, 1], time: 'day', wind: 'light', par: [85, 140], steps: [{ t: 'rings', say: 'Spiral up the tower', pts: spiral }, { t: 'land', say: 'Land on the summit', x: T.stein.x, z: T.stein.z, r: 9, roof: 1 }] },
    { id: 'top', lvl: 3, name: 'Top of the Park', at: 'Central Park Tower', blurb: 'From 432 Park to the highest roof on the Row. Land, then shoot the whole park from the top.', start: [T['432'].x, T['432'].z, 1.5, 1], time: 'sunset', wind: 'light', par: [140, 210], steps: [{ t: 'rings', say: 'Cross the Row', pts: [[600, 445, 780], [380, 460, 740], [120, 478, 720]], r: 5 }, { t: 'land', say: 'Land 472 m up', x: T.cpt.x, z: T.cpt.z, r: 14, roof: 1 }, { t: 'photo', say: 'Photograph Central Park', p: [117, 0, -1300], d: 4000 }] },
  ];
}

export function makeGame(x) {
  const { S, world: W, scene, cam, say, sound, reset, setView } = x, M = missions(W);
  let save = { xp: 0, stars: {}, best: {} }; try { save = { ...save, ...JSON.parse(localStorage.getItem('mft-career')) }; } catch {}
  const store = () => { try { localStorage.setItem('mft-career', JSON.stringify(save)); } catch {} };
  const total = () => Object.values(save.stars).reduce((a, b) => a + b, 0), rank = () => RANKS.filter(r => save.xp >= r[0]).pop()[1];

  /* markers in the world */
  const amber = 0xffb52e, ring = new THREE.Group(), nextR = new THREE.Group(), glow = () => new THREE.Sprite(new THREE.SpriteMaterial({ map: W.dot, color: amber, transparent: true, opacity: .28, depthWrite: false, blending: THREE.AdditiveBlending }));
  const tor = (o, op) => { o.add(new THREE.Mesh(new THREE.TorusGeometry(1, .045, 10, 56), new THREE.MeshBasicMaterial({ color: amber, transparent: true, opacity: op, fog: false }))); scene.add(o); o.visible = false; };
  tor(ring, 1); tor(nextR, .35); { const g = glow(); g.scale.setScalar(3.4); ring.add(g); }
  const pad = new THREE.Group(), pm = new THREE.MeshBasicMaterial({ color: amber, transparent: true, opacity: .5, depthWrite: false, side: THREE.DoubleSide }); const pr = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 48).rotateX(-Math.PI / 2), pm); pad.add(pr);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 32, 1, true).translate(0, .5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float y;void main(){y=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float y;void main(){gl_FragColor=vec4(1.,.6,.12,pow(1.-y,2.)*.5);}' })); pad.add(beam); pad.visible = false; scene.add(pad);
  const parcel = new THREE.Mesh(new THREE.BoxGeometry(.16, .12, .16), new THREE.MeshLambertMaterial({ color: 0xb98a55 })); parcel.position.y = -.12; parcel.visible = false; x.drone.add(parcel);
  const dog = new THREE.Group(); { const m = new THREE.MeshLambertMaterial({ color: 0xd9a04e }), b = (w, h, d, a, c, e) => { const k = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); k.position.set(a, c, e); k.castShadow = true; dog.add(k); return k; }; b(.34, .34, .85, 0, .55, 0); b(.26, .28, .3, 0, .88, -.5); b(.14, .12, .2, 0, .82, -.7); dog.tail = b(.08, .08, .4, 0, .75, .55); for (const [a, e] of [[.12, .32], [-.12, .32], [.12, -.32], [-.12, -.32]]) b(.09, .42, .09, a, .2, e); dog.scale.setScalar(1.25); dog.visible = false; scene.add(dog); }

  const G = { M, on: null, step: 0, k: 0, time: 0, hold: 0, menu: true, sel: 0, dog, target: null, get save() { return save; } };
  const cur = () => G.on?.steps[G.step];
  function follow(what) { if (what === 'boat') return new THREE.Vector3(W.boats[0].x, .4, W.boats[0].z); const k = W.taxi; return new THREE.Vector3(k.x, 1, k.z); }
  G.start = m => {
    G.on = m; G.step = 0; G.time = 0; G.k = 0; G.hold = 0; G.menu = false; G.done = false; const [sx, sz, yaw, roof] = m.start;
    S.home = { x: sx, z: sz, y: roof ? 999 : 60 }; S.homeYaw = yaw; reset(); S.pos.y = W.surface(sx, roof ? 999 : 60, sz); x.setTime(m.time); x.setWind(m.wind || 'calm'); parcel.visible = false; dog.visible = false;
    if (m.id === 'dog') { const [a, b] = [[60, -652], [92, -790], [180, -880], [122, -722], [30, -880]][(Math.random() * 5) | 0]; dog.position.set(a, W.ground(a, b), b); dog.rotation.y = Math.random() * 6; dog.visible = true; }
    W.taxi.lock = m.id === 'cab'; if (m.id === 'cab') { Object.assign(W.taxi, { x: 544, z: -270, ry: Math.PI }); G.cab = 0; }
    show(null); $('objective').style.display = ''; $('lessons').style.display = 'none'; document.activeElement?.blur?.(); enter(); say(m.blurb, 6); setView('fpv');
  };
  G.free = () => { G.on = null; G.menu = false; S.home = { x: 0, z: 0 }; S.homeYaw = 0; reset(); hide(); W.taxi.lock = false; show(null); $('objective').style.display = 'none'; $('lessons').style.display = ''; };
  G.openMenu = (id = 'menu') => { G.menu = true; hide(); G.on = null; W.taxi.lock = false; $('objective').style.display = 'none'; reset(); draw(); show(id); };
  function hide() { ring.visible = nextR.visible = pad.visible = false; dog.visible = false; parcel.visible = false; G.target = null; $('way').style.display = 'none'; }
  function show(id) { x.closeRc(); for (const k of ['menu', 'result', 'crash']) $(k).classList.toggle('show', k === id); document.body.classList.toggle('inmenu', id === 'menu'); }
  function enter() {
    const s = cur(); G.k = 0; G.hold = 0; ring.visible = nextR.visible = pad.visible = false; if (!s) return finish();
    if (s.t === 'rings') place(s);
    if (s.t === 'land' || s.t === 'hover') { const y = W.surface(s.x, s.roof ? 999 : 60, s.z); s.y = y; pad.position.set(s.x, y + .12, s.z); pad.scale.set(s.r || 3, 1, s.r || 3); beam.scale.y = 40; pad.visible = true; }
    text();
  }
  function place(s) { const p = s.pts, a = G.k ? p[G.k - 1] : [S.pos.x, S.pos.y, S.pos.z], b = p[G.k], n = p[G.k + 1], r = s.r || 2.6; ring.position.set(...b); ring.lookAt(a[0], b[1], a[2]); ring.scale.setScalar(r); ring.visible = true; nextR.visible = !!n; if (n) { nextR.position.set(...n); nextR.lookAt(b[0], n[1], b[2]); nextR.scale.setScalar(r); } }
  function next() { sound.ok(); G.step++; enter(); }
  function text() { const s = cur(); if (!s) return; $('oTitle').textContent = G.on.name; $('oText').textContent = s.say; $('oStep').textContent = `Step ${G.step + 1} of ${G.on.steps.length}`; }
  function finish() {
    const m = G.on, n = G.time <= m.par[0] ? 3 : G.time <= m.par[1] ? 2 : 1, was = save.stars[m.id] || 0, r0 = rank(), lv0 = LEVELS.filter(l => total() >= l[1]).length, xp = was ? Math.max(0, n - was) * 60 + 20 : 100 + m.lvl * 50 + n * 60;
    save.xp += xp; save.stars[m.id] = Math.max(was, n); save.best[m.id] = Math.min(save.best[m.id] || 1e9, G.time); store(); G.done = true; const lv1 = LEVELS.filter(l => total() >= l[1]).length;
    $('rName').textContent = m.name; $('rStars').innerHTML = [1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}" style="animation-delay:${i * .18}s">★</i>`).join(''); $('rTime').textContent = fmt(G.time); $('rXp').textContent = '+' + xp + ' XP';
    $('rNote').textContent = lv1 > lv0 ? `New level unlocked: ${LEVELS[lv1 - 1][0]}` : rank() !== r0 ? `New rank: ${rank()}` : n < 3 ? `Three stars: under ${fmt(m.par[0])}` : 'Perfect run.';
    hide(); sound.win(); show('result'); W.taxi.lock = false;
  }
  const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; G.fmt = fmt;
  G.nextMission = () => { const i = M.indexOf(G.on), m = M[i + 1]; if (m && total() >= LEVELS[m.lvl][1]) G.start(m); else G.openMenu(); };
  G.retry = () => G.on ? G.start(G.on) : (reset(), show(null));
  const v = new THREE.Vector3(), d = new THREE.Vector3();
  const aim = p => { cam.getWorldDirection(d); return d.angleTo(v.copy(p).sub(cam.position)) * 57.3; };
  G.photo = () => {
    const s = cur(); if (!s || s.t !== 'photo' || G.done) return; const p = s.what ? follow(s.what) : s.dog ? dog.position.clone() : new THREE.Vector3(...s.p), dist = p.distanceTo(S.pos), a = aim(p);
    if (S.view !== 'fpv') return say('Switch to the camera view for this shot (V).', 3, 'warn'); if (dist > s.d) return say(`Too far. Get within ${s.d} m.`, 3, 'warn'); if (a > (dist > 1000 ? 22 : 13)) return say('Put the subject inside the centre circle.', 3, 'warn'); say('Great shot.', 2, 'good'); next();
  };
  G.landed = () => { const s = cur(); if (!s || s.t !== 'land' || G.done) return; if (Math.hypot(S.pos.x - s.x, S.pos.z - s.z) <= s.r && (!s.roof || Math.abs(S.pos.y - s.y) < 1.5)) { parcel.visible = false; next(); } else say('Safe landing, but outside the marker.', 3); };
  G.tick = dt => {
    dog.tail.rotation.y = Math.sin(performance.now() / 70) * .6; if (!G.on || G.done || S.state === 'crashed') return; const s = cur(); if (!s) return;
    if (S.state !== 'off') G.time += dt; let p = null, extra = '';
    if (W.taxi.lock) { const k = W.taxi; if (S.state === 'fly') G.cab = 1; if (G.cab) { if (k.z < 610) k.z += 9 * dt; else { k.z = Math.min(k.z + 9 * dt, 641); if (k.z > 640) { k.ry = Math.PI / 2; k.x -= 9 * dt; if (k.x < -290) k.x = 540; } } } }
    if (s.t === 'rings') { const q = s.pts[G.k]; p = v.set(...q).clone(); extra = `Ring ${G.k + 1} of ${s.pts.length}`; ring.children[0].rotation.z += dt; if (p.distanceTo(S.pos) < (s.r || 2.6) + .9) { sound.ok(); if (++G.k >= s.pts.length) return next(); place(s); } }
    if (s.t === 'land') p = new THREE.Vector3(s.x, s.y + 1, s.z);
    if (s.t === 'hover') { p = new THREE.Vector3(s.x, s.y + 1.5, s.z); const ok = Math.hypot(S.pos.x - s.x, S.pos.z - s.z) < 3 && S.agl < 3.5; G.hold = ok ? G.hold + dt : 0; extra = ok ? `Loading ${Math.min(100, G.hold / s.secs * 100) | 0}%` : 'Under 3.5 m, inside the ring'; if (G.hold >= s.secs) { parcel.visible = true; return next(); } }
    if (s.t === 'photo') { p = s.what ? follow(s.what) : s.dog ? dog.position.clone() : new THREE.Vector3(...s.p); const a = aim(p), dd = p.distanceTo(S.pos); extra = dd > s.d ? `Get within ${s.d} m` : a > (dd > 1000 ? 22 : 13) ? 'Centre it in the circle' : 'Framed. Take the photo!'; $('reticle').classList.toggle('ok', extra[0] === 'F'); } else $('reticle').classList.remove('ok');
    if (s.t === 'follow') { p = follow(s.what); const h = p.distanceTo(S.pos); if (h < s.d) G.hold += dt; extra = h < s.d ? `Filming ${Math.min(100, G.hold / s.secs * 100) | 0}%` : `Too far. Close in to ${s.d} m`; if (G.hold >= s.secs) return next(); }
    if (s.t === 'find') { const h = Math.hypot(S.pos.x - dog.position.x, S.pos.z - dog.position.z), sig = clamp(1 - h / 330, 0, 1); extra = `Collar signal ${'▮'.repeat(Math.ceil(sig * 10))}${'▯'.repeat(10 - Math.ceil(sig * 10))}`; G.ping = (G.ping || 0) - dt; if (G.ping < 0) { G.ping = .15 + (1 - sig) * 1.6; sound.blip(500 + sig * 900, .05, 'sine'); } if (h < 9 && S.agl < 45) { say('Found him! Good boy, Biscuit.', 3, 'good'); return next(); } }
    G.target = p; $('oProg').textContent = extra; $('oTime').textContent = fmt(G.time); const g3 = G.time <= G.on.par[0], g2 = G.time <= G.on.par[1]; $('oPar').textContent = g3 ? `★★★ until ${fmt(G.on.par[0])}` : g2 ? `★★ until ${fmt(G.on.par[1])}` : '★ finish the job';
    pr.material.opacity = .45 + .25 * Math.sin(performance.now() / 180);
  };
  // Floating waypoint: sits on the target, or slides along the screen edge when it is behind you.
  G.marker = () => {
    const e = $('way'), t = G.target; if (!t || G.menu || G.done || S.state === 'crashed') { e.style.display = 'none'; return; }
    v.copy(t).project(cam); const beh = v.copy(t).sub(cam.position).dot(cam.getWorldDirection(d)) < 0; v.copy(t).project(cam); let a = v.x, b = v.y; if (beh) { a = -a; b = -Math.abs(b) - 1; } const k = Math.max(Math.abs(a) / .86, Math.abs(b) / .68); const off = k > 1 || beh; if (off) { a /= k; b /= k; }
    e.style.display = ''; e.style.left = (a + 1) * 50 + '%'; e.style.top = (1 - b) * 50 + '%'; e.classList.toggle('off', off); $('wayArrow').style.transform = off ? `rotate(${Math.atan2(a, b)}rad)` : 'rotate(180deg)'; const m = t.distanceTo(S.pos); $('wayD').textContent = m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(1) + ' km';
  };
  function draw() {
    const s = total(); $('mRank').textContent = rank(); $('mXp').textContent = `${save.xp} XP`; $('mStars').textContent = `${s} of ${M.length * 3} ★`; const nx = RANKS.find(r => r[0] > save.xp), pv = RANKS.filter(r => save.xp >= r[0]).pop(); $('mBar').style.width = nx ? (save.xp - pv[0]) / (nx[0] - pv[0]) * 100 + '%' : '100%';
    $('mList').innerHTML = LEVELS.map(([n, need], l) => { const open = s >= need; return `<section class="${open ? '' : 'locked'}"><h3><span>Level ${l + 1}</span>${n}${open ? '' : `<em>${need - s} more ★ to unlock</em>`}</h3><div class="row">${M.map((m, i) => m.lvl !== l ? '' : `<button class="mission ${G.sel === i ? 'sel' : ''} t-${m.time}" data-i="${i}" ${open ? '' : 'disabled'}><small>${m.at}</small><b>${m.name}</b><span class="st">${[1, 2, 3].map(k => `<i class="${(save.stars[m.id] || 0) >= k ? 'on' : ''}">★</i>`).join('')}<u>${save.best[m.id] ? fmt(save.best[m.id]) : ''}</u></span></button>`).join('')}</div></section>`; }).join('');
    $('mList').querySelectorAll('.mission').forEach(b => { b.onclick = () => { sound.start(); G.start(M[+b.dataset.i]); }; b.onmouseenter = b.onfocus = () => pick(+b.dataset.i); }); pick(G.sel);
  }
  function pick(i) { G.sel = i; $('mBlurb').textContent = M[i].blurb; $('mList').querySelectorAll('.mission').forEach(b => b.classList.toggle('sel', +b.dataset.i === i)); }
  // Menus work from the controller: right stick picks, both sticks down-and-in starts, as if starting the motors.
  let nav = 0, cs = 0; G.sticks = (st, dt) => {
    const open = id => $(id).classList.contains('show'); if (!open('menu') && !open('result') && !open('crash')) { cs = 0; return; }
    const csc = st.lv < -.8 && st.rv < -.8 && Math.abs(st.lh) > .6 && Math.abs(st.rh) > .6; cs = csc ? cs + dt : 0; if (cs > .5) { cs = -2; if (open('menu')) { if (total() >= LEVELS[M[G.sel].lvl][1]) G.start(M[G.sel]); } else if (open('result')) G.nextMission(); else G.retry(); return; }
    nav -= dt; if (open('menu') && !csc && nav <= 0 && st.lv > -.5) { const mv = Math.abs(st.rh) > .6 ? Math.sign(st.rh) : Math.abs(st.rv) > .6 ? -3 * Math.sign(st.rv) : 0; if (mv) { nav = .28; const i = G.sel + mv; if (i >= 0 && i < M.length && total() >= LEVELS[M[i].lvl][1]) { pick(i); sound.blip(900, .04, 'sine'); $('mList').querySelector(`[data-i="${i}"]`)?.scrollIntoView({ block: 'nearest' }); } } }
  };
  // Keyboard in menus: arrows or W A S D pick, Enter starts.
  G.key = (c, e) => {
    const open = id => $(id).classList.contains('show'), go = c === 'Enter' || c === 'NumpadEnter'; if (e.target.tagName === 'BUTTON' && go && !e.target.classList.contains('mission')) return false;
    if (open('result')) { if (go) { G.nextMission(); return true; } if (c === 'Escape' || c === 'KeyM') { G.openMenu(); return true; } if (c === 'Backspace') { G.retry(); return true; } return false; }
    if (open('crash')) { if (go || c === 'Space') { G.retry(); return true; } return false; }
    if (!G.menu) return false; const d = { ArrowRight: 1, KeyD: 1, ArrowLeft: -1, KeyA: -1, ArrowDown: 3, KeyS: 3, ArrowUp: -3, KeyW: -3 }[c]; if (go) { if (total() >= LEVELS[M[G.sel].lvl][1]) { sound.start(); G.start(M[G.sel]); } return true; }
    if (d) { const i = G.sel + d; if (i >= 0 && i < M.length && total() >= LEVELS[M[i].lvl][1]) { document.activeElement?.blur?.(); pick(i); $('mList').querySelector(`[data-i="${i}"]`)?.scrollIntoView({ block: 'nearest' }); } return true; } return false;
  };
  $('rNext').onclick = G.nextMission; $('rRetry').onclick = G.retry; $('rMenu').onclick = () => G.openMenu(); $('crashReset').onclick = G.retry; $('crashMenu').onclick = () => G.openMenu(); $('bMenu').onclick = () => G.openMenu(); $('mFree').onclick = () => { sound.start(); G.free(); };
  draw(); return G;
}
