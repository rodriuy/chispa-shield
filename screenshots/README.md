# Capturas de Chispa Shield Lab

Las capturas del Lab son PNG tomados con Playwright y ejemplos sintéticos; muestran la interfaz en funcionamiento, no maquetas. `classroom-ai-generated.png` es la imagen ilustrativa usada por el Lab y no es una captura. Los recursos usan la identidad vectorial elegida para Chispa Shield y documentada en [`branding/ASSETS.md`](../branding/ASSETS.md); no incluyen un logo copiado de Chispa. Los permisos sobre las marcas Chispa y Chispa Shield siguen pendientes de confirmación por parte de quienes tengan los derechos.

## Capturas

| Archivo | Qué muestra |
|---|---|
| `home.png` | Inicio del Lab e indicadores de procesamiento local, estado experimental y transmisión. |
| `text-before-after.png` | Análisis real de texto y sanitización local candidata de una cédula uruguaya sintética. |
| `csv-before-after.png` | Sanitización candidata real de un CSV sintético con nombres. |
| `csv-blocked.png` | Bloqueo real de la política ante un registro sintético de calificaciones. |
| `pdf-result.png` | Reconstrucción local experimental real de un PDF escolar sintético; la comprobación del testigo QDF pasó en la misma prueba de navegador. |
| `pdf-blocked.png` | Bloqueo real de la política ante un PDF médico sintético. |
| `photo-blocked.png` | Bloqueo real de la API de imágenes con la escena de aula generada con IA; no se presenta como salida del detector. |
| `classroom-ai-generated.png` | Imagen de ejemplo generada con IA, no una captura del Lab; el equipo confirma que no representa personas reales. Shield la bloquea y no genera una copia sanitizada. |
| `desktop-1280x720.png` | Captura de página completa después de fijar el viewport de Chromium en 1280×720. El PNG mide 1280×737 porque la página completa supera la altura del viewport. |

Las capturas se tomaron el 2026-10-22 en Chromium, en el host local de desarrollo, con viewports de 1600×900 y 1280×720. `photo-blocked.png` se actualizó el 2026-10-23 para mostrar la nueva imagen de aula generada con IA. La mayoría usa el modo de página completa, por eso sus dimensiones en píxeles pueden superar las del viewport. En la ejecución original se observaron 0 solicitudes HTTP externas, 0 intentos de WebSocket externo y 0 errores de página. Se probaron texto local, TXT, CSV, el candidato de PDF escolar, bloqueos ante PDF dañado y médico, y el bloqueo de imágenes. No se probaron el tráfico del backend de Chispa, un dispositivo móvil físico ni archivos educativos reales.

La captura del PDF solo demuestra que este archivo sintético produjo un candidato visualmente legible y que no se encontró su identificador sintético en la salida QDF inspeccionada. No demuestra que el detector cubra todo el contenido ni que procese de forma segura cualquier PDF. Las capturas de texto y CSV también muestran ejemplos concretos; no implican que se detecten todos los datos sensibles.

No reutilices estas imágenes como prueba de precisión general, cumplimiento, anonimización completa o autorización para transmitir. Los derechos para redistribuir el logo y las capturas del proyecto deben confirmarse antes de una publicación pública.

La escena de aula mostrada en `photo-blocked.png` está generada con IA y el equipo confirma que no representa personas reales. Se usa solo como ejemplo visual; Shield la bloquea y no crea una versión sanitizada.
