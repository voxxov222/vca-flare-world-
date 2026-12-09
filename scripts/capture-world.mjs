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
const started = performance.now();
const pageUrl = new URL(base.endsWith('/') ? base : `${base}/`);
pageUrl.searchParams.set('autostart', '1');
pageUrl.searchParams.set('bench', '1');
if (prefix === 'after') pageUrl.searchParams.set('fidelity', '1');
await send('Page.navigate', { url: pageUrl.toString() }, session);
await delay(prefix === 'after' ? 8000 : 4500);
const loadMs = await evalValue(`(() => { const n = performance.getEntriesByType('navigation')[0]; return n ? Math.round(n.loadEventEnd) : null; })()`);
const firstDraw = await evalValue('window.__firstDraw || null');
await shot('plaza');
await evalValue(`document.querySelector('[aria-label="Cycle Lighting Atmosphere"]')?.click()`);
await delay(300);
await evalValue(`document.querySelector('[aria-label="Cycle Lighting Atmosphere"]')?.click()`);
await delay(900);
await shot('plaza-day');

async function clickButton(text) {
  return evalValue(`(() => {
    const el = [...document.querySelectorAll('button')].find((node) => (node.innerText || '').includes(${JSON.stringify(text)}));
    if (!el) return 'missing:' + ${JSON.stringify(text)};
    el.click();
    return 'ok';
  })()`);
}

const mapClick = await clickButton('World map');
await delay(800);
const rideClick = await clickButton('Ride to');
await delay(1600);
await shot('skytrain-chase');
let cabClick = await clickButton('Cab view');
if (String(cabClick).startsWith('missing')) cabClick = await clickButton('Front window');
await delay(900);
await shot('skytrain-cab');

const beforeDraws = await evalValue('window.__draws || 0');
const beforeTris = await evalValue('window.__tris || 0');
const beforeClears = await evalValue('window.__clears || 0');
const frameStart = await evalValue('performance.now()');
await delay(3000);
const frames = await evalValue(`(window.__clears || 0) - ${beforeClears}`);
const frameMs = await evalValue(`performance.now() - ${frameStart}`);
const afterDraws = await evalValue('window.__draws || 0');
const afterTris = await evalValue('window.__tris || 0');
const bench = await evalValue(`document.getElementById('vca-bench')?.textContent || ''`);
const seconds = frameMs > 0 ? frameMs / 1000 : 0;
const drawDelta = afterDraws - beforeDraws;
const triDelta = afterTris - beforeTris;
const report = {
  prefix,
  url: base,
  renderer: 'headless chrome swiftshader',
  note: 'colorClearsPerSecond counts WebGL color clears. A frame can clear more than once when post-processing is on, so this is not presented as frames per second. The benchText field, when present, is the app tick rate.',
  navigationLoadEventEndMs: loadMs,
  firstGlMs: typeof firstDraw === 'number' ? Math.round(firstDraw) : null,
  wallClockToCaptureMs: Math.round(performance.now() - started),
  colorClearsPerSecond: seconds > 0 ? Math.round(frames / seconds) : null,
  sampleSeconds: Math.round(seconds * 10) / 10,
  drawCallsPerSecond: seconds > 0 ? Math.round(drawDelta / seconds) : null,
  trianglesPerSecond: seconds > 0 ? Math.round(triDelta / seconds) : null,
  clicks: { mapClick, rideClick, cabClick, frameStart },
  benchText: bench,
  consoleErrors: consoleNotes.slice(0, 30),
};
await writeFile(`${outDir}/${prefix}-metrics.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
ws.close();
chrome.kill('SIGKILL');
process.exit(0);
