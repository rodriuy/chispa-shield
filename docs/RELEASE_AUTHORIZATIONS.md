# Autorizaciones para publicar Chispa Shield

**Estado: formulario pendiente. No contiene autorizaciones firmadas ni activa Apache License 2.0.** El repositorio debe seguir privado y el paquete `private: true` / `UNLICENSED` hasta completar las confirmaciones y aprobar el lanzamiento.

Este formulario cubre el candidato exacto identificado por el SHA que se anote antes de firmar. El crédito público acordado —**Chispa — Rodrigo Rodríguez, Belén Viana y Felicia Millán**— reconoce al equipo, pero no identifica por sí solo a quienes tienen los derechos legales ni constituye un aviso de copyright. Ta! Soluciones Digitales es el nombre comercial del equipo; no se presume que sea titular del código.

## 1. Derechos sobre el código y las contribuciones

Cada persona que pueda tener derechos sobre contribuciones debe completar y aceptar su propia declaración. También debe hacerlo la persona representante con autoridad si un contrato, una cesión, una relación laboral o un tercero controla derechos relevantes.

**Declaración para completar por cada persona titular o representante autorizado**

- Nombre legal y capacidad en que firma: ____________________
- Contribuciones que cubre (código, documentación, pruebas, ejemplos u obras gráficas): ____________________
- SHA del candidato autorizado: ____________________
- Fecha y referencia privada del registro de aceptación: ____________________

Marcar una opción:

- [ ] Confirmo que poseo o controlo los derechos necesarios sobre las contribuciones indicadas y que puedo autorizarlas bajo Apache License 2.0.
- [ ] Hay un contrato, cesión, empleador, entidad u otro titular que posee o controla parte de esos derechos. Identifico a la persona titular, los archivos/contribuciones afectados y la evidencia de su autoridad: ____________________
- [ ] No puedo confirmar la titularidad o la autoridad para licenciar. No se debe publicar el candidato hasta resolverlo.

Además, confirmo una de estas opciones:

- [ ] No conozco contratos, cesiones ni derechos de terceros que impidan conceder esa licencia para las contribuciones identificadas.
- [ ] Existen posibles derechos o restricciones adicionales; los detallo y adjunto la confirmación de quien tenga autoridad: ____________________

La persona titular o su representante debe autorizar expresamente la reproducción, modificación y redistribución de esas contribuciones bajo Apache License 2.0, incluidos los permisos de patente que le correspondan. La conformidad general del equipo con la licencia elegida no reemplaza esta autorización individual ni la de otro titular identificado.

## 2. Titularidad y aviso de copyright

- Titular legal o titulares de los derechos de autor sobre el candidato: ____________________
- Base que acredita esa titularidad y autoridad para licenciar: ____________________
- Aviso exacto que se autoriza, si corresponde: `Copyright © [año] [nombre legal del titular]`
- Persona representante y evidencia de su autoridad, si firma por una entidad: ____________________

No copiar la identidad de autor de Git ni el crédito público a un aviso de copyright sin confirmación. Si no se confirma una titularidad o un aviso exacto, mantener `UNLICENSED` y no crear el archivo `LICENSE` definitivo.

## 3. Marcas e identidad visual

La persona con autoridad sobre cada marca debe confirmar por separado que permite su uso público en el repositorio, el README, el Lab, las capturas y las referencias al proyecto:

- **Chispa:** nombre, logo e identidad reservados como marca; las referencias al origen del proyecto no deben sugerir respaldo de productos modificados.
- **Chispa Shield:** se permite usar el nombre para identificar y referenciar la biblioteca con crédito; las versiones modificadas no deben presentarse como oficiales.
- **Recursos concretos:** `branding/chispa-shield-simbolo.svg`, `branding/chispa-shield-completo.svg`, `branding/referencia-visual.png`, `lab/public/classroom-illustration.svg` y `screenshots/*.png`.

Titular o representante autorizado de cada marca/recurso: ____________________

- [ ] Autorizo esos usos públicos para los recursos enumerados, con la política de marcas anterior. La autorización de marca y de recursos visuales es independiente de Apache License 2.0 y no afirma derechos de autor exclusivos sobre arte generado con asistencia de IA.
- [ ] No tengo autoridad para autorizarlos o hay otro titular. Identificarlo y obtener su conformidad antes de publicar: ____________________

## 4. Revisión concreta de terceros en el candidato

El inventario actual y la lista allowlist de `package.json` muestran que el tarball de npm no incluye `node_modules`, pesos faciales, worker/WASM de PDF.js, recursos Tesseract ni archivos `traineddata`. La CI comprueba el inventario de licencias asociado al lockfile; el número de entradas debe verificarse de nuevo para el candidato final. Las siguientes exclusiones deben mantenerse:

| Recurso o archivo | Estado comprobado | Acción para este lanzamiento |
|---|---|---|
| Pesos `face_detection_yunet_2023mar.onnx` de OpenCV Zoo | No están en el árbol de Git ni en el paquete; los derechos de los datos WIDER FACE no están resueltos. | No añadir ni redistribuir los pesos. Su ausencia no bloquea este candidato. |
| Pesos de TFJS/MediaPipe, UltraFace y datos/fotos de Open Images | Solo aparecen como investigación en `LICENSES.md`; no hay modelos ni fotos incluidos. | No añadirlos. No se requiere autorización de esos recursos para publicar el árbol actual. |
| PDF.js y sus fuentes/decodificadores incluidos upstream; Tesseract y datos OCR | Dependencias opcionales o de desarrollo inventariadas en `LICENSES.md`; el tarball no copia sus paquetes ni recursos preparados. | No empaquetar sus archivos. Si una versión futura los copia o bundlea, revisar sus avisos y licencias antes de distribuirlos. |
| Logo, ilustración del aula y capturas enumeradas arriba | Recursos del proyecto presentes en el repositorio; la procedencia consta en `branding/ASSETS.md`, `lab/public/ASSETS.md` y `screenshots/README.md`. | La autorización de quien tenga derechos o autoridad sobre cada recurso es un requisito pendiente de la sección 3. No se reclama titularidad exclusiva. |

La comprobación del tarball es específica de la lista de archivos actual. Antes de un cambio de distribución, repetir `npm pack --dry-run` y `npm run licenses:check`. Este inventario técnico no sustituye una confirmación de derechos ni asesoramiento legal.

## 5. Cómo registrar la conformidad

Completar una declaración por cada persona titular y por cada representante autorizado; adjuntar o referenciar la evidencia que acredite autoridad cuando haya contrato, cesión o titularidad de una entidad. Registrar las aceptaciones y documentos firmados en un espacio del equipo con acceso restringido, junto con el SHA exacto autorizado. No subir firmas, documentos de identidad, contratos ni datos personales al repositorio público. En este archivo, actualizar únicamente el estado y la referencia interna de cada confirmación una vez recibida; nunca marcar una declaración como aprobada antes de tenerla.

## 6. Seguridad y publicación

- Responsable principal de seguridad: Rodrigo Rodríguez, GitHub `rodriuy`.
- Persona suplente: **pendiente de designar**. No inventar una cuenta.
- Antes del lanzamiento público, designar la suplencia y dar a ambas personas acceso mínimo suficiente para recibir reportes privados.
- Cuando el repositorio sea público, una persona administradora debe habilitar **Settings → Security and quality → Advanced Security → Private vulnerability reporting**, revisar notificaciones de seguridad para ambas personas y comprobar que **Security → Advisories → Report a vulnerability** esté disponible. Los pasos están en `SECURITY.md`.

Completar este formulario no valida el motor. `validated: false` y `transmittable: false` deben permanecer; Chispa Shield sigue siendo experimental y no está validado para proteger datos personales reales.
