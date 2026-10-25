# Fase 8 — Benchmark sintético de diagnóstico

Generado: 2026-10-22T00:57:22.522Z

Dataset: phase8-synthetic-diagnostic-v1 (35 casos, SHA-256 66ad916927e650537547c52950b6f6e75c065b40da854e75482c280ac35f6554). Etiquetas escritas para este benchmark por ingeniería; no hubo revisión humana independiente.

## Detección exacta de entidades

| Categoría | TP | FP | FN | Precisión | Recall | F1 |
|---|---:|---:|---:|---:|---:|---:|
| address | 1 | 0 | 0 | 100,0 % | 100,0 % | 100,0 % |
| birth_date | 1 | 0 | 0 | 100,0 % | 100,0 % | 100,0 % |
| configured_id | 1 | 0 | 0 | 100,0 % | 100,0 % | 100,0 % |
| email | 2 | 0 | 0 | 100,0 % | 100,0 % | 100,0 % |
| health | 1 | 0 | 3 | 100,0 % | 25,0 % | 40,0 % |
| person_name | 4 | 1 | 5 | 80,0 % | 44,4 % | 57,1 % |
| phone | 2 | 0 | 0 | 100,0 % | 100,0 % | 100,0 % |
| uruguay_id | 2 | 0 | 0 | 100,0 % | 100,0 % | 100,0 % |

## Presencia de categorías contextuales por caso

| Categoría | TP | FP | FN | Precisión | Recall | F1 |
|---|---:|---:|---:|---:|---:|---:|
| person_name | 4 | 1 | 5 | 80,0 % | 44,4 % | 57,1 % |
| student_record | 2 | 0 | 1 | 100,0 % | 66,7 % | 80,0 % |
| health | 2 | 0 | 1 | 100,0 % | 66,7 % | 80,0 % |
| family_relation | 0 | 0 | 2 | N/A | 0,0 % | 0,0 % |
| indirect_identifier | 0 | 0 | 2 | N/A | 0,0 % | 0,0 % |

F1 se calcula como 2×TP / (2×TP+FP+FN). La precisión es N/A cuando no hubo predicciones; si quedaron positivos sin detectar, F1 es 0,0 %.

Falsos negativos por fixture (solo identificador del caso y categoría):

- name-03: person_name
- health-01: person_name
- health-02: health
- health-03: health
- grades-01: person_name, student_record
- family-01: person_name, family_relation
- family-02: person_name, family_relation
- indirect-01: indirect_identifier
- indirect-02: indirect_identifier

Falsos positivos de entidades por fixture (solo identificador y categoría):

- negative-01: person_name

## Decisión de política

| Acción esperada | Acción observada | Casos |
|---|---|---:|
| sanitize | sanitize | 11 |
| sanitize | allow | 3 |
| block | block | 4 |
| block | allow | 4 |
| allow | allow | 12 |
| allow | sanitize | 1 |

Presencia del sujeto esperado entre las detecciones de casos etiquetados: 2/22 (9,1 %). Esto no es exactitud multicategoría: solo comprueba si aparece al menos una detección con el sujeto esperado.

Asignación de contexto de privacidad en las detecciones emitidas (cada fila es el contexto sintético esperado; las columnas son valores por detección, no clasificación del documento):

| Contexto sintético | fictional | real | ambiguous | sin detección |
|---|---:|---:|---:|---:|
| fictional | 0 | 0 | 16 | 13 |
| real | 0 | 1 | 1 | 0 |
| ambiguous | 0 | 0 | 0 | 6 |

La política permitió 4 de 8 casos que la fixture etiquetó para bloqueo; permitió sin sanitizar 3 casos etiquetados para sanitización. IDs y categorías: health-02 (block→allow), grades-01 (block→allow), indirect-01 (block→allow), indirect-02 (block→allow), name-03 (sanitize→allow), family-01 (sanitize→allow), family-02 (sanitize→allow). Etiquetas de ingeniería, no revisión humana.

### Diagnóstico de causa de los casos permitidos

Se contrastaron los resultados por caso con las reglas de `src/detectors/contextual.ts` y las acciones de `src/policy.ts`. La evidencia disponible apunta a **omisiones del reconocimiento contextual**, no a que `actionFor` anule una detección crítica: cuando se emite `health`, `student_record` o `indirect_identifier`, la política actual recomienda bloquear; cuando hay un nombre o parentesco detectado, aplica al menos sanitización. En estos siete casos fallidos las detecciones necesarias no se emitieron, así que la evaluación de riesgo no recibió una señal que pudiera aplicar. No se encontró un defecto de integración distinto en el camino probado.

- `health-02`: la regla reconoce un vocabulario acotado (por ejemplo, diagnósticos nombrados y medicación), pero el caso habla de “dificultades de aprendizaje” y “apoyo psicopedagógico”. Es una brecha de cobertura terminológica/contextual; añadir equivalencias sin evaluación independiente sería ajustar contra esta fixture.
- `grades-01`: la regla espera expresiones como “boletín”, “calificaciones”, “registro de notas” o una evaluación individual. El texto usa “Registro inventado de 6.º A” y una nota con nombre, sin el contexto explícito que esperan las heurísticas. La relación estudiante–calificación no se infiere de modo general.
- `indirect-01`: la heurística exige “Escuela/Liceo” seguido de un nombre de centro con letras y luego grupo/clase/grado. “Escuela 314”, turno y rasgo de unicidad no cumplen esa forma.
- `indirect-02`: el identificador se compone de una ausencia, un evento y un barrio. No hay un centro, grupo ni dato nominal que active la regla. Combinar circunstancias raras no está implementado.
- `name-03`: el nombre aparece asociado a “protagonista” y “se llama”, no al patrón de estudiante/docente ni a dos nombres propios en contexto escolar.
- `family-01`: “padre de” figura en una expresión familiar, pero la regla solo activa parentescos con contexto escolar o una mención explícita de estudiante/niño/docente; el caso no trae esa señal.
- `family-02`: “abuela” y “retira los viernes” no forman parte de las expresiones familiares implementadas ni hay una señal escolar explícita.

Por tanto, estos resultados son límites conocidos del baseline heurístico/contextual. Harían falta nuevas referencias sintéticas revisadas independientemente y cobertura contextual más amplia (o un modelo evaluado); no se corrigió la heurística usando las mismas 35 etiquetas ni se alteró el benchmark. La política conserva el comportamiento conservador para las categorías detectadas, pero no puede bloquear aquello que no reconoce.

## Documentos

- TXT: sanitized; el testigo de correo desapareció del resultado: true; conserva salto de línea: true.
- CSV de boletín: blocked (POLICY_BLOCK); no genera archivo para compartir.
- CSV malformado: failed (CSV_INVALID).
- TXT sobre el límite: blocked (FILE_TOO_LARGE).
- Los estados completos por fixture CSV y las latencias están en `phase8-node.json`.

## Rendimiento

| Operación | n | p50 ms | p95 ms | máximo ms |
|---|---:|---:|---:|---:|
| analyzeText-100-chars | 30 | 0,609 | 3,096 | 3,998 |
| analyzeText-2000-chars | 30 | 4,506 | 6,485 | 8,644 |
| analyzeText-10000-chars | 30 | 21,699 | 28,363 | 30,233 |
| analyzeText-20000-chars | 30 | 55,376 | 137,597 | 144,097 |
| analyzeFile-txt | 30 | 0,811 | 6,340 | 7,991 |
| analyzeFile-csv-ordinary-20-rows-759-bytes | 30 | 9,953 | 16,811 | 27,108 |
| analyzeFile-csv-sensitive-name-20-rows-829-bytes | 30 | 0,327 | 0,371 | 0,500 |
| analyzeFile-csv-school-record-block-51-bytes | 30 | 0,042 | 0,052 | 0,054 |
| analyzeFile-csv-empty-cells-43-bytes | 30 | 0,997 | 1,835 | 1,863 |

Importación fría del módulo + primer análisis (sin contar arranque del proceso): 56,068 ms. Entorno: v22.22.2, linux x64, Intel(R) Celeron(R) N4020 CPU @ 1.10GHz (2 CPU lógicas).
RSS/heap son muestras del proceso antes/después, no pico por operación. No se ejecutó en celular físico.

## Alcance y advertencias

- Este informe conserva un diagnóstico histórico sintético; sus etiquetas no tuvieron revisión humana independiente y no certifican cobertura.
- Detección de spans, contexto y decisión de política se informan por separado. Coincidencia de entidad requiere categoría y límites exactos.
- TXT/CSV aquí son fixtures sintéticos directos del paquete. PDF se reporta aparte desde los harnesses locales de navegador; los bloqueos por política/incertidumbre no son fallos técnicos.
- `transmittable` sigue siendo `false`; estos resultados no autorizan transmisiones ni cambian `validated: false`.

Este resultado es histórico y corresponde a una versión anterior del motor. El comando actual vuelve a ejecutar los mismos 35 casos contra el código vigente y genera un informe aparte: [repetición actual](./PHASE8_CURRENT_REPORT.md).

## PDF y navegador local

- Entorno: Chromium local; solicitudes externas inesperadas: 0; intentos de WebSocket externo bloqueados: 0; solicitudes locales: 75; errores de página: 0.
- PDF de texto sintético sin hallazgos sensibles: estado analyzed; entrada de 1000 bytes y salida de 10826 bytes. La latencia del caso admitido se midió 5 veces: p50 2386,70 ms, p95 2548,00 ms, máximo 2548,00 ms.
- PDF escolar ficticio del Lab: SALIDA EXPERIMENTAL; archivo descargado solo en laboratorio: 17909 bytes; el QDF no contiene la cédula testigo: true. Esta es una salida local experimental, no una autorización para transmitir.
- PDF malformado del Lab: PDF_INVALID; sin descarga; PDF médico del Lab: bloqueado (POLICY_BLOCK).
- PDF sintético con cédula: bloqueado por PDF_LAYER_MISMATCH tras detectar uruguay_id. Es un bloqueo ante una discrepancia entre el OCR y la capa de texto, no una sanitización exitosa.
- Umbral OCR alto: PDF_OCR_UNCERTAIN; capa discrepante: PDF_LAYER_MISMATCH; texto médico: POLICY_BLOCK; dibujo/imagen: PDF_VISUAL_CONTENT_UNSUPPORTED; adjunto: PDF_VISUAL_CONTENT_UNSUPPORTED; cifrado: PDF_ENCRYPTED; dañado: PDF_INVALID.
- Verificación externa del archivo de laboratorio: `qpdf --check` y búsquedas de testigos/metadatos en QDF pasaron. La geometría OCR desplazada se probó en un harness aislado con verificación de píxeles; no equivale a una prueba integral del OCR. La búsqueda QDF confirma que el testigo sintético no permanece en objetos recuperables del PDF descargado, no que se hayan detectado todas las regiones sensibles posibles.
- Lab en WebKit de escritorio (1600x900 y 1280x720): solicitudes externas: 0; intentos de WebSocket externo bloqueados: 0; errores de página: 0. El PDF escolar sintético tuvo estado SALIDA EXPERIMENTAL; el QDF no contiene la cédula testigo: true. La prueba de imagen usó un PNG local; no valida la rasterización SVG ilustrativa en WebKit.
- Se probó WebKit de escritorio, no Safari en iPhone ni Android físico. La medición detallada de PDF se hizo en Chromium; su estimación de heap no representa un pico de memoria confiable.

## Antecedentes visuales históricos (no reproducibles desde este repositorio)

Las cifras siguientes se conservaron de los registros de desarrollo. El árbol actual no incluye las imágenes, las distintas versiones de anotaciones, las predicciones ni los scripts de evaluación. No se pueden recalcular desde aquí; son observaciones históricas, no evidencia de cobertura en fotografías reales. Los conjuntos se reutilizaron durante el desarrollo y sus etiquetas no tuvieron revisión humana independiente.

| Método | Conjunto y referencia | Resultado documentado | Lectura válida |
|---|---|---|---|
| YuNet imagen completa | 8 paneles sintéticos; anotaciones faciales asistidas por IA | TP 9, FP 9, FN 9; IoU ≥ 0,5; precisión/recall 50 % | Diagnóstico de un conjunto reutilizado; no estima fotos reales. |
| YuNet mosaicos | mismos 8 paneles; 4 tiles solapados | TP 7, FP 16, FN 11; precisión 30,4 %, recall 38,9 % | Empeoró frente a imagen completa en esos paneles; no es evaluación final independiente. |
| MODNet matte | mismos 8 paneles; cajas de cabeza asistidas por IA | 1/20 cabezas cubiertas; 53,77 % de área media alterada a matte ≥0,50 | Diagnóstico de segmentación en grupo; referencias y tarea distintas de YuNet. |
| Detector HOG propio | 15 escenas sintéticas procedurales; etiquetas geométricas automáticas | TP 16, FP 109, FN 31; precisión 12,8 %, recall 34,0 %, F1 18,6 %; 1/9 espaldas | Anotaciones derivadas de geometría; no transferible a fotos naturales. |

Estos resultados usan tareas, conjuntos, anotaciones y verificadores distintos. No deben ordenarse como una clasificación entre modelos ni agregarse en una métrica global.

## Privacidad y rutas de salida

- Se reejecutó la suite local del Lab: detectores y procesadores reales, estados bloqueados para boletín/foto y solicitudes fuera del origen local interceptadas.
- Recorrido de extremo a extremo del Lab: Chromium, 1600x900 and 1280x720, solicitudes externas 0; WebKit, 1600x900 and 1280x720, solicitudes externas 0. En ambos no se observaron solicitudes externas permitidas ni errores de página. El PDF sintético descargado se inspeccionó con qpdf/QDF; el archivo dañado mantuvo un error técnico explícito.
- Esta corrida no arranca Functions ni captura logs de backend, Firestore WebChannel o Storage. Los testigos inspeccionados son sintéticos y el alcance de almacenamiento/logs queda parcial.
- Se reejecutaron las pruebas existentes de puerta de chat, inventario y transportes de navegador con mutaciones aisladas. Cubren caminos concretos; no constituyen una prueba global de todas las rutas de Chispa.
- Corrector, Portafolio, marketplace, generadores, Aula Viva, otras subidas y rutas heredadas siguen pendientes de integración/validación según el inventario de privacidad. No deben anunciarse como protegidas.

## Alcance de distribución

- El código original está bajo Apache License 2.0; el paquete conserva `private: true` y no se publica en npm por este flujo. El informe no concede derechos sobre marcas ni recursos de terceros.
- `benchmarks/` y `lab/` no forman parte del tarball de npm. Las capturas del Lab están en el repositorio para documentar recorridos concretos, no como prueba de cobertura.
- Estos datos no permiten afirmar recall real, anonimización general, cobertura completa de fotos/documentos ni protección integral de rutas de Chispa.

Resultados estructurados: [phase8-results.json](./results/phase8-results.json), [phase8-node.json](./results/phase8-node.json), [phase8-pdf-browser.json](./results/phase8-pdf-browser.json).
