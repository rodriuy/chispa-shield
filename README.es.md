<p align="center">
  <img src="branding/chispa-shield-completo.svg" alt="Chispa Shield" width="210" />
</p>

# Chispa Shield

**Un experimento local para analizar y sanitizar texto y algunos documentos.** Chispa Shield nació dentro de Chispa, una plataforma educativa, para explorar cómo inspeccionar en el dispositivo el contenido aportado por usuarios antes de enviarlo a otro servicio. El paquete actual es una base experimental de ingeniería; no garantiza privacidad, cumplimiento normativo ni autorización para transmitir contenido.

> **Estado:** `validated: false`. Ningún resultado del paquete autoriza enviar o almacenar contenido original o procesado. `transmittable` permanece en `false`. Las imágenes están bloqueadas para transmisión. Este proyecto experimental no está validado para datos personales reales.

## Atribución del proyecto

**Chispa — Rodrigo Rodríguez, Belén Viana y Felicia Millán.** El equipo indica que Rodrigo realizó principalmente la programación, mientras que Felicia y Belén participaron en la ideación, investigación, ejecución y desarrollo. Este crédito reconoce contribuciones; no declara titularidad del copyright. La titularidad legal de todas las contribuciones, incluidos posibles derechos de TA Soluciones Digitales u otra parte, sigue pendiente de confirmación. Consultá los [créditos](CREDITS.md), la [revisión de licencia](docs/LICENSE_REVIEW.md) y la [política de marcas](TRADEMARKS.md).

## Qué hace hoy

- Núcleo TypeScript para Node.js y navegador, sin dependencia obligatoria de Firebase, proveedores de IA ni APIs remotas de reconocimiento.
- Reconocimiento determinista de un conjunto limitado de identificadores y una heurística contextual pequeña en español. La heurística tiene omisiones medidas importantes.
- Resultados explícitos de análisis y política. El contenido no compatible, fallido, incierto o bloqueado por política debe permanecer bloqueado en la aplicación integradora.
- Lectura y sanitización candidata local de TXT y CSV dentro de límites documentados.
- Ruta experimental de PDF, solo en navegador, para un subconjunto estrecho de páginas con texto. Escaneos, imágenes, dibujos, incertidumbre OCR, discrepancias de extracción/OCR y otras estructuras no admitidas se bloquean.
- Chispa Shield Lab, una demostración local de las APIs reales. No es una integración de producción y no habilita transmisiones de red.

Las imágenes no están soportadas para transmisión. Las herramientas experimentales de OCR y YuNet no generan un artefacto de imagen aprobado. DOCX, XLSX, PPTX, audio, SVG, HEIC, GIF y formatos desconocidos se bloquean.

## Límites importantes

El diagnóstico sintético de la Fase 8 tuvo 35 casos redactados por ingeniería; no fueron revisados independientemente por personas y no representan la distribución del mundo real. En esa muestra, la detección exacta de nombres tuvo 4 verdaderos positivos, 1 falso positivo y 5 falsos negativos (precisión 80,0 %, recall 44,4 %, F1 57,1 %). La detección exacta de salud tuvo 1 verdadero positivo y 3 falsos negativos (recall 25 %). Las comprobaciones contextuales por caso omitieron las dos relaciones familiares y los dos identificadores indirectos del conjunto. La política permitió 4 de 8 casos etiquetados para bloqueo y 3 de 14 casos etiquetados para sanitización. Son conteos diagnósticos de un conjunto sintético pequeño, no estimaciones generales de rendimiento. Consultá el [informe de Fase 8](benchmarks/PHASE8_REPORT.md) y las [limitaciones conocidas](LIMITATIONS.md).

Los experimentos visuales tampoco validan la protección. YuNet, MODNet y el prototipo HOG usaron tareas, conjuntos y anotaciones distintos; sus métricas no se pueden ordenar directamente. La cobertura de caras y cabezas no está establecida y las fotografías siguen bloqueadas. En Chispa hay rutas además del chat —por ejemplo Portafolio y Corrector— que todavía no tienen protección integral comprobada. El [modelo de amenazas](THREAT_MODEL.md) detalla riesgos que el paquete no resuelve, como clientes manipulados, extensiones, reidentificación indirecta y datos enviados o almacenados previamente.

## Instalación y estado del paquete

Este checkout **todavía no se puede distribuir desde un registro de paquetes**: `package.json` indica `private: true` y `license: UNLICENSED`. `LICENSE-APACHE-2.0.proposed` es un borrador de revisión sin efecto legal ni autorización de distribución. El equipo eligió Apache 2.0, condicionado a verificar los derechos y la autorización sobre todas las contribuciones, incluidos posibles derechos de TA Soluciones Digitales. El crédito del proyecto no declara titularidad del copyright. Los permisos de marca son independientes y esperan confirmación de quien tenga autoridad. No publiques, espejes ni consideres autorizado el uso del paquete hasta resolver esos puntos y completar la revisión del árbol final.

Para una copia de desarrollo independiente, entrá en esta carpeta e instalá las dependencias fijadas:

```sh
npm ci
npm run check
npm run example
```

La base de desarrollo probada es Node.js 22.12 o posterior. El núcleo textual también es TypeScript/ESM compatible con navegador; los adaptadores opcionales de documentos y OCR requieren APIs modernas y recursos locales preparados. No afirmamos compatibilidad comprobada en dispositivos iOS o Android físicos.

Esto usa el código fuente de este checkout, no una instalación desde un registro público. `npm run verify:clean-install` crea un tarball temporal con la lista permitida, lo instala sin red en un consumidor vacío y ejecuta una importación y el ejemplo. La [referencia de API](docs/API.md) describe los peers opcionales del navegador y los recursos locales. PDF/OCR requiere recursos servidos explícitamente desde el mismo origen; el paquete no los descarga durante el procesamiento.

## Ejemplo de texto

El ejemplo usa las APIs reales de análisis y sanitización. La salida es texto experimental local, **no permiso para enviarlo**:

```ts
import {
  analyzeText,
  createMemoryPseudonymMap,
  createPolicy,
  sanitize,
} from './dist/index.js'

const input = 'Contacto ficticio: demo@example.org'
const policy = createPolicy()
const analysis = await analyzeText(input, { policy })

if (analysis.status !== 'analyzed' || analysis.risk?.action === 'block') {
  throw new Error('El contenido sigue bloqueado')
}

const pseudonyms = createMemoryPseudonymMap()
try {
  const result = await sanitize(input, analysis.detections, policy, {
    mode: 'marker',
    pseudonyms,
  })
  if (result.status !== 'sanitized') throw new Error('Falló la sanitización')
  console.log(result.text) // Inspeccionar localmente; no autoriza una transmisión.
} finally {
  pseudonyms.destroy()
}
```

Para ejecutar el ejemplo Node incluido:

```sh
npm --prefix open-source/chispa-shield run example
```

El resultado actual de la heurística del ejemplo no es una métrica de rendimiento. La aplicación debe validar el contenido en el servidor antes de almacenarlo o enviarlo a proveedores, y nunca debe confiar en una declaración del cliente de que ya fue analizado.

## Ejecutar Chispa Shield Lab

Desde `open-source/chispa-shield`:

```sh
npm run lab
```

Abrí `http://127.0.0.1:4179`. Muestra resultados de APIs reales para texto, TXT/CSV/PDF e imágenes con contenido sintético. PDF e imágenes pueden bloquearse; no cambies umbrales para hacer que una demostración pase. Una descarga de documento, si aparece, es un resultado experimental local y tampoco autoriza compartir datos sensibles. El Lab tiene comandos y dependencias propios en el checkout, pero no forma parte del tarball npm mínimo.

Las [capturas](screenshots/README.md) provienen de Playwright sobre el Lab local y usan fixtures sintéticas. La comparación PDF muestra una salida experimental real; las capturas de imagen y PDF médico muestran bloqueos reales. No prueban detección completa ni seguridad general. El Lab usa ilustraciones vectoriales originales; se retiró la copia del logo de Chispa. Consultá [`lab/public/ASSETS.md`](lab/public/ASSETS.md).

## Pruebas y benchmarks

Desde esta carpeta:

```sh
npm --prefix open-source/chispa-shield run check
npm --prefix open-source/chispa-shield run benchmark:node
npm --prefix open-source/chispa-shield run verify:clean-install
npm --prefix open-source/chispa-shield run lab:test
```

`check` ejecuta límites de imports, compilación TypeScript y pruebas del paquete. `benchmark:node` regenera únicamente el diagnóstico sintético Node; no reproduce la suite privada completa de integración de Chispa. `lab:test` ejecuta los flujos de Chromium local y bloquea solicitudes HTTP/WebSocket externas. La emulación de navegador no reemplaza pruebas en un iPhone o Android físico. El [informe de Fase 8](benchmarks/PHASE8_REPORT.md) incluye procedimiento, conteos, entorno y límites.

## Procesamiento local y red

El núcleo no intenta hacer solicitudes de red. Los recursos opcionales PDF/OCR deben prepararse y servirse desde una ubicación del mismo origen que revise quien integra. Servir desde el mismo origen no demuestra por sí solo que todo el código esté aislado de la red: aplicá una Content Security Policy restrictiva e inspeccioná el tráfico. En las ejecuciones de Fase 8, los harnesses de Lab observaron cero solicitudes HTTP externas y cero intentos WebSocket externos en Chromium y WebKit de escritorio. No arrancaron Cloud Functions ni capturaron tráfico de Firestore WebChannel o Storage.

## Documentación

- [API pública](docs/API.md)
- [Arquitectura](docs/ARCHITECTURE.md)
- [Modelo de amenazas](THREAT_MODEL.md)
- [Limitaciones conocidas](LIMITATIONS.md)
- [Inventario de licencias de dependencias y recursos](LICENSES.md)
- [Registro de decisión de licencia del proyecto](docs/LICENSE_REVIEW.md)
- [Confirmación de titularidad y atribución](docs/ATTRIBUTION_REVIEW.md)
- [Créditos del proyecto](CREDITS.md)
- [Política de nombres y marcas](TRADEMARKS.md)
- [Recursos visuales y procedencia](branding/ASSETS.md)
- [Informe de benchmarks de Fase 8](benchmarks/PHASE8_REPORT.md)
- [Contribuir](CONTRIBUTING.md)
- [README en inglés](README.md)
