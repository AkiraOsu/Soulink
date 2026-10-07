import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createAccessGateway } from '../scripts/remote-access.mjs';
const listen = (server) =>
  new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const close = (server) => {
  server.closeAllConnections();
  return new Promise((resolve) => server.close(resolve));
};
test('remote gateway protects files and API, authenticates, limits attempts and rejects foreign origins', async () => {
  let reached = 0;
  const upstream = createServer((req, res) => {
    reached++;
    res.end('private-app');
  });
  await listen(upstream);
  const gateway = createAccessGateway({
    upstreamPort: upstream.address().port,
    accessCode: 'test-private-code',
  });
  await listen(gateway);
  const origin = 'http://127.0.0.1:' + gateway.address().port;
  try {
    const landing = await fetch(origin);
    assert.equal(landing.status, 200);
    assert.equal((await landing.text()).includes('test-private-code'), false);
    for (const route of ['/api/ai', '/assets/app.js', '/.dev.vars'])
      assert.equal((await fetch(origin + route)).status, 401);
    assert.equal(reached, 0);
    const login = await fetch(origin + '/__soulink/login', {
      method: 'POST',
      body: 'code=test-private-code',
      redirect: 'manual',
    });
    assert.equal(login.status, 303);
    const cookie = login.headers.get('set-cookie');
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /Secure/);
    assert.match(cookie, /SameSite=Strict/);
    const auth = cookie.split(';')[0];
    assert.equal(
      await (await fetch(origin, { headers: { Cookie: auth } })).text(),
      'private-app',
    );
    assert.equal(
      (
        await fetch(origin + '/api/ai', {
          method: 'POST',
          headers: { Cookie: auth, Origin: 'https://foreign.example' },
        })
      ).status,
      403,
    );
    assert.equal(
      (
        await fetch(origin + '/api/ai', {
          method: 'POST',
          headers: { Cookie: auth, Origin: origin.replace('http:', 'https:') },
        })
      ).status,
      200,
    );
    assert.equal(
      (await fetch(origin + '/sw.js', { headers: { Cookie: auth } })).status,
      404,
    );
    for (let i = 0; i < 10; i++)
      assert.equal(
        (
          await fetch(origin + '/__soulink/login', {
            method: 'POST',
            body: 'code=wrong',
          })
        ).status,
        401,
      );
    assert.equal(
      (
        await fetch(origin + '/__soulink/login', {
          method: 'POST',
          body: 'code=wrong',
        })
      ).status,
      429,
    );
  } finally {
    await close(gateway);
    await close(upstream);
  }
});
