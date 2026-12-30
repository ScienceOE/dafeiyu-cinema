# Dafeiyu Cinema

[English](README.md) | [简体中文](README.zh.md) | [한국어](README.ko.md) | [Русский](README.ru.md) | **Español**

**Tu agente está ocupado. Deja que el pez juegue un rato.**

Un plugin de cine de código abierto para la barra lateral de DeepSeek Harness. Haz clic en **Dafeiyu Cinema** en la barra lateral de DSH, elige uno de los ocho canales de vídeo o de retransmisiones en directo e inicia sesión, busca y mira en la propia página de cada sitio dentro del espacio de trabajo de DSH.

> Paquete: **`dafeiyu-cinema`** · licencia MITNC-1.1. No es un plugin oficial de DeepSeek y no está afiliado a ninguna de las plataformas de vídeo.
>
> **Elige primero la compilación según tu versión de DSH:**
>
> | Tu DSH | Instala este paquete | Etiqueta npm | GitHub Release |
> | --- | --- | --- | --- |
> | oficial `@deepseek-ai/dsh@0.3.0-rc.5` | `dafeiyu-cinema@1.7.2-dsh0.3.0-rc.5` | `latest` | `v1.7.2-dsh0.3.0-rc.5` |
> | compilación de desarrollo de DSH Desktop `0.4.1-alpha.1` | `dafeiyu-cinema@1.7.4` | `next` | `v1.7.4` |
>
> **Instala solo una compilación.** `npm install dafeiyu-cinema` sin versión instala npm `latest`, que es la compilación para el DSH oficial `0.3.0-rc.5`. Para DSH Desktop `0.4.1-alpha.1`, usa `dafeiyu-cinema@next`, `dafeiyu-cinema@1.7.4` o el GitHub Release `v1.7.4`.
>
> **Proyecto personal:** desarrollado y mantenido únicamente por su autor. No se aceptan desarrollo externo, mantenimiento externo, pull requests externos, mantenimiento conjunto ni ofertas de terceros para asumir el mantenimiento. GitHub Issues y Discussions están cerrados. Puedes hacer un fork bajo la licencia MITNC-1.1 para tu propio uso, pero el proyecto original no fusionará cambios externos.
>
> **Alcance del soporte:** este es un plugin de código abierto mantenido personalmente, y solo se garantizan los entornos verificados por el autor. Si aparecen problemas de instalación o funcionamiento en otros sistemas, navegadores o entornos de sitios web, resuélvelos por tu cuenta, crea un fork y modifícalo, o pide ayuda a un agente local. El autor no proporciona adaptación para entornos concretos, no atiende solicitudes de funciones ni ofrece soporte de mantenimiento.

## Canales compatibles

| Canal | Página principal | Notas |
| --- | --- | --- |
| Bilibili | https://www.bilibili.com/ | Animación, conocimiento y series |
| Douyin | https://www.douyin.com/ | Vídeos cortos y retransmisiones en directo |
| Tencent Video | https://v.qq.com/ | Series, programas de variedades y películas |
| Kuaishou | https://www.kuaishou.com/ | Vídeos cortos y retransmisiones en directo |
| Twitch | https://www.twitch.tv/ | Retransmisiones en directo de videojuegos a nivel mundial |
| Netflix | https://www.netflix.com/ | Películas, series y documentales; disponibilidad sujeta a la región, la suscripción y el DRM |
| YouTube | https://www.youtube.com/ | Vídeos de creadores, música y retransmisiones en directo |
| TikTok | https://www.tiktok.com/ | Vídeos cortos y contenido de creadores |

El plugin solo abre las páginas propias de cada sitio en un navegador local. No actúa como proxy, ni descarga ni piratea vídeo, y no elude DRM, muros de pago, restricciones regionales ni CAPTCHA. El inicio de sesión, las membresías, los derechos de autor, la calidad y los CAPTCHA dependen de cada sitio.

> **Sobre los canales internacionales:** Twitch, Netflix, YouTube y TikTok pueden verse afectados por redes regionales, la región de la cuenta, la suscripción, el DRM, las restricciones de los sitios a los navegadores sin interfaz (headless) o los rediseños de los sitios. **Que se abra la página principal no garantiza que el vídeo se reproduzca.** Si una página no se carga, el plugin muestra un error y puedes volver a intentarlo más tarde.
>
> Durante las pruebas de 1.5.x en el entorno de red del autor, los cuatro sitios originales alcanzaron el estado listo con normalidad. En los cuatro sitios más recientes se agotó el tiempo de espera o se reinició la conexión o, en el caso de Netflix, apareció una página regional «Not Available». Por lo tanto, su reproducción real de vídeo **no quedó confirmada**. El plugin ofrece accesos a las páginas oficiales de los sitios; la disponibilidad depende de tu red y de las condiciones de tu cuenta.

## Características

- **Ocho canales:** cada canal tiene su propia pestaña. Al cambiar de canal, la página permanece en segundo plano; al abandonar un canal, se pausan los elementos de audio/vídeo en reproducción y las instancias de WebAudio en ejecución, y al volver se reanuda únicamente el contenido multimedia que este plugin pausó.
- **Gestión de memoria de canales:** la barra del canal actual incluye **Cerrar canal**; la pantalla de inicio muestra los canales abiertos y **Cerrar todos los canales**, con confirmación. Al cerrar el último canal o todos ellos, se guarda primero una instantánea cifrada final de cookies y después se cierra todo el navegador privado, mientras DSH y el plugin siguen activados. Los canales sin espectadores se liberan automáticamente a los 15 minutos aproximadamente (comprobación cada 30 segundos); si vuelves antes, se reutiliza la página ya abierta. Cerrar una página no cierra la sesión.
- **Cinco idiomas:** la interfaz del plugin y la documentación están disponibles en inglés, chino simplificado, coreano, ruso y español. La página de inicio predeterminada del repositorio está en inglés. La interfaz sigue la selección de idioma de DSH; el coreano se suministra con este plugin como paquete de idiomas adicional.
- **Edge primero, Chrome como alternativa:** en Windows, el plugin prefiere el Microsoft Edge instalado y recurre a Google Chrome cuando no encuentra Edge. `DSH_DAFEIYU_BROWSER` anula la elección. Edge y Chrome usan directorios de perfil distintos, de modo que no pueden bloquear ni detener el proceso de navegador del otro.
- **Transmisión adaptativa:** el intervalo objetivo es de unos **40 ms** mientras la imagen cambia de forma continua o tras una entrada reciente, y vuelve a **75 ms** cuando la página está inactiva. La calidad JPEG se mantiene en **95**. Cada suscriptor conserva como máximo un fotograma más reciente pendiente y respeta la contrapresión (backpressure).
- **Errores de transmisión reintentables:** los fallos repetidos al iniciar la transmisión de pantalla muestran un error localizado con **Reintentar** en lugar de limitarse a escribir en un registro. El presupuesto total de reintentos de inicio es de unos 16 segundos.
- **Recuperación del navegador:** si al cerrar o crear una pestaña el canal de control del navegador está cerrado o no responde, **Reintentar** cierra ese navegador privado, descarta sus pestañas e inicia uno nuevo.
- **Entrada:** el ratón, el clic derecho, el doble/triple clic, la rueda, el teclado, el texto del IME y el pegado se reenvían al navegador del cine mediante una ruta local autenticada. `Ctrl+Shift+Tab` libera la captura del teclado, incluso mientras se muestra una capa de error superpuesta. El pegado es solo de texto plano (hasta 2048 caracteres); no emite el evento `paste` nativo del sitio ni incluye imágenes o texto enriquecido.
- **Retención del inicio de sesión de unos seis días:** las cookies de los sitios se guardan en un perfil de navegador privado y en una copia de seguridad cifrada, y pueden restaurarse al alternar entre Edge y Chrome. Los detalles figuran a continuación.

## Instalación

### Requisitos

- Windows. `1.7.4` añade recuperación automática para un navegador headless privado residual: antes de iniciar, el Host busca un proceso principal de navegador cuyo `--user-data-dir` coincida exactamente con el directorio de perfil del cine; si su punto de control sigue disponible se reconecta y, si no, lo cierra correctamente antes de arrancar una instancia nueva. `browser.pid` ahora solo se borra cuando ese proceso ya no existe. Las nuevas pruebas de recuperación se ejecutan con un Edge headless real y los archivos de estado eliminados. Los puntos de entrada, los canales y `engines.dsh` no cambian respecto a `1.7.3`.
- Microsoft Edge o Google Chrome deben estar instalados localmente. No hay CDN pública, dependencia de npm en tiempo de ejecución ni script de instalación. Otras plataformas de escritorio, como macOS y Linux, no se han verificado individualmente en una GUI real.

### Instalación desde npm

| Tu DSH | Comando | Instala |
| --- | --- | --- |
| oficial `@deepseek-ai/dsh@0.3.0-rc.5` | `npm install dafeiyu-cinema@latest` o `npm install dafeiyu-cinema@1.7.2-dsh0.3.0-rc.5` | `1.7.2-dsh0.3.0-rc.5` |
| compilación de desarrollo de DSH Desktop `0.4.1-alpha.1` | `npm install dafeiyu-cinema@next` o `npm install dafeiyu-cinema@1.7.4` | `1.7.4` |

`npm install dafeiyu-cinema` sin versión equivale a `@latest`: instala la compilación para el DSH oficial `0.3.0-rc.5`, **no** la de DSH Desktop `0.4.1-alpha.1`.

### Instalación desde el código fuente de GitHub

Elige el par que coincida con tu versión de DSH.

**DSH oficial `@deepseek-ai/dsh@0.3.0-rc.5` → paquete `dafeiyu-cinema@1.7.2-dsh0.3.0-rc.5`** (Release [`v1.7.2-dsh0.3.0-rc.5`](https://github.com/ScienceOE/dafeiyu-cinema/releases/tag/v1.7.2-dsh0.3.0-rc.5), rama `compat/dsh-0.3.0-rc.5`):

```powershell
git clone --branch v1.7.2-dsh0.3.0-rc.5 --depth 1 https://github.com/ScienceOE/dafeiyu-cinema.git
cd dafeiyu-cinema
npm pack
```

Se genera `dafeiyu-cinema-1.7.2-dsh0.3.0-rc.5.tgz`.

**Compilación de desarrollo de DSH Desktop `0.4.1-alpha.1` → paquete `dafeiyu-cinema@1.7.4`** (Release [`v1.7.4`](https://github.com/ScienceOE/dafeiyu-cinema/releases/tag/v1.7.4), rama `main`):

```powershell
git clone --branch v1.7.4 --depth 1 https://github.com/ScienceOE/dafeiyu-cinema.git
cd dafeiyu-cinema
npm pack
```

Se genera `dafeiyu-cinema-1.7.4.tgz`.

Después, instala el archivo generado para tu versión de DSH mediante el gestor de plugins de DSH (archivo local). También puedes usar la instalación desde directorio local y seleccionar la raíz del repositorio ya descargado que contiene `package.json`; luego activa **Dafeiyu Cinema**. Instala solo una compilación. No edites manualmente el `package.json` ni el `cordis.patch.yml` del perfil.

### Instalación desde un GitHub Release

| Tu DSH | Descarga este archivo |
| --- | --- |
| oficial `@deepseek-ai/dsh@0.3.0-rc.5` | Release [`v1.7.2-dsh0.3.0-rc.5`](https://github.com/ScienceOE/dafeiyu-cinema/releases/tag/v1.7.2-dsh0.3.0-rc.5) → `dafeiyu-cinema-1.7.2-dsh0.3.0-rc.5.tgz` |
| compilación de desarrollo de DSH Desktop `0.4.1-alpha.1` | Release [`v1.7.4`](https://github.com/ScienceOE/dafeiyu-cinema/releases/tag/v1.7.4) → `dafeiyu-cinema-1.7.4.tgz` |

Instala el `.tgz` descargado mediante el gestor de plugins de DSH (archivo local).

DSH `0.3.0-rc.4` es una versión anterior: usa el Release independiente `v1.6.0-dsh0.3.0-rc.4` y la rama `compat/dsh-0.3.0-rc.4`.

Después de actualizar o modificar el código del Host, vuelve a cargar el plugin y confirma qué navegador se está ejecutando realmente. DSH puede almacenar en caché los módulos CommonJS ya cargados; esta versión usa un nombre de archivo del Host con número de versión (`host-1.7.0.cjs`).

## Retención del inicio de sesión: unos seis días como mínimo

- **La copia de seguridad incluye las cookies de red de los sitios que almacena el navegador del cine, tanto las cookies de inicio de sesión como las que no lo son, por ejemplo, las de analítica o preferencias.** No se filtra por nombre ni por finalidad. Todas comparten una única copia de seguridad cifrada con las reglas de caducidad y restauración que se describen a continuación.
- Una cookie nueva o rotada obtiene un **mínimo de seis días** a partir de su primer guardado. Ver de nuevo el mismo valor no lo amplía. Cuando un sitio reemite una cookie con un valor nuevo o vuelves a iniciar sesión, el plazo mínimo se reinicia.
- **Se conserva una caducidad más larga fijada por el sitio.** Una caducidad local más corta se amplía hasta el mínimo. Si el sitio invalida la sesión en el servidor, borra las cookies o te pide que vuelvas a iniciar sesión, siguen aplicándose sus reglas.
- **Se actualiza el navegador en ejecución, no solo se restaura al inicio.** Mientras una cookie está dentro de ese mínimo de seis días, cada instantánea periódica comprueba su caducidad en el navegador. Si esa caducidad es más corta que el mínimo, el Host vuelve a escribir el mínimo mediante la API de cookies de Chromium y omite las cookies ya ampliadas en las instantáneas posteriores. Una cookie con una caducidad muy corta que venza de forma natural entre instantáneas puede recuperarse desde la bóveda mientras siga vigente el mínimo; una eliminación explícita anterior a su caducidad natural se respeta en lugar de deshacerse una y otra vez.
- Un apagado normal realiza una instantánea cifrada final. Durante el funcionamiento, el Host comprueba cada cinco segundos, pero solo escribe cuando cambian realmente el estado o la caducidad de las cookies. En Windows, DPAPI se ejecuta en un proceso hijo asíncrono para no bloquear el bucle de eventos del Host de DSH.
- Si una copia de seguridad antigua no se puede leer, descifrar ni restaurar, el Host conserva el archivo original, deja de sobrescribirlo y marca el estado como degradado en lugar de reemplazarlo por una instantánea vacía. En un arranque normal, la bóveda es la fuente autoritativa y puede reemplazar valores obsoletos de un perfil de motor más antiguo. Tras una recuperación tardía de una lectura fallida durante el inicio, solo se restauran las cookies que faltan, se conservan los valores activos más recientes y la caducidad más larga del mismo valor, y no se escribe nada hasta que la restauración en el navegador se completa con éxito.

Se trata de un mínimo para las cookies, no de una garantía de que todos los sitios mantengan la sesión iniciada en cualquier región, política de control de riesgos o condición de la cuenta. Web Storage, Service Workers e IndexedDB no se copian entre motores.

## Por qué la transmisión de pantalla

La primera versión utilizaba directamente el `<webview>` restringido oficial de DSH Desktop, pero su contenido invitado era una partición temporal en el mismo proceso y perdía las sesiones iniciadas al salir de DSH. Para que un navegador separado conserve las sesiones iniciadas, el plugin renderiza cada sitio en un proceso local de Edge o Chrome y envía la imagen al panel:

1. Chromium exporta JPEG mediante `Page.startScreencast` con calidad 95. El Host conserva el fotograma más reciente y regula su cadencia; después lo envía por SSE a través de la ruta autenticada `webServer` de DSH, `/dafeiyu-cinema/api/events`, al cliente de DSH con la sesión iniciada.
2. El cliente decodifica por completo cada mapa de bits antes de dibujarlo en un canvas, de modo que los fotogramas antiguos y nuevos nunca se mezclan. Cada suscriptor conserva como máximo un fotograma más reciente pendiente, y un cliente lento no puede hacer que el Host acumule una cantidad ilimitada de datos JPEG en cola.
3. El ratón, la rueda, el teclado, el texto del IME y el pegado regresan por la ruta autenticada al Host, que los convierte en eventos Input de Chromium DevTools. La cola de entrada está acotada y agrupa los movimientos consecutivos del ratón. Al abandonar un canal, se descarta la entrada obsoleta y se conservan los eventos de liberación.
4. El audio no viaja en los fotogramas JPEG; el navegador en segundo plano lo gestiona directamente. La nitidez del texto y la fluidez del movimiento siguen por debajo de las de un navegador nativo; esto no es WebRTC ni streaming de vídeo por hardware.

El renderizado seguro requiere un navegador y unas API web razonablemente recientes. El plugin no tiene ningún paso de compilación propio de la página; su cliente usa directamente `createElement` nativo de React. Los resultados principales de las pruebas de regresión figuran a continuación.

## Privacidad y seguridad

- El plugin no envía telemetría, no inyecta contenido de los sitios en el modelo y no añade herramientas para el modelo, prompts ni eventos de Session.
- Las rutas HTTP del Host usan `auth: 'required'`; solo puede acceder a ellas un cliente local de DSH autenticado. El puerto de control de DevTools lo asigna el navegador en loopback, y su dirección de control no se comunica a las páginas visitadas ni al frontend de DSH.
- El renderizador solo recibe fotogramas, título, URL, estado de carga/historial y avisos locales. Los valores de las cookies solo se tratan entre el Host, el navegador y la biblioteca de cifrado; nunca entran en el estado de React, la interfaz, la documentación del proyecto ni los registros.
- Las pulsaciones de teclas, el texto del IME y el texto pegado que introduces explícitamente se transmiten mediante la ruta local autenticada y la memoria del Host hasta el navegador del cine, pero no se escriben en los registros del plugin, las sesiones, la telemetría ni el contexto del modelo. El plugin no rellena automáticamente las contraseñas guardadas.
- Windows cifra la copia de seguridad con la DPAPI del usuario actual; las demás plataformas usan una clave local aleatoria AES-256-GCM. La copia de seguridad es `$DSH_HOME/dafeiyu-cinema/cookie-vault.bin`, y el directorio del perfil también contiene la base de datos de cookies propia del navegador. Son protecciones locales a nivel de usuario, no una clave de hardware ni una defensa frente a un proceso malicioso que se ejecute como el mismo usuario del sistema.
- Los clics izquierdos normales en enlaces HTTP(S) permitidos que solicitan abrir una nueva ventana emergente se redirigen al canal actual. Esto abarca `target="_blank"` y otros destinos con nombre no reservados cuando la página no tiene ningún `iframe`, `frame`, `embed` u `object` con un nombre que coincida. El listener de compatibilidad de captura a nivel de ventana se ejecuta antes que los controladores del sitio y suprime la ventana emergente nativa sin detener la propagación ni exponerles su propia cancelación. Rastrea la cancelación mediante `preventDefault()` (incluidas las llamadas por `Event.prototype`) y el método heredado `returnValue = false`, y aplaza la navegación por el canal actual a la siguiente tarea para que la cancelación del sitio la impida. Los clics que el sitio ya haya impedido, los clics con teclas modificadoras, las descargas, `_self`/`_parent`/`_top`, los destinos que coinciden con un frame con nombre ya existente y las direcciones que no sean HTTP(S) se dejan al navegador. Las URL HTTP(S) pasadas a `window.open` se abren de inmediato en el canal actual (la función devuelve la ventana actual); los flujos de OAuth basados en ventanas emergentes que consultan repetidamente un identificador de ventana separado o dependen de características de ventana adicionales pueden no funcionar. Las ventanas emergentes abiertas por otras vías no se muestran en el panel.
- El Host presenta una identidad coherente de Chrome de escritorio: la cadena User-Agent, las sugerencias `userAgentMetadata` / `Sec-CH-UA`, `navigator.platform` y los campos derivados de arquitectura, número de bits y versión son coherentes entre sí, sin `Headless` ni marcas exclusivas de Edge. El binario en ejecución sigue siendo Edge cuando se selecciona Edge; se trata de una sustitución de compatibilidad, no de una garantía de que los sitios la acepten ni de que todos los detalles de versión del sistema operativo sean nativos.

## Archivos

- `client.js`: panel principal de React del lado del navegador, ocho canales, diccionarios en cinco idiomas, canvas, proxy de entrada, barras de herramientas, estilos de tema, referencia a la ilustración de la ballena y vistas de error.
- `host-1.7.0.cjs`: servicio de navegador local del Host, selección de Edge como primera opción y Chrome como alternativa, directorios de perfil aislados por motor y reasociación de PID verificada, rutas SSE y de comandos, CookieVault con reescritura de la caducidad en tiempo de ejecución, DPAPI asíncrona, cadencia adaptativa de fotogramas de 40/75 ms, estado de fallo de la transmisión, reenvío de entrada por CDP, identidad coherente del navegador, pausa y reanudación precisas de medios/WebAudio, compatibilidad con ventanas emergentes, recuperación tras reinicio y limpieza, cierre explícito de canales, liberación del navegador inactivo y monitorización de red CDP a demanda.
- `index.js`: registra las rutas `webServer` del Host y el ciclo de vida.
- `README.md`, `README.zh.md`, `README.ko.md`, `README.ru.md`, `README.es.md`: documentación en cinco idiomas; este archivo está en español.
- `docs/GUIDE*.md`: guías breves de inicio rápido en cinco idiomas, usadas como documento de descripción general predeterminado del gestor de plugins en lugar de las extensas notas de verificación.
- `package.json`, `cordis.patch.yml`, `assets/deepseek-whale.png` (ilustración de inicio optimizada de 360×640, unos 233 KB), `icon.svg`, `locale/*.json` (títulos, descripciones y puntos de entrada de detalle del gestor de plugins en cinco idiomas), `LICENSE`.

## Resumen de verificación

El desarrollo y la verificación utilizan directorios de perfil temporales, páginas de prueba de bucle local propias y **cookies sintéticas**, nunca cookies ni credenciales de cuentas reales. Lo siguiente es un resumen mantenido manualmente, no una suite de pruebas completa incluida con el paquete.

- **Recuperación automática del navegador residual en 1.7.4 (30-12-2026):** en pruebas aisladas con un Edge headless real se inició el navegador privado del cine y luego se borraron `browser.pid` y `DevToolsActivePort`; el nuevo Host descubrió el proceso por su `--user-data-dir` exacto, se reconectó, restauró ambos archivos de estado y confirmó que CDP funcionaba. Un navegador residual sin punto de control utilizable se cerró de forma segura y se sustituyó por una instancia nueva; la liberación normal terminó el navegador adoptado. En el panel del cine de DSH Desktop `0.4.1-alpha.1` para Windows en ejecución, tras cerrar el navegador huérfano, Bilibili cargó y al hacer clic en una tarjeta de vídeo se navegó a la página del vídeo. Queda sin verificar la reproducción real de vídeo en un perfil sin sesión de Bilibili.
- **Compatibilidad con DSH `0.4.1-alpha.1` (2026-12-30):** `1.7.3` solo actualiza `engines.dsh` a `^0.4.1-alpha.1` y renueva la documentación y la versión del paquete; la lógica de ejecución es la misma que la de `1.7.2`. En la versión de escritorio DSH `0.4.1-alpha.1` para Windows se confirmó que el plugin está habilitado y activo, que la ruta del Host `/dafeiyu-cinema/api` está registrada con autenticación y que el panel principal y la entrada de la barra lateral están registrados y activos. En esta pasada no se volvieron a comprobar uno por uno la reproducción en los sitios, la entrada, el audio ni la retención de sesión.
- **Ciclo de memoria y reducción de eventos en 1.7.0:** la aceptación en la compilación de desarrollo de DSH Desktop `0.4.0-rc.1` + Edge real verificó la apertura de canales y fotogramas en vivo, el cierre del canal actual y de todos los canales con confirmación/cancelación, la liberación completa del navegador privado con el número de procesos de vuelta a cero, la reutilización de la página tibia dentro de la ventana de inactividad, el relanzamiento en frío y el cierre del último canal desde la barra. Las pruebas aisladas con Edge real cubrieron la instantánea final de cookies sintéticas y su restauración tras relanzar, la ruta de liberación inactiva de 15 minutos con un temporizador acelerado, cierre/relanzamiento/cierre total explícitos, clasificación de errores de navegación, `Runtime.evaluate` sin eventos Runtime y monitorización de red a demanda. En una prueba de fondo sintético con ruido, los eventos CDP bajaron cerca del 97,6% y la CPU del Host cerca del 88%; no se midió una mejora clara de la cadencia de fotogramas en primer plano. No se volvieron a validar cargas prolongadas con varios sitios, la regresión de entrada/audio en los ocho sitios ni la conservación de sesiones de cuentas reales en el servidor.
- **Compatibilidad con la compilación de desarrollo de DSH `0.4.0-rc.1` (27-12-2026):** el paquete `1.6.0`, sin cambios de código ni reconstrucción, se ha confirmado compatible con la actualización de la compilación de desarrollo de DSH Desktop `0.4.0-rc.1` en el entorno Windows + Edge verificado por el autor. La inspección en tiempo de ejecución confirmó que el plugin está habilitado y activo; una prueba de humo en una ventana real abrió la página de inicio del cine con sus ocho canales y un canal de Bilibili, cuya página real se mostró correctamente con fotogramas actualizados en tiempo real. En `rc.1` solo se realizó esta prueba de humo; no se volvieron a probar uno por uno otros sitios, la entrada, el audio, la reproducción de vídeo, la conservación de sesión ni la recuperación de errores. La compilación compatible para el DSH oficial `0.3.0-rc.5` se versiona, acepta y publica por separado.
- **Localización de 1.5.2:** los diccionarios en inglés, chino simplificado, coreano, ruso y español tienen conjuntos de claves idénticos. El cambio de idioma y los documentos de detalle del plugin localizados se verificaron en entornos de DSH aislados; el inglés es la página de inicio del repositorio.
- **Correcciones de cookies, medios y navegador de 1.6.0:** en un Edge real aislado, una cookie sintética no de sesión con una validez de una hora se amplió una sola vez hasta su mínimo de seis días, las instantáneas posteriores no realizaron ninguna escritura adicional y un reinicio restauró la caducidad posterior desde la bóveda DPAPI. Al abandonar un canal, se suspendió el WebAudio en ejecución y se pausaron los elementos de audio del DOM y los elementos de audio desconectados del DOM que estaban en reproducción, sin alterar los medios que el usuario ya tenía pausados; al volver, solo se reanudaron los objetos pausados por el plugin. Un clic de confianza en un enlace `target="_blank"` llegó al listener del sitio y provocó la navegación del canal del panel. El UA, las cabeceras de solicitud `Sec-CH-UA` y `navigator.userAgentData` coincidieron en Chrome 159 sin marcas de Edge. Un tiempo de espera de CDP inyectado durante el reintento sustituyó al navegador colgado y generó una pestaña lista en unos 3,3 segundos. Las pruebas de procesos reasociados confirmaron actualizaciones del estado de salida ordenada, la verificación de la titularidad mediante la línea de comandos y que no se envía ninguna señal a un proceso que no corresponde. Las comprobaciones posteriores abarcaron una ruta de perfil con caracteres no ASCII, la verificación de titularidad por la ruta exacta en lugar de por prefijo, la cancelación tardía a nivel de ventana, la redirección al canal actual de un destino con nombre inexistente, la revocación de la titularidad tras una pausa o suspensión explícita posterior y una activación que aumenta de forma monótona entre reintentos para que una pausa obsoleta no pudiera detener el reemplazo.
- **Canales de 1.5.0:** las ocho definiciones de canal, los diccionarios en cinco idiomas y la lista blanca de canales del Host pasan las pruebas. Un Edge aislado real cargó los cuatro sitios originales (Bilibili, Douyin, Tencent Video, Kuaishou) hasta el estado listo con fotogramas JPEG válidos de `1280×760`. En la red de desarrollo, Twitch y YouTube agotaron el tiempo de espera o restablecieron la conexión, TikTok restableció la conexión y Netflix devolvió una página regional «Not Available» sin título ni vídeo, por lo que los nuevos sitios no se marcaron como verificados para la reproducción.
- **Transmisión adaptativa de 1.4.0:** en la misma página con animación continua en un Edge real, la cadencia fija de 75 ms produjo unos 12,0 fps y la compilación adaptativa unos 20,3 fps. El p50 del intervalo entre fotogramas mejoró de 83,7 ms a 49,9 ms, y el p95, de 89,2 ms a 53,4 ms. Los cambios continuos entran en el nivel de 40 ms; cuando se detiene la animación, no se envían nuevos fotogramas y el objetivo vuelve a 75 ms; una entrada devuelve de inmediato la modalidad rápida durante unos 0,9 segundos. Un paquete de cliente real en Edge verificó el doble/triple clic, la rueda, el encolado de la entrada, NumpadEnter, AltGr, la salida del foco y el reintento de errores.
- **Errores de transmisión de 1.4.0:** un modelo que inyecta cinco fallos consecutivos de `Page.startScreencast` emite `stream-failed`; el cliente real muestra un error localizado, cierra el SSE fallido y el reintento establece una nueva transmisión.
- **Datos y fiabilidad de 1.3.1:** pasan las reglas de mínimo de cookies, de no ampliación del mismo valor, de reinicio al recibir un valor nuevo, de omisión de cookies caducadas y de caducidad corta/larga. Con fallos de descifrado simulados o formatos corruptos, la copia de seguridad original se conserva byte a byte; la recuperación restaura las cookies antiguas que faltan y conserva los valores activos más recientes y la caducidad más larga. DPAPI se ejecuta ahora de forma asíncrona mientras el bucle de eventos sigue procesando temporizadores. Las comprobaciones con Edge real cubren la fragmentación de UTF-8, la apertura concurrente, el fallo de inicio, el cambio de tamaño adaptativo y las pausas del navegador.
- **Entornos de versiones históricas:** las validaciones de 1.3.0/1.4.0 se realizaron con el Edge del sistema de Windows, perfiles de inicio de sesión persistentes y una sesión de Bilibili ya existente a la vista. Esas capturas de pantalla y esos datos de ejecución de cuentas reales no se incluyen en el repositorio público. Las compilaciones principales de 1.4.0 y 1.5.x están destinadas a DSH `0.4.0-alpha.1`; `0.3.0-rc.4` y `0.3.0-rc.5` usan sus propias ramas de compatibilidad y README.
- **Límites conocidos:** no se realizó una espera de seis días en tiempo real; la estabilidad y las pruebas de estrés de larga duración, las pruebas de escucha de audio (no se transmite audio; el navegador en segundo plano gestiona el sonido por sí mismo), las distintas redes regionales, cuentas y DRM, y todos los flujos de cada sitio no se han verificado por completo. El pegado desde el portapapeles es solo de texto plano y no genera un evento paste nativo. Los flujos de OAuth basados en ventanas emergentes que dependen de un identificador de ventana separado o de características de ventana pueden no funcionar. La asignación de identidad de Chrome para macOS y Linux solo se ha comprobado con pruebas unitarias, no en sistemas reales.

## Proyecto personal y mantenimiento

Este es el proyecto personal de afición del autor. **No acepta desarrollo externo, mantenimiento externo, pull requests externos, mantenimiento conjunto ni ofertas de terceros para asumir el mantenimiento, y no atiende solicitudes de funciones.** Las secciones de GitHub Issues, Discussions, Projects y Wiki están deshabilitadas. El código tiene licencia MITNC-1.1, por lo que puedes hacer un fork para tu propio uso, pero el proyecto original no fusionará cambios externos.

Para el mantenimiento local, el autor utiliza un `DSH_HOME` temporal y directorios de perfil de navegador independientes; nunca utiliza cuentas reales ni cookies de producción para las pruebas automatizadas. Las cuentas personales, avatares, apodos, recomendaciones, nombres de usuario y rutas locales, identificadores de sesión, tokens y otra información privada se eliminan de los registros, capturas de pantalla, grabaciones y datos de prueba antes de cualquier commit.

## Licencia

El código está licenciado bajo la [Licencia MITNC-1.1](./LICENSE). Los nombres de los sitios, las marcas, el contenido de vídeo y los servicios pertenecen a sus respectivos propietarios. Este proyecto no tiene ninguna afiliación oficial con DeepSeek, Bilibili, Douyin, Tencent Video, Kuaishou, Twitch, Netflix, YouTube ni TikTok.
