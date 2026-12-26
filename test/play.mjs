// Plays the site in headless Edge with real key and mouse events and checks that the snow responds.
// Needs Node 22+. Set BROWSER to use another Chromium browser.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(import.meta.dirname, '..');
const browser =
  process.env.BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Serve like GitHub Pages: from a subfolder, and with case-sensitive names even on Windows.
const files = new Set([
  'index.html',
  'style.css',
  ...['src', 'shaders'].flatMap((d) => fs.readdirSync(path.join(root, d)).map((f) => d + '/' + f)),
]);
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
const missing = [];
const server = http.createServer((req, res) => {
  const name = req.url.replace('/first-snow/', '') || 'index.html';
  if (!files.has(name)) {
    missing.push(req.url);
    return res.writeHead(404).end();
  }
  res.writeHead(200, { 'content-type': types[path.extname(name)] || 'application/octet-stream' });
  res.end(fs.readFileSync(path.join(root, name)));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'first-snow-'));
const child = spawn(
  browser,
  [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    '--window-size=1280,720',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--no-first-run',
    'about:blank',
  ],
  { stdio: 'ignore' },
);
let ws;

try {
  let port;
  for (let i = 0; i < 100 && !port; i++) {
    await sleep(100);
    try {
      port = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0];
    } catch {}
  }
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  ws = new WebSocket(tabs.find((t) => t.type == 'page').webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));

  let id = 0;
  const waiting = new Map();
  const errors = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) {
      waiting.get(d.id)(d);
      waiting.delete(d.id);
    } else if (d.method == 'Runtime.exceptionThrown') {
      errors.push(
        d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text,
      );
    }
  };
  const send = (method, params = {}) =>
    new Promise((r) => {
      waiting.set(++id, r);
      ws.send(JSON.stringify({ id, method, params }));
    });
  const run = async (expression) => {
    const { result } = await send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description);
    return result.result.value;
  };
  const until = async (expression, ms = 6000) => {
    for (const start = Date.now(); Date.now() - start < ms; await sleep(50))
      if (await run(expression)) return;
    throw Error(`timed out: ${expression}\n${errors.join('\n')}\nmissing: ${missing}`);
  };
  const key = (type, code) =>
    send('Input.dispatchKeyEvent', { type, code, key: code.replace('Key', '').toLowerCase() });
  const mouse = (type, x, y, button = 'none', extra = {}) =>
    send('Input.dispatchMouseEvent', { type, x, y, button, clickCount: 1, ...extra });
  const click = async (x = 600, y = 300) => {
    await mouse('mousePressed', x, y, 'left');
    await sleep(80);
    await mouse('mouseReleased', x, y, 'left');
  };

  await send('Runtime.enable');
  await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/first-snow/` });
  await until("document.getElementById('go')?.textContent.trim() == 'Step outside'", 20000);

  const modules = [...files].filter((f) => f.startsWith('src/'));
  await run(`Promise.all(${JSON.stringify(modules)}.map((m) => import('/first-snow/' + m))).then((all) => {
    globalThis.game = Object.assign({}, ...all);
  })`);

  const go = await run(
    "(() => { const r = game.$('go').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()",
  );
  await click(...go);
  await until('game.state.playing');

  const x0 = await run('game.player.x');
  await key('keyDown', 'KeyW');
  await sleep(1600);
  await key('keyUp', 'KeyW');
  assert.ok(Math.abs((await run('game.player.x')) - x0) > 1, 'W walks');
  const deepest = await run(`(() => {
    let d = 0;
    const { x, z } = game.player;
    for (let i = -100; i < 100; i++) for (let j = -100; j < 100; j++) d = Math.min(d, game.snowOffset(x + i * 0.02, z + j * 0.02));
    return d;
  })()`);
  assert.ok(deepest < -0.12, 'walking leaves deep prints');

  // headless browsers refuse the mouse lock, so pretend it was granted
  await run(`Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => game.canvas });
    document.dispatchEvent(new Event('pointerlockchange'))`);
  const yaw = await run('game.player.yaw');
  await run("dispatchEvent(new MouseEvent('mousemove', { movementX: 100 }))");
  assert.ok(
    Math.abs((await run('game.player.yaw')) - yaw - 0.21) < 0.001,
    'the mouse turns the head',
  );
  await click();
  await until("game.hand.ball > 0.04 && game.hand.mode == 'idle'");
  await click();
  await until('game.shots.length == 1');
  await until('game.shots.length == 0');
  await mouse('mousePressed', 600, 300, 'right');
  await until("game.hand.mode == 'dig'");
  await mouse('mouseReleased', 600, 300, 'right');
  await until("game.hand.mode == 'idle' && !game.hand.digging");

  const hour = await run('game.weather.hour');
  await mouse('mouseWheel', 600, 300, 'none', { deltaX: 0, deltaY: 120 });
  await until(`game.weather.hour > ${hour}`);

  // from here the clock is stepped by hand, so a snowman takes a second instead of a minute
  const built = await run(`(() => {
    const { player, keys, update, useKey, angelKey, balls, nearTrees, dropSnow, decorations, snowOffset, baseHeight } = game;
    const wait = (s) => { for (let i = 0; i < s * 60; i++) update(1 / 60); };
    const stand = (x, z, yaw) => Object.assign(player, { x, z, yaw, pitch: -0.3, ground: baseHeight(x, z) });
    const walk = (x, z, stop, max, size = 9) => {
      keys.add('KeyW');
      for (let i = 0; i < max * 60 && !(player.pushing?.r >= size); i++) {
        const dx = x - player.x, dz = z - player.z;
        if (Math.hypot(dx, dz) < stop) break;
        const d = ((Math.atan2(dx, -dz) - player.yaw + 9 * Math.PI) % (2 * Math.PI)) - Math.PI;
        player.yaw += Math.max(-0.03, Math.min(0.03, d));
        update(1 / 60);
      }
      keys.clear();
    };
    const roll = (size) => {
      useKey();
      const b = player.pushing;
      for (let i = 1; i < 15 && b.r < size; i++) walk(6 * Math.cos(i * 1.1) + 1, 6 * Math.sin(i * 1.1) - 1, 0.8, 8, size);
      return b;
    };
    stand(6, 2, 2);
    const base = roll(0.42);
    useKey();
    wait(0.2);
    for (const [x, z, yaw, size] of [[-3, 3, 2.6, 0.31], [-4, -3, 1, 0.21]]) {
      stand(x, z, yaw);
      roll(size);
      walk(base.x, base.z, 1.62, 30);
      useKey();
      wait(1.2);
    }
    useKey();
    const load = nearTrees[0].load;
    dropSnow(nearTrees[0], 0.75);
    wait(2);
    stand(-3, 9, 0);
    angelKey();
    wait(1);
    keys.add('KeyD');
    wait(2);
    keys.clear();
    const wing = snowOffset(-2.4, 10.25);
    angelKey();
    wait(2);
    const middle = balls.find((b) => b.on === base);
    return { stacked: !!balls.find((b) => b.on === middle), face: base.face, decorations: decorations.length, shed: load - nearTrees[0].load, wing, mode: player.mode };
  })()`);
  console.log(built);
  assert.ok(built.stacked, 'three balls stack');
  assert.ok(built.face, 'the snowman gets a face');
  assert.ok(built.shed > 0.6, 'shaken trees drop their snow');
  assert.ok(built.wing < -0.08, 'arms press wings into the snow');
  assert.equal(built.mode, 'walk');

  for (const h of [0, 5.5, 6.5, 7, 12, 17, 17.7, 19]) {
    const brightness = await run(`(() => {
      const { gl, setHour, weather, draw } = game;
      setHour(${h});
      weather.snowfall = ${h} / 19;
      draw();
      draw();
      const p = new Uint8Array(1600);
      gl.readPixels(200, 300, 20, 20, gl.RGBA, gl.UNSIGNED_BYTE, p);
      return p.reduce((sum, v, i) => (i % 4 < 3 ? sum + v : sum), 0) / 1200;
    })()`);
    assert.ok(brightness > 12 && brightness < 253, `brightness at ${h}:00 is ${brightness}`);
  }
  assert.equal(await run('game.gl.getError()'), 0);
  assert.deepEqual(errors, []);
  assert.deepEqual(missing, []);
  console.log('all checks passed');
} finally {
  ws?.close();
  child.kill();
  server.close();
  await sleep(600);
  try {
    fs.rmSync(profile, { recursive: true, force: true });
  } catch {}
}
