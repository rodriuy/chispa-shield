# Registro de cambios

## 25 de octubre de 2026 — Candidato contextual experimental (PR #6)

- Mejoramos la detección contextual de nombres, salud, calificaciones, vínculos familiares e identificación indirecta; corregimos rangos de cédulas uruguayas.
- La comparación reservada informó una mejora en la cobertura de casos sensibles según el criterio de detección y política, pero mantuvo falsos negativos críticos. Las etiquetas fueron generadas por el equipo y el conjunto reservado no está incluido; los resultados detallados están en [el informe del sprint contextual](training/context-sprint/RESULTS.md).
- Rechazamos la integración del clasificador entrenado desde cero, porque no genera fragmentos para ocultar y produjo falsos bloqueos.
- [Resumen del recorrido](docs/PROGRESO.md). El experimento de Fase 8 es distinto y no se compara directamente.
- Las salidas permanecen no transmisibles; el proyecto no está validado para proteger datos personales reales.

## 0.1.0 — investigación experimental

- Análisis de texto y sanitización candidata para algunos identificadores.
- Procesadores limitados para TXT y CSV, además de un procesador experimental de PDF solo para navegador.
- Herramientas experimentales locales para OCR e imágenes. La transmisión de imágenes sigue bloqueada.
- Benchmarks diagnósticos reproducibles de la Fase 8 con datos sintéticos.
- Esta versión candidata no otorga validación general del proyecto ni autorización para transmitir contenido.
- Se incorporó al Lab y a la documentación la identidad vectorial de Chispa Shield elegida por el equipo. Los recursos y permisos de marca son independientes de la licencia del software y sus propios derechos.
- Se registró el crédito del proyecto indicado por el equipo, sin presentarlo como una declaración de titularidad de derechos de autor.
