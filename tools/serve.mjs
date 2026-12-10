import { createReadStream } from 'node:fs';
import { lstat, realpath } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import packageInfo from '../package.json' with { type: 'json' };
import { collectShell } from './shell.mjs';
import { createTutorHandler } from '../server/tutor-handler.mjs';
import { credentialedProviders, readProviderConfig } from '../server/provider-config.mjs';

const ROOT = fileURLToPath(new URL('../web/', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.wasm': 'application/wasm',
  '.traineddata': 'application/octet-stream',
  '.onnx': 'application/octet-stream',
  '.txt': 'text/plain; charset=utf-8',
};

function headers(res) {
  res.setHeader('Content-Security-Policy', [
    "default-src 'none'", "script-src 'self' 'wasm-unsafe-eval'", "style-src 'self'",
    "img-src 'self' blob: data:", "font-src 'self'", "connect-src 'self' data:",
    "worker-src 'self'", "manifest-src 'self'", "base-uri 'none'", "object-src 'none'",
    "form-action 'self'", "frame-ancestors 'none'",
  ].join('; '));
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
}

function send(res, status, message) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(message);
}

const appId = 'cf-next-harness';
const entryPath = '/.well-known/' + appId;
const learningAddress = 'http://127.0.0.1:8874/';

async function readLocalEntry(port, path, limit, prefix = false) {
  try {
    const url = 'http://127.0.0.1:' + port + path;
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(900) });
    if (!response.ok || !response.body) return '';
    const reader = response.body.getReader();
    const chunks = [];
    let length = 0;
    try {
      while (length < limit) {
        const { value, done } = await reader.read();
        if (done) return Buffer.concat(chunks, length).toString('utf8');
        chunks.push(Buffer.from(value.subarray(0, limit - length)));
        length += chunks.at(-1).length;
      }
      return prefix ? Buffer.concat(chunks, length).toString('utf8') : '';
    } finally {
      await reader.cancel();
    }
  } catch {
    return '';
  }
}

function parseEntry(text) {
  try { return JSON.parse(text); } catch { return null; }
}

export async function identifyLocalEntry(port, expected) {
  if (!Number.isInteger(port) || port < 1024 || port > 65535) return { status: 'unknown' };
  const marker = parseEntry(await readLocalEntry(port, entryPath, 1024));
  if (marker?.app === appId && typeof marker.version === 'string' && /^[\da-f]{16}$/u.test(marker.revision)) {
    const same = marker.version === expected.version && marker.revision === expected.revision && marker.mode === expected.mode;
    return { status: same ? 'reuse' : 'other-edition' };
  }
  // Older supported bundles have no marker. Both public signatures
  // must match before calling a listener another edition of this study site.
  const [manifestText, worker] = await Promise.all([
    readLocalEntry(port, '/manifest.webmanifest', 2048),
    readLocalEntry(port, '/sw.js', 128, true),
  ]);
  const manifest = parseEntry(manifestText);
  const oldStudy = manifest?.id === '/' && manifest.scope === '/' && manifest.start_url === '/' &&
    manifest.name === 'CF NEXT Harness' &&
    /^self\.CF_NEXT_SHELL = \{"revision":"[a-f\d]{16}","shell":\{/u.test(worker);
  return { status: oldStudy ? 'other-edition' : 'unknown' };
}

function portGuidance(port, status) {
  const address = 'http://127.0.0.1:' + port + '/';
  if (status === 'reuse') return 'CF NEXT Harness 已经在运行。请继续使用 ' + address;
  const context = status === 'other-edition' ? '该地址已有另一版 CF NEXT Harness。' : '该端口已被使用，未能确认是 CF NEXT Harness。';
  if (address !== learningAddress) return context + ' 请选用另一个明确空闲的测试端口。' +
    '\n测试地址有独立记录。日常学习请继续使用原地址。';
  const next = status === 'other-edition'
    ? '可先在原地址继续学习。升级时退出你先前打开的 CF NEXT 启动窗口，再用新版启动原地址。'
    : '请先确认占用的是哪个服务。原有学习记录仍在原地址与浏览器。';
  return context + ' ' + next + '\n若只想试跑，可显式用 ./START.command --qa <空闲端口>。测试地址不会带入原有记录。';
}

export async function createAppServer({ mode = 'disabled', tutorOptions = {}, webRoot = ROOT } = {}) {
  const root = await realpath(webRoot);
  const { files, worker, revision } = await collectShell(root);
  const identity = Object.freeze({ app: appId, version: packageInfo.version, revision, mode });
  const marker = JSON.stringify(identity);
  const tutor = createTutorHandler({ ...tutorOptions, mode });

  const server = createServer({ requestTimeout: 25000, headersTimeout: 10000 }, async (req, res) => {
    headers(res);
    try {
      if (!/^(localhost|127\.0\.0\.1)(:\d{1,5})?$/i.test(req.headers.host || '')) {
        send(res, 403, '此实例仅用于本机访问。');
        return;
      }
      if (req.headers['sec-fetch-site'] === 'cross-site') {
        send(res, 403, '仅允许同源访问。');
        return;
      }
      const url = new URL(req.url, 'http://cfnext.invalid');
      const pathname = decodeURIComponent(url.pathname);
      if (pathname.startsWith('/api/')) {
        res.setHeader('Cache-Control', 'no-store');
        if (!(await tutor(req, res))) send(res, 404, '接口不存在。');
        return;
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        send(res, 405, '静态资源只读。');
        return;
      }
      if (pathname === entryPath) {
        res.writeHead(200, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' });
        res.end(req.method === 'HEAD' ? undefined : marker);
        return;
      }
      if (pathname === '/sw.js') {
        res.writeHead(200, { 'Content-Type': TYPES['.js'], 'Cache-Control': 'no-store' });
        res.end(req.method === 'HEAD' ? undefined : worker);
        return;
      }
      const target = pathname === '/' ? '/index.html' : pathname;
      if (!/^\/[A-Za-z0-9._/-]+$/.test(target) || target.split('/').some((part) => part.startsWith('.'))) {
        send(res, 404, '资源不存在。');
        return;
      }
      const type = TYPES[extname(target)];
      if (!type) {
        send(res, 404, '资源不存在。');
        return;
      }
      const shellFile = files.get(pathname);
      if (shellFile) {
        res.writeHead(200, {
          'Content-Type': type,
          'Content-Length': shellFile.length,
          'Cache-Control': 'no-cache',
        });
        res.end(req.method === 'HEAD' ? undefined : shellFile);
        return;
      }
      if (!target.startsWith('/assets/')) {
        send(res, 404, '资源不存在。');
        return;
      }
      const requested = resolve(root, '.' + target);
      let file;
      let info;
      try {
        file = await realpath(requested);
        const pathFromRoot = relative(root, file);
        if (!pathFromRoot || isAbsolute(pathFromRoot) || pathFromRoot.startsWith('..')) {
          send(res, 404, '资源不存在。');
          return;
        }
        info = await lstat(file);
      } catch (error) {
        if (error.code === 'ENOENT' || error.code === 'ENOTDIR') {
          send(res, 404, '资源不存在。');
          return;
        }
        throw error;
      }
      if (!info.isFile()) {
        send(res, 404, '资源不存在。');
        return;
      }
      res.writeHead(200, {
        'Content-Type': type,
        'Content-Length': info.size,
        'Cache-Control': 'no-cache',
      });
      if (req.method === 'HEAD') {
        res.end();
      } else {
        const stream = createReadStream(file);
        stream.on('error', () => res.destroy());
        res.on('close', () => stream.destroy());
        stream.pipe(res);
      }
    } catch {
      if (res.headersSent) res.destroy();
      else send(res, 400, '请求无法处理。');
    }
  });
  server.cfNextEntry = identity;
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const portAt = args.indexOf('--port');
  const port = portAt < 0 ? 8787 : Number(args[portAt + 1]);
  const contract = args.includes('--contract');
  const synthetic = args.includes('--synthetic');
  const online = args.includes('--online');
  if (!Number.isInteger(port) || port < 0 || port > 65535 || [contract, synthetic, online].filter(Boolean).length > 1) {
    throw new Error('启动参数无效。');
  }
  const mode = online ? 'online' : contract ? 'mock' : synthetic ? 'synthetic' : 'disabled';
  // Providers, endpoints and models come from the operator's configuration file.
  // Each entry names the environment variable that holds its credential.
  const configured = () => {
    const file = process.env.CF_NEXT_PROVIDERS_CONFIG;
    if (!file) throw new Error('联网或合成试验需要用 CF_NEXT_PROVIDERS_CONFIG 指定提供方配置文件。');
    return readProviderConfig(file);
  };
  let tutorOptions = {};
  if (synthetic) {
    if (process.env.CF_NEXT_SYNTHETIC_LIVE !== '1') throw new Error('合成上游试验未启用(需要 CF_NEXT_SYNTHETIC_LIVE=1)。');
    const id = process.env.CF_NEXT_SYNTHETIC_PROVIDER;
    const entries = configured().filter(({ descriptor }) => descriptor.id === id);
    const [syntheticProvider] = credentialedProviders(entries, process.env, { consume: true });
    if (!syntheticProvider) throw new Error('合成试验需要 CF_NEXT_SYNTHETIC_PROVIDER 指向一个已配置且有凭据的提供方。');
    tutorOptions = { allowSyntheticLive: true, syntheticProvider };
  } else if (online) {
    tutorOptions = {
      onlineOptions: {
        // Without a configuration file the online mode still starts, with no provider listed.
        providers: process.env.CF_NEXT_PROVIDERS_CONFIG ? credentialedProviders(configured(), process.env, { consume: true }) : [],
        trustedOrigin: process.env.CF_NEXT_PRIVATE_HTTPS_ORIGIN,
        maxRequests: process.env.CF_NEXT_ONLINE_MAX_REQUESTS ? Number(process.env.CF_NEXT_ONLINE_MAX_REQUESTS) : undefined,
        maxUsd: process.env.CF_NEXT_ONLINE_MAX_USD ? Number(process.env.CF_NEXT_ONLINE_MAX_USD) : undefined,
      },
    };
  }
  const server = await createAppServer({ mode, tutorOptions });
  server.once('error', async (error) => {
    if (error.code !== 'EADDRINUSE') {
      process.stderr.write('CF NEXT Harness 启动失败 (' + (error.code ?? 'unknown') + ')。\n');
      process.exitCode = 1;
      return;
    }
    const { status } = await identifyLocalEntry(port, server.cfNextEntry);
    const report = status === 'reuse' ? process.stdout : process.stderr;
    report.write(portGuidance(port, status) + '\n');
    process.exitCode = status === 'reuse' ? 0 : 2;
  });
  server.listen(port, '127.0.0.1', () => {
    process.stdout.write('CF NEXT http://127.0.0.1:' + server.address().port + '/ · ' + mode + '\n');
  });
}
