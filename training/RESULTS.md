# Comparación exploratoria de la Fase 5

Todos los resultados medidos a continuación usan solo la partición sintética existente de **validación** (2806 filas). Las etiquetas las produjo el generador del conjunto de datos; no tuvieron revisión humana. Ningún comando de selección de modelos ni de métricas abrió el texto final de prueba o desafío. Son diagnósticos sintéticos de clasificación por fila, no garantías de protección.

## Resultados con el umbral scratch predeterminado

P/R significa precisión/recall. Los conteos son TP, FP, FN y TN. La correspondencia del baseline va de etiqueta de fila a categoría de detección; esas etiquetas no incluyen offsets de referencia.

| Tipo de información | P / R determinista | Baseline TP / FP / FN / TN | P / R scratch en 0,5 | Scratch TP / FP / FN / TN |
|---|---:|---:|---:|---:|
| Direct identifier | 41,1 % / 52,3 % | 183 / 262 / 167 / 2194 | 49,5 % / 65,7 % | 230 / 235 / 120 / 2221 |
| Person name | 59,7 % / 25,2 % | 89 / 60 / 264 / 2393 | 100,0 % / 24,4 % | 86 / 0 / 267 / 2453 |
| Grade linked to person | 0,0 % / 0,0 % | 0 / 0 / 350 / 2456 | 30,3 % / 74,9 % | 262 / 602 / 88 / 1854 |
| Medical or psychopedagogical | 100,0 % / 58,6 % | 205 / 0 / 145 / 2456 | 30,8 % / 100,0 % | 350 / 786 / 0 / 1670 |
| Family relationship | 0,0 % / 0,0 % | 0 / 0 / 351 / 2455 | 77,5 % / 100,0 % | 351 / 102 / 0 / 2353 |
| Indirect identifier | 0,0 % / 0,0 % | 0 / 0 / 350 / 2456 | 23,4 % / 100,0 % | 350 / 1146 / 0 / 1310 |
| Address | 100,0 % / 80,0 % | 280 / 0 / 70 / 2456 | 46,1 % / 76,9 % | 269 / 314 / 81 / 2142 |

La revisión del modelo scratch quitó los trigramas de caracteres y usa características de palabras y pares de palabras. En la misma partición de validación, con umbral 0,5, el recall de nombres pasó de 0,3 % a 24,4 %; sigue siendo bajo. La precisión de nombres del modelo llega a 100 % solo porque omite 267 filas positivas. Su recall de 100 % en varias clases viene acompañado de muchos falsos positivos. No es adecuado como modelo de protección.

## Reconocimiento de entidades y clasificación contextual de privacidad

Son tareas distintas y no deben combinarse en una sola puntuación:

- **Reconocimiento de entidades nombradas (NER) / spans** pregunta qué offsets del texto original corresponden a nombres de personas u otras entidades. El detector en ejecución puede emitir spans; el modelo scratch no emite ninguno.
- **Clasificación contextual de privacidad** pregunta si un texto completo trata sobre un registro estudiantil, salud, relaciones familiares, identificación indirecta o un contexto de privacidad. Las filas de entrenamiento tienen etiquetas para esta tarea.

Las filas generadas de `train` y `validation` no tienen spans de referencia anotados por personas. Por eso no se pueden calcular precisión, recall, F1, exactitud de límites ni falsos negativos a nivel de entidad para spans. El único diagnóstico justificable es que el baseline emitió al menos un span `person_name` en 89 de 353 filas etiquetadas `person_name` (100 spans en total). Esto **no** estima el recall de NER: una etiqueta de fila no indica los offsets del nombre ni afirma que cada fila tenga exactamente una mención.

En las 353 filas de validación positivas para nombres, un diagnóstico léxico encontró 89 con señales explícitas de rol, como “estudiante” o “docente”; 264 sin esas señales, pero con una secuencia de dos palabras en mayúscula inicial; y ninguna sin ambos tipos de señal. El baseline emitió spans de nombre en las 89 filas con señales explícitas de rol y omitió las otras 264. La regla general de dos tokens en mayúscula inicial solo se ejecuta si coincide un vocabulario escolar acotado. En los ejemplos sintéticos, palabras como “inscripción” y “nómina” no habilitan esa condición. Esto explica el patrón de omisiones por fila, pero no verifica los límites de los spans.

Las omisiones de categorías contextuales son un problema distinto de la extracción de nombres. En validación, las reglas deterministas actuales omitieron las 350 filas `grade_linked`, las 351 `family_relationship` y las 350 `indirect_identifier`. Algunas brechas de cobertura léxica son “calificada”/“calificación” y “nota” por sí solas, que no coinciden con el conjunto pequeño de señales de registros académicos; formas familiares como “la familia del registro”, que no coinciden con las frases de parentesco seleccionadas; y combinaciones de departamento, viaje, competencia y contexto escolar que no coinciden con el patrón limitado de nombre de escuela y grupo. Son brechas de las reglas contextuales, no evidencia de que un modelo NER deba resolverlas.

Los trigramas de caracteres de la versión anterior del clasificador scratch agregaban como características las formas escritas de las entidades de entrenamiento, aunque sus valores se reservaran entre particiones. El clasificador aprendió artefactos léxicos que no se transferían a las entidades de validación. Quitarlos mejoró la generalización en algunas clases, pero el modelo sigue dependiendo de la distribución de frases y plantillas y tiene una calibración deficiente. Tampoco puede localizar ni ocultar el span sensible.

## Exploración de umbrales solo con validación

El script scratch elige por separado el umbral de cada tipo de información sensible para maximizar el recall, sujeto a una tasa de falsos positivos no mayor al 5 % en las filas de validación etiquetadas `informationTypes: none`. También mide el conjunto combinado de predicciones sobre esas mismas filas inocuas: **42 / 352 (11,9 %)** recibieron al menos una predicción sensible. Por lo tanto, los límites por etiqueta no cumplen el objetivo propuesto de un 5 % máximo de bloqueos falsos en total. Esta unión es un indicador conservador basado en predicciones de categorías, no una medición de la tasa de bloqueo final de la política. Para `person_name`, el umbral seleccionado fue `1,9685e-7`: 176 TP, 177 FN, 1 FP y 351 TN entre 352 filas claramente inocuas (49,9 % de recall; 0,28 % de tasa de falsos positivos por etiqueta). Estas cifras son diagnósticos de selección del umbral, no estimaciones independientes: los umbrales y su resumen usan la misma partición y las etiquetas del generador. Bajar más el umbral de nombres todavía deja sin detectar la mitad de los positivos generados.

El modelo scratch no está integrado en Chispa ni en el paquete de ejecución. Estos umbrales no cambian la política en ejecución y no deben interpretarse como valores listos para desplegar.

## Candidato preentrenado de NER en español

Se revisó `PlanTL-GOB-ES/roberta-base-bne-capitel-ner-plus` como candidato, pero **no se descargó ni se ejecutó**. La ficha del modelo indica Apache-2.0 para los pesos ajustados y describe las etiquetas NER PER/LOC/ORG/OTH. El corpus BNE usado para el preentrenamiento se describe como un subconjunto de 570 GB y 135 mil millones de tokens de un archivo web de 59 TB. BNE indica que el corpus no es de dominio público ni está disponible en general por internet; el acceso se realiza mediante participación institucional en PlanTL. La descripción oficial de CAPITEL dice que sus corpus periodísticos se obtuvieron mediante acuerdos con proveedores de medios; no se verificó una licencia que permita redistribuir los datos.

Por eso, la licencia de los pesos por sí sola no demuestra que la procedencia de los datos de entrenamiento sea admisible. Esto **no** significa que el uso sea legalmente incompatible; los derechos de los datos y la licencia de los datos de entrenamiento siguen sin verificarse. La ficha del modelo indica un checkpoint de PyTorch de unos 473,35 MB más el tokenizador, con un total aproximado de 476,06 MB; esas cifras no se midieron de forma independiente. No se verificó una conversión ONNX de terceros que figura con unos 625 MB, y no es una opción más pequeña ni revisada. El uso publicado está dirigido a Transformers/PyTorch; para ejecutarlo en navegador haría falta evaluar una conversión y otro runtime. Ningún candidato superó el control de procedencia actual y no se informan métricas de un modelo preentrenado.

Fuentes: [ficha del modelo CAPITEL NER](https://huggingface.co/PlanTL-GOB-ES/roberta-base-bne-capitel-ner-plus), [nota de BNE sobre los derechos y el acceso a su Archivo de la Web](https://bne.es/es/noticias/bne-lleva-diez-anos-guardando-dominios-es-este-ano-han-superado-28-millones-700-000-mas-2024), [descripción de CAPITEL y su corpus periodístico por PlanTL](https://plantl.digital.gob.es/tecnologias-lenguaje/comunicacion-formacion/listado-noticias/iberlef-y-corpus-capitel), [notas de adquisición del corpus CAPITEL](https://plantl.digital.gob.es/content/dam/plantl/tecnologias-lenguaje/comunicacion-formacion/eventos-infoday-2019/aspectos-destacados/corpus-anotado-Jordi-Porta.pdf).

## Ejecución y tamaño de artefactos

| Enfoque | Tamaño del artefacto | p95 en caliente para 2000 caracteres | Captura de RSS del proceso |
|---|---:|---:|---:|
| Baseline determinista | No corresponde un tamaño de modelo separado; el tamaño del bundle no se midió | 16,81 ms | 97509376 bytes |
| Modelo scratch de palabras y pares de palabras | Pesos JSON de 7238723 bytes, generados fuera del paquete | 0,40 ms | 126160896 bytes |
| Candidato preentrenado | No ejecutado | No medido | No medido |

Las mediciones se hicieron con Node 22.22.2 en Linux x64, después de calentar el proceso y con 100 iteraciones medidas sobre texto sintético. RSS es una captura del proceso, no el pico ni la memoria adicional del modelo. No es una medición móvil. No se midieron Safari/iPhone ni Android, carga en frío, batería, inferencia en navegador ni runtime WASM/ONNX. Todavía no hay una justificación técnica para agregar ONNX/WASM: no hay un modelo preentrenado admisible ni se distribuye un artefacto de modelo.

Estos valores pertenecen a la evaluación de Fase 5. No se comparan directamente con los 1,762 ms de p95 ni los 255608 bytes del clasificador Naive Bayes distinto del sprint contextual: cambiaron el modelo, el conjunto, las llamadas medidas y el procedimiento.

## Estado de la revisión humana y límites

`training/src/review-spans.mjs` ofrece un flujo manual de terminal para filas de `train`/`validation`. Muestra texto sintético localmente, pide a una persona etiquetas de fila y offsets UTF-16 explícitos, y registra solo el ID de fila, el ID de revisor autodeclarado, las etiquetas, los offsets y la fecha y hora. No muestra a quien revisa las etiquetas del generador y la generación nunca marca datos como revisados. Los ID de revisor no se autentican. No se ha realizado una revisión humana, por lo que todavía no hay resultados de evaluación independiente. El objetivo previsto de 0 FN con al menos 300 ejemplos etiquetados de forma independiente por categoría crítica, y de un máximo de 5 % de bloqueos falsos en ejemplos claramente inocuos, sigue siendo un criterio de aceptación propuesto; no es un requisito inmediato de muestreo ni una garantía.

Ninguna categoría está validada. Las etiquetas sintéticas por fila, la selección de umbrales en validación y el reanálisis del baseline no demuestran cobertura de detección ni eficacia de sanitización. El conjunto de prueba sigue sellado, a la espera de un protocolo definitivo aprobado y de un candidato admisible.
