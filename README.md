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
3. En Configuración → Google Drive pegá el ID público terminado en .apps.googleusercontent.com. Presioná Preparar conexión y luego Conectar con Google. Nunca ingreses un secreto de cliente. El token solo vive en memoria.
4. En el equipo que ya contiene tus datos, elegí Subir versión local. En el otro usá el mismo ID y la misma cuenta. Exportá un respaldo y restaurá la última versión antes de editar. Subí los cambios al terminar. Solo se transfieren registros guardados.
5. Si dos equipos editaron en paralelo, guardá ambos respaldos y reconciliá los cambios manualmente. No hay fusión ni sincronización de fondo. Cada envío crea un JSON privado en appDataFolder. Se muestran las últimas 20 versiones. Las anteriores siguen ocupando espacio. Límite por envío de esta versión de 4,8 MB, incluidas fotos. Borrar datos locales no elimina las copias en Drive.

## Publicación y pruebas

La salida es estática y admite subrutas. Este repositorio no publica la aplicación automáticamente. Usá un alojamiento HTTPS con acceso restringido y condiciones que permitan el uso comercial. Consultá los [límites de GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).

Después de compilar instalá Playwright para Python y Chromium con `python -m pip install playwright` y `python -m playwright install chromium`. Ejecutá `python tests/smoke.py`. La prueba usa registros ficticios y simula Google sin enviar datos.
