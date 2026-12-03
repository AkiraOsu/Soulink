# SOULINK desde otra red o datos móviles

1. Abre **Iniciar-SOULINK-Remoto.cmd** en la computadora.
2. Espera a que termine de preparar la aplicación y se abra la página del QR.
3. En Android, abre **Expo Go → Scan QR code** y escanea **SOULINK-Remoto**.
4. Introduce el código privado que aparece debajo del QR.
5. Mantén la computadora encendida, con internet y el iniciador abierto.

Puedes abrir también el enlace «Abrir en el navegador» desde cualquier red.
El QR y el código están en `outputs/SOULINK-Remoto.html`. Los códigos y enlaces
se generan en archivos locales ignorados por Git; no se incluyen en el paquete Expo.

## Duración y datos

El acceso es temporal: cerrar el iniciador o apagar la computadora detiene el servicio.
Cada inicio genera direcciones y código nuevos. El QR antiguo deja de funcionar.
Comparte el QR y código únicamente con las personas a quienes quieras dar acceso.
La generación de actividades utiliza el Ollama local de la computadora que aloja
SOULINK; mantén ambos programas abiertos.

Los perfiles y resultados siguen guardándose en el dispositivo, vinculados a la
dirección web. **Al cambiar el enlace temporal, no aparecerán los datos guardados en
el enlace anterior.** Este modo sirve para pruebas remotas. Para uso habitual y datos
persistentes entre reinicios hace falta una dirección fija y un despliegue estable.
La sesión de acceso dura hasta 24 horas o hasta reiniciar el iniciador.

## Qué se publica

- SOULINK compilado, detrás de una pantalla de acceso por código aleatorio.
- API y recursos bloqueados sin sesión; cookies HttpOnly/Secure, límite de intentos y
  comprobación del origen en solicitudes que cambian datos.
- Manifiesto, paquete Android y recursos móviles de Expo, sin claves privadas.
  Las rutas administrativas de Metro quedan bloqueadas en el acceso público.
- Qwen3 se ejecuta en Ollama local. No se envía una clave al teléfono ni se usa
  un proveedor de IA en la nube.
- El acceso remoto desactiva el service worker para no conservar páginas privadas
  en su caché una vez que expire la sesión.

El servidor local en el puerto 3000 y Expo en el 8081 siguen disponibles para tu red.
El modo remoto usa los puertos locales 8787 (servidor compilado), 8788 (acceso privado),
8082 (Metro) y 8083 (recursos públicos de Expo). Los servicios remotos escuchan en loopback.

## Reiniciar o detener

Usa **Detener-SOULINK-Remoto.cmd** para detener la sesión, incluso si está en segundo plano. En la terminal del iniciador también puedes usar **Ctrl+C**. Si el iniciador indica que los puertos están ocupados, detén primero la sesión anterior.
Si se cerró, vuelve a abrir el archivo CMD y utiliza el QR y código nuevos.
El iniciador recompila SOULINK para incluir los últimos cambios antes de abrir los túneles.

La primera ejecución descarga cloudflared oficial y comprueba su SHA256 publicado
por GitHub. No modifica el router ni desactiva el firewall.

## Comprobaciones técnicas

- `node --test tests/remote-access.test.mjs`: acceso bloqueado sin sesión, código válido,
  atributos de cookie, origen de solicitudes y límite de intentos fallidos.
- El iniciador exige respuesta pública del acceso privado, un 401 de la API sin sesión,
  manifiesto correcto de Expo y descarga completa del paquete Android antes de generar el QR.
- `node scripts/expo-remote.mjs --open`: inicio directo si ya están preparados cloudflared
  y la compilación. Equivalente a `npm run expo:remote`.

Referencias: [Cloudflare Quick Tunnels](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/)
y [Expo CLI: dirección del servidor](https://docs.expo.dev/more/expo-cli/#server-url).
## Si Expo sigue mostrando una versión anterior

La versión 1.0.1 desactiva la caché HTTP de la vista Android y solicita una dirección
nueva en cada apertura, conservando el mismo origen y los datos locales.
En la app, **Configuración → Actualizar aplicación** permite volver a cargar la web.
La versión se muestra en esa misma sección.

Cuando también cambie el contenedor nativo, hay que preparar un paquete Expo nuevo:
`node scripts/expo-remote.mjs --refresh-expo`. Este modo necesita la sesión remota
activa; mantiene el enlace web, código y datos, y renueva solo el QR de Expo.
Utiliza los puertos 8084 y 8085. Cierra la experiencia anterior de Expo Go y escanea
el QR recién generado. Detener-SOULINK-Remoto.cmd detiene ambas partes de la sesión.