import { spawn, spawnSync } from 'node:child_process';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer, request } from 'node:http';
import { createConnection } from 'node:net';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAccessGateway } from './remote-access.mjs';
import qrcode from './vendor/qrcode.cjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'outputs');
const refreshExpo = process.argv.includes('--refresh-expo');
const previous = refreshExpo
  ? JSON.parse(await readFile(path.join(output, 'SOULINK-Remoto.json'), 'utf8'))
  : null;
const metroPort = refreshExpo ? 8084 : 8082;
const proxyPort = refreshExpo ? 8085 : 8083;
const children = new Set();
let stopping = false;
let proxy, gateway;
const env = {
  ...process.env,
  CI: '1',
  EXPO_NO_DOTENV: '1',
  EXPO_NO_TELEMETRY: '1',
  EXPO_NO_DEPENDENCY_VALIDATION: '1',
  WRANGLER_SEND_METRICS: 'false',
  WRANGLER_WRITE_LOGS: 'false',
  WRANGLER_LOG_PATH: path.join(root, '.wrangler/logs'),
};
delete env.EXPO_PACKAGER_PROXY_URL;
delete env.REACT_NATIVE_PACKAGER_HOSTNAME;
function stop() {
  if (stopping) return;
  stopping = true;
  for (const server of [proxy, gateway]) {
    server?.close();
    server?.closeAllConnections();
  }
  for (const child of children) {
    if (child.exitCode !== null) continue;
    if (process.platform === 'win32')
      spawnSync('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], {
        windowsHide: true,
        stdio: 'ignore',
      });
    else child.kill();
  }
}
process.on('SIGINT', () => {
  stop();
  process.exit();
});
process.on('SIGTERM', () => {
  stop();
  process.exit();
});
function launch(binary, args, cwd = root, childEnv = env, piped = false) {
  const child = spawn(binary, args, {
    cwd,
    env: childEnv,
    windowsHide: true,
    stdio: piped ? ['ignore', 'pipe', 'pipe'] : 'inherit',
  });
  children.add(child);
  child.on('error', (error) => {
    console.error(error.message);
    stop();
    process.exitCode = 1;
  });
  child.on('exit', (code) => {
    children.delete(child);
    if (!stopping) {
      console.error(
        'Se cerró una conexión remota. Abre de nuevo el iniciador.',
      );
      stop();
      process.exitCode = code || 1;
    }
  });
  return child;
}
async function waitFor(check, label, attempts = 90) {
  for (let i = 0; i < attempts; i++) {
    if (stopping) throw Error('El inicio remoto se interrumpió.');
    try {
      const result = await check();
      if (result) return result;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw Error(
    'No se pudo conectar con ' + label + '. Revisa tu conexión a internet.',
  );
}
async function portBusy(port) {
  return new Promise((resolve) => {
    const socket = createConnection({ host: 'localhost', port });
    const done = (value) => {
      socket.destroy();
      resolve(value);
    };
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
    socket.setTimeout(1000, () => done(false));
  });
}
async function listen(server, port) {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
}
async function tunnel(port, label) {
  let address = '',
    tail = '';
  const child = launch(
    path.join(root, 'work/remote/cloudflared.exe'),
    [
      'tunnel',
      '--no-autoupdate',
      '--protocol',
      'http2',
      '--url',
      'http://127.0.0.1:' + port,
    ],
    root,
    env,
    true,
  );
  const onData = (chunk) => {
    const text = chunk.toString();
    tail = (tail + text).slice(-12000);
    const match = tail.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
    if (match) address = match[0];
    if (/ERR|failed/i.test(text))
      console.error('[' + label + '] ' + text.trim());
  };
  child.stdout.on('data', onData);
  child.stderr.on('data', onData);
  await waitFor(() => address, 'el túnel de ' + label, 60);
  console.log(label + ': ' + address);
  return address;
}
try {
  for (const port of refreshExpo
    ? [metroPort, proxyPort]
    : [8787, 8788, metroPort, proxyPort])
    if (await portBusy(port))
      throw Error(
        'El puerto ' +
          port +
          ' está ocupado. Cierra el iniciador remoto anterior y vuelve a intentar.',
      );
  await access(path.join(root, 'work/remote/cloudflared.exe'));
  await access(path.join(root, 'dist/server/wrangler.json'));
  await mkdir(output, { recursive: true });
  const accessCode = previous?.accessCode || randomBytes(6).toString('hex');
  if (!refreshExpo) {
    console.log('Iniciando la versión compilada de SOULINK…');
    launch(process.execPath, [
      'node_modules/wrangler/bin/wrangler.js',
      'dev',
      '--config',
      'dist/server/wrangler.json',
      '--env-file',
      path.join(root, '.dev.vars'),
      '--ip',
      '127.0.0.1',
      '--port',
      '8787',
      '--inspector-port',
      '9231',
      '--local',
    ]);
    await waitFor(async () => {
      const r = await fetch('http://127.0.0.1:8787/', {
        signal: AbortSignal.timeout(4000),
      });
      return r.ok && /<title>Soulink/i.test(await r.text());
    }, 'SOULINK');
    gateway = createAccessGateway({ upstreamPort: 8787, accessCode });
    await listen(gateway, 8788);
  }

  proxy = createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      res.writeHead(400).end();
      return;
    }
    const allowed =
      pathname === '/' ||
      pathname === '/index.bundle' ||
      pathname.startsWith('/assets/');
    if (
      !['GET', 'HEAD'].includes(req.method) ||
      !allowed ||
      pathname.includes('..') ||
      pathname.includes('\\') ||
      /\.(map|env|vars)$/i.test(pathname)
    ) {
      res.writeHead(404).end();
      return;
    }
    const upstream = request(
      {
        hostname: 'localhost',
        port: metroPort,
        path: req.url,
        method: req.method,
        headers: { ...req.headers, host: 'localhost:' + metroPort },
      },
      (response) => {
        res.writeHead(response.statusCode, response.headers);
        response.pipe(res);
      },
    );
    upstream.on('error', () => {
      if (!res.headersSent) res.writeHead(502);
      res.end('Expo está iniciando.');
    });
    upstream.setTimeout(120000, () => upstream.destroy());
    req.pipe(upstream);
  });
  await listen(proxy, proxyPort);
  const webUrl = previous?.webUrl || (await tunnel(8788, 'SOULINK protegido'));
  const metroUrl = await tunnel(proxyPort, 'Expo Go');
  const expoUrl = metroUrl.replace('https://', 'exps://');
  launch(
    process.execPath,
    [
      'node_modules/expo/bin/cli',
      'start',
      '--go',
      '--localhost',
      '--port',
      String(metroPort),
      '--no-dev',
      '--minify',
    ],
    path.join(root, 'expo'),
    { ...env, SOULINK_WEB_URL: webUrl, EXPO_PACKAGER_PROXY_URL: metroUrl },
  );
  await waitFor(async () => {
    const r = await fetch(webUrl, { signal: AbortSignal.timeout(8000) });
    return r.ok && (await r.text()).includes('Acceso privado');
  }, 'el acceso privado de SOULINK');
  const denied = await fetch(webUrl + '/api/ai', {
    signal: AbortSignal.timeout(8000),
  });
  if (denied.status !== 401)
    throw Error(
      'La comprobación de autenticación falló; se cierran los túneles.',
    );
  const data = await waitFor(async () => {
    const response = await fetch(metroUrl, {
      headers: { Accept: 'application/expo+json', 'Expo-Platform': 'android' },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return false;
    const data = await response.json();
    return data.extra?.expoClient?.extra?.soulinkUrl === webUrl &&
      data.launchAsset?.url?.startsWith(metroUrl)
      ? data
      : false;
  }, 'el manifiesto público de Expo Go');
  console.log('Comprobando Android a través de internet…');
  const bundle = await fetch(data.launchAsset.url, {
    signal: AbortSignal.timeout(120000),
  });
  if (!bundle.ok)
    throw Error(
      'No se pudo descargar el paquete Android público: ' + bundle.status,
    );
  await bundle.arrayBuffer();
  const qr = qrcode(0, 'M');
  qr.addData(expoUrl);
  qr.make();
  const svg = qr.createSvgTag({ cellSize: 8, margin: 32, scalable: true });
  await writeFile(path.join(output, 'SOULINK-Remoto.svg'), svg);
  await writeFile(
    path.join(output, 'SOULINK-Remoto.gif'),
    Buffer.from(qr.createDataURL(8, 32).split(',')[1], 'base64'),
  );
  await writeFile(path.join(output, 'SOULINK-Remoto.url.txt'), expoUrl + '\n');

  await writeFile(
    path.join(output, 'SOULINK-Remoto.json'),
    JSON.stringify(
      {
        expoUrl,
        webUrl,
        metroUrl,
        accessCode,
        createdAt: new Date().toISOString(),
        supervisorPid: previous?.supervisorPid || process.pid,
        ...(refreshExpo ? { refreshPid: process.pid } : {}),
      },
      null,
      2,
    ),
  );
  await writeFile(
    path.join(output, 'SOULINK-Remoto.html'),
    '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SOULINK remoto</title><style>body{font:17px system-ui;background:#f7f8f5;color:#25372d;text-align:center;padding:24px}main{max-width:440px;margin:auto}svg{width:300px;max-width:100%}a{color:#2e5942;overflow-wrap:anywhere}p{line-height:1.6}code{font-size:24px;letter-spacing:2px}</style><main><h1>SOULINK desde cualquier red</h1>' +
      svg +
      '<p>Escanea con <b>Expo Go → Scan QR code</b>.</p><p>Código privado: <code>' +
      accessCode +
      '</code></p><p><a href="' +
      expoUrl +
      '">Abrir en Expo Go</a></p><p><a href="' +
      webUrl +
      '">Abrir en el navegador</a></p><p>Funciona con datos móviles u otro Wi-Fi. Mantén la computadora encendida y la terminal abierta.</p><p>Comparte el QR y el código solo con quienes quieras dar acceso. Al reiniciar, escanea el nuevo QR y utiliza el nuevo código.</p></main></html>',
  );
  console.log(
    '\nACCESO REMOTO LISTO\nExpo Go: ' +
      expoUrl +
      '\nNavegador: ' +
      webUrl +
      '\nQR y código privado: ' +
      path.join(output, 'SOULINK-Remoto.html') +
      '\nMantén esta ventana abierta. Ctrl+C cierra los túneles.',
  );
  if (process.argv.includes('--open') && process.platform === 'win32')
    spawn('explorer.exe', [path.join(output, 'SOULINK-Remoto.html')], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    }).unref();
} catch (error) {
  console.error(error.message);
  stop();
  process.exitCode = 1;
}
