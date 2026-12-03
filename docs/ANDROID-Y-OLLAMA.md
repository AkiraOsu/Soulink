# SOULINK en Android y Ollama local

## Inicio local

Ejecuta `Iniciar-SOULINK-Android.cmd` y escanea el QR con la cámara del teléfono.
El teléfono y la computadora deben estar en la misma red; conserva SOULINK y
Ollama abiertos en la computadora. También puedes iniciar la web desde la raíz:

```powershell
npm ci
npm run dev
```

La aplicación web usa React y TypeScript con Vinext/Vite. Expo Go es una opción
separada que envuelve la misma web; no es necesaria para abrir la aplicación en
Chrome ni se genera un APK.

## Qwen3 4B con Ollama

SOULINK envía las solicitudes desde su backend a la API local de Ollama
`http://localhost:11434/api/chat`. No usa proveedores de IA en la nube ni una
clave API. En PowerShell, comprueba el modelo e inicia Ollama:

```powershell
ollama list
ollama pull qwen3:4b
```

`ollama pull` solo hace falta si `qwen3:4b` no aparece en la lista. Ollama debe
estar abierto en la misma computadora que ejecuta SOULINK. La aplicación verifica
la conexión y el modelo al cargar y muestra su estado en Configuración.

## Ajustes para respuesta rápida

Qwen3 4B es el modelo predeterminado para priorizar velocidad y un uso moderado
de memoria en equipos como una laptop con 16 GB de RAM. Cada solicitud limita el
contexto a 8192 tokens y Ollama conserva el modelo cargado durante 10 minutos
después de usarlo, para evitar la demora de volver a cargarlo entre actividades.
La primera respuesta después de abrir Ollama todavía puede tardar más mientras
el modelo se carga.

Para comprobar si Ollama está usando la GPU, ejecuta `ollama ps` mientras
preparas una actividad. Si indica que el modelo se ejecuta en CPU, actualiza
Ollama y sus controladores NVIDIA; la memoria disponible y otros programas
abiertos también pueden afectar la velocidad.

La configuración local está en `.dev.vars`, un archivo ignorado por Git:

```text
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=qwen3:4b
```

Si no existe, copia `.dev.vars.example` a `.dev.vars`. Reinicia el servidor de
desarrollo después de cambiar estos valores. Las solicitudes se validan en el
backend con un esquema JSON: se comprueban los campos, las opciones, las
respuestas y el resultado de cada operación aritmética. Solo se generan retos
matemáticos cuando el adulto los solicita. Las actividades pueden ofrecer
opciones interactivas con una devolución específica para cada elección, y la
respuesta incluye los materiales y pasos de preparación. Los textos del adulto
se envían separados de las instrucciones internas. El nombre del perfil no se
envía al modelo y la respuesta no ejecuta código.

Cuando se abre SOULINK desde Android, el teléfono solo necesita acceder al
servidor web de la computadora; no necesita conectarse al puerto 11434. El
modelo y sus datos permanecen en la computadora. Mantén el resultado generado
bajo revisión adulta antes de realizar la actividad.

## Funciones educativas y datos

- Los ejemplos, perfiles y registros existentes se conservan.
- Los perfiles y registros se guardan localmente en el dispositivo navegador.
- La actividad generada puede incluir opciones interactivas y una devolución
  específica para cada elección; las opciones pueden ser exploratorias, sin
  calificar las respuestas.
- La actividad incluye los materiales y los pasos necesarios para prepararla.
- Los retos de matemáticas solo se generan cuando el adulto los solicita.
- Las preguntas de reflexión no tienen respuestas correctas ni incorrectas.
- La IA propone contenido; no diagnostica ni recomienda tratamientos.
