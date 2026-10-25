# Acuerdos necesarios para publicar Chispa Shield

**Estado:** preparación privada. Este documento ordena las decisiones, pero **no es una autorización ni una licencia vigente**. El repositorio continúa privado y el paquete conserva `private: true` y `UNLICENSED`. La elección prevista es Apache License 2.0.

## Lo que ya decidió el equipo

- Nombre y crédito público: **Chispa — Rodrigo Rodríguez, Belén Viana y Felicia Millán**.
- Los tres integrantes aprobaron la presentación de sus contribuciones y eligieron Apache License 2.0 como licencia futura del código.
- La marca comercial **Ta! Soluciones Digitales** no demuestra por sí sola la titularidad del software.
- La publicación del código no significa que el detector esté validado. Se mantienen `validated: false` y `transmittable: false`.
- La publicación pública del repositorio, la publicación en npm y cualquier anuncio son **decisiones distintas**.

## Confirmaciones pendientes

Para recoger las autorizaciones sin exponer datos personales en GitHub, usar la [plantilla de autorizaciones](RELEASE_AUTHORIZATIONS.md) y guardar las declaraciones firmadas fuera del repositorio público. La plantilla está vacía y **no representa una aprobación**.

| Decisión | Quién debe confirmarla | Evidencia y cierre |
|---|---|---|
| Derechos sobre el código, documentación, pruebas y materiales propios | Rodrigo, Belén, Felicia y cualquier otra persona titular que se identifique | Cada persona con derechos confirma que puede autorizar la distribución de **sus** aportes bajo Apache 2.0 o señala concretamente los archivos que no puede autorizar. Revisar acuerdos externos, si los hubiera. |
| Autorización efectiva de Apache 2.0 | Todas las personas con derechos pertinentes o su representante con autoridad acreditada | Conformidad escrita, identificación de titulares y aviso de copyright apropiado. Hasta entonces, no reemplazar los borradores ni cambiar `UNLICENSED`. |
| Nombres «Chispa» y «Chispa Shield» | Quien realmente tenga autoridad sobre cada marca | Aprobación del uso público del nombre y de la política de `TRADEMARKS.md`. No confundir el derecho a mencionar un proyecto con hacerse pasar por él. |
| Logo, capturas e imagen generada con IA | Las personas que puedan autorizar su distribución y, si corresponde, titulares externos identificados | Verificar el origen y el alcance permitido de cada recurso; la licencia del software no incluye automáticamente derechos de marca. |
| Materiales y dependencias de terceros | Responsable de la revisión técnica del árbol exacto y titulares externos cuando corresponda | Cerrar avisos, licencias y recursos redistribuidos según `LICENSES.md`. Identificar archivos específicos, no marcar toda la revisión como aprobada sin evidencia. |
| Reportes de vulnerabilidades | `rodriuy` y una segunda persona designada por el equipo | Designar suplente y confirmar recepción de alertas. Al hacerse público, habilitar y probar el reporte privado de vulnerabilidades descrito en `SECURITY.md`. |
| Autorizar visibilidad pública | Equipo y personas con autoridad sobre los derechos correspondientes | Aprobación **expresa y posterior** a los controles anteriores para cambiar la visibilidad de GitHub. No inferirla de la autorización para alojar el código en privado. |

### Cómo registrar la conformidad

Cada integrante debería confirmar por escrito, **fuera del historial público de GitHub**, una declaración equivalente a:

> Confirmo mi participación en Chispa Shield, la descripción pública de mis aportes y mi decisión respecto a autorizar bajo Apache License 2.0 las contribuciones sobre las que tengo derechos suficientes. Informo cualquier contrato, cesión o contribución de terceros que pueda afectar esa autorización; si hay excepciones, las identifico antes de publicar.

No registrar aquí firmas, documentación personal, domicilios, cédulas, correos privados ni acuerdos confidenciales. El equipo puede dejar constancia de que comprobó esas autorizaciones una vez obtenidas, sin subir datos personales. La edad y la capacidad para conceder derechos deben verificarse cuando corresponda según la situación de las personas titulares; este documento no reemplaza asesoramiento jurídico.

## Orden para publicar

1. Completar las confirmaciones anteriores y la revisión de terceros sobre **el árbol que efectivamente se publicará**.
2. Revisar que el escaneo de secretos, las pruebas y la CI del commit final hayan terminado sin problemas. Una CI verde no certifica privacidad ni ausencia absoluta de secretos.
3. Una vez autorizada la licencia, colocar el texto oficial sin modificar en `LICENSE`, preparar el `NOTICE` adecuado, actualizar los metadatos de licencia del paquete y verificar el inventario. No incluir el logo bajo Apache 2.0 sin una autorización específica.
4. Dejar listo un canal seguro para reportes de vulnerabilidades y su responsable suplente.
5. **Solicitar una decisión expresa y separada del equipo** para cambiar la visibilidad del repositorio. La publicación en npm requiere otra decisión.
6. Mantener visibles las limitaciones reales y no utilizar Shield con datos personales reales hasta contar con la validación necesaria.

Para el detalle técnico y jurídico pendiente: [revisión de atribución](ATTRIBUTION_REVIEW.md), [decisión de licencia](LICENSE_REVIEW.md), [lista de preparación](PUBLICATION_CHECKLIST.md), [seguridad](../SECURITY.md) e [inventario de recursos](../LICENSES.md).
