const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  resolveServerUrl,
  allowsNavigation,
  isSameOrigin,
} = require('../src/server');
test('Uses the public server address or derives the LAN host from Metro', () => {
  assert.equal(
    resolveServerUrl('http://192.168.1.64:3000/', null),
    'http://192.168.1.64:3000/',
  );
  assert.equal(
    resolveServerUrl(null, '192.168.1.64:8081'),
    'http://192.168.1.64:3000/',
  );
  assert.equal(
    resolveServerUrl('https://soulink.example/', null),
    'https://soulink.example/',
  );
});
test('Rejects loopback, secret-bearing URLs and non-web protocols', () => {
  for (const url of [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://0.0.0.0:3000',
    'http://[::1]:3000',
    'https://user:secret@example.com',
    'https://example.com/?api_key=private',
    'javascript:alert(1)',
    'file:///private',
  ])
    assert.throws(() => resolveServerUrl(url, null));
  assert.throws(() => resolveServerUrl(null, null));
});
test('Keeps WebView navigation and messages on the trusted app origin', () => {
  const app = 'http://192.168.1.64:3000/';
  assert.equal(allowsNavigation(app + 'activity', app), true);
  assert.equal(allowsNavigation('about:blank', app), true);
  assert.equal(allowsNavigation('https://unrelated.example/', app), false);
  assert.equal(allowsNavigation('http://192.168.1.64:9999/', app), false);
  assert.equal(isSameOrigin('about:blank', app), false);
  assert.equal(isSameOrigin('invalid', app), false);
});
