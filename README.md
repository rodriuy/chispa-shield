<p align="center">
  <img src="branding/chispa-shield-completo.svg" alt="Logo de Chispa Shield" width="280" />
</p>

<p align="center"><span>Español</span> · <a href="README.en.md">English</a></p>

# Chispa Shield

### ¿Qué información compartimos cuando usamos inteligencia artificial?

El 14 y 15 de octubre de 2026 participamos en **EduIA Conf**, organizado por Ceibal. Fuimos a conversar sobre las posibilidades de la inteligencia artificial en la educación, pero volvimos pensando también en sus riesgos.

En varias conversaciones apareció una preocupación: ¿qué pasa con la información que compartimos cuando usamos IA?

En las tareas escolares, los documentos que se usan para preparar una clase pueden incluir nombres, cédulas o calificaciones de estudiantes. Nos preguntamos si podíamos detectar parte de esa información antes de que una aplicación la enviara a otro servicio. La privacidad no debería depender solo de que cada persona recuerde revisar cada archivo: las herramientas también necesitan barreras.

Somos tres creadores de Chispa Shield: Rodrigo Rodríguez, Belén Viana y Felicia Millán, estudiantes de 17 años de Artigas, Uruguay. Rodrigo trabajó principalmente en la implementación en código; Belén y Felicia, en la ideación, la investigación, la ejecución y el desarrollo. Son responsabilidades distintas dentro del mismo proyecto.

A partir de esa pregunta empezamos a investigar y a probar ideas. Contamos el proceso, lo que nos funcionó y lo que todavía no pudimos resolver en [Cómo lo hicimos](COMO_LO_HICIMOS.md).

*Chispa Shield es un proyecto del equipo de Chispa. Participar en EduIA Conf no implica respaldo ni validación de Ceibal.*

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

El sprint contextual comparó dos versiones del motor con textos sintéticos reservados. La candidata cubrió más casos sensibles según el criterio de esa evaluación, pero dejó pasar ejemplos que debían bloquearse. Las etiquetas las generó el equipo y la evaluación no se puede repetir exactamente desde este repositorio. Los conteos y límites están en [resultados del sprint](training/context-sprint/RESULTS.md).

El informe histórico de Fase 8 registra omisiones de nombres, salud, relaciones familiares e identificadores indirectos, además de casos que la política permitió. El [informe histórico](benchmarks/PHASE8_REPORT.md) conserva esos resultados; una [repetición con el código actual](benchmarks/PHASE8_CURRENT_REPORT.md) usa los mismos 35 casos, no una evaluación independiente. Ambos conjuntos son sintéticos y no estiman resultados con documentos reales.

Las pruebas visuales de YuNet, MODNet y HOG son antecedentes experimentales, pero sus imágenes, anotaciones y scripts no están en este repositorio, así que las cifras no se pueden reproducir desde este árbol. No demuestran cobertura de caras o cabezas. Las fotografías siguen bloqueadas, el soporte PDF es acotado y la incertidumbre de OCR bloquea. Rutas de Chispa como Portafolio y Corrector tampoco tienen cobertura integral de Shield. Ver [limitaciones](LIMITATIONS.md) y el [modelo de amenazas](THREAT_MODEL.md).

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

La atribución pública elegida es **Chispa — Rodrigo Rodríguez, Belén Viana y Felicia Millán.** Los tres compartimos los derechos sobre el software original. Ta! Soluciones Digitales es el nombre comercial bajo el que desarrollamos proyectos. Más información en [Créditos](CREDITS.md).

**Licencia:** el software original está bajo [Apache License 2.0](LICENSE), con derechos compartidos por Rodrigo Rodríguez, Belén Viana y Felicia Millán. La licencia no concede derechos sobre las marcas ni los logos: consultá [NOTICE](NOTICE), [marcas](TRADEMARKS.md) e [inventario de terceros](LICENSES.md). El paquete sigue con `private: true` para evitar publicar accidentalmente en npm; eso no cambia la licencia ni la visibilidad del repositorio.
