import { createServer, request } from 'node:http';
import { randomBytes, timingSafeEqual } from 'node:crypto';
function equals(a, b) {
  const left = Buffer.from(a || '');
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
export function createAccessGateway({
  upstreamPort,
  accessCode,
  secure = true,
}) {
  const session = randomBytes(32).toString('hex');
  const attempts = new Map();
  let totalAttempts = 0;
  let resetAt = Date.now() + 15 * 60 * 1000;
  const loginPage = (error = '') =>
    '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SOULINK · Acceso privado</title><style>body{margin:0;background:#f7f8f5;color:#25372d;font:16px system-ui;min-height:100dvh;display:grid;place-items:center}main{box-sizing:border-box;width:min(100%,420px);padding:32px}h1{font-size:36px;letter-spacing:-2px}p{line-height:1.6;color:#63725f}input,button{box-sizing:border-box;width:100%;font:inherit;padding:16px;border-radius:16px;margin:8px 0;border:1px solid #ccd8c7}button{background:#2e5942;color:white;border:0;font-weight:600}label{display:block;margin-top:24px}.error{color:#ac4037}</style><main><h1>soulink</h1><h2>Tu espacio para aprender</h2><p>Introduce el código que aparece junto al QR de tu computadora.</p><form method="post" action="/__soulink/login"><label for="code">Código de acceso</label><input id="code" name="code" type="password" autocomplete="current-password" maxlength="64" required><button>Entrar a SOULINK</button></form><p class="error" role="alert">' +
    error +
    '</p></main></html>';
  return createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    const currentUrl = new URL(req.url, 'http://localhost');
    if (req.method === 'POST' && currentUrl.pathname === '/__soulink/login') {
      if (Date.now() > resetAt) {
        attempts.clear();
        totalAttempts = 0;
        resetAt = Date.now() + 900000;
      }
      const ip = req.headers['cf-connecting-ip'] || req.socket.remoteAddress;
      const count = attempts.get(ip) || 0;
      if (count >= 10 || totalAttempts >= 200) {
        res
          .writeHead(429, {
            'Content-Type': 'text/html; charset=utf-8',
            'Retry-After': '900',
          })
          .end(loginPage('Demasiados intentos. Espera 15 minutos.'));
        return;
      }
      attempts.set(ip, count + 1);
      totalAttempts++;
      let body = '';
      try {
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 4096) {
            res.writeHead(413).end();
            return;
          }
        }
      } catch {
        res.destroy();
        return;
      }
      const code = new URLSearchParams(body).get('code')?.trim();
      if (!equals(code, accessCode)) {
        res
          .writeHead(401, { 'Content-Type': 'text/html; charset=utf-8' })
          .end(loginPage('Ese código no coincide. Vuelve a intentarlo.'));
        return;
      }
      attempts.delete(ip);
      res
        .writeHead(303, {
          Location: '/',
          'Set-Cookie':
            'soulink_remote=' +
            session +
            '; Path=/; HttpOnly; SameSite=Strict; Max-Age=86400' +
            (secure ? '; Secure' : ''),
        })
        .end();
      return;
    }
    const cookie = (req.headers.cookie || '')
      .split(';')
      .map((v) => v.trim())
      .find((v) => v.startsWith('soulink_remote='))
      ?.slice('soulink_remote='.length);
    if (!equals(cookie, session)) {
      if (req.method === 'GET' && currentUrl.pathname === '/')
        res
          .writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
          .end(loginPage());
      else
        res
          .writeHead(401, { 'Content-Type': 'application/json' })
          .end('{"error":"Necesitas el código de acceso."}');
      return;
    }
    if (!['GET', 'HEAD'].includes(req.method)) {
      const origin = req.headers.origin;
      if (origin !== (secure ? 'https://' : 'http://') + req.headers.host) {
        res.writeHead(403).end();
        return;
      }
    }
    const headers = { ...req.headers, host: '127.0.0.1:' + upstreamPort };
    delete headers.cookie;
    const upstream = request(
      {
        hostname: '127.0.0.1',
        port: upstreamPort,
        path: req.url,
        method: req.method,
        headers,
      },
      (response) => {
        const responseHeaders = { ...response.headers };

        delete responseHeaders['set-cookie'];
        if (currentUrl.pathname === '/sw.js') {
          response.resume();
          res.writeHead(404).end();
          return;
        }
        res.writeHead(response.statusCode, {
          ...responseHeaders,
          'Cache-Control': 'no-store',
        });
        response.pipe(res);
      },
    );
    upstream.on('error', () => {
      if (!res.headersSent) res.writeHead(502);
      res.end('SOULINK no está disponible.');
    });
    upstream.setTimeout(120000, () => upstream.destroy());
    req.pipe(upstream);
  });
}
