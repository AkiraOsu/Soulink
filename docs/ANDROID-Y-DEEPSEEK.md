# Diseño móvil y conexión a DeepSeek

## Abrir

Ejecuta `Iniciar-SOULINK-Android.cmd` y escanea el QR desde Android.
La computadora debe seguir encendida; el teléfono debe estar conectado al
Wi-Fi del mismo router. El QR sigue apuntando a la misma aplicación local.

## Cambios

- Navegación inferior en Android y lateral en escritorio.
- Inicio con una actividad destacada, lista de propuestas y acceso a adaptación.
- Formularios como paneles inferiores, controles táctiles y búsqueda de actividades.
- Tres portadas locales en WebP reemplazan los emojis. Los pasos de emociones
  muestran las tarjetas ilustradas y conservan sus etiquetas de texto.
- Se conservan los perfiles, actividades y resultados del almacenamiento local.
  El perfil seleccionado también se conserva al recargar.

Las imágenes, su procedencia y los prompts están en [IMAGENES.md](IMAGENES.md).
Son imágenes ilustrativas, no fotografías de los perfiles del usuario.

## DeepSeek

La clave se configura solo en `.dev.vars`, archivo ignorado por Git:

```text
DEEPSEEK_API_KEY=tu_clave_privada
DEEPSEEK_MODEL=deepseek-flash
```

Reinicia el servidor después de cambiar la clave o el modelo. No escribas claves
en archivos `.example`, componentes, mensajes de error ni variables públicas.
La integración utiliza `https://api.deepseek.com/chat/completions`, salida JSON y
validación local de la respuesta. Los mensajes originales del proveedor nunca
se devuelven al navegador.

El usuario autorizó explícitamente enviar la edad, objetivo, intereses,
habilidades, preferencias, apoyos, los últimos resultados y las instrucciones a
adaptar. Se omiten el nombre y campos ajenos al contrato educativo. La interfaz
informa del envío antes de preparar o adaptar una actividad.

Referencias oficiales:
- [Chat completions](https://api-docs.deepseek.com/api/create-chat-completion/)
- [Salida JSON](https://api-docs.deepseek.com/guides/json_mode/)

## Verificación

- TypeScript y compilación de producción: correctos.
- 14 pruebas automáticas: correctas.
- Chrome simulando Pixel 7: navegación, búsqueda, imágenes, creación de perfil,
  registro de resultados y conservación al recargar: correctos.
- Vista de 320, 360 y 412 px y escritorio: sin desbordamiento horizontal.
- Recorrido de creación con respuesta de prueba: correcto. El error de saldo
  mantiene el formulario y se muestra en texto claro.
- Clave ausente de los archivos públicos y del bundle del navegador.

La autenticación real de DeepSeek respondió HTTP 200. La creación real de una
actividad con un perfil ficticio respondió falta de saldo (HTTP 402 del
proveedor, presentado como `insufficient_quota` por la aplicación). Es necesario
recargar la cuenta de DeepSeek para generar nuevas propuestas. No se presenta
una respuesta de prueba como contenido generado por el servicio real.

Las actividades incluidas, los perfiles y el registro de resultados funcionan
sin llamar a DeepSeek. La comprobación física en el teléfono sigue a cargo del
usuario; se verificó en el navegador con emulación Android.