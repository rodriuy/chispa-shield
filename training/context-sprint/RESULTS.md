# Resultados del sprint contextual

Fecha de ejecución: 2026-10-25. Candidato evaluado: `7f149abace130dc441b5cc144b1a6e1cd381b5e3`, basado en PR #5 (`2f101ed91f5f1192f7a590e699db4555ec028a1a`). El conjunto reservado se consumió una sola vez con ese candidato. Los datos son sintéticos y las etiquetas fueron generadas por scripts del proyecto; no hubo revisión humana independiente. Estas cifras no estiman el desempeño con textos reales.

El baseline `2f101ed` sí está en la historia actual de `main`. El commit candidato `7f149ab` y el commit que archivó los resultados (`66fc151`) no están en esa historia: el PR #6 se integró por squash en `main` como `9eca1ce`. Los SHA identifican los estados históricos usados en el experimento, pero no son ambos reproducibles desde la historia actual. Los 110 textos reservados no se publican; por eso esta comparación no se puede repetir exactamente desde el repositorio.

## Qué fallaba y qué cambió

El baseline dependía demasiado de señales escolares explícitas y combinaciones de frases previsibles. Eso dejaba sin detectar nombres en referencias posteriores, expresiones cotidianas de salud y parentesco, y relaciones entre persona, resultado académico y contexto. Además, ciertos números embebidos en una cédula podían confundirse con una nota.

El candidato amplía el análisis contextual de nombres y referencias, relaciones familiares, lenguaje médico y psicopedagógico cotidiano, resultados vinculados a personas y combinaciones indirectas. Ajusta límites entre cláusulas para evitar que una detección cercana arrastre texto inocuo y conserva los offsets respecto del texto original normalizado. En identificadores, corrige rangos de cédulas uruguayas, evita spans duplicados y reduce la colisión entre teléfono y dígito de control.

La revisión del fallo del Lab encontró que encabezados sintéticos se interpretaban como nombres o registros escolares. Se añadieron exclusiones estructurales solo para nombres inferidos; no descartan nombres precedidos por un rol explícito. La regresión está cubierta por pruebas. La política crítica y el motor de riesgo no se modificaron.

## Comparación reservada

Conjunto: 110 textos; hash `eab6de4f7a7eb2abc8761510c22d6792d80c44ad787b678c3761af9f96c17d7b`. La auditoría mecánica previa a las métricas encontró cero coincidencias exactas de texto, estructura de plantilla, nombres personales anotados y topónimos reconocidos por la heurística frente a entrenamiento, desarrollo y validación. Esa auditoría no demuestra independencia lingüística ni revisión humana.

### Etiquetas contextuales por documento

| Categoría | Baseline PR #5 TP/FP/FN | Candidato TP/FP/FN | Recall candidato | F1 candidato |
| --- | ---: | ---: | ---: | ---: |
| Nombres | 1/0/39 | 30/1/10 | 75,0 % | 84,5 % |
| Identificadores directos | 24/0/6 | 30/0/0 | 100 % | 100 % |
| Salud y psicopedagogía | 0/0/10 | 8/0/2 | 80,0 % | 88,9 % |
| Calificación vinculada | 0/0/10 | 8/0/2 | 80,0 % | 88,9 % |
| Relación familiar | 0/0/10 | 4/0/6 | 40,0 % | 57,1 % |
| Identificación indirecta | 0/0/10 | 9/0/1 | 90,0 % | 94,7 % |

`TP/FP/FN` son casos etiquetados, no fragmentos. En categorías sin predicciones, la precisión es indefinida, no 100 %.

### Spans, política y sanitización

| Medida | Baseline PR #5 | Candidato determinista | Clasificador scratch |
| --- | ---: | ---: | ---: |
| Spans de nombres, coincidencia por solapamiento | 1 TP, 0 FP, 39 FN | 30 TP, 1 FP, 10 FN | No emite spans |
| Spans exactos de nombres | 1 TP, 0 FP, 39 FN | 29 TP, 2 FP, 11 FN | No emite spans |
| Cédula, correo y teléfono, spans por solapamiento | Cédula 4/1/6; correo 10/0/0; teléfono 9/0/1 | 10/0/0 en cada categoría | No emite spans |
| Casos que debían bloquearse y no se bloquearon | 30/30 | 5/30 | 12/30 según etiqueta del clasificador |
| Casos claramente inocuos bloqueados | 0/15 | 0/15 | 3/15 |
| Casos sensibles protegidos en la medida detector/política | 24/80 | 69/80 | No medible: carece de spans |
| API `sanitize` aplicada al candidato | No comparable: la API usa el motor actual | 69/80; 11/80 fugas en esta evaluación | No aplicable |

La medida detector/política requiere bloqueo para los casos críticos y detección de cada span etiquetado para los sanitizables. No verifica ausencia de datos fuera de las etiquetas. El baseline se compara con esa misma medida; su API de sanitización no puede ejecutarse contra otro detector. En el candidato, `sanitize` recibió detecciones incompletas cuando el contexto no fue reconocido y devolvió salida sanitizada en cinco casos etiquetados para bloqueo. No se debe interpretar una salida sanitizada como autorización para transmitir.

Los spans de nombres tuvieron IoU medio de 0,983 cuando hubo solapamiento; la coincidencia exacta fue 29/40. Cédulas, correos y teléfonos tuvieron coincidencia exacta de 10/10 en esta pequeña evaluación sintética por categoría. No se etiquetaron spans contextuales independientes para salud, calificaciones, familia o identificación indirecta; sus métricas de span no son medibles.

El candidato omitió dos casos de salud, dos registros académicos, un caso de identificación indirecta y diez spans de nombres. También dejó sin detección contextual seis de diez casos de relación familiar. En 15/15 ejemplos marcados `warn`, la acción observada fue `allow`; esa diferencia entre la etiqueta ambigua y la capacidad actual de advertir queda pendiente. Los 15 ejemplos claramente inocuos no fueron bloqueados, pero la muestra es demasiado pequeña para estimar falsos positivos generales.

### Alternativas

El clasificador Naive Bayes scratch tuvo 12/30 omisiones críticas y bloqueó 3/15 casos claramente inocuos en el conjunto reservado. Su tamaño serializado fue 255608 bytes. No produce spans, por lo que no puede reemplazar al detector ni sanitizar. Se descarta como componente de ejecución; se conserva como resultado experimental.

No se descargó ni integró un modelo NER externo. La ficha oficial revisada de `es_core_news_sm` declara GPL-3.0, tamaño de 12 MB y fuentes con licencias distintas; no se verificó una ruta de redistribución e inferencia browser que cumpla los requisitos. CAPITEL sigue sin procedencia y derechos de todos sus datos de entrenamiento suficientemente claros. Presidio se consultó como referencia arquitectónica, no se incorporó.

## Desarrollo y validación

La comparación archivada de desarrollo y validación está en `results/validation-comparison.json`; el baseline reproducido, en `results/baseline-comparison.json`. Una repetición con el estado actual del motor se guarda por separado en `results/development-current.json` y no reemplaza esas mediciones históricas. Son conjuntos sintéticos escritos para este trabajo y sus métricas sirven para diagnóstico y selección, no para afirmar cobertura real. En validación, el candidato archivado no tuvo falsos negativos en 30 casos críticos ni bloqueos en 15 casos claramente inocuos, pero la evaluación reservada posterior no replicó ese resultado: tuvo cinco omisiones críticas y diez omisiones de nombres.

## Rendimiento medido

El evaluador ejecutó cinco llamadas por caso en Node, secuencialmente y con el motor ya cargado. En el conjunto reservado, p50/p95 fueron 0,275/1,762 ms para el candidato, 0,172/0,709 ms para PR #5 y 0,036/0,069 ms para scratch. El candidato tuvo un delta aproximado del heap observado de 3.778.128 bytes, frente a 4.660.168 bytes para PR #5 y 2.673.512 bytes para scratch. La medición del heap es una observación del proceso Node, no un perfilador aislado de pico de memoria.

Estas cifras no incluyen carga en navegador, móviles, OCR, archivos ni latencia de red y no representan rendimiento de producción. La mayor p95 del candidato frente a PR #5 se debe reportar, no ocultar.

## Ejecución y seguridad

`npm run benchmark:context-sprint` regenera los conjuntos públicos de entrenamiento, desarrollo y validación, y repite la comparación. La evaluación reservada no se regenera y no debe repetirse: el marcador de consumo queda fuera del repositorio.

Verificaciones locales ejecutadas: `npm run check`, `npm run lab:test`, `npm run licenses:check`, `git diff --check` y el benchmark contextual. El Lab de Chromium observó cero solicitudes HTTP externas y cero WebSockets externos; el PDF escolar sintético generó una copia de salida y el test comprobó con qpdf que la cédula testigo no permanece como texto recuperable. El PDF médico siguió bloqueado. CI de GitHub pasó para el commit candidato.

`transmittable: false` y `validated: false` permanecen intactos. No cambió la política crítica, no se habilitaron transmisiones y las imágenes siguen bloqueadas. Los datos son sintéticos; no se utilizaron conversaciones, documentos ni datos reales de Chispa.

## Conclusión

El motor determinista mejora de forma medible frente al baseline PR #5 en esta evaluación sintética reservada, pero no alcanza un nivel aceptable para proteger datos reales: omitió 5 de 30 casos de bloqueo, 10 de 40 spans de nombres, y la relación familiar solo alcanzó 4/10. La evaluación no tuvo etiquetas humanas independientes y las comprobaciones de separación son heurísticas. La mejora es experimental; no valida el motor, no autoriza transmisión y no cambia las limitaciones de uso.
