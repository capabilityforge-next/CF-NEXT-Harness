import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { delimiter, join } from 'node:path';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';

const CHROME_CANDIDATES = {
  darwin: [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
  ],
  win32: ['Google\\Chrome\\Application\\chrome.exe', 'Chromium\\Application\\chrome.exe'].flatMap((suffix) =>
    [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA]
      .filter(Boolean).map((root) => join(root, suffix))),
  linux: ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'].flatMap((name) =>
    (process.env.PATH ?? '').split(delimiter).filter(Boolean).map((folder) => join(folder, name))),
};

/** CHROME_PATH or CF_NEXT_CHROME wins; otherwise the first installed Chrome or Chromium for this platform. */
export function chromeExecutable() {
  const configured = process.env.CHROME_PATH || process.env.CF_NEXT_CHROME;
  if (configured) return configured;
  const candidates = CHROME_CANDIDATES[process.platform] ?? CHROME_CANDIDATES.linux;
  const found = candidates.find((candidate) => existsSync(candidate));
  if (!found) throw new Error('Chrome or Chromium was not found. Set CHROME_PATH to its executable.');
  return found;
}

function protocol(send, closeTransport, observe = () => {}) {
  const pending = new Map();
  let sequence = 0;
  let closed = false;

  function receive(chunk) {
    const message = JSON.parse(chunk);
    if (message.method) observe(message.method, message.params);
    const job = pending.get(message.id);
    if (!job) return;
    pending.delete(message.id);
    clearTimeout(job.timeout);
    if (message.error) job.reject(new Error(message.error.message));
    else job.resolve(message.result);
  }

  function disconnect() {
    closed = true;
    for (const { reject, timeout, method } of pending.values()) {
      clearTimeout(timeout);
      reject(new Error('Chromium debugging connection closed ' + method));
    }
    pending.clear();
  }

  return {
    receive, disconnect,
    close() { disconnect(); closeTransport(); },
    call(method, params = {}, timeoutMs = 12000) {
      if (closed) return Promise.reject(new Error('Chromium debugging connection closed.'));
      const id = ++sequence;
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          pending.delete(id);
          reject(new Error('Browser command timed out ' + method));
        }, timeoutMs);
        pending.set(id, { resolve, reject, timeout, method });
        try { send(JSON.stringify({ id, method, params })); }
        catch (error) {
          pending.delete(id);
          clearTimeout(timeout);
          reject(error);
        }
      });
    },
  };
}

function connect(address, observe) {
  const socket = new WebSocket(address);
  const client = protocol((data) => socket.send(data), () => socket.close(), observe);
  socket.addEventListener('message', (event) => client.receive(event.data));
  socket.addEventListener('close', client.disconnect);
  return new Promise((resolve, reject) => {
    socket.addEventListener('error', () => reject(new Error('Could not connect to the Chromium for this test.')), { once: true });
    socket.addEventListener('open', () => resolve(client), { once: true });
  });
}

function connectPipe(input, output) {
  const client = protocol((data) => input.write(data + '\0'), () => {
    input.destroy();
    output.destroy();
  });
  let remaining = '';
  output.setEncoding('utf8');
  output.on('data', (chunk) => {
    const messages = (remaining + chunk).split('\0');
    remaining = messages.pop();
    for (const message of messages) if (message) client.receive(message);
  });
  output.on('close', client.disconnect);
  output.on('error', client.disconnect);
  input.on('error', client.disconnect);
  return client;
}

export async function openBrowser({
  workspace, profile: existingProfile, width = 1280, height = 900, reducedMotion = false, headless = true, pipe = false,
} = {}) {
  const directory = join(workspace, '.tmp');
  await mkdir(directory, { recursive: true });
  const profile = existingProfile ?? await mkdtemp(join(directory, 'chromium-'));
  const portFile = join(profile, 'DevToolsActivePort');
  if (existingProfile) await rm(portFile, { force: true });
  const child = spawn(chromeExecutable(), [
    // Only for disposable CI containers whose kernel blocks Chrome's sandbox.
    ...(process.env.CF_NEXT_CHROME_NO_SANDBOX === '1' ? ['--no-sandbox'] : []),
    ...(headless ? ['--headless=new'] : []),
    ...(pipe ? ['--remote-debugging-pipe'] : []),
    '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1',
    '--user-data-dir=' + profile, '--window-size=' + width + ',' + height,
    '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
    '--disable-component-update', '--disable-extensions', '--disable-sync', '--disable-default-apps',
    '--metrics-recording-only', '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    'about:blank',
  ], { stdio: pipe ? ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] : 'ignore' });
  const failed = once(child, 'error').then(([error]) => error);
  failed.catch(() => {});
  const connections = new Set();
  let browserClient = pipe ? connectPipe(child.stdio[3], child.stdio[4]) : undefined;
  if (browserClient) connections.add(browserClient);

  async function close({ force = false } = {}) {
    if (child.exitCode === null && child.signalCode === null && child.pid) {
      const exited = once(child, 'exit').catch(() => {});
      if (force) child.kill('SIGKILL');
      else if (browserClient) await browserClient.call('Browser.close', {}, 1000).catch(() => {});
      else child.kill('SIGTERM');
      await Promise.race([exited, delay(2000)]);
      if (child.exitCode === null && child.signalCode === null) {
        child.kill('SIGKILL');
        await exited;
      }
    }
    for (const client of connections) client.close();
    if (!existingProfile) await rm(profile, { recursive: true, force: true });
    return { exitCode: child.exitCode, signal: child.signalCode };
  }

  async function attachPage(tab) {
    const events = { errors: [], requests: [] };
    const client = await connect(tab.webSocketDebuggerUrl, (event, params) => {
      if (event === 'Runtime.exceptionThrown') {
        events.errors.push(params.exceptionDetails.exception?.description || params.exceptionDetails.text);
      }
      if (event === 'Log.entryAdded' && params.entry.level === 'error' && params.entry.source !== 'network') {
        events.errors.push(params.entry.text);
      }
      if (event === 'Network.requestWillBeSent' && events.requests.length < 2500) {
        const url = new URL(params.request.url);
        if (url.protocol === 'http:' || url.protocol === 'https:') {
          events.requests.push({ origin: url.origin, path: url.pathname, method: params.request.method });
        }
      }
    });
    connections.add(client);
    const call = client.call;
    await Promise.all(['Page.enable', 'Runtime.enable', 'Log.enable', 'Network.enable'].map((method) => call(method)));
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    if (reducedMotion) {
      await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    }

    async function evaluate(fn, ...args) {
      const expression = typeof fn === 'string' ? fn : '(' + fn.toString() + ')(...' + JSON.stringify(args) + ')';
      const result = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (result.exceptionDetails) {
        throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text || 'Browser script failed.');
      }
      return result.result.value;
    }
    async function waitFor(fn, args = [], timeoutMs = 12000) {
      const until = Date.now() + timeoutMs;
      let lastError;
      while (Date.now() < until) {
        try {
          const value = await evaluate(fn, ...args);
          if (value) return value;
        } catch (error) {
          lastError = error;
        }
        await delay(80);
      }
      throw lastError || new Error('Page state did not appear in time ' + String(fn).slice(0, 100));
    }
    async function click(selector) {
      return evaluate((sel) => {
        const node = document.querySelector(sel);
        if (!node || node.disabled || node.hidden) throw new Error('Control is not usable ' + sel);
        node.click();
      }, selector);
    }
    async function type(selector, value) {
      return evaluate((sel, text) => {
        const node = document.querySelector(sel);
        if (!node) throw new Error('Missing input control ' + sel);
        node.focus();
        node.value = text;
        node.dispatchEvent(new InputEvent('input', { bubbles: true, data: text }));
      }, selector, value);
    }
    async function chooseFile(selector, file) {
      const { root: document } = await call('DOM.getDocument');
      const { nodeId } = await call('DOM.querySelector', { nodeId: document.nodeId, selector });
      if (!nodeId) throw new Error('Missing import control.');
      await call('DOM.setFileInputFiles', { nodeId, files: [file] });
    }
    async function screenshot(path) {
      const shot = await call('Page.captureScreenshot', { format: 'png', fromSurface: true });
      await writeFile(path, Buffer.from(shot.data, 'base64'));
    }
    async function offline(isOffline) {
      await call('Network.emulateNetworkConditions', {
        offline: isOffline, latency: 0, downloadThroughput: -1, uploadThroughput: -1,
      });
    }
    return { call, evaluate, waitFor, click, type, chooseFile, screenshot, offline, events, targetId: tab.id };
  }

  try {
    let port;
    let browserPath;
    for (let attempt = 0; attempt < 120; attempt++) {
      if (child.exitCode !== null || child.signalCode !== null || !child.pid) break;
      try {
        const lines = (await readFile(portFile, 'utf8')).split('\n');
        port = Number(lines[0]);
        browserPath = lines[1];
        if (port > 0 && browserPath) break;
      } catch {}
      await delay(70);
    }
    if (!port || !browserPath) throw new Error('Could not start a separate Chromium process. Set CHROME_PATH to an installed Chromium.');
    const browserAddress = '127.0.0.1:' + port;
    const targets = () => fetch('http://' + browserAddress + '/json/list').then((response) => response.json());
    const tab = (await targets()).find((target) => target.type === 'page');
    if (!tab) throw new Error('Chromium has no page to test with.');
    const page = await attachPage(tab);
    return {
      ...page, close, profile,
      async browserCall(method, params = {}, timeoutMs) {
        browserClient ??= await connect('ws://' + browserAddress + browserPath, () => {});
        connections.add(browserClient);
        return browserClient.call(method, params, timeoutMs);
      },
      async attach(targetId) {
        for (let attempt = 0; attempt < 100; attempt++) {
          const target = (await targets()).find((item) => item.id === targetId);
          if (target) return attachPage(target);
          await delay(70);
        }
        throw new Error('Chromium did not open the expected window.');
      },
    };
  } catch (error) {
    await close();
    throw error;
  }
}

/** Read the current lesson after a completed browser persistence transaction. */
export async function readActiveStudy(page) {
  await page.waitFor(() => ['ready', 'saved', 'recovered'].includes(document.documentElement.dataset.studyStorage));
  return page.evaluate(() => new Promise((resolveStudy, reject) => {
    const open = indexedDB.open('cfnext.learning', 1);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const read = db.transaction('snapshots').objectStore('snapshots').get('cfnext.harness.v1');
      read.onerror = () => { db.close(); reject(read.error); };
      read.onsuccess = () => {
        db.close();
        const stored = JSON.parse(read.result?.value ?? 'null');
        resolveStudy(stored?.sessions.find(({ id }) => stored.activeId === id) ?? null);
      };
    };
  }));
}
