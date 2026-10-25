# Fase 8 — Repetición actual del diagnóstico sintético

Generado: 2026-10-25T22:42:49.419Z

Dataset: phase8-synthetic-diagnostic-v1 (35 casos, SHA-256 66ad916927e650537547c52950b6f6e75c065b40da854e75482c280ac35f6554). Etiquetas escritas para este benchmark por ingeniería; no hubo revisión humana independiente.

## Detección exacta de entidades

| Categoría | TP | FP | FN | Precisión | Recall | F1 |
|---|---:|---:|---:|---:|---:|---:|
| address | 1 | 0 | 0 | 100,0 % | 100,0 % | 100,0 % |
| birth_date | 1 | 0 | 0 | 100,0 % | 100,0 % | 100,0 % |
| configured_id | 1 | 0 | 0 | 100,0 % | 100,0 % | 100,0 % |
| email | 2 | 0 | 0 | 100,0 % | 100,0 % | 100,0 % |
| health | 3 | 0 | 1 | 100,0 % | 75,0 % | 85,7 % |
| person_name | 9 | 1 | 0 | 90,0 % | 100,0 % | 94,7 % |
| phone | 2 | 0 | 0 | 100,0 % | 100,0 % | 100,0 % |
| uruguay_id | 0 | 2 | 2 | 0,0 % | 0,0 % | 0,0 % |

## Detección de spans con cualquier solapamiento

Una detección se empareja una sola vez con la referencia de su categoría si comparten al menos un carácter. Esta medida no equivale a una coincidencia exacta y puede ocultar diferencias importantes en los límites. F1 se calcula como 2×TP / (2×TP+FP+FN); se muestra N/A solo cuando el denominador es cero.

| Categoría | TP | FP | FN | Precisión | Recall | F1 |
|---|---:|---:|---:|---:|---:|---:|
| address | 1 | 0 | 0 | 100,0 % | 100,0 % | 100,0 % |
| birth_date | 1 | 0 | 0 | 100,0 % | 100,0 % | 100,0 % |
| configured_id | 1 | 0 | 0 | 100,0 % | 100,0 % | 100,0 % |
| email | 2 | 0 | 0 | 100,0 % | 100,0 % | 100,0 % |
| health | 4 | 0 | 0 | 100,0 % | 100,0 % | 100,0 % |
| person_name | 9 | 1 | 0 | 90,0 % | 100,0 % | 94,7 % |
| phone | 2 | 0 | 0 | 100,0 % | 100,0 % | 100,0 % |
| uruguay_id | 2 | 0 | 0 | 100,0 % | 100,0 % | 100,0 % |

La fixture etiqueta 2 referencias de cédula incluyendo el prefijo “CI:” o “Documento:”. El detector delimita solo el identificador; por eso la coincidencia exacta no empareja esos spans, aunque el conteo por solapamiento sí lo haga. Esto señala un desacuerdo en los límites de la referencia, no que el número haya pasado inadvertido.


## Presencia de categorías contextuales por caso

| Categoría | TP | FP | FN | Precisión | Recall | F1 |
|---|---:|---:|---:|---:|---:|---:|
| person_name | 9 | 0 | 0 | 100,0 % | 100,0 % | 100,0 % |
| student_record | 3 | 0 | 0 | 100,0 % | 100,0 % | 100,0 % |
| health | 3 | 0 | 0 | 100,0 % | 100,0 % | 100,0 % |
| family_relation | 2 | 0 | 0 | 100,0 % | 100,0 % | 100,0 % |
| indirect_identifier | 2 | 0 | 0 | 100,0 % | 100,0 % | 100,0 % |

Spans sin coincidencia exacta por fixture (solo ID y categoría; puede incluir diferencias en los límites anotados):

- id-01: uruguay_id
- id-02: uruguay_id
- health-03: health

Detecciones sin span de referencia exacto por fixture (solo ID y categoría; no equivale necesariamente a contenido extra detectado):

- id-01: uruguay_id
- id-02: uruguay_id
- name-03: person_name

## Decisión de política

| Acción esperada | Acción observada | Casos |
|---|---|---:|
| sanitize | sanitize | 14 |
| block | block | 8 |
| allow | allow | 13 |

Presencia del sujeto esperado entre las detecciones de casos etiquetados: 10/22 (45,5 %). Esto no es exactitud multicategoría: solo comprueba si aparece al menos una detección con el sujeto esperado.

Asignación de contexto de privacidad en las detecciones emitidas (cada fila es el contexto sintético esperado; las columnas son valores por detección, no clasificación del documento):

| Contexto sintético | fictional | real | ambiguous | sin detección |
|---|---:|---:|---:|---:|
| fictional | 3 | 0 | 26 | 9 |
| real | 0 | 0 | 2 | 0 |
| ambiguous | 0 | 0 | 2 | 4 |

La política permitió 0 de 8 casos que la fixture etiquetó para bloqueo; permitió sin sanitizar 0 casos etiquetados para sanitización. IDs y categorías: ninguno. Etiquetas de ingeniería, no revisión humana.

## Documentos

- TXT: sanitized; el testigo de correo desapareció del resultado: true; conserva salto de línea: true.
- CSV de boletín: blocked (POLICY_BLOCK); no genera archivo para compartir.
- CSV malformado: failed (CSV_INVALID).
- TXT sobre el límite: blocked (FILE_TOO_LARGE).
- Los estados completos por fixture CSV y las latencias están en `phase8-node-current.json`.

## Rendimiento

| Operación | n | p50 ms | p95 ms | máximo ms |
|---|---:|---:|---:|---:|
| analyzeText-100-chars | 30 | 0,924 | 4,032 | 4,352 |
| analyzeText-2000-chars | 30 | 7,828 | 17,512 | 18,149 |
| analyzeText-10000-chars | 30 | 33,949 | 65,852 | 70,167 |
| analyzeText-20000-chars | 30 | 89,408 | 130,400 | 139,245 |
| analyzeFile-txt | 30 | 1,216 | 2,123 | 6,147 |
| analyzeFile-csv-ordinary-20-rows-759-bytes | 30 | 18,026 | 26,527 | 32,604 |
| analyzeFile-csv-sensitive-name-20-rows-829-bytes | 30 | 27,097 | 71,620 | 85,576 |
| analyzeFile-csv-school-record-block-51-bytes | 30 | 0,039 | 0,063 | 0,158 |
| analyzeFile-csv-empty-cells-43-bytes | 30 | 1,785 | 2,744 | 5,232 |

Importación fría del módulo + primer análisis (sin contar arranque del proceso): 134,382 ms. Entorno: v22.22.2, linux x64, Intel(R) Celeron(R) N4020 CPU @ 1.10GHz (2 CPU lógicas).
RSS/heap son muestras del proceso antes/después, no pico por operación. Las latencias corresponden a esta ejecución y pueden variar con la carga; no son una comparación controlada ni una medición móvil.

## Alcance y advertencias

- Esto es un diagnóstico nuevo y reproducible, pero no una evaluación humana independiente ni una certificación de cobertura.
- Detección de spans, contexto y decisión de política se informan por separado. Coincidencia de entidad requiere categoría y límites exactos.
- TXT/CSV aquí son fixtures sintéticos directos del paquete. PDF se reporta aparte desde los harnesses locales de navegador; los bloqueos por política/incertidumbre no son fallos técnicos.
- `transmittable` sigue siendo `false`; estos resultados no autorizan transmisiones ni cambian `validated: false`.

Esta repetición mide el código actual con los mismos 35 casos. Reproducir: `npm run benchmark:node`. JSON: [phase8-node-current.json](./results/phase8-node-current.json).
