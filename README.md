# Soulink

Demo educativa en español con perfiles ficticios, biblioteca, experiencias paso a paso, registros, ajustes locales, Soulink Cards y una integración de IA del lado del servidor.

## Ejecutar

Requiere Node.js 22.13 o superior. Ejecuta `npm install` y `npm run dev`. `npm run build` produce un Worker de Cloudflare en `dist/server`.

## Activar la IA

1. Crea una clave en tu cuenta del proveedor OpenAI con acceso y saldo para el modelo elegido.
2. Para desarrollo, copia `.dev.vars.example` a `.dev.vars` y configura `OPENAI_API_KEY` y `OPENAI_MODEL`. Reinicia el servidor.
3. En Sites, configura los mismos valores como variables de servidor, con la clave marcada como secreto. Nunca los añadas al código ni uses `NEXT_PUBLIC_`.
4. Usa Crear actividad → Generar con IA. El estado se comprueba en `/api/ai`; no devuelve secretos.

La integración usa [Responses API y salidas estructuradas](https://developers.openai.com/api/docs/guides/structured-outputs). El modelo es configurable. Sin configuración devuelve 503 con una explicación; nunca presenta las plantillas como generación de IA. `store:false` desactiva el almacenamiento de la respuesta para recuperación; no es una garantía de retención cero del proveedor. Las llamadas envían edad, preferencias, habilidades, objetivos y resultados categóricos, sin el alias del perfil. El texto libre podría contener información personal: usa solo datos ficticios en la demo.

La clave permanece en Cloudflare Workers. Se valida origen, tipo y tamaño de solicitudes, perfil y salida del modelo. No hay credenciales en el cliente. El sitio debe mantenerse privado: no tiene autenticación propia, autorización por rol, consentimiento para datos reales, límites persistentes de uso ni auditoría para producción. La revisión de una persona adulta sigue siendo necesaria.

## Datos y modo sin conexión

El almacenamiento de recursos para uso sin conexión está habilitado en la demo publicada. En desarrollo (`npm run dev`) se desactiva para evitar que los módulos de Vite sustituyan hojas CSS en la caché. Si una versión anterior dejó la página local sin estilos, abre `http://localhost:3000/repair.html` y pulsa «Volver a Soulink»: solo retira el service worker de Soulink y las cachés `soulink-shell-*`; conserva perfiles y resultados en `localStorage`.

Los perfiles, actividades y resultados se conservan en `localStorage` del dispositivo. El service worker guarda la interfaz y sus recursos; se necesita una primera carga con conexión y que el navegador permita almacenamiento. Los registros y biblioteca funcionan localmente; la IA requiere conexión. No existe sincronización entre escuela y familia. El selector de rol demuestra perspectivas, no es un control de acceso. El almacenamiento local no está cifrado por la aplicación. Borrar los datos del sitio en el navegador elimina los registros.

Soulink Adapt aplica reglas explícitas a la última observación para proponer minutos, pasos y pausas. El servidor incorpora hasta ocho observaciones en cada generación; no entrena el modelo. Las plantillas incluidas están etiquetadas como ejemplos.

## Validación

`npm run build` y `npx tsc --noEmit`. Las pruebas de contrato en `tests/ai.test.ts` verifican ausencia de configuración, entradas, origen, errores del proveedor, redacción del alias y salida estructurada mediante respuestas simuladas. La prueba real del proveedor requiere una clave, no incluida. El navegador y WebMCP no se pudieron verificar en este entorno.

Herramienta de apoyo educativo: no diagnostica ni sustituye a profesionales.
