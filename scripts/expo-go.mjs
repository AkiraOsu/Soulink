import { networkInterfaces } from 'node:os';
import { spawn } from 'node:child_process';
import { access, mkdir, writeFile } from 'node:fs/promises';
import { createConnection } from 'node:net';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import qrcode from './vendor/qrcode.cjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const project = path.join(root, 'expo');
const children = [];
let stopping = false;
function stop() {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
}
process.on('SIGINT', () => {
  stop();
  process.exit();
});
process.on('SIGTERM', () => {
  stop();
  process.exit();
});
function launch(args, cwd, env) {
  const child = spawn(process.execPath, args, {
    cwd,
    env,
    stdio: 'inherit',
    windowsHide: true,
  });
  children.push(child);
  child.on('error', (error) => {
    console.error(error.message);
    stop();
    process.exitCode = 1;
  });
  child.on('exit', (code) => {
    if (!stopping) {
      console.error(
        'Un servidor de SOULINK se detuvo. Vuelve a abrir el iniciador.',
      );
      stop();
      process.exitCode = code || 1;
    }
  });
  return child;
}
async function openPort(port, host) {
  return new Promise((resolve) => {
    const socket = createConnection({ port, host });
    const done = (value) => {
      socket.destroy();
      resolve(value);
    };
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
    socket.setTimeout(1500, () => done(false));
  });
}
async function waitFor(check, child, label) {
  for (let n = 0; n < 75; n++) {
    if (stopping || (child?.exitCode !== null && child?.exitCode !== undefined))
      throw Error(label + ' no pudo iniciarse. Revisa los mensajes de arriba.');
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw Error('Se agotó el tiempo al iniciar ' + label + '.');
}
try {
  const addresses = Object.values(networkInterfaces())
    .flat()
    .filter(
      (a) =>
        a &&
        a.family === 'IPv4' &&
        !a.internal &&
        /^(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(a.address),
    );
  const host = process.env.SOULINK_HOST || addresses[0]?.address;
  if (!host || !addresses.some((a) => a.address === host))
    throw Error(
      'Conecta la computadora a tu red local antes de abrir SOULINK.',
    );
  const webUrl = 'http://' + host + ':3000/';
  const metroUrl = 'http://' + host + ':8081/';
  const expoUrl = 'exp://' + host + ':8081';
  const env = {
    ...process.env,
    SOULINK_HOST: host,
    SOULINK_WEB_URL: webUrl,
    REACT_NATIVE_PACKAGER_HOSTNAME: host,
    EXPO_NO_TELEMETRY: '1',
    EXPO_NO_DOTENV: '1',
    CI: '1',
  };
  async function webReady() {
    try {
      const response = await fetch(webUrl, {
        signal: AbortSignal.timeout(4000),
      });
      return response.ok && /<title>Soulink/i.test(await response.text());
    } catch {
      return false;
    }
  }
  async function manifest() {
    try {
      const response = await fetch(metroUrl, {
        headers: {
          Accept: 'application/expo+json',
          'Expo-Platform': 'android',
        },
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) return null;
      const data = await response.json();
      const client = data.extra?.expoClient;
      return client?.slug === 'soulink-expo' &&
        client?.extra?.soulinkUrl === webUrl &&
        data.launchAsset?.url
        ? data
        : null;
    } catch {
      return null;
    }
  }
  if (!(await webReady())) {
    if (await openPort(3000, host))
      throw Error(
        'El puerto 3000 pertenece a otro proceso o SOULINK no responde. No se ha cerrado ningún proceso.',
      );
    await access(path.join(root, 'node_modules/vinext/dist/cli.js'));
    console.log('Iniciando SOULINK…');
    const backend = launch(
      [
        'node_modules/vinext/dist/cli.js',
        'dev',
        '--hostname',
        '0.0.0.0',
        '--port',
        '3000',
      ],
      root,
      env,
    );
    await waitFor(webReady, backend, 'SOULINK');
  }
  let data = await manifest();
  if (!data) {
    if (await openPort(8081, host))
      throw Error(
        'El puerto 8081 está ocupado por otro proyecto o una dirección antigua. Cierra su terminal de Expo y vuelve a abrir este iniciador.',
      );
    await access(path.join(project, 'node_modules/expo/bin/cli'));
    console.log('Iniciando Expo Go…');
    const metro = launch(
      ['node_modules/expo/bin/cli', 'start', '--go', '--lan', '--port', '8081'],
      project,
      env,
    );
    await waitFor(manifest, metro, 'Expo Go');
    data = await manifest();
  }

  console.log('Comprobando el paquete Android…');
  const bundle = await fetch(data.launchAsset.url, {
    signal: AbortSignal.timeout(120000),
  });
  if (!bundle.ok)
    throw Error(
      'Expo no pudo preparar Android (HTTP ' +
        bundle.status +
        '). Revisa las dependencias de expo/.',
    );
  await bundle.arrayBuffer();
  const qr = qrcode(0, 'M');
  qr.addData(expoUrl);
  qr.make();
  const svg = qr.createSvgTag({ cellSize: 8, margin: 32, scalable: true });
  const output = path.join(root, 'outputs');
  await mkdir(output, { recursive: true });
  await writeFile(path.join(output, 'SOULINK-Expo-Go.svg'), svg);
  await writeFile(
    path.join(output, 'SOULINK-Expo-Go.gif'),
    Buffer.from(qr.createDataURL(8, 32).split(',')[1], 'base64'),
  );
  await writeFile(path.join(output, 'SOULINK-Expo-Go.url.txt'), expoUrl + '\n');
  const html = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SOULINK · Expo Go</title><style>body{font:17px system-ui;background:#f7f8f5;color:#25372d;margin:0;padding:28px;text-align:center}main{max-width:440px;margin:auto}svg{width:300px;max-width:100%;height:auto}p{line-height:1.6}a{color:#2e5942;overflow-wrap:anywhere}.note{font-size:13px;color:#6d785f}</style><main><h1>SOULINK en Expo Go</h1>${svg}<p><a href="${expoUrl}">${expoUrl}</a></p><p>En Android abre <b>Expo Go → Scan QR code</b> y escanea este código.</p><p class="note">Usa Expo Go compatible con SDK ${data.extra.expoClient.sdkVersion}. Conecta el teléfono al Wi-Fi del mismo router y mantén la computadora encendida.</p><p class="note">Este es el QR de Expo Go. El QR anterior abría la versión en Chrome.</p></main></html>`;
  await writeFile(path.join(output, 'SOULINK-Expo-Go.html'), html);
  console.log(
    '\nSOULINK EN EXPO GO: ' +
      expoUrl +
      '\nServidor de la aplicación: ' +
      webUrl +
      '\nQR: ' +
      path.join(output, 'SOULINK-Expo-Go.html') +
      '\nMantén esta ventana abierta.',
  );
  if (process.argv.includes('--open') && process.platform === 'win32')
    spawn('explorer.exe', [path.join(output, 'SOULINK-Expo-Go.html')], {
      detached: true,
      stdio: 'ignore',
    }).unref();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  stop();
  process.exitCode = 1;
}
