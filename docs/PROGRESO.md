# Recorrido de las evaluaciones

*Actualizado el 25 de octubre de 2026. Los conjuntos y resultados son sintéticos; ninguna evaluación tuvo revisión humana independiente.*

Este documento resume cómo se conectan dos experimentos distintos. No combina sus métricas ni sustituye sus informes.

## Diagnóstico de 35 casos

El diagnóstico de Fase 8 encontró omisiones en nombres, salud, relaciones familiares e identificadores indirectos. La política permitió varios casos que el equipo había etiquetado para bloqueo o sanitización. El [informe de benchmarks](../benchmarks/PHASE8_REPORT.md) conserva los conteos por categoría, spans, contexto, acciones y latencia.

## Comparación contextual de 110 textos

En el sprint posterior se comparó el motor basado en el commit `2f101ed` con una versión candidata identificada en los resultados como `7f149ab`. El baseline `2f101ed` forma parte de la historia actual de `main`; el commit candidato `7f149ab` y el commit de archivo de resultados `66fc151` no están en esa historia. El PR #6 se integró por squash en `main` como `9eca1ce`.

El candidato cubrió más casos sensibles que el baseline según el criterio combinado de detección y política, pero también dejó pasar casos que las etiquetas indicaban que debían bloquearse. Los ejemplos etiquetados para `warn` recibieron `allow`: la política predeterminada no configura acciones `warn`; estas solo aparecen con reglas personalizadas para categorías que las admiten. Los conteos de clasificación, spans exactos y por solapamiento, errores de política, sanitización y latencia están en [resultados del sprint contextual](../training/context-sprint/RESULTS.md).

La evaluación reservada se ejecutó una vez. Sus textos no están en el repositorio; se conserva el hash, no el contenido. Las etiquetas las generaron scripts del equipo y la separación mecánica de plantillas y entidades no equivale a una revisión externa. Por eso, el resultado archivado no puede repetirse exactamente desde este árbol ni presentarse como evaluación independiente.

## Modelos exploratorios

El clasificador scratch del sprint fue más rápido en las condiciones medidas, pero no produce spans y omitió casos críticos. No se integró al motor. El modelo de NER preentrenado no se descargó porque no se pudieron verificar los derechos de los datos de entrenamiento. Los resultados y tamaños de modelos de Fase 5 y del sprint contextual corresponden a experimentos distintos; se explican en sus informes y no deben compararse como si fueran la misma versión.

## Qué sigue siendo cierto

El detector contextual conserva falsos negativos. `analyzeText` puede reportar `risk.action: "allow"` cuando no emitió detecciones que requieran otra acción. Los resultados nunca autorizan transmisiones: `transmittable` permanece en `false` y cada categoría reportada en `coverage` tiene `validated: false`. Las fotografías siguen bloqueadas.

Las pruebas y benchmarks reproducen los recorridos descritos en cada informe. Una CI aprobada comprueba el código y las pruebas, no la cobertura de datos personales reales.
