# SOULINK en Android

Esta version es una aplicacion web adaptada a Android. Se abre con Chrome desde
un QR; no necesita Expo Go. El codigo esta en esta carpeta, no en el ZIP antiguo.

## Abrir ahora

1. Conecta el telefono al Wi-Fi del mismo router que la computadora.
   La computadora puede estar conectada por Ethernet.
2. Abre Iniciar-SOULINK-Android.cmd. Inicia el servidor si hace falta y abre el QR.
3. Escanea el QR con la camara de Android y abre el enlace en Chrome.
4. Manten la computadora encendida y SOULINK ejecutandose.

El QR se guarda en outputs/SOULINK-Android.html, .svg y .gif.
El iniciador comprueba que la aplicacion responda antes de crear el QR y utiliza
la IP local actual. Si cambia la red, vuelve a ejecutarlo. Con varias interfaces,
puedes indicar la IPv4 de la computadora mediante SOULINK_HOST.

Desde una terminal con Node.js 22.13 o posterior:

```powershell
npm ci
npm run android
```

El puerto es 3000. Si ya hay otra aplicacion en ese puerto, el inicio falla sin
cerrar procesos ajenos. Windows debe permitir Node en la red local; no desactives
el firewall. Una red Wi-Fi de invitados puede impedir la comunicacion con el PC.

## Alcance

- Crear perfiles y registrar resultados funciona tambien en HTTP local Android.
- La navegacion movil se cierra al seleccionar una seccion.
- Se ajustaron controles tactiles, ventanas y pantallas estrechas.
- Se evita el fallo EBUSY de OneDrive al vigilar archivos en Windows.
- Se completaron el manifiesto y los iconos para una futura publicacion HTTPS.

Esta entrega sirve la aplicacion desde la computadora; no es un APK. La
instalacion completa como PWA y el service worker requieren HTTPS en el telefono.
No se promete un arranque sin conexion desde esta direccion HTTP local.
Los perfiles se guardan por dispositivo y direccion: no se sincronizan con el PC.
La generacion de IA requiere conexion y una configuracion valida del proveedor;
se configuro DeepSeek con la clave privada. La autenticacion funciona; la generacion requiere recargar el saldo de DeepSeek.

## Verificacion del 27 de septiembre de 2026

- TypeScript sin errores y compilacion de produccion completada.
- 14 pruebas automaticas aprobadas, incluyendo IDs sin crypto.randomUUID.
- Chrome con emulacion Pixel 7, acceso HTTP real a la IP local: creacion de
  perfil, registro de resultado y conservacion de ambos al recargar.
- Sin errores JavaScript ni desbordamiento horizontal en 320, 360 y 412 px.
- Servidor local responde con HTTP 200. Falta comprobarlo en un telefono fisico.

Documentacion: https://developer.mozilla.org/en-US/docs/Web/API/Crypto/randomUUID

## Rediseño y proveedor

Consulta [ANDROID-Y-DEEPSEEK.md](docs/ANDROID-Y-DEEPSEEK.md) para el diseño actual, la configuración y el resultado de las pruebas.
