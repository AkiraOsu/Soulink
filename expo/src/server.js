function resolveServerUrl(configuredUrl, hostUri) {
  let value = configuredUrl;
  if (!value && typeof hostUri === 'string') {
    const host = new URL(
      hostUri.includes('://') ? hostUri : 'http://' + hostUri,
    );
    value = 'http://' + host.hostname + ':3000/';
  }
  if (typeof value !== 'string' || !value.trim())
    throw Error(
      'Falta la dirección de SOULINK. Inicia la app con Iniciar-SOULINK-Expo-Go.cmd.',
    );
  const url = new URL(value);
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw Error(
      'La dirección de SOULINK no es válida. Vuelve a iniciar el servidor.',
    );
  if (['localhost', '127.0.0.1', '0.0.0.0', '[::1]'].includes(url.hostname))
    throw Error('Usa la dirección de red de tu computadora, no localhost.');
  return url.origin + '/';
}
function isSameOrigin(value, expected) {
  try {
    return new URL(value).origin === new URL(expected).origin;
  } catch {
    return false;
  }
}
function allowsNavigation(value, expected) {
  return value === 'about:blank' || isSameOrigin(value, expected);
}
module.exports = { resolveServerUrl, isSameOrigin, allowsNavigation };
