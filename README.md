<p align="center">
  <img src="branding/chispa-shield-completo.svg" alt="Logo de Chispa Shield" width="280" />
</p>

<p align="center"><span>Español</span> · <a href="README.en.md">English</a></p>

# Chispa Shield

### ¿Qué información compartimos cuando usamos inteligencia artificial?

En octubre de 2026 participamos en **EduIA Conf**, organizado por Ceibal. Fuimos a conversar sobre las posibilidades de la inteligencia artificial en la educación, pero volvimos pensando también en sus riesgos.

En varias conversaciones apareció una preocupación: ¿qué pasa con la información que compartimos cuando usamos IA?

Pensemos en algo cotidiano. Un docente adjunta un documento para preparar una clase, pero ese archivo puede incluir nombres, cédulas o calificaciones de estudiantes. ¿Podríamos detectar parte de esa información antes de enviarla a otro servicio?

Somos Rodrigo, Belén y Felicia, estudiantes de Artigas, Uruguay. A partir de esa pregunta empezamos a desarrollar Chispa Shield.

*Aclaración: Chispa Shield es una iniciativa independiente del equipo de Chispa. Nuestra participación en EduIA Conf no implica respaldo ni validación de Ceibal.*

Chispa Shield es un motor experimental en TypeScript que analiza contenido localmente y, en algunos casos, produce una copia modificada o bloquea el procesamiento. Queremos compartir lo que aprendimos y también dejar claros los problemas que todavía no resolvimos.

> **Estado experimental:** `validated: false` · `transmittable: false`. Puede omitir datos sensibles y todavía no está validado para procesar datos personales reales ni autorizar transmisiones. Ningún resultado —original o procesado— autoriza a enviar o almacenar el contenido. Las fotografías siguen bloqueadas.

## Una escena de aula de ejemplo

<p align="center">
  <img src="docs/images/classroom-ai-generated.png" alt="Escena de aula generada con IA, con estudiantes ficticios conversando durante una clase" width="800" />
</p>

*La imagen fue generada con IA y compartida por el equipo. No representa estudiantes reales ni fue analizada por Chispa Shield; es una ilustración, no una demostración de protección visual. Las fotografías siguen bloqueadas.*

## Una comparación real del Lab

La siguiente captura muestra una ejecución local de las APIs reales con texto ficticio. El resultado es experimental; no demuestra que el motor detecte todos los datos sensibles ni que sea seguro compartir el texto procesado.

![Comparación real en Chispa Shield Lab: texto ficticio antes del análisis y resultado experimental después](screenshots/text-before-after.png)

Otras salidas reales del Lab: un registro escolar bloqueado, un PDF médico bloqueado y una fotografía bloqueada. No son simulaciones de protección visual.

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

La evaluación de Fase 8 usó un conjunto diagnóstico sintético de 35 casos redactados por ingeniería; no tuvo revisión humana independiente. En esa muestra, el detector exacto de nombres obtuvo 4 verdaderos positivos y 5 falsos negativos (recall 44,4 %); salud obtuvo 1 verdadero positivo y 3 falsos negativos (recall 25 %). Las comprobaciones contextuales omitieron las dos relaciones familiares y los dos identificadores indirectos. La política permitió 4 de 8 casos etiquetados para bloqueo y 3 de 14 etiquetados para sanitización.

Son resultados de ese conjunto pequeño, no estimaciones de rendimiento en documentos reales. No construimos una cifra única de “efectividad”. El [informe de benchmarks](benchmarks/PHASE8_REPORT.md) explica el método, los conteos y sus límites.

La protección visual tampoco está validada: las pruebas de YuNet, MODNet y HOG no establecen cobertura de caras o cabezas en fotos reales. El soporte PDF es estrecho y la incertidumbre de OCR bloquea. Además, la aplicación Chispa tiene rutas como Portafolio y Corrector que no están cubiertas integralmente por Shield. El [modelo de amenazas](THREAT_MODEL.md) enumera también riesgos como clientes manipulados, extensiones del navegador y reidentificación por contexto.

## Documentación

- [API](docs/API.md) · [Arquitectura](docs/ARCHITECTURE.md) · [Modelo de amenazas](THREAT_MODEL.md)
- [Limitaciones conocidas](LIMITATIONS.md) · [Benchmarks de Fase 8](benchmarks/PHASE8_REPORT.md)
- [Lab y capturas](lab/README.md) · [Procedencia de capturas](screenshots/README.md)
- [Inventario de licencias y recursos](LICENSES.md) · [Decisión de licencia](docs/LICENSE_REVIEW.md)
- [Créditos](CREDITS.md) · [Marcas](TRADEMARKS.md) · [Identidad visual](branding/ASSETS.md)
- [Contribuir](CONTRIBUTING.md) · [Seguridad](SECURITY.md)
- [English README](README.en.md)

## Equipo y nombres

**Chispa — Rodrigo Rodríguez, Belén Viana y Felicia Millán.** Rodrigo estuvo principalmente a cargo de la programación; Belén y Felicia participaron en ideación, investigación, ejecución y desarrollo. Es el crédito del proyecto, no una declaración de titularidad jurídica.

Ta! Soluciones Digitales es el nombre comercial bajo el que desarrollamos proyectos ([tahecho.uy](https://tahecho.uy)); no lo presentamos por ese solo hecho como titular jurídico del código. La información disponible no registra una cesión de derechos a ese nombre comercial. El estado de titularidad y licencia se describe en [la revisión de derechos](docs/ATTRIBUTION_REVIEW.md).

Chispa Shield sigue siendo un repositorio privado. El equipo eligió Apache License 2.0, pero su formalización está pendiente; `LICENSE-APACHE-2.0.proposed` es un borrador y `package.json` conserva `private: true` y `UNLICENSED`. La licencia del código no concede derechos sobre las marcas Chispa, Chispa Shield ni sus logos. Consultá la [política de marcas](TRADEMARKS.md) y la [revisión de licencia](docs/LICENSE_REVIEW.md).
