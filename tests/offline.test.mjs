import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const source = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8');
function worker(hostname = 'soulink.test') {
  const handlers = {}, deleted = [], puts = [], fetched = [];
  let unregistered = false, claimed = false, cached;
  const cache = { match: async () => cached, put: async (...args) => puts.push(args), addAll: async () => {} };
  const state = {
    self: { location: { hostname, origin: 'https://' + hostname },
      addEventListener: (name, fn) => { handlers[name] = fn; },
      registration: { unregister: async () => { unregistered = true; } },
      clients: { claim: async () => { claimed = true; } }, skipWaiting: async () => {} },
    caches: { keys: async () => ['soulink-shell-v1', 'soulink-shell-v2', 'other-app'],
      delete: async name => { deleted.push(name); }, open: async () => cache },
    fetch: async req => { fetched.push(req); return new Response('body{}', { headers: { 'content-type': 'text/css' } }); },
    URL, Request, Response, Promise,
  };
  runInNewContext(source, state);
  return { handlers, deleted, puts, fetched, state, setCached: value => { cached = value; },
    get unregistered() { return unregistered; }, get claimed() { return claimed; } };
}
async function dispatch(handler, extras = {}) {
  const pending = [];
  let response;
  handler({ ...extras, waitUntil: promise => pending.push(promise), respondWith: promise => { response = promise; } });
  const result = await response;
  await Promise.all(pending);
  return result;
}
test('En localhost retira solo las cachés de Soulink y no intercepta CSS', async () => {
  const w = worker('localhost');
  await dispatch(w.handlers.activate);
  assert.deepEqual(w.deleted, ['soulink-shell-v1', 'soulink-shell-v2']);
  assert.equal(w.unregistered, true);
  assert.equal(w.claimed, false);
  const result = await dispatch(w.handlers.fetch, { request: new Request('https://localhost/app/globals.css') });
  assert.equal(result, undefined);
  assert.equal(w.fetched.length, 0);
});
test('La precarga de producción excluye Vite y solicita CSS como CSS', async () => {
  const w = worker();
  await dispatch(w.handlers.message, { data: { type: 'CACHE_RESOURCES', urls: [
    'https://soulink.test/app/globals.css', 'https://soulink.test/@vite/client.js',
    'https://external.test/style.css', 'https://soulink.test/_next/static/style-123.css',
  ] } });
  assert.equal(w.fetched.length, 1);
  assert.equal(w.fetched[0].headers.get('accept'), 'text/css,*/*;q=0.1');
  assert.equal(w.puts.length, 1);
});
test('Una respuesta JavaScript nunca sustituye una hoja CSS guardada', async () => {
  const w = worker();
  w.state.fetch = async () => new Response('export default {}', { headers: { 'content-type': 'text/javascript' } });
  await dispatch(w.handlers.message, { data: { type: 'CACHE_RESOURCES', urls: ['https://soulink.test/style.css'] } });
  assert.equal(w.puts.length, 0);
  w.setCached(new Response('export default {}', { headers: { 'content-type': 'text/javascript' } }));
  w.state.fetch = async () => new Response('body{color:green}', { headers: { 'content-type': 'text/css' } });
  const result = await dispatch(w.handlers.fetch, { request: new Request('https://soulink.test/style.css') });
  assert.equal(result.headers.get('content-type'), 'text/css');
  assert.equal(w.puts.length, 1);
});
test('La reparación local conserva localStorage y registros de otros servicios', async () => {
  const html = await readFile(new URL('../public/repair.html', import.meta.url), 'utf8');
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const deleted = [], removed = [], status = {};
  const registration = path => ({ active: { scriptURL: 'http://localhost:3000' + path }, unregister: async () => { removed.push(path); } });
  await runInNewContext(script, {
    document: { getElementById: () => status },
    location: { hostname: 'localhost', origin: 'http://localhost:3000' },
    navigator: { serviceWorker: { getRegistrations: async () => [registration('/sw.js'), registration('/unrelated/sw.js')] } },
    window: { caches: {} }, caches: { keys: async () => ['soulink-shell-v1', 'other-app'], delete: async key => { deleted.push(key); } },
    get localStorage() { throw Error('No se deben tocar los perfiles'); }, URL, Promise,
  });
  assert.deepEqual(deleted, ['soulink-shell-v1']);
  assert.deepEqual(removed, ['/sw.js']);
  assert.match(status.textContent, /Listo/);
});
