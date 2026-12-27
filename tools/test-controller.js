// End-to-end check with a simulated RC: connect from the menu, start a mission with the sticks, fly, save media.
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), c = await b.newContext({ acceptDownloads: true, viewport: { width: 640, height: 360 } }), p = await c.newPage(), E = [], R = {};
  p.on('pageerror', e => E.push(e.message)); const dl = []; p.on('download', d => dl.push(d.suggestedFilename()));
  await p.addInitScript(() => {
    window.__noAuto = 1; try { localStorage.setItem('rcmap', JSON.stringify({ axes: { rh: { o: 13, s: 1 }, rv: { o: 16, s: 1 }, lv: { o: 19, s: 1 }, lh: { o: 22, s: 1 }, dial: { o: 25, s: 1 } }, dial: { key: '6:1', o: 25, w: 2, n: 1024, e: 1684 }, dialLearned: true, modes: { byte: 11, mask: 7, C: 1, N: 2, S: 4 }, buttons: { shutter: { byte: 11, mask: 64, value: 64 } } })); } catch {}
    window.F = { lv: 1024, lh: 1024, rv: 1024, rh: 1024, dial: 1024, b: 2 }; let ctl; if (!navigator.serial) Object.defineProperty(navigator, 'serial', { value: {} });
    const port = { open: async () => {}, close: async () => {}, readable: new ReadableStream({ start(x) { ctl = x; } }), writable: new WritableStream({ write(ch) { if (ch[10] !== 1) return; const l = new Array(25).fill(0), put = (o, v) => { l[o - 11] = v & 255; l[o - 10] = v >> 8; }; put(13, F.rh); put(16, F.rv); put(19, F.lv); put(22, F.lh); put(25, F.dial); l[0] = F.b; ctl.enqueue(__sim.buildDuml(6, 10, 128, 6, 1, l)); } }) };
    navigator.serial.requestPort = async () => port;
  });
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForFunction(() => window.__sim); await p.selectOption('#gfxSel', 'low', { force: true });
  const set = o => p.evaluate(o => Object.assign(F, o), o), until = (f, t = 90000) => p.waitForFunction(f, null, { timeout: t }), mid = { lv: 1024, lh: 1024, rv: 1024, rh: 1024 }, csc = { lv: 364, rv: 364, lh: 1684, rh: 364 };
  const isOpen = () => p.evaluate(() => document.getElementById('rcPanel').classList.contains('open')), closes = async f => { await p.evaluate(() => document.getElementById('rcPanel').classList.add('open')); await f(); return !(await isOpen()); };
  R.panel = [await closes(() => p.click('#rcClose')), await closes(() => p.keyboard.press('Escape')), await closes(() => p.mouse.click(600, 60)), await closes(() => p.evaluate(() => __sim.game.free())), await closes(() => p.evaluate(() => __sim.game.openMenu()))];
  await p.click('#mRc'); await p.click('#bConnect'); await until(() => __sim.rc.live); await until(() => !document.getElementById('rcPanel').classList.contains('open')); R.live = R.autoClose = true;
  await set({ rh: 1684 }); await until(() => __sim.game.sel === 1); await set({ rh: 364 }); await until(() => __sim.game.sel === 0); await set(mid); await p.waitForTimeout(500); R.menuNav = true;
  await set(csc); await until(() => __sim.game.on?.id === 'first'); R.startByStick = true; await set(mid); await p.waitForTimeout(1500);
  await set(csc); await until(() => __sim.S.state === 'armed'); await set(mid); await until(() => __sim.S.armT > 1); await set({ lv: 1684 }); await until(() => __sim.S.agl > 3); await set(mid); R.takeoff = true;
  await set({ dial: 364 }); await until(() => __sim.S.gimbal < -25); await set({ dial: 1024 }); R.dial = true; await set({ b: 4 }); await until(() => __sim.S.mode === 'S'); await set({ b: 2 }); await until(() => __sim.S.mode === 'N'); R.modeSwitch = true;
  await set({ b: 2 | 64 }); await until(() => document.querySelector('#roll button')); await set({ b: 2 }); await p.click('#roll button'); await p.evaluate(() => document.getElementById('bRec').click()); await p.evaluate(() => document.getElementById('bPhoto').click()); await p.waitForTimeout(6000); await p.evaluate(() => document.getElementById('bPhoto').click()); await p.waitForTimeout(3000); R.saved = dl;
  await p.keyboard.press('KeyM'); R.menu = await p.evaluate(() => __sim.game.menu); R.errors = E; console.log(JSON.stringify(R)); await b.close();
})().catch(e => { console.error(String(e).slice(0, 400)); process.exit(1); });
