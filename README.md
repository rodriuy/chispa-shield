<p align="center">
  <img src="branding/chispa-shield-completo.svg" alt="Logo de Chispa Shield" width="280" />
</p>

<p align="center"><span>Español</span> · <a href="README.en.md">English</a></p>

# Chispa Shield

### ¿Qué información compartimos cuando usamos inteligencia artificial?

El 14 y 15 de octubre de 2026 participamos en **EduIA Conf**, organizado por Ceibal. Fuimos a conversar sobre las posibilidades de la inteligencia artificial en la educación, pero volvimos pensando también en sus riesgos.

En varias conversaciones apareció una preocupación: ¿qué pasa con la información que compartimos cuando usamos IA?

En las tareas escolares, los documentos que se usan para preparar una clase pueden incluir nombres, cédulas o calificaciones de estudiantes. Nos preguntamos si podíamos detectar parte de esa información antes de que una aplicación la enviara a otro servicio. La privacidad no debería depender solo de que cada persona recuerde revisar cada archivo: las herramientas también necesitan barreras.

Somos tres creadores de Chispa Shield: Rodrigo Rodríguez, Belén Viana y Felicia Millán, estudiantes de Artigas, Uruguay. Rodrigo trabajó principalmente en la implementación en código; Belén y Felicia, en la ideación, la investigación, la ejecución y el desarrollo. Son responsabilidades distintas dentro del mismo proyecto.

A partir de esa pregunta empezamos a investigar y a probar ideas. Contamos el proceso, lo que nos funcionó y lo que todavía no pudimos resolver en [Cómo lo hicimos](COMO_LO_HICIMOS.md).

*Aclaración: Chispa Shield es una iniciativa independiente del equipo de Chispa. Nuestra participación en EduIA Conf no implica respaldo ni validación de Ceibal.*

Chispa Shield es un motor experimental en TypeScript que analiza contenido localmente y, en algunos casos, produce una copia modificada o bloquea el procesamiento. Queremos compartir lo que aprendimos y también dejar claros los problemas que todavía no resolvimos.

> **Estado experimental:** `validated: false` · `transmittable: false`. Puede omitir datos sensibles y todavía no está validado para procesar datos personales reales ni autorizar transmisiones. Ningún resultado —original o procesado— autoriza a enviar o almacenar el contenido. Las fotografías siguen bloqueadas.

## Una prueba real en el Lab

La siguiente captura muestra una ejecución local de las APIs reales con texto ficticio. El resultado es experimental; no demuestra que el motor detecte todos los datos sensibles ni que sea seguro compartir el texto procesado.

![Comparación real en Chispa Shield Lab: texto ficticio antes del análisis y resultado experimental después](screenshots/text-before-after.png)

Otras salidas reales del Lab: un registro escolar bloqueado, un PDF médico bloqueado y una fotografía bloqueada. La captura de fotografía usa una escena de aula generada con IA —el equipo confirma que no representa personas reales— como entrada local de ejemplo. El motor no ejecuta detección visual: la API aplica la política de bloqueo. La imagen no es una demostración de protección facial.

<p>
  <img src="screenshots/csv-blocked.png" alt="Chispa Shield Lab bloquea un CSV ficticio con calificaciones escolares" width="600" />
  <img src="screenshots/photo-blocked.png" alt="Chispa Shield Lab bloquea una fotografía porque la protección visual no está validada" width="600" />
</p>

También podés ver el [bloqueo real de un PDF médico ficticio](screenshots/pdf-blocked.png).

## Qué hace hoy

| Contenido | Estado actual |
|---|---|
| Texto | Análisis y sanitización experimental con detectores deterministas y heurísticas contextuales. Hay falsos negativos medidos. |
| TXT y CSV | Lectura y procesamiento local con límites. Los registros escolares o médicos pueden bloquearse por política. |
| PDF | Ruta experimental para un subconjunto acotado. Escaneos, OCR incierto, diferencias entre capas y estructuras no compatibles se bloquean. |
| Fotografías | Bloqueadas para transmisión. La detección de caras y cabezas no está validada. |
| Otros formatos | DOCX, XLSX, PPTX, audio, SVG, HEIC, GIF y formatos desconocidos se bloquean en las rutas del motor que los reciben. |

El núcleo no depende obligatoriamente de Firebase ni de servicios de IA. Los recursos opcionales de PDF/OCR se preparan localmente; el procesamiento no los descarga desde un CDN. Esto no demuestra que toda integración sea silenciosa en red: hay que revisar el tráfico de cada aplicación que lo use.

## Probarlo desde la raíz del repositorio

Se necesita Node.js 22.12 o posterior. Desde un checkout de Chispa Shield:

```sh
npm ci
npm run check
npm run example
```

`npm run example` ejecuta un ejemplo sintético de análisis y seudonimización en memoria. La salida no es autorización para compartir contenido.

Para abrir el laboratorio local:

```sh
npm run lab
```

Después abrí `http://127.0.0.1:4179`. El Lab usa las APIs reales del paquete y no persiste ni transmite el texto o los archivos de la demostración. Para compilarlo y correr las pruebas de Chromium:

```sh
npm run lab:build
npm run lab:test
```

El Lab sirve para observar algunos recorridos, no para probar cobertura general ni uso en un dispositivo móvil físico.

## Cómo está armado

- **Núcleo textual:** normalización, detección limitada, evaluación de riesgo, políticas y sanitización.
- **Archivos:** analizadores locales de TXT y CSV y un procesador experimental de PDF en navegador.
- **Módulos opcionales:** OCR y herramientas visuales experimentales. Las imágenes permanecen bloqueadas; no habilitan transmisión.
- **Integración:** una aplicación que use Shield debe añadir sus propias barreras de salida y validar también en su backend. Un resultado `analyzed` o `sanitized` no es un permiso para enviar contenido.

La [arquitectura](docs/ARCHITECTURE.md), la [API](docs/API.md) y el [modelo de amenazas](THREAT_MODEL.md) describen los detalles y los supuestos.

## Lo que medimos y lo que falta

**25 de octubre — nueva evaluación contextual.** En el mismo conjunto reservado de 110 textos sintéticos, el motor basado en el PR #5 cubrió **24 de 80 casos sensibles (30 %)** y el candidato del PR #6 cubrió **69 de 80 (86,25 %)**, según el criterio de detección y política del experimento. La mejora no elimina los errores: el candidato **no bloqueó 5 de 30 casos críticos**, y las relaciones familiares siguen siendo difíciles (4 de 10 reconocidas). Las etiquetas no tuvieron revisión humana independiente y estas cifras **no prueban protección de datos reales**. Guardamos el método, los resultados desfavorables, el costo en tiempo de ejecución y las versiones comparadas en **[Cómo fue mejorando Chispa Shield](docs/PROGRESO.md)**.

El siguiente párrafo corresponde a un **experimento distinto y anterior**; sus porcentajes no son directamente comparables con el sprint del 25 de octubre.

La evaluación de Fase 8 usó un conjunto diagnóstico sintético de 35 casos preparado por el equipo para esa evaluación; no tuvo revisión humana independiente. En esa muestra, el detector exacto de nombres obtuvo 4 verdaderos positivos y 5 falsos negativos (recall 44,4 %); salud obtuvo 1 verdadero positivo y 3 falsos negativos (recall 25 %). Las comprobaciones contextuales omitieron las dos relaciones familiares y los dos identificadores indirectos. La política permitió 4 de 8 casos etiquetados para bloqueo y 3 de 14 etiquetados para sanitización.

Son resultados de ese conjunto pequeño, no estimaciones de rendimiento en documentos reales. No construimos una cifra única de “efectividad”. El [informe de benchmarks](benchmarks/PHASE8_REPORT.md) explica el método, los conteos y sus límites.

La protección visual tampoco está validada: las pruebas de YuNet, MODNet y HOG no establecen cobertura de caras o cabezas en fotos reales. El soporte PDF es estrecho y la incertidumbre de OCR bloquea. Además, la aplicación Chispa tiene rutas como Portafolio y Corrector que no están cubiertas integralmente por Shield. El [modelo de amenazas](THREAT_MODEL.md) enumera también riesgos como clientes manipulados, extensiones del navegador y reidentificación por contexto.

## Documentación

- [API](docs/API.md) · [Arquitectura](docs/ARCHITECTURE.md) · [Modelo de amenazas](THREAT_MODEL.md)
- [Limitaciones conocidas](LIMITATIONS.md) · [Evolución y resultados](docs/PROGRESO.md) · [Benchmarks de Fase 8](benchmarks/PHASE8_REPORT.md)
- [Lab y capturas](lab/README.md) · [Procedencia de capturas](screenshots/README.md)
- [Cómo lo hicimos](COMO_LO_HICIMOS.md) · [Créditos en inglés](CREDITS.en.md) · [How We Built It](HOW_WE_BUILT_IT.md)
- [Inventario de licencias y recursos](LICENSES.md) · [Decisión de licencia](docs/LICENSE_REVIEW.md)
- [Créditos](CREDITS.md) · [Marcas](TRADEMARKS.md) · [Identidad visual](branding/ASSETS.md)
- [Contribuir](CONTRIBUTING.md) · [Seguridad](SECURITY.md)
- [English README](README.en.md)

## Equipo y atribución

La atribución pública elegida es **Chispa — Rodrigo Rodríguez, Belén Viana y Felicia Millán.** El detalle de contribuciones y la diferencia entre crédito y titularidad legal están en [Créditos](CREDITS.md).

Ta! Soluciones Digitales es el nombre comercial bajo el que desarrollamos proyectos ([tahecho.uy](https://tahecho.uy)); no lo presentamos por ese solo hecho como titular jurídico del código. La información disponible no registra una cesión de derechos a ese nombre comercial. Los tres autores declararon compartir los derechos del software en igualdad de condiciones. Los detalles están en [atribución y derechos](docs/ATTRIBUTION_REVIEW.md).

**Licencia:** el código y la documentación originales de Chispa Shield se distribuyen bajo [Apache License 2.0](LICENSE), con los derechos compartidos por Rodrigo Rodríguez, Belén Viana y Felicia Millán. La licencia del software no concede derechos sobre las marcas ni los logos: consultá [NOTICE](NOTICE), [marcas](TRADEMARKS.md) e [inventario de terceros](LICENSES.md). La publicación del código para estudiar y contribuir **no** significa que Shield esté listo para proteger datos personales reales. Sigue con `validated: false` y `transmittable: false`. El campo `private: true` evita publicar accidentalmente el paquete en npm; no controla la visibilidad de GitHub.
