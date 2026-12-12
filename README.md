# Tus Ideas 3D

Sistema integral de gestión de Tus Ideas 3D. Versión 2.0 basada en la 1.37.

## Ejecutar

Con Node 22.12 o superior, ejecutá `npm ci` y `npm run dev`. Para generar la versión distribuible usá `npm run build`. El único archivo necesario es `dist/index.html`. Abrilo directamente para uso local o ejecutá `npm run preview` para probar la compilación en localhost. El index.html de la raíz es el punto de entrada de Vite.

React gestiona la interfaz, las pantallas, el catálogo, el historial y Drive. Algunos controles dinámicos de la versión anterior aún usan el DOM desde src/controller.js. Tailwind y CSS conservan el diseño. El PDF incluye logo y fuentes locales.

## Primer uso y datos

Completá los datos del emisor en Configuración. Antes de cambiar de equipo o dirección exportá un respaldo desde la aplicación anterior. En el mismo origen se intenta migrar tusIdeas3d de localStorage al abrir por primera vez. Si cambiaste de origen, importá el JSON desde Configuración. Importar reemplaza los registros locales. Usá solo respaldos propios de confianza.

IndexedDB guarda las colecciones en el navegador. Si dos pestañas escriben, la pestaña desactualizada avisa del conflicto. Exportá su respaldo antes de recargar. Borrar datos del navegador puede eliminar la base. Conservá copias fuera de GitHub. El repositorio no contiene registros comerciales ni credenciales de Google.

## Google Drive opcional

1. En [Google Cloud](https://console.cloud.google.com/) elegí un proyecto y habilitá Google Drive API. En Google Auth Platform configurá la pantalla de consentimiento y el acceso drive.appdata. Si la app está en prueba, agregá tu cuenta como usuario de prueba.
2. Creá un cliente OAuth de aplicación web. Registrá como origen JavaScript autorizado la dirección HTTPS de la aplicación sin ruta o http://localhost:4173 para la vista previa local. El archivo abierto con file:// no admite este inicio de sesión.
3. Copiá `.env.example` como `.env` junto a package.json. Completá `VITE_GOOGLE_CLIENT_ID` con el ID público terminado en .apps.googleusercontent.com. Reiniciá Vite o volvé a compilar y distribuí la misma compilación a ambos equipos. No subas .env a Git. Si la variable está vacía, podés ingresar el ID desde Configuración → Google Drive. La cuenta sugerida es opcional y se recuerda en cada navegador. Presioná Preparar conexión y luego Conectar con Google. Nunca ingreses un secreto de cliente. El token solo vive en memoria.
4. En el equipo que ya contiene tus datos, elegí Subir versión local. En el otro usá el mismo ID y la misma cuenta. Exportá un respaldo y restaurá la última versión antes de editar. Subí los cambios al terminar. Solo se transfieren registros guardados.
5. Si dos equipos editaron en paralelo, guardá ambos respaldos y reconciliá los cambios manualmente. Las copias automáticas son opcionales. Al activarlas se sube la base actual y luego se envía una versión cinco segundos después del último guardado mientras la sesión esté abierta. La aplicación consulta Drive antes de subir y cada minuto de inactividad. Si detecta una versión distinta o falla la conexión, pausa las copias. Verificá el estado antes de cerrar. No hay fusión automática ni descarga sin confirmación. Evitá editar en simultáneo. Si Google vence la sesión, volvé a conectar y activá de nuevo las copias. Cada envío crea un JSON privado en appDataFolder. Se muestran las últimas 20 versiones. Las anteriores siguen ocupando espacio. Límite por envío de esta versión de 4,8 MB, incluidas fotos. Borrar datos locales no elimina las copias en Drive.

## Publicación y pruebas

La salida es estática y admite subrutas. Este repositorio no publica la aplicación automáticamente. Usá un alojamiento HTTPS con acceso restringido y condiciones que permitan el uso comercial. Consultá los [límites de GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).

Después de compilar instalá Playwright para Python y Chromium con `python -m pip install playwright` y `python -m playwright install chromium`. Ejecutá `python tests/smoke.py`. La prueba usa registros ficticios y simula Google sin enviar datos.

## Acceso manual alternativo

En Configuración → Google Drive → Acceso manual con token temporal podés usar un token de acceso OAuth vigente del mismo proyecto con permiso exclusivo `drive.appdata`. Al conectarte se vacía el campo. El token permanece en memoria hasta desconectar, recargar o recibir un rechazo de sesión. Al vencer, ingresá otro o usá Conectar con Google. No lo incluyas en archivos, GitHub ni mensajes.

## Versión instalable y uso sin conexión

Con Node 22.12 o superior, ejecutá `npm ci` y `npm run build:pwa`. Publicá solo el contenido de dist en un origen HTTPS dedicado. Abrí la dirección con conexión en cada equipo, esperá que termine de cargar e instalá desde el menú del navegador. Con el sitio ya cargado se puede trabajar sin conexión. Para recibir actualizaciones cerrá todas las ventanas de la app y volvé a abrir con Internet. Probá la caché con `python tests/offline.py` después de compilar la PWA.

Para abrir directamente desde el disco, generá el HTML portátil con `npm run build`. Drive requiere HTTPS o localhost. Cada dirección tiene su propia base de datos. Exportá antes de cambiar de dirección o desinstalar. Las copias de Drive se restauran manualmente y requieren conexión. La instalación no agrega autenticación al sitio.
