# Base de datos para entrenar el modelo contextual

Esta carpeta contiene datos deterministas y completamente sintéticos en español, con contextos escolares uruguayos. No contiene datos de usuarios de Chispa ni agrega dependencias al paquete, modelos o datos externos.

## Reproducir

Desde la raíz del repositorio:

```sh
node training/src/generate.mjs 20261017
node training/src/check-splits.mjs
node --test training/test/training.test.mjs training/test/model-scratch.test.mjs
node training/src/experiments.mjs
npm run build && node training/src/evaluate-deterministic.mjs
node training/src/error-analysis.mjs
node --test training/test/analysis.test.mjs
```

El generador escribe sus archivos en `training/generated/`; son salidas locales y no están incluidas en este repositorio. El comando de revisión de spans crea `training/results/manual-span-reviews.jsonl` cuando una persona guarda una revisión. Que esas rutas todavía no existan es lo esperado antes de ejecutar los comandos correspondientes. No las confundas con los conjuntos y resultados versionados de `training/context-sprint/`.

La versión 2.2.0 asigna cuatro formas sintácticas explícitas por categoría crítica a cada partición (12 formas por categoría en total) y seis formas didácticas negativas distintas a cada partición. `templateFamily` identifica el ID de la forma; el verificador controla que se respeten los rangos reservados. `train`, `validation`, `test` y `challenge` usan valores sintéticos de entidades y componentes de nombres disjuntos. Los ID de entidad son hashes estables de valores normalizados, sin una sal por partición; por eso, si un valor se repite entre particiones, conserva el mismo ID y el verificador falla. El generador crea al menos 700 filas positivas por categoría crítica para `train`, 350 para `validation` y 300 para `test`, además de ejemplos negativos ficticios y seis filas de cobertura de ejes de etiquetas para `train` y `validation`. Las etiquetas por categoría se distribuyen de forma estratificada. `train`, `validation` y `test` también incluyen variantes deterministas con mayúsculas irregulares, tildes omitidas, errores de tipeo, abreviaturas de celular y confusiones parecidas a las del OCR. El diagnóstico de duplicados exactos falla si se repite un texto dentro de una partición o entre particiones, incluido `challenge`. `generated/manifest.json` registra la semilla, la versión, las reservas exactas de familias, la cantidad de entidades, las cantidades de etiquetas y ruido, los duplicados y el SHA-256 de cada archivo. El verificador informa solo metadatos agregados y nunca imprime texto de ejemplos. Los datos de prueba deben permanecer sellados para la evaluación final, hasta confirmar los umbrales de aceptación.

El conjunto de desafío se compone con una receta narrativa independiente y otra reserva de entidades. El verificador también compara sus ID de entidad y familia con los de las otras particiones. Todas sus etiquetas permanecen como `unreviewed` hasta que una persona las anote de forma independiente. No se usa para seleccionar modelos ni para generar una puntuación automática. `train` y `validation` incluyen ejemplos de todos los valores declarados para tipo de información, contexto de privacidad y sujeto, incluidos `ambiguous`, `teacher`, `family_member`, `third_party`, `unknown` y `none`. Estos ejemplos de cobertura son sintéticos y no se presentan como revisados por personas.

`real-synthetic` identifica un ejemplo generado que simula un registro individual. El generador evita señales de ficción contradictorias en esa clase. Los ejemplos `fictional` tienen una señal explícita de ficción o consigna y no llevan etiquetas críticas de tipo de información. Esto comprueba la consistencia de la construcción del generador; no demuestra que las etiquetas heurísticas sean correctas.

## Revisión humana

El generador nunca marca ejemplos como revisados. La CLI para etiquetas de fila exige un ID de revisor con el formato `reviewer-<8 lowercase hex digits>`, el ID de muestra, una acción explícita y una confirmación humana interactiva después de mostrar la fila seleccionada. `approve` y `correct` requieren los tres ejes de etiquetas; `reject` no guarda etiquetas. El registro de revisión, que solo permite agregar entradas, guarda el ID de muestra, el ID de revisor, la acción, las etiquetas, el método y la fecha y hora. Nunca serializa el texto de la muestra ni entradas arbitrarias de texto libre. Ejemplo:

```sh
node training/src/review.mjs --dataset training/generated/train.jsonl --id train-000001 --reviewer reviewer-a1b2c3d4 --action approve --types person_name --context real-synthetic --subject student
```

No afirmes que hubo una revisión si una persona no la realizó. Los registros locales de revisión no deben presentarse como revisión completada si no lo está.

## Alcance y limitaciones

Las etiquetas son anotaciones sintéticas del generador, no referencias comprobadas mediante revisión independiente. Aunque las construcciones sintácticas y los valores de entidades no se repiten entre particiones, los ejemplos provienen de un conjunto finito de plantillas y no demuestran generalización a documentos reales. `node training/src/experiments.mjs` entrena el clasificador scratch con `train.jsonl`, evalúa `validation.jsonl`, escribe aquí métricas agregadas de validación y, por defecto, deja el artefacto del modelo en el directorio temporal del sistema operativo. Los pesos generados no forman parte del paquete. `npm run build && node training/src/evaluate-deterministic.mjs` informa el resultado del baseline determinista sobre la misma partición de validación. Estas métricas exploratorias de validación no demuestran cobertura del detector, calidad del modelo, aceptación de umbrales, generalización al mundo real ni validación por categoría. La comparación con un modelo preentrenado sigue bloqueada hasta que los pesos y los datos de preentrenamiento tengan licencias y procedencia compatibles documentadas. Ninguno de estos enfoques cambia el comportamiento de Chispa en ejecución.

El modelo scratch es un clasificador multietiqueta por fila, no un reconocedor de entidades nombradas: no devuelve offsets. El baseline emite spans, pero las etiquetas generadas no son referencias de spans; por eso, las etiquetas por fila no sirven como precisión de NER. `node training/src/error-analysis.mjs` informa solo diagnósticos que pueden justificarse con las anotaciones de validación existentes y señala expresamente sus límites.

Para agregar una revisión humana de spans, usá `node training/src/review-spans.mjs --dataset training/generated/validation.jsonl --id validation-000001 --reviewer reviewer-a1b2c3d4`. La CLI muestra una fila sintética y requiere que una persona ingrese manualmente las etiquetas de clasificación y los offsets UTF-16 exactos. Solo guarda el ID de fila, el ID de revisor, las etiquetas ingresadas manualmente, los spans y la fecha y hora. La generación y las predicciones del modelo nunca marcan ejemplos como revisados. El ID de revisor es autodeclarado, no autenticado. Mantené los datos revisados manualmente separados del entrenamiento hasta que se aprueben el protocolo y el uso previsto. No se informa que se haya completado ninguna anotación humana independiente.

`node training/src/error-analysis.mjs` y `node training/src/experiments.mjs` usan solo `train` y `validation`. Los umbrales scratch se ajustan por etiqueta usando filas `informationTypes:none` de `validation`; el script también informa la tasa combinada de falsos positivos sobre esas filas, que puede superar el límite del 5% aunque cada etiqueta lo cumpla por separado. La selección y el resumen sobre la misma partición de validación tienen sesgo de selección y no constituyen evidencia independiente de aceptación. Consultá [`RESULTS.md`](./RESULTS.md) para ver la comparación agregada de validación, el análisis de errores, las mediciones de ejecución y la recomendación. No se incluyen puntuaciones del conjunto de prueba sellado.
