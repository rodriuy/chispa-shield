# Cómo fue mejorando Chispa Shield

*Última actualización: 25 de octubre de 2026 · Trabajo experimental, repositorio privado.*

Este registro cuenta qué probamos, qué mejoró y qué sigue sin funcionar. No es una certificación de privacidad. Compartimos las cifras porque queremos que cualquiera pueda examinar tanto los avances como los errores.

**Importante:** todas las evaluaciones de esta página usan ejemplos ficticios y etiquetas producidas para el proyecto. No hubo una revisión humana independiente y no se midió la capacidad de proteger documentos reales. Chispa Shield sigue con `validated: false` y `transmittable: false`; **ningún resultado autoriza enviar contenido original ni sanitizado a un servicio externo**.

## Octubre de 2026: primer diagnóstico

**22 de octubre — Fase 8.** Construimos una evaluación de 35 ejemplos sintéticos. En esa muestra, la detección exacta de nombres encontró 4 de 9 menciones (44,4 % de recall) y la de salud, 1 de 4 (25 %). La política permitió 4 de los 8 ejemplos etiquetados para bloqueo. Aprendimos que reconocer formatos como una cédula era más sencillo que identificar relaciones entre personas, salud, calificaciones y datos indirectos.

[Leer el diagnóstico original de Fase 8](../benchmarks/PHASE8_REPORT.md).

**25 de octubre — Sprint contextual (PR #6 sobre PR #5).** Mejoramos el detector que se ejecuta realmente, no solo un modelo de investigación. Ampliamos el reconocimiento de nombres en contexto, señales de salud, calificaciones, relaciones familiares e identificadores indirectos; también corregimos rangos de cédulas y añadimos pruebas de regresión.

Para medir el cambio, ejecutamos **el mismo conjunto reservado de 110 textos sintéticos** contra el motor anterior del PR #5 (`2f101ed`) y el candidato del PR #6 (`7f149ab`). Los resultados se archivaron después en el commit `66fc151`. De esos 110 textos, 80 estaban etiquetados como sensibles (50 requerían sanitización y 30 bloqueo), 15 como claramente inocuos y 15 como ambiguos para advertencia. No usamos el conjunto de 35 casos de Fase 8 como si fuera el mismo examen.

## Comparación del 25 de octubre

### Casos sensibles cubiertos por el detector y la política

| Medida sobre el mismo conjunto reservado | PR #5 | PR #6 |
| --- | ---: | ---: |
| Casos sensibles que cumplieron el criterio evaluado | **24/80 (30 %)** | **69/80 (86,25 %)** |
| Casos sensibles que no cumplieron el criterio | 56/80 | **11/80** |
| Casos críticos que debían bloquearse y no se bloquearon | 30/30 | **5/30** |
| Casos claramente inocuos bloqueados incorrectamente | 0/15 | 0/15 |
| Casos ambiguos etiquetados para advertencia que recibieron `allow` | 15/15 | **15/15** |
| Latencia p95 en Node, motor cargado | 0,709 ms | 1,762 ms |

**Interpretación:** el candidato cubrió 45 casos sensibles más en este conjunto, una diferencia de **56,25 puntos porcentuales** respecto a PR #5. Sin embargo, falló en 11 de 80 casos sensibles; cinco de esos casos requerían un bloqueo. La latencia p95 fue mayor (aproximadamente 2,5 veces la del baseline) bajo este procedimiento de medición. Los resultados no predicen la tasa de error en una escuela ni representan un estudio independiente.

La medida de «caso sensible cubierto» es un criterio específico del experimento: para casos críticos exige bloqueo; para casos sanitizables exige que se reconozcan los fragmentos etiquetados y se les aplique una acción distinta de `allow`. No equivale a anonimización completa ni comprueba datos que el propio conjunto no haya etiquetado.

### Qué mejoró en el reconocimiento

Estas métricas corresponden a **categorías presentes en documentos**, no a coincidencias exactas de todos los fragmentos.

| Tipo de información | PR #5 (TP / FP / FN) | PR #6 (TP / FP / FN) | Recall de PR #6 |
| --- | ---: | ---: | ---: |
| Nombres | 1 / 0 / 39 | 30 / 1 / 10 | 75 % |
| Identificadores directos | 24 / 0 / 6 | 30 / 0 / 0 | 100 % |
| Salud y apoyos psicopedagógicos | 0 / 0 / 10 | 8 / 0 / 2 | 80 % |
| Calificaciones vinculadas a una persona | 0 / 0 / 10 | 8 / 0 / 2 | 80 % |
| Relaciones familiares | 0 / 0 / 10 | 4 / 0 / 6 | 40 % |
| Identificación indirecta | 0 / 0 / 10 | 9 / 0 / 1 | 90 % |

En **fragmentos exactos de nombres**, el candidato acertó 29 de 40 y omitió 11; el valor de 30/40 corresponde a detecciones por solapamiento o presencia documental, no a 30 fragmentos exactamente delimitados. Cédulas, correos y teléfonos tuvieron 10/10 fragmentos exactos en cada categoría, pero esas muestras son pequeñas.

### Lo que seguimos sin resolver

- **Relaciones familiares:** seis de diez ejemplos reservados quedaron sin la detección contextual esperada.
- **Bloqueos críticos:** cinco de treinta casos que debían bloquearse terminaron con acción `allow` en esta comparación; la API de sanitización generó una salida `sanitized` en esos cinco casos. El campo `transmittable` continuó siendo `false`.
- **Nombres:** diez menciones quedaron sin detección por solapamiento; once no alcanzaron coincidencia exacta.
- **Advertencias y ambigüedad:** los 15 textos reservados etiquetados como `warn` recibieron una decisión `allow`. Eso no significa permiso para enviar el texto; señala una diferencia entre el etiquetado y la política actual.
- **Falsos positivos:** no se bloquearon los 15 ejemplos claramente inocuos, pero esa muestra no permite estimar una tasa general.
- **Datos reales y evaluaciones humanas:** todavía no hay resultados válidos para procesar información personal real.

## ¿Y el modelo entrenado desde cero?

También probamos un clasificador Naive Bayes creado para este experimento. Fue más rápido en Node, pero **no identifica qué palabras del texto deben ocultarse**. En la evaluación reservada omitió 12 de 30 casos críticos y bloqueó 3 de 15 ejemplos claramente inocuos. No se integró al motor.

Lo que mejor funcionó en este sprint fue revisar cómo se reconocen las pistas del contexto **durante el análisis**. Eso no demuestra que entrenar modelos sea inútil; muestra que, con las pruebas y los recursos actuales, el clasificador investigado no era una alternativa adecuada.

## Evidencia, reproducción y límites

- [Informe completo del sprint contextual](../training/context-sprint/RESULTS.md).
- [Método, división de datos y reproducción](../training/context-sprint/README.md).
- [Resultado numérico del conjunto reservado](../training/context-sprint/results/sealed-final-result.json).
- [Comparaciones de desarrollo y validación](../training/context-sprint/results/validation-comparison.json).
- [Comparación de baseline de desarrollo](../training/context-sprint/results/baseline-comparison.json).
- [Manifiesto y hashes de los conjuntos](../training/context-sprint/generated/manifest.json).

El conjunto reservado de 110 textos **no está incluido en el repositorio**: se conservó fuera del árbol de trabajo y solo se publicó su hash `eab6de4f7a7eb2abc8761510c22d6792d80c44ad787b678c3761af9f96c17d7b`. Por tanto, una persona externa puede auditar el evaluador y los resultados reportados, y reproducir desarrollo y validación, pero **no reconstruir exactamente la evaluación reservada** a partir de estos archivos.

El candidato fue congelado antes de la evaluación final; la auditoría mecánica no encontró coincidencias exactas de textos, familias de plantilla, nombres anotados ni lugares detectados entre conjuntos. Esta comprobación no garantiza independencia lingüística. Las etiquetas fueron sintéticas y no pasaron una revisión humana externa.

La CI de PR #6 pasó, incluidos tests y comprobaciones del Lab, pero una CI aprobada no certifica que el motor proteja información personal.

## Próximo objetivo: mejor detección, menor costo por análisis

Queremos medir, por separado, **precisión, tiempo de respuesta, memoria y comportamiento en dispositivos comunes**. Las mediciones anteriores se hicieron en Node con el motor cargado; no incluyen navegador móvil, OCR, PDF o carga en frío. Una optimización que reduzca milisegundos pero incremente omisiones sensibles no sería una mejora.

Como inspiración externa, [Y Combinator analizó la importancia económica de la inferencia](https://youtu.be/mHNKuH-9OxU): ejecutar modelos en uso cotidiano puede representar un costo acumulado enorme. Su estimación «12×» pertenece a infraestructura de modelos de lenguaje y **no es una medida de Shield ni de su precisión**. Para nuestro proyecto, la pregunta práctica es más sencilla: *¿podemos analizar bien cada texto, con poca memoria, en el propio dispositivo y sin enviar sus datos?*

No cambiaríamos estas métricas históricas si mejoramos otra vez el motor. Cada evaluación nueva debe tener su propio conjunto, fecha, versión del código, procedimiento y limitaciones.
