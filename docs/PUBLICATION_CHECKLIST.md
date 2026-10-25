# Lista de preparación para publicar — aún no aprobada

Esta lista registra condiciones del candidato; no autoriza hacer público el repositorio, publicar un paquete, desplegar ni anunciar el proyecto. El árbol revisado conserva `private: true`, `UNLICENSED`, `validated: false` y `transmittable: false`.

## Estado técnico de la base revisada

El candidato técnico contiene el endurecimiento de entradas inválidas y políticas contextuales del PR #5, más las mejoras experimentales de detección del PR #6. Las dos ejecuciones de CI sobre `1de5b57e0a7e07e498caf58f55afa1ac852cf6c4` terminaron correctamente ([PR](https://github.com/rodriuy/chispa-shield/actions/runs/40204986777) y [push](https://github.com/rodriuy/chispa-shield/actions/runs/40204981598)). **Las nuevas correcciones de preparación para publicar requieren su propia CI aprobada** antes de considerarse listas.

El sprint contextual cubrió **69/80** casos sensibles sintéticos bajo el criterio de detección/política del experimento, frente a **24/80** del baseline comparado. **Cinco de 30 casos etiquetados para bloqueo no se bloquearon**. Las etiquetas no tuvieron revisión humana independiente. [Método, resultados y límites](PROGRESO.md). La CI comprueba los pasos definidos en el workflow; no valida la protección de datos reales ni autoriza transmisiones.

## Control de secretos para los próximos cambios

La CI ahora incluye un escaneo de secretos sobre los **archivos versionados del commit** mediante Gitleaks 8.30.1, ejecutado desde una imagen de contenedor fijada por digest y con salida redactada. Hay que verificar el resultado de la CI del PR antes de dar ese control por ejecutado correctamente. Este escaneo no cubre automáticamente credenciales ya expuestas en todo el historial ni demuestra ausencia absoluta de secretos. Antes del lanzamiento, revisar por separado el historial público que se conservará y volver a comprobar el árbol final.

Los acuerdos a recabar antes de cambiar la licencia o la visibilidad están resumidos en [Acuerdos necesarios para publicar](ACUERDOS_Y_LANZAMIENTO.md). Ese documento no reemplaza las confirmaciones escritas.

## Pendiente antes de una publicación pública

- [ ] Confirmar por escrito quién posee o controla los derechos sobre cada contribución incluida y quién tiene autoridad para autorizar su distribución. El crédito «Chispa — Rodrigo Rodríguez, Belén Viana y Felicia Millán» reconoce al equipo, pero no es un aviso de copyright. Ta! Soluciones Digitales es el nombre comercial bajo el que se desarrollan proyectos; la información disponible no registra una cesión a ese nombre comercial. Revisar cualquier contrato, acuerdo o contribución concreta que identifique otros titulares.
- [ ] Registrar que todas las personas titulares pertinentes autorizan la distribución del código bajo Apache License 2.0. La licencia oficial y `NOTICE.proposed` siguen siendo borradores; no están vigentes.
- [ ] Confirmar los permisos de uso público para los nombres, las marcas y los recursos visuales incluidos. La licencia del código no concede derechos sobre las marcas Chispa o Chispa Shield.
- [ ] Designar una persona suplente de seguridad. La cuenta principal confirmada es `rodriuy`.
- [ ] Cuando el repositorio sea público, habilitar GitHub Private Vulnerability Reporting, revisar quién recibe los avisos y comprobar el canal según `SECURITY.md`.
- [ ] Completar la revisión de avisos de dependencias y recursos de terceros para el árbol exacto que se vaya a publicar, incluidos recursos opcionales de OCR/PDF y materiales gráficos.
- [ ] Verificar el historial completo de Git que quedaría visible al hacer público este repositorio; el paso de Gitleaks en CI solo inspecciona los archivos actuales. Considerar una exportación revisada con historial nuevo si no se puede auditar el historial existente.
- [ ] Completar la [plantilla de autorizaciones](RELEASE_AUTHORIZATIONS.md) por cada titular pertinente, sin subir datos personales ni firmas a GitHub.
- [ ] Cerrar los PR técnicos en orden, comprobar el SHA exacto de `main`, repetir CI y comprobar el inventario de exportación antes de cambiar licencia o visibilidad.
- [ ] Obtener autorización expresa para hacer público el repositorio, publicar un paquete o anunciar el proyecto. La subida privada y la ejecución de CI no otorgan esa autorización.

## Límites que deben seguir visibles

- El detector contextual no está validado y presenta omisiones importantes en el benchmark sintético de diagnóstico.
- En el fixture de 35 casos de Fase 8, etiquetado por ingeniería, la política permitió 4/8 casos marcados para bloqueo y 3/14 marcados para sanitización. Las etiquetas no tuvieron revisión humana independiente.
- Las imágenes están bloqueadas para transmisión; los detectores visuales son experimentales y no están validados.
- El procesamiento PDF es experimental y admite un conjunto limitado; bloquea contenido visual no compatible y casos con OCR incierto.
- Las pruebas del navegador no cubren dispositivos físicos iPhone/Android, todas las rutas del backend de Chispa ni todos los transportes de Firestore/Storage.
- Los resultados sintéticos no garantizan desempeño con datos educativos reales. No hay evidencia para afirmar anonimización completa, cumplimiento legal ni ausencia de fugas.

## Registro histórico: snapshot inicial de revisión

Los siguientes resultados pertenecen al snapshot privado inicial de revisión, no al árbol ni a la CI actuales. Se conservan para explicar qué se comprobó entonces; no deben citarse como una ejecución del `main` revisado arriba.

- El snapshot inicial tenía un inventario allowlist de 118 archivos y un historial Git sintético de un solo commit. Ese historial y su inventario eran artefactos de revisión, no el historial del repositorio actual.
- Gitleaks 8.30.1 no encontró secretos en aquel snapshot. Se comprobó el SHA-256 del binario oficial utilizado.
- `npm ci --offline --no-audit --no-fund` instaló 62 paquetes en `/dev/shm`; `npm run check` pasó la compilación y las pruebas entonces incluidas.
- La prueba del tarball de aquel snapshot instaló 76 archivos (1,501,660 bytes comprimidos; 1,774,503 descomprimidos) en un consumidor temporal.
- La captura del navegador de aquel snapshot observó cero solicitudes HTTP externas, cero intentos de WebSocket externo, cero errores de página y 53 solicitudes locales. No fue una prueba en dispositivo móvil físico ni cubrió todas las integraciones de Chispa.
- La CI de GitHub Actions para el commit antiguo `e0e672e` (ejecución `39889075359`) pasó después de corregir la falta de `qpdf` en el workflow. Sus resultados no sustituyen la ejecución actual `40000667724`.
- El inventario de 118 archivos, los hashes y exclusiones de aquel snapshot describen esa exportación histórica. No se debe inferir que `REVIEW_ONLY.json` ni el historial sintético formen parte del árbol actual.

## Materiales de referencia

- README en español e inglés, API, arquitectura, modelo de amenazas, limitaciones y benchmark de Fase 8.
- Esta lista, `CONTRIBUTING.md` y `SECURITY.md` describen preparación y límites; no formalizan una licencia ni una titularidad.
- `LICENSE-APACHE-2.0.proposed` y `NOTICE.proposed` permanecen como borradores. El paquete conserva `private: true` y `UNLICENSED` hasta que se autorice formalmente la distribución.
