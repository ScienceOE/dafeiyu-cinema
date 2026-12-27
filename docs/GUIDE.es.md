# Dafeiyu Cinema — guía rápida

Dafeiyu Cinema es un plugin personal de afición para DeepSeek Harness. No es un plugin oficial de DeepSeek. El autor lo desarrolla y mantiene en solitario y no acepta desarrollo externo, mantenimiento externo, pull requests externos, mantenimiento conjunto ni solicitudes de funciones. Puedes hacer un fork bajo la licencia MIT para tu propio uso.

**Alcance del soporte:** este es un plugin de código abierto mantenido personalmente, y solo se garantizan los entornos verificados por el autor. Si aparecen problemas de instalación o funcionamiento en otros sistemas, navegadores o entornos de sitios web, resuélvelos por tu cuenta, crea un fork y modifícalo, o pide ayuda a un agente local. El autor no proporciona adaptación para entornos concretos, no atiende solicitudes de funciones ni ofrece soporte de mantenimiento.

## Empezar a ver

1. Instala el Release que coincida con tu versión de DSH. Esta compilación de compatibilidad es para el paquete oficial `@deepseek-ai/dsh@0.3.0-rc.5` y se verificó en su interfaz Web aislada: instalación, inicio del cine con ocho canales, apertura de canales, vista localizada de error/reintento, cierre del canal actual, confirmación y cancelación de Cerrar todos los canales, liberación del navegador privado y relanzamiento en frío. En esa ejecución los sitios externos no proporcionaron fotogramas, por lo que no se confirmó la reproducción de vídeo en directo en DSH `0.3.0-rc.5`. La compilación principal `1.7.0` es para DSH `0.4.x` y se probó en la compilación de desarrollo de DSH Desktop `0.4.0-rc.1`. No instales ambas compilaciones a la vez.
2. Haz clic en **Dafeiyu Cinema** en la barra lateral de DSH.
3. Elige uno de los ocho canales e inicia sesión, busca o navega en la página propia de ese sitio dentro del panel. Cada canal tiene su propia pestaña; los canales abiertos siguen cargados al cambiar de uno a otro.

El plugin es solo un visor y un puente de entrada para las páginas oficiales de los sitios. No actúa como proxy ni descarga vídeo; tampoco elude muros de pago, DRM ni CAPTCHA.

## Controles

- **Ratón y panel táctil:** los movimientos del puntero, el clic, el clic derecho, el doble/triple clic y el desplazamiento sobre la imagen se reenvían al sitio. Los campos de texto se pueden enfocar haciendo clic en la imagen.
- **Teclado:** después de hacer clic en la imagen, lo que escribas y los atajos de teclado compatibles se envían al sitio. Pulsa `Ctrl+Shift+Tab` para liberar la captura del teclado; también funciona cuando se muestra un mensaje de error.
- **Pegar:** usa el atajo de pegado habitual o pega desde el menú contextual. Solo se envía texto plano, hasta 2048 caracteres. No se pegan imágenes, texto enriquecido ni archivos, y el sitio recibe el texto insertado en lugar de un evento `paste` nativo.
- **Barra de herramientas:** los botones de atrás, adelante, inicio y recargar actúan sobre el canal actual.
- **Salir y volver:** al abandonar un canal, se pausan los elementos de audio/vídeo en reproducción y las instancias de WebAudio en ejecución. Al volver, solo se reanudan los medios y los contextos de audio que este plugin pausó; los medios que ya tenías pausados siguen pausados.
- **Cierre y limpieza automática:** **Cerrar canal** en la barra cierra la página actual y vuelve al inicio; **Cerrar todos los canales** pide confirmación. Al cerrar el último canal también se cierra el navegador privado sin cerrar la sesión. Un canal sin espectadores se libera automáticamente a los 15 minutos aproximadamente (comprobación cada 30 segundos); si se vuelve a abrir dentro de ese plazo, se reutiliza la página existente.
- **Errores:** una página o una transmisión fallida muestra un error con **Reintentar**. Reintentar también reinicia el navegador privado si su canal de control ha dejado de responder.

## Retención del inicio de sesión

El plugin mantiene su propio perfil de navegador local y un CookieVault cifrado. Una cookie recibe un **mínimo de unos seis días** a partir del primer guardado de ese valor. Se conserva una caducidad más larga fijada por el sitio; una caducidad más corta en el navegador dentro de ese mínimo se renueva durante las instantáneas periódicas. Volver a iniciar sesión o recibir un nuevo valor de cookie inicia una nueva ventana de seis días. El sitio aún puede invalidar la sesión en su servidor o exigir que vuelvas a iniciar sesión.

El mínimo se aplica a las cookies que gestiona este plugin. Web Storage, Service Workers e IndexedDB no se copian entre Edge y Chrome. La copia de seguridad utiliza la DPAPI de Windows en Windows y un archivo de clave local en las demás plataformas. No es un almacén de secretos respaldado por hardware.

## Conviene saber

- Bilibili, Douyin, Tencent Video y Kuaishou alcanzaron el estado listo con fotogramas de imagen en la prueba aislada con Edge que realizó el autor. Twitch, Netflix, YouTube y TikTok sufrieron tiempos de espera agotados, restablecimientos de conexión o una página regional «Not Available», por lo que la reproducción real de vídeo en esos cuatro sitios **no está confirmada**. La disponibilidad depende de tu red, tu cuenta, tu región, tu suscripción, el DRM y las comprobaciones del navegador que realice el sitio.
- El audio se reproduce en el proceso de Edge o Chrome en segundo plano; no se transporta en los fotogramas JPEG. La imagen del panel es una transmisión de pantalla JPEG en directo, por lo que la nitidez del texto y la fluidez del movimiento son inferiores a las de un navegador nativo.
- Los clics izquierdos normales en enlaces HTTP(S) permitidos que abrirían una ventana emergente (`target="_blank"` o un destino con nombre sin ningún `iframe`, `frame`, `embed` u `object` coincidente) se abren en el mismo canal después de que los controladores del sitio hayan tenido la oportunidad de cancelar la apertura. Los clics ya impedidos, los clics con teclas modificadoras, las descargas, `_self`/`_parent`/`_top` y los destinos que coinciden con un frame con nombre ya existente se dejan al navegador; `window.open(HTTP(S) URL)` sigue abriendo en el mismo canal de inmediato. Los flujos de OAuth basados en ventanas emergentes que consultan repetidamente un identificador de ventana emergente separado o necesitan características de ventana adicionales pueden no funcionar.
- El plugin no envía telemetría, no añade herramientas para el modelo y no incluye el contenido de las páginas ni la entrada en prompts ni en los registros de Session. Las pulsaciones de teclas y el texto pegado se reenvían al sitio seleccionado como entrada normal de la página, así que no introduzcas secretos en una página en la que no confíes.

## Más información

[English README](https://github.com/ScienceOE/dafeiyu-cinema/blob/compat/dsh-0.3.0-rc.5/README.md) · [简体中文说明](https://github.com/ScienceOE/dafeiyu-cinema/blob/compat/dsh-0.3.0-rc.5/README.zh.md) · [한국어 안내](https://github.com/ScienceOE/dafeiyu-cinema/blob/compat/dsh-0.3.0-rc.5/README.ko.md) · [Документация](https://github.com/ScienceOE/dafeiyu-cinema/blob/compat/dsh-0.3.0-rc.5/README.ru.md) · [Guía en español](https://github.com/ScienceOE/dafeiyu-cinema/blob/compat/dsh-0.3.0-rc.5/README.es.md)

La documentación completa enumera todos los canales, los detalles de privacidad, la estructura de archivos, la evidencia de verificación y los límites conocidos.
