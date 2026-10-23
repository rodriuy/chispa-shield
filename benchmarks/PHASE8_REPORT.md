# Fase 8 — Benchmark sintético de diagnóstico

Generado: 2026-10-22T00:57:22.522Z

Dataset: phase8-synthetic-diagnostic-v1 (35 casos, SHA-256 66ad916927e650537547c52950b6f6e75c065b40da854e75482c280ac35f6554). Etiquetas escritas para este benchmark por ingeniería; no hubo revisión humana independiente.

## Detección exacta de entidades

| Categoría | TP | FP | FN | Precisión | Recall | F1 |
|---|---:|---:|---:|---:|---:|---:|
| address | 1 | 0 | 0 | 100.0% | 100.0% | 100.0% |
| birth_date | 1 | 0 | 0 | 100.0% | 100.0% | 100.0% |
| configured_id | 1 | 0 | 0 | 100.0% | 100.0% | 100.0% |
| email | 2 | 0 | 0 | 100.0% | 100.0% | 100.0% |
| health | 1 | 0 | 3 | 100.0% | 25.0% | 40.0% |
| person_name | 4 | 1 | 5 | 80.0% | 44.4% | 57.1% |
| phone | 2 | 0 | 0 | 100.0% | 100.0% | 100.0% |
| uruguay_id | 2 | 0 | 0 | 100.0% | 100.0% | 100.0% |

## Presencia de categorías contextuales por caso

| Categoría | TP | FP | FN | Precisión | Recall | F1 |
|---|---:|---:|---:|---:|---:|---:|
| person_name | 4 | 1 | 5 | 80.0% | 44.4% | 57.1% |
| student_record | 2 | 0 | 1 | 100.0% | 66.7% | 80.0% |
| health | 2 | 0 | 1 | 100.0% | 66.7% | 80.0% |
| family_relation | 0 | 0 | 2 | N/A | 0.0% | N/A |
| indirect_identifier | 0 | 0 | 2 | N/A | 0.0% | N/A |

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

Presencia del sujeto esperado entre las detecciones de casos etiquetados: 2/22 (9.1%). Esto no es exactitud multicategoría: solo comprueba si aparece al menos una detección con el sujeto esperado.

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
| analyzeText-100-chars | 30 | 0.609 | 3.096 | 3.998 |
| analyzeText-2000-chars | 30 | 4.506 | 6.485 | 8.644 |
| analyzeText-10000-chars | 30 | 21.699 | 28.363 | 30.233 |
| analyzeText-20000-chars | 30 | 55.376 | 137.597 | 144.097 |
| analyzeFile-txt | 30 | 0.811 | 6.340 | 7.991 |
| analyzeFile-csv-ordinary-20-rows-759-bytes | 30 | 9.953 | 16.811 | 27.108 |
| analyzeFile-csv-sensitive-name-20-rows-829-bytes | 30 | 0.327 | 0.371 | 0.500 |
| analyzeFile-csv-school-record-block-51-bytes | 30 | 0.042 | 0.052 | 0.054 |
| analyzeFile-csv-empty-cells-43-bytes | 30 | 0.997 | 1.835 | 1.863 |

Importación fría del módulo + primer análisis (sin contar arranque del proceso): 56.068 ms. Entorno: v22.22.2, linux x64, Intel(R) Celeron(R) N4020 CPU @ 1.10GHz (2 CPU lógicas).
RSS/heap son muestras del proceso antes/después, no pico por operación. No se ejecutó en celular físico.

## Alcance y advertencias

- Esto es un diagnóstico nuevo y reproducible, pero no una evaluación humana independiente ni una certificación de cobertura.
- Detección de spans, contexto y decisión de política se informan por separado. Coincidencia de entidad requiere categoría y límites exactos.
- TXT/CSV aquí son fixtures sintéticos directos del paquete. PDF se reporta aparte desde los harnesses locales de navegador; los bloqueos por política/incertidumbre no son fallos técnicos.
- `transmittable` sigue siendo `false`; estos resultados no autorizan transmisiones ni cambian `validated: false`.

Reproducir: `npm run benchmark:phase8`. JSON: [phase8-node.json](./results/phase8-node.json).
