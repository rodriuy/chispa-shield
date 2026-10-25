<p><span>Español</span> · <a href="API.en.md">English</a></p>

# Referencia de la API (implementación actual)

## `analyzeText(text, options?)`

Analiza una cadena de forma asíncrona. `AnalysisResult.status` puede ser `analyzed`, `blocked` o `failed`; para medios no compatibles se usa `unsupported`. `supported`, `analyzed` y `blocked` son booleanos explícitos. El tipo no tiene un campo `validated` en el nivel superior: los elementos de `coverage` incluyen `validated: false` para cada categoría informada. `transmittable` siempre es el valor literal `false`: este paquete no tiene ninguna API que autorice una transmisión. `status: "analyzed"` solo significa que terminaron los detectores seleccionados; `risk.action: "allow"` solo significa que ninguna detección emitida pidió una acción más restrictiva. Ninguno de esos resultados demuestra que no haya información sensible ni da permiso para enviar la entrada a ningún lugar.

Los offsets de detección usan índices UTF-16 sobre la cadena JavaScript original. Las detecciones contienen categoría, confianza, gravedad, origen, sujeto y códigos/texto de motivo, pero no el valor coincidente.

Las opciones incluyen una política, un selector de análisis contextual, patrones configurados para identificadores, un límite de tiempo posterior al análisis y contexto limitado proporcionado por quien integra el paquete. Los patrones configurados se restringen deliberadamente a literales, clases de caracteres, `\d`/`\w`/`\s`, anclas y como máximo una repetición acotada (hasta 64); se rechaza la sintaxis regex arbitraria para limitar el riesgo de retroceso. Se aceptan hasta 32 patrones. El análisis síncrono de JavaScript no se puede interrumpir a mitad de la operación; si la duración medida supera `timeoutMs`, devuelve `failed`/bloqueado una vez que termina el trabajo. Las aplicaciones no deben tratar esa opción como un mecanismo de cancelación en tiempo real. `contextual: false` falla cerrada porque el motor exige un conjunto mínimo de categorías contextuales, incluso cuando la política se construye manualmente. El resultado continúa siendo experimental y no transmisible. La implementación contextual actual es heurística, no es un modelo entrenado y su cobertura no está validada.

## `analyzeFile(file, options?)`

Acepta un `File`/`Blob` del navegador, `ArrayBuffer` o `Uint8Array`. Solo identifica TXT, CSV y PDF cuando coinciden la extensión y la declaración MIME; PDF también requiere la firma `%PDF-`. Una declaración que no coincide, un tipo desconocido, una codificación inválida o una estructura no compatible hacen que el procesamiento falle de forma cerrada. No se intenta adivinar el formato a partir de bytes arbitrarios.

```ts
const result = await analyzeFile(file, { sanitizationMode: 'marker' })
if (result.status === 'sanitized' && result.sanitizedBytes) {
  // Guardar o inspeccionar solo en un flujo de diagnóstico local; no autoriza una transmisión.
}
```

El resultado es un `FileAnalysisResult` con `format`, `status`, `supported`, `analyzed`, `blocked`, `transmittable`, detecciones que solo identifican la categoría y `locations` relativas al archivo. Los errores contienen códigos y mensajes genéricos, nunca fragmentos del contenido fuente. `transmittable` siempre es `false`, incluso si existe un candidato de bytes sanitizados. Quien integra el paquete no debe cargar ni enviar el original ni el candidato como contenido protegido.

### TXT

TXT acepta UTF-8 estricto (con o sin BOM) y UTF-16LE/BE con BOM. Rechaza codificaciones malformadas, entradas binarias que contienen NUL, archivos de más de 20 MiB y texto decodificado que excede 20000 unidades de código UTF-16. Con `sanitizationMode`, reutiliza `analyzeText` y `sanitize`, conserva la codificación/BOM originales y vuelve a analizar la salida. Los resultados de política relacionados con salud, registros de estudiantes e identificadores indirectos bloquean el procesamiento. En los demás casos, el resultado puede incluir bytes candidatos locales.

### CSV

El análisis de CSV admite celdas entrecomilladas, comillas escapadas, saltos de línea dentro de celdas y CRLF. Exige encabezados únicos y no vacíos, y filas con el mismo número de columnas. Límites: 20 MiB, 2000 filas, 100 columnas, 20000 caracteres por celda, 20000 celdas analizadas y un presupuesto cooperativo de 10 segundos. Los encabezados dan contexto al motor textual existente; las columnas de nombres se analizan como nombres de estudiantes/docentes y los identificadores directos se analizan según el encabezado. La política estructural actual bloquea tablas que combinan estudiantes y calificaciones, columnas de salud y columnas de identificadores no reconocidos. Nunca relaja la política central para permitir una fila. Un candidato sanitizado conserva la estructura de filas y columnas, pero serializa el CSV con comas y CRLF, así que pueden cambiar las comillas y los finales de línea originales. Los seudónimos solo pueden conservar consistencia mientras quien integra el paquete mantenga el mismo mapa en memoria.

El baseline contextual sigue con `validated: false`; estas rutas de archivo no declaran tener recall completo. Un CSV sin riesgos detectados solo queda analizado; no se aprueba para transmisión externa.

### PDF (experimental, solo navegador)

PDF requiere los peers opcionales `pdfjs-dist` y `pdf-lib`, un worker de PDF.js servido desde el mismo origen y los recursos locales existentes de Tesseract OCR en español: worker, núcleo y archivos de idioma. Usá `npm run stage:document-assets -- <public-directory>` para preparar el worker de PDF.js y `npm run stage:image-assets -- <public-directory>` para los recursos de OCR. Ambos scripts copian archivos instalados localmente y escriben manifiestos con tamaños y SHA-256; el paquete no descarga recursos de ejecución desde un CDN. La aplicación anfitriona todavía debe imponer una Content Security Policy adecuada.

El procesador extrae la capa de texto, ejecuta OCR local sobre las páginas renderizadas, compara las categorías sensibles y las regiones mapeadas entre capas, pinta de negro opaco las regiones OCR sensibles y crea un PDF nuevo a partir de los píxeles de cada página. Un análisis independiente con PDF.js revisa el número de páginas, la capa de texto, los metadatos, las anotaciones, los adjuntos, los formularios, JavaScript y las acciones de apertura; una comprobación de píxeles verifica los rectángulos de censura antes de incrustarlos. El PDF nuevo no conserva los objetos originales ni una capa de texto oculta.

Límites estrictos: 20 MiB de entrada/salida, 20 páginas, 4 millones de píxeles renderizados por página, 20 millones de píxeles renderizados en total, 20000 caracteres extraídos y 60 segundos. El renderizador acepta una lista acotada de operaciones solo de texto. Se bloquean PDF con imágenes, gráficos, escaneos, contornos vectoriales, anotaciones, formularios, adjuntos, scripts, entradas cifradas o dañadas, diferencias entre las capas de texto/OCR, OCR de baja confianza, recursos locales ausentes o límites excedidos. Se bloquean deliberadamente las fotos y los PDF escaneados de programas educativos hasta validar la protección de imágenes y documentos.

La comparación actual entre capas es diagnóstica: usa detecciones superpuestas y cajas mapeadas de texto/OCR, no un oráculo semántico de OCR independiente. El OCR puede omitir texto legible sin devolver una palabra de baja confianza. Aunque se produzca un candidato, todavía puede haber detecciones omitidas; por eso `transmittable` sigue en `false`.

### Otros formatos e imágenes

DOCX, XLSX, PPTX, audio, SVG, HEIC, GIF y tipos desconocidos siguen sin soporte y bloqueados. `analyzeImage` también sigue bloqueando; el pipeline candidato de imágenes es solo para desarrollo y no genera artefactos listos para transmitir.

## `analyzeImageTextLocally(file, options?)` (experimental, solo desarrollo)

Esta utilidad acepta blobs PNG/JPEG acotados en un navegador y ejecuta Tesseract OCR local en español con worker, núcleo WebAssembly y archivos de idioma alojados explícitamente en una ruta del mismo origen indicada por `tesseractRoot`. Asocia las detecciones del motor textual con las cajas de palabras OCR. El resultado no incluye el texto reconocido, pero sí categorías, offsets internos del texto OCR y cajas delimitadoras. Puede haber omisiones de OCR. Se rechazan umbrales de confianza por debajo de 0,25 o por encima de 1. Los límites de bytes y píxeles proporcionados por quien llama se ajustan a los topes estrictos del paquete.

Esta utilidad no censura la imagen, elimina metadatos, detecta caras ni verifica una imagen de salida. `imageBlocked` siempre es `true` y `transmittable` siempre es `false`. Quien llama debe bloquear la imagen original; no se expone un tipo de aprobación ni una imagen lista para transmitir. Los formatos no compatibles y los fallos de procesamiento bloquean. No la llames desde una ruta de carga de producción.

El pipeline `createLocalImageCandidate`, disponible solo para desarrollo, expone `ocrOutcome`, que no contiene contenido: `unsupported`, `processing_error`, `uncertain`, `analysis_failed`, `sensitive_detected`, `policy_blocked` o `analyzed_no_sensitive_text`. También expone únicamente el código seguro del error OCR. `LOW_CONFIDENCE` se asigna a `uncertain` y `OCR_UNCERTAIN`; el pipeline se detiene antes de detectar caras y no devuelve un candidato de imagen. Todos los resultados siguen bloqueados y no transmisibles. Esta distinción de estado sirve para diagnóstico y nunca permite continuar si el análisis quedó incompleto.

El script `stage:image-assets` del paquete copia recursos locales de ejecución a un directorio público de la aplicación y escribe un manifiesto de tamaño/SHA-256. La prueba de navegador captura solicitudes y bloquea las que no son de loopback. Preparar recursos y pasar esa prueba no demuestra privacidad ni rendimiento OCR en todos los navegadores o imágenes. Quien integra el paquete debe servir recursos revisados desde su propio origen y aplicar una Content Security Policy que restrinja los destinos de workers y conexiones; usar URL del mismo origen para los recursos no restringe por sí solo todas las solicitudes de red que pudiera hacer el código cargado.

## `analyzeTextWithLocalModel(text, model, options?)`

Esta API opcional para navegador ejecuta el análisis determinista y heurístico, y luego pide a un módulo contextual proporcionado por quien integra el paquete que agregue detecciones desde un Web Worker. No carga un modelo de forma predeterminada. La URL del módulo debe ser del mismo origen; los errores de carga, las salidas inválidas y el timeout devuelven un resultado genérico fallido/bloqueado. Las detecciones deterministas permanecen en el resultado combinado y el modelo no puede quitarlas. Los fragmentos candidatos se cotejan con la cadena JavaScript original.

Que la URL de entrada sea del mismo origen no demuestra que el módulo o sus dependencias eviten imports o solicitudes externas. Solo se debe usar código de modelo revisado y servido localmente. El paquete no incluye pesos de modelos, ONNX Runtime ni un runtime de modelos WebAssembly. No hay afirmaciones de calidad en navegador ni de rendimiento móvil para un modelo entrenado.

## `sanitize(input, detections, policy, options?)`

Admite sustitución por marcador de forma predeterminada, modo de seudónimo cuando quien llama proporciona un mapa en memoria, eliminación y generalización al año para fechas de nacimiento detectadas. `sanitize` solo comprueba que cada elemento recibido tenga offsets enteros dentro de `input`; no valida el resto de la forma de `Detection`. Después ignora esa lista como fuente de verdad y vuelve a ejecutar `analyzeText` sobre `input` con la política y opciones recibidas. Una lista vacía, incompleta o con detecciones inventadas no cambia el análisis que se aplica. Los solapamientos entre las detecciones efectivas emitidas por el motor y las referencias del mapa de seudónimos fallan de forma cerrada. La salida se analiza otra vez; las detecciones críticas residuales bloquean el resultado.

Cada `SanitizationResult` incluye el valor literal `transmittable: false`, incluso cuando `status` es `sanitized`. Un candidato sanitizado es solo el resultado de un procesamiento local, no un permiso ni evidencia suficiente para enviarlo a un servidor.

El mapa de seudónimos existe solo en memoria y este paquete nunca lo serializa. La aplicación debe llamar a `destroy()` al finalizar la conversación. El paquete no puede reconstruir un mapa destruido y no debe intentar recuperar identidades mediante servicios externos.

## `evaluateRisk(detections, context?)` / `createPolicy(config?)`

El riesgo informa gravedad, motivos por categoría y una acción. Las acciones predeterminadas son `sanitize` o `block`; `warn` no se asigna por defecto y solo aparece si una política configurable lo solicita para una categoría que admita esa acción. `createPolicy` fuerza `uruguay_id` a `sanitize` y fuerza `health` y `student_record` a `block`, como reglas no anulables. `indirect_identifier` siempre se bloquea en `actionFor`, incluso si la política del llamador pide otra acción. Se mantienen acciones mínimas de sanitización para otros identificadores personales. `fictionalConfirmationMayReduceRisk` vale `true` por defecto. Si quien integra pasa `context.userConfirmedFictional: true`, una afirmación de contexto que el paquete no verifica, puede reducir a `allow` únicamente una evaluación de nivel `medium` cuya acción ya sea `warn`, siempre que no haya categorías no anulables o críticas. No elimina detecciones, no transforma `block` o `sanitize` en `allow`, y no reemplaza la evaluación contextual. La sección de resultados del [sprint contextual](../training/context-sprint/RESULTS.md) explica la diferencia observada entre las etiquetas de acción y la política predeterminada.

# API experimental de candidatos de imagen

`createLocalImageCandidate(input, options)` ejecuta OCR local en español y detección local de cajas faciales dentro de límites, combina las regiones detectadas y puede devolver un candidato PNG recodificado. El resultado siempre es `blocked: true` y `transmittable: false`. No es un token de aprobación ni puede pasarse a `analyzeImage` como un artefacto protegido. `analyzeImage` sigue bloqueando imágenes. Los derechos sobre los datos de entrenamiento de YuNet no están resueltos y los pesos no se incluyen en este paquete. Las referencias humanas actuales de los ocho paneles corresponden a cabezas completas, no a caras visibles; solo permiten un experimento sintético de cobertura de cabezas y no sirven para calcular precisión o recall de detección facial.
