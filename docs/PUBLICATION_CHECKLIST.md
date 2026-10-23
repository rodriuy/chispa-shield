# Lista de preparación para publicar — aún no aprobada

Esta lista prepara una revisión futura. No autoriza publicar el repositorio, el paquete, un despliegue ni un anuncio. Los metadatos actuales del paquete son `private: true` y `UNLICENSED`; se mantiene `validated: false` y ningún contenido procesado está autorizado para transmitirse.

## Resolver antes de hacer público el repositorio

- [ ] Confirmar quién posee o controla los derechos del árbol completo y obtener la autorización Apache-2.0 necesaria. Ta! Soluciones Digitales es el nombre comercial del equipo ([tahecho.uy](https://tahecho.uy)); por sí solo no demuestra quién tiene los derechos de autor, y la información disponible no registra una cesión a ese nombre comercial. Revisar cualquier acuerdo, contribución u otra evidencia concreta que identifique a otra persona titular. El crédito «Chispa — Rodrigo Rodríguez, Belén Viana y Felicia Millán» reconoce contribuciones, pero no es un aviso de copyright. El texto Apache existe únicamente en `LICENSE-APACHE-2.0.proposed` y no está vigente.
- [ ] Obtener la autorización de quien tenga las marcas para el uso propuesto de Chispa y Chispa Shield y de la identidad vectorial creada con asistencia de IA. Consultar `TRADEMARKS.md` y `branding/ASSETS.md`.
- [x] Designar a Rodrigo Rodríguez como responsable principal de seguridad; el perfil público `rodriuy` coincide con su nombre visible y la identidad de autor de los commits del repositorio. Confirmar el acceso antes de otorgarlo.
- [ ] Designar a una persona suplente para la seguridad en GitHub y confirmar su cuenta.
- [ ] Cuando el repositorio sea público, habilitar y verificar Private Vulnerability Reporting y sus notificaciones, según `SECURITY.md`.
- [ ] Decidir qué artefactos de las fases, materiales de entrenamiento, fixtures de imágenes, resultados del navegador y recursos del Lab pueden redistribuirse después de revisar sus licencias y procedencia.
- [x] Generar un nuevo snapshot privado de revisión con un historial de un solo commit; inspeccionar el árbol allowlist de 118 archivos, sus hashes, rutas y contenido, las URLs, los bloques/CRC de PNG y las exclusiones. No subir el historial `.git` sintético del snapshot.
- [x] Ejecutar Gitleaks 8.30.1 sobre el snapshot exacto. Se verificó el SHA-256 del archivo oficial de la versión; no encontró secretos. El escáner temporal no es una dependencia del proyecto.
- [x] Instalar sin conexión con npm, desde el lockfile, el snapshot completo exacto en `/dev/shm`. `npm ci --offline --no-audit --no-fund` instaló 62 paquetes; `npm run check` pasó las comprobaciones de imports, compilación, pruebas principales y 32 subpruebas de Node. No se afirma que GitHub Actions se haya ejecutado.
- [x] Revisar el inventario de licencias del lockfile: 96 entradas, ninguna sin metadatos de licencia y coincidencia exacta con el lock. Una ejecución anterior de `npm audit --audit-level=high` encontró 0 avisos; los archivos de dependencias no cambiaron durante esta revisión.
- [x] Instalar, compilar y probar el tarball del paquete en un consumidor temporal vacío con npm sin conexión; importar la API pública y ejecutar el ejemplo. Contenía 76 archivos (1,501,660 bytes comprimidos; 1,774,503 bytes descomprimidos), conservó `private: true` y `UNLICENSED`, y no incluía los borradores de licencia propuestos.
- [x] Ejecutar pruebas del navegador del Lab desde el snapshot exacto en Chromium con recursos locales: 0 solicitudes HTTP externas, 0 intentos de WebSocket externos, 0 errores de página y 53 solicitudes locales. Esto no equivale a una prueba en un dispositivo físico.
- [x] Actualizar las capturas auténticas del Lab con contenido sintético y la identidad vectorial de Chispa Shield proporcionada. El PDF candidato es un resultado experimental; los ejemplos de imágenes y PDF médico muestran bloqueos reales.
- [x] Alinear las afirmaciones del README con el comportamiento actual de la API, las limitaciones y el informe de Fase 8.
- [x] La CI pasó en un checkout limpio del repositorio privado de GitHub `rodriuy/chispa-shield`, en el commit `e0e672e` (ejecución de Actions `39889075359`). El workflow completó la instalación bloqueada por lockfile, `npm audit`, inventario de licencias, pruebas de TypeScript/imports/unidad, diagnósticos de Node, instalación de un consumidor limpio, instalación de Chromium, instalación de qpdf, compilación del Lab y pruebas del navegador. La primera ejecución detectó que faltaba una herramienta de sistema para CI (`qpdf`); se corrigió el workflow y la ejecución completa pasó. No hay un workflow para publicar paquetes. La ejecución mostró avisos de GitHub sobre los metadatos del runtime Node 20 heredado en `actions/checkout@v4` y `actions/setup-node@v4`, y sobre la próxima migración de la imagen `ubuntu-latest`; no hicieron fallar la ejecución y conviene revisarlos en el mantenimiento habitual del workflow.
- [ ] Revisar `LICENSES.md` y los avisos de terceros, incluidas las tipografías, recursos de OCR, artefactos de modelos y capturas. Los SVG de Chispa Shield se documentan como asistidos por IA y reconstruidos como vectores; no se afirma que tengan derechos exclusivos ni que estén cubiertos por Apache-2.0.
- [ ] Obtener autorización expresa antes de hacer público el repositorio, publicar un paquete o anunciar el proyecto. La autorización actual se limita a crear y subir un repositorio privado después de resolver los derechos y el destino.

## Afirmaciones que deben seguir explícitas

- El detector contextual no está validado y presenta omisiones importantes en el benchmark sintético de diagnóstico.
- En el fixture de 35 casos de Fase 8, etiquetado por ingeniería, la política permitió 4/8 casos marcados para bloquear y 3/14 marcados para sanitizar. Las etiquetas no tuvieron revisión humana independiente.
- Las imágenes están bloqueadas para transmisión; los detectores visuales son experimentales y no están validados.
- El procesamiento PDF es experimental y admite un conjunto limitado; bloquea el contenido visual no compatible y los casos con OCR incierto.
- Las pruebas del navegador no cubren dispositivos físicos iPhone/Android, todas las rutas del backend de Chispa ni todos los transportes de Firestore/Storage.
- Los resultados sintéticos no garantizan el desempeño con datos educativos reales. No hay evidencia para afirmar anonimización completa, cumplimiento legal ni ausencia de fugas.

## Materiales preparados

- `README.md` en español como idioma principal y la versión equivalente `README.en.md`.
- Documentación de API, arquitectura, modelo de amenazas, limitaciones y benchmark de Fase 8.
- Esta lista, además de los borradores `CONTRIBUTING.md` y `SECURITY.md`.

El candidato inicial de revisión privada y su inventario de 118 archivos están registrados en `REVIEW_ONLY.json`; el árbol subido difiere únicamente por el requisito de CI documentado para qpdf. GitHub Actions se ejecutó correctamente en el repositorio privado después de esa corrección. El alojamiento privado no establece la titularidad de los derechos de autor ni la autoridad para licenciar públicamente. Siguen pendientes la autorización Apache, el permiso de uso de marcas, la designación de una persona suplente de seguridad, la futura configuración de GitHub Private Vulnerability Reporting, la revisión final de avisos de terceros y la aprobación humana del lanzamiento. El paquete conserva `private: true`, `UNLICENSED`, `validated: false` y `transmittable: false`.
