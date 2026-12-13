# Tus Ideas 3D

Sistema integral de gestión de Tus Ideas 3D. Versión 2.0 basada en la 1.37.

## Ejecutar

Con Node 22.12 o superior, ejecutá `npm ci` y `npm run dev`. Para generar la versión distribuible usá `npm run build`. El único archivo necesario es `dist/index.html`. Abrilo directamente para uso local o ejecutá `npm run preview` para probar la compilación en localhost. El index.html de la raíz es el punto de entrada de Vite.

React gestiona la interfaz, las pantallas, el catálogo y el historial. Algunos controles dinámicos de la versión anterior aún usan el DOM desde src/controller.js. Tailwind y CSS conservan el diseño. El PDF incluye logo y fuentes locales.

## Primer uso y datos

Completá los datos del emisor en Configuración. Antes de cambiar de equipo o dirección exportá un respaldo desde la aplicación anterior. En el mismo origen se intenta migrar tusIdeas3d de localStorage al abrir por primera vez. Si cambiaste de origen, importá el JSON desde Configuración. Importar reemplaza los registros locales. Usá solo respaldos propios de confianza.

IndexedDB guarda las colecciones en el navegador. Si dos pestañas escriben, la pestaña desactualizada avisa del conflicto. Exportá su respaldo antes de recargar. Borrar datos del navegador puede eliminar la base. Conservá copias fuera de GitHub. El repositorio no contiene registros comerciales ni credenciales de Google.

## Trasladar datos entre dispositivos

La integración con Google Drive está en pausa. Desde Configuración, exportá una copia de seguridad y usá Importar copia en el otro equipo. La importación reemplaza los datos locales. Conservá un respaldo previo de cada dispositivo.

## Publicación y pruebas

La salida es estática y admite subrutas. Este repositorio no publica la aplicación automáticamente. Usá un alojamiento HTTPS con acceso restringido y condiciones que permitan el uso comercial. Consultá los [límites de GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).

Después de compilar instalá Playwright para Python y Chromium con `python -m pip install playwright` y `python -m playwright install chromium`. Ejecutá `python tests/smoke.py`. La prueba usa registros ficticios sin enviar datos.

## Versión instalable y uso sin conexión

Con Node 22.12 o superior, ejecutá `npm ci` y `npm run build:pwa`. Publicá solo el contenido de dist en un origen HTTPS dedicado. Abrí la dirección con conexión en cada equipo, esperá que termine de cargar e instalá desde el menú del navegador. Con el sitio ya cargado se puede trabajar sin conexión. Para recibir actualizaciones cerrá todas las ventanas de la app y volvé a abrir con Internet. Probá la caché con `python tests/offline.py` después de compilar la PWA.

Para abrir directamente desde el disco, generá el HTML portátil con `npm run build`. Cada dirección tiene su propia base de datos. Exportá antes de cambiar de dirección o desinstalar. La instalación no agrega autenticación al sitio.

### Copias por sección

En Clientes, Catálogo, Presupuestos, Inventario, Producción y Configuración usá Exportar y enviá el JSON por un medio privado. En el equipo de destino abrí la misma sección y seleccioná Importar. Revisá el resumen antes de confirmar. Los registros coincidentes se actualizan y se conservan los demás. Configuración reemplaza los ajustes del negocio. Se exportan los datos guardados, no los borradores.

Importá Inventario antes de Producción para conservar las existencias. Los pedidos recalculan reservas y agregan materiales faltantes con stock cero. No descuentan nuevamente el consumo de pedidos terminados. Los presupuestos y pedidos se vinculan por identificador. Para una migración completa usá la copia general en Configuración.

## Cuenta de Google y Firestore

La app conserva el modo local de cada navegador. Con Google usa una base local independiente por UID y sincroniza con la colección talleres/principal/datos. Para la primera migración exportá la copia completa en modo local, iniciá sesión en el dispositivo principal y, solo cuando indique nube vacía, importá esa copia. Esperá el estado Sincronizado antes de abrir el otro dispositivo con cualquiera de las dos cuentas autorizadas. Cerrar sesión vuelve a la base local original. Usá dispositivos de confianza porque la caché del navegador persiste.

Antes de habilitar el uso real, restringí las reglas de Firestore a las dos cuentas administradoras con correo verificado y proveedor Google únicamente en datos, historial y copias dentro de talleres/principal. No habilites acceso público. Las credenciales administrativas nunca forman parte de la aplicación.

Cada revisión comparte una transacción para mantener los pedidos y reservas consistentes. Se envían los fragmentos modificados. Si dos equipos modifican la misma revisión, exportá los cambios pendientes, recuperá la nube y conciliá los datos. No hay fusión automática. Un cambio grande como una importación masiva puede superar el límite de transacción. Usá las copias por sección en ese caso. Para probar el protocolo con un servidor simulado ejecutá `node tests/cloud.mjs`.

## Historial y recuperación

Configuración muestra hasta 30 movimientos sincronizados. Las reglas de historial deben permitir a los administradores leer, crear y actualizar, validando author contra el correo autenticado y at contra request.time. Las colecciones datos y copias requieren lectura y escritura de esos administradores. Publicá las reglas antes de actualizar la app.

Cada transacción registra la versión previa, reutiliza bloques SHA-256 y retira los que dejan de tener referencias. La primera carga de una nube vacía solo registra el movimiento. La restauración reemplaza todo el taller y conserva a su vez el estado previo. Los cambios offline pueden agruparse al sincronizarse. El historial vive en el mismo proyecto, por lo que conviene exportar periódicamente un JSON externo. Probá la rotación con `node tests/history.mjs`.
