/**
 * Headless capture for the city: screenshots, frame rate, and draw calls.
 * Usage: node scripts/capture-world.mjs http://127.0.0.1:4173 /opt/cursor/artifacts before
 */
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { mkdir, writeFile } from 'node:fs/promises';

const base = process.argv[2] || 'http://127.0.0.1:4173';
const outDir = process.argv[3] || '/opt/cursor/artifacts';
const prefix = process.argv[4] || 'shot';
const port = 9333;
await mkdir(outDir, { recursive: true });

const chrome = spawn('google-chrome', [
  '--headless=new',
  '--enable-unsafe-swiftshader',
  '--use-angle=swiftshader',
  '--enable-webgl',
  '--ignore-gpu-blocklist',
  '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows',
  '--hide-scrollbars',
  '--window-size=1440,900',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=/tmp/chrome-${prefix}-${port}`,
  '--no-first-run',
  '--no-default-browser-check',
  'about:blank',
], { stdio: 'ignore' });

const pending = new Map();
let nextId = 0;
let ws;
const consoleNotes = [];

function send(method, params = {}, sessionId) {
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
}

async function debugReady() {
  for (let i = 0; i < 40; i++) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (response.ok) return response.json();
    } catch { /* chrome still booting */ }
    await delay(200);
  }
  throw new Error('Chrome DevTools did not open');
}

async function shot(name) {
  const picture = await send('Page.captureScreenshot', { format: 'png' }, session);
  const file = `${outDir}/${prefix}-${name}.png`;
  await writeFile(file, Buffer.from(picture.data, 'base64'));
  console.log('saved', file);
}

async function evalValue(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, session);
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text || 'evaluate failed');
  return result.result?.value;
}

const version = await debugReady();
ws = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve);
  ws.addEventListener('error', reject);
});
ws.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    const waiter = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) waiter.reject(new Error(JSON.stringify(message.error)));
    else waiter.resolve(message.result || {});
  }
  if (message.method === 'Runtime.consoleAPICalled' && message.params?.type === 'error') {
    consoleNotes.push(message.params.args?.map((arg) => arg.value || arg.description).join(' '));
  }
  if (message.method === 'Runtime.exceptionThrown') {
    consoleNotes.push(message.params?.exceptionDetails?.text || 'exception');
  }
});

const hook = `
(() => {
  const add = (gl, name, countOf) => {
    const original = gl[name];
    if (typeof original !== 'function' || original.__vca) return;
    const wrapped = function (...args) {
      window.__draws = (window.__draws || 0) + 1;
      window.__tris = (window.__tris || 0) + countOf(args);
      return original.apply(this, args);
    };
    wrapped.__vca = true;
    gl[name] = wrapped;
  };
  const triangles = (mode, count) => mode === 4 ? count / 3 : 0;
  const countClear = function (mask) {
    if (mask & this.COLOR_BUFFER_BIT) window.__clears = (window.__clears || 0) + 1;
  };
  for (const Ctor of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!Ctor) continue;
    const originalClear = Ctor.prototype.clear;
    Ctor.prototype.clear = function (mask) {
      countClear.call(this, mask);
      return originalClear.call(this, mask);
    };
  }
  const patch = (gl) => {
    if (!gl || gl.__vcaPatched) return;
    gl.__vcaPatched = true;
    add(gl, 'drawElements', (a) => triangles(a[0], a[1] || 0));
    add(gl, 'drawArrays', (a) => triangles(a[0], a[2] || 0));
    add(gl, 'drawElementsInstanced', (a) => triangles(a[0], a[1] || 0) * (a[4] || 1));
    add(gl, 'drawArraysInstanced', (a) => triangles(a[0], a[2] || 0) * (a[3] || 1));
    const ext = gl.getExtension && gl.getExtension('ANGLE_instanced_arrays');
    if (ext) {
      const e1 = ext.drawElementsInstancedANGLE?.bind(ext);
      const e2 = ext.drawArraysInstancedANGLE?.bind(ext);
      if (e1) ext.drawElementsInstancedANGLE = (mode, count, type, offset, prim) => { window.__draws++; window.__tris += triangles(mode, count) * prim; return e1(mode, count, type, offset, prim); };
      if (e2) ext.drawArraysInstancedANGLE = (mode, first, count, prim) => { window.__draws++; window.__tris += triangles(mode, count) * prim; return e2(mode, first, count, prim); };
    }
  };
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const gl = original.call(this, type, ...rest);
    if (gl && (type === 'webgl' || type === 'webgl2')) {
      if (!window.__firstDraw) window.__firstDraw = performance.now();
      patch(gl);
    }
    return gl;
  };
})();
`;

await send('Target.setDiscoverTargets', { discover: true });
const created = await send('Target.createTarget', { url: 'about:blank' });
const attached = await send('Target.attachToTarget', { targetId: created.targetId, flatten: true });
const session = attached.sessionId;
await send('Page.enable', {}, session);
await send('Runtime.enable', {}, session);
await send('Page.addScriptToEvaluateOnNewDocument', { source: hook }, session);
async function clickButton(text) {
  return evalValue(`(() => {
    const el = [...document.querySelectorAll('button')].find((node) => (node.innerText || '').includes(${JSON.stringify(text)}));
    if (!el) return 'missing:' + ${JSON.stringify(text)};
    el.click();
    return 'ok';
  })()`);
}

async function clickLabel(label) {
  return evalValue(`(() => {
    const el = document.querySelector(${JSON.stringify(`[aria-label="${label}"]`)});
    if (!el) return 'missing:' + ${JSON.stringify(label)};
    el.click();
    return 'ok';
  })()`);
}

/** The quality button shows the requested tier. Four clicks return to ultra and reset the adaptive scaler. */
async function lockUltra() {
  const clicks = [];
  for (let i = 0; i < 4; i++) clicks.push(await clickLabel('Cycle Graphics Quality'));
  await delay(350);
  return clicks;
}

async function hideChrome(hidden) {
  return evalValue(`(() => {
    const id = 'vca-shot-style';
    document.getElementById(id)?.remove();
    if (${hidden ? 'true' : 'false'}) {
      const style = document.createElement('style');
      style.id = id;
      style.textContent = '.relative.w-screen > :not([data-testid="genesis-city-canvas"]) { visibility: hidden !important; }';
      document.head.appendChild(style);
    }
    return ${hidden ? "'hidden'" : "'shown'"};
  })()`);
}

async function holdKey(code, ms) {
  await evalValue(`window.dispatchEvent(new KeyboardEvent('keydown', { code: ${JSON.stringify(code)}, key: ${JSON.stringify(code)}, bubbles: true }))`);
  await delay(ms);
  await evalValue(`window.dispatchEvent(new KeyboardEvent('keyup', { code: ${JSON.stringify(code)}, key: ${JSON.stringify(code)}, bubbles: true }))`);
}

async function sampleFrame(ms) {
  const startDraws = await evalValue('window.__draws || 0');
  const startTris = await evalValue('window.__tris || 0');
  const startClears = await evalValue('window.__clears || 0');
  const t0 = await evalValue('performance.now()');
  await delay(ms);
  const endDraws = await evalValue('window.__draws || 0');
  const endTris = await evalValue('window.__tris || 0');
  const endClears = await evalValue('window.__clears || 0');
  const frameMs = await evalValue(`performance.now() - ${t0}`);
  const bench = await evalValue(`document.getElementById('vca-bench')?.textContent || ''`);
  const seconds = frameMs > 0 ? frameMs / 1000 : 0;
  return {
    benchText: bench,
    sampleSeconds: Math.round(seconds * 10) / 10,
    colorClearsPerSecond: seconds > 0 ? Math.round((endClears - startClears) / seconds) : null,
    drawCallsPerSecond: seconds > 0 ? Math.round((endDraws - startDraws) / seconds) : null,
    trianglesPerSecond: seconds > 0 ? Math.round((endTris - startTris) / seconds) : null,
  };
}

const started = performance.now();
const pageUrl = new URL(base.endsWith('/') ? base : `${base}/`);
pageUrl.searchParams.set('autostart', '1');
pageUrl.searchParams.set('bench', '1');
pageUrl.searchParams.set('fidelity', '1');
await send('Page.navigate', { url: pageUrl.toString() }, session);
await delay(7000);
const loadMs = await evalValue(`(() => { const n = performance.getEntriesByType('navigation')[0]; return n ? Math.round(n.loadEventEnd) : null; })()`);
const firstDraw = await evalValue('window.__firstDraw || null');
const qualityClicks = await lockUltra();

await hideChrome(true);
await shot('night');
await hideChrome(false);

const duskClick = await clickLabel('Cycle Lighting Atmosphere');
await delay(400);
const mapClick = await clickButton('World map');
await delay(1200);
await hideChrome(true);
await shot('skyline-dusk');
await hideChrome(false);
const closeMap = await clickLabel('Close world map');

const dayClick = await clickLabel('Cycle Lighting Atmosphere');
await lockUltra();
await delay(900);
await hideChrome(true);
await shot('plaza-day');
const plazaSample = await sampleFrame(8000);
await hideChrome(false);

const streetCamera = await clickLabel('Switch Camera Perspective');
await holdKey('KeyW', 1300);
await delay(400);
await hideChrome(true);
await shot('street-day');
await hideChrome(false);

const mapAgain = await clickButton('World map');
await delay(600);
const rideClick = await clickButton('Ride to');
await delay(1800);
await shot('skytrain-chase');
let cabClick = await clickButton('Cab view');
if (String(cabClick).startsWith('missing')) cabClick = await clickButton('Front window');
await delay(700);
await lockUltra();
await hideChrome(true);
await shot('skytrain-cab');
await hideChrome(false);

const report = {
  prefix,
  url: pageUrl.toString(),
  renderer: 'headless Chrome, SwiftShader software GPU (--use-angle=swiftshader). Not a mid-range discrete GPU.',
  note: 'fidelity=1 forces the hardware material path so both builds are compared with image-based lighting and post-processing, even though the GPU is SwiftShader. benchText is the app frame counter (fps, draw calls, triangles) for the plaza-day view. colorClearsPerSecond is not frames per second when post-processing clears the color buffer more than once. Draw calls and triangles in benchText are the last rendered frame, including shadow and post passes.',
  navigationLoadEventEndMs: loadMs,
  firstGlMs: typeof firstDraw === 'number' ? Math.round(firstDraw) : null,
  wallClockToCaptureMs: Math.round(performance.now() - started),
  plazaDay: plazaSample,
  clicks: { qualityClicks, duskClick, mapClick, closeMap, dayClick, streetCamera, mapAgain, rideClick, cabClick },
  consoleErrors: consoleNotes.slice(0, 40),
};
await writeFile(`${outDir}/${prefix}-metrics.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
ws.close();
chrome.kill('SIGKILL');
process.exit(0);
