# Abrir SOULINK en Expo Go

**Desde otra red o datos móviles:** usa **Iniciar-SOULINK-Remoto.cmd**.
Genera un QR temporal con código de acceso. Consulta [LEEME-Remoto.md](LEEME-Remoto.md).
Los pasos siguientes corresponden al modo de red local.

1. Abre **Iniciar-SOULINK-Expo-Go.cmd** en esta carpeta.
2. Conecta Android al Wi-Fi del mismo router que la computadora.
3. En **Expo Go**, elige **Scan QR code** y escanea el QR que abre el iniciador.
4. Mantén la computadora encendida y el iniciador abierto.

El iniciador arranca el servidor web en el puerto 3000 y Metro en el 8081.
Comprueba el manifiesto y el paquete Android antes de generar el QR `exp://`.
Reutiliza servidores de SOULINK que ya estén funcionando; no cierra procesos ajenos.
El QR está en `outputs/SOULINK-Expo-Go.html`, `.svg` y `.gif`.
Si cambia la red/IP, cierra el iniciador anterior y vuelve a ejecutarlo.

## Qué incluye

Este proyecto usa Expo SDK 57 y `react-native-webview`, incluido en Expo Go.
La interfaz actual, con sus imágenes y navegación, se muestra en una vista web
integrada. Incluye márgenes de seguridad, pantalla de carga, reintento de
conexión y soporte del botón Atrás de Android para formularios y secciones.
No es una reescritura completa de las pantallas con componentes React Native.

Los datos se guardan en el almacenamiento local de la vista integrada. El
almacenamiento de Expo Go es distinto del de Chrome: los datos anteriores de
Chrome se conservan, pero no se importan automáticamente a Expo Go.

Qwen3 4B se ejecuta en Ollama en la computadora y `.dev.vars` solo contiene su
dirección y nombre de modelo. No se envía una clave ni se usa una API en la nube.
El paquete móvil contiene únicamente la dirección del servidor SOULINK; la
computadora debe mantener abiertos SOULINK y Ollama.

## Si no abre

- Usa una versión de Expo Go compatible con **SDK 57**. Descarga la versión
  oficial para Android en [expo.dev/go](https://expo.dev/go).
- Escanea **el QR de Expo Go**, no el anterior destinado a Chrome.
- Comprueba que el teléfono no esté en una red de invitados que aísle dispositivos.
- Permite Node en el firewall para tu red local; no desactives el firewall.
- Una dirección `localhost` no funciona desde el teléfono.
- Si los puertos 3000 u 8081 están ocupados por otro proyecto, cierra su terminal.
- No basta iniciar un túnel de Metro: la vista integrada también necesita llegar
  al servidor de la aplicación. Esta entrega está preparada para la misma red local.

## Desarrollo

El proyecto Expo está separado en `expo/`; la web conserva sus dependencias.
Con Node.js 22.13 o posterior y pnpm:

```powershell
cd expo
pnpm install --frozen-lockfile --config.node-linker=hoisted
pnpm typecheck
pnpm test
cd ..
node scripts/expo-go.mjs --open
```

Se utiliza la instalación `hoisted` para que Metro resuelva las dependencias en
Windows. El iniciador calcula automáticamente la IPv4 de la red. Con varias
interfaces, `SOULINK_HOST` permite elegir una IPv4 de la computadora.
No añadas claves a la configuración Expo, a variables públicas ni al cliente.

## Verificación

- TypeScript del cliente móvil y pruebas de resolución de dirección/orígenes.
- Manifiesto Expo Go Android: HTTP 200, SDK 57, SOULINK y servidor local correctos.
- Paquete de desarrollo Android servido por Metro y exportación de producción
  Android/Hermes completados.
- Clave privada ausente del manifiesto y del paquete móvil de desarrollo.
- Puente Atrás comprobado con una vista Android simulada: cierra el formulario y
  vuelve al inicio; sin errores de JavaScript.
- QR decodificado y verificado contra la dirección de Metro.

Falta la comprobación en un teléfono Android físico. No se generó un APK
independiente ni se publicó la aplicación en internet.

Referencias oficiales: [WebView en Expo Go](https://docs.expo.dev/versions/v57.0.0/sdk/webview/),
[iniciar Expo](https://docs.expo.dev/get-started/start-developing/).