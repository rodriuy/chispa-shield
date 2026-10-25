# Registro de cambios

## 25 de octubre de 2026 — Candidato contextual experimental (PR #6; sin publicar)

- Mejoramos la detección contextual de nombres, salud, calificaciones, vínculos familiares e identificación indirecta; corregimos rangos de cédulas uruguayas.
- En un **nuevo conjunto reservado de 110 casos ficticios**, la cobertura según el criterio de detección y política pasó de **24/80 (30 %) en PR #5** a **69/80 (86,25 %) en PR #6**.
- Persisten **11/80 casos sensibles sin cobertura**, incluidos **5/30 casos críticos que debían bloquearse**; los ejemplos no tuvieron revisión humana independiente.
- Rechazamos la integración del clasificador entrenado desde cero, porque no genera fragmentos para ocultar y produjo falsos bloqueos.
- [Historia de pruebas, cifras, costes de ejecución y límites](docs/PROGRESO.md). El experimento histórico de Fase 8 (35 casos) no es directamente comparable.
- Las salidas permanecen no transmisibles; el proyecto no está validado para proteger datos personales reales.

## 0.1.0 — experimental, sin publicar

- Análisis de texto y sanitización candidata para algunos identificadores.
- Procesadores limitados para TXT y CSV, además de un procesador experimental de PDF solo para navegador.
- Herramientas experimentales locales para OCR e imágenes. La transmisión de imágenes sigue bloqueada.
- Benchmarks diagnósticos reproducibles de la Fase 8 con datos sintéticos.
- Esta versión candidata no otorga validación general del proyecto ni autorización para transmitir contenido.
- Se incorporó al Lab y a la documentación la identidad vectorial de Chispa Shield elegida por el equipo. Los recursos y permisos de marca son independientes de la licencia de software propuesta y siguen sujetos a la confirmación de quienes tengan los derechos.
- Se registró el crédito del proyecto indicado por el equipo, sin presentarlo como una declaración de titularidad de derechos de autor.
