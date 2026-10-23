<p><span>Español</span> · <a href="SECURITY.en.md">English</a></p>

# Política de seguridad

## Estado del proyecto

Chispa Shield es un paquete experimental. `validated: false` sigue vigente y ningún resultado de la API autoriza a transmitir o almacenar contenido original o procesado. No lo uses como única protección de datos personales o sensibles.

El paquete todavía no se publicó. No hay una dirección de correo designada. No incluyas datos personales, credenciales ni detalles confidenciales de una vulnerabilidad en issues públicos.

## Reportes privados y responsables

Este repositorio sigue siendo privado, por lo que GitHub Private Vulnerability Reporting todavía no está habilitado a nivel del repositorio. GitHub documenta esta función para repositorios públicos. Cuando el repositorio pase a ser público, una persona propietaria o administradora deberá:

1. El equipo designó a **Rodrigo Rodríguez** como responsable principal de seguridad. El perfil público de GitHub `https://github.com/rodriuy` muestra el nombre Rodrigo Rodríguez, que coincide con la identidad de la cuenta en los metadatos de los commits del repositorio. Confirmá que esta sea la cuenta a la que se debe dar acceso antes de agregarla. **Todavía no se designó a la persona suplente.**
2. Dar acceso de administrador del repositorio o de responsable de seguridad, según corresponda, a ambas personas y confirmar que puedan ver los reportes privados de vulnerabilidades. No otorgues más acceso del necesario.
3. Abrir **Settings → Security and quality → Advanced Security** del repositorio y habilitar **Private vulnerability reporting**.
4. Asegurarse de que ambas personas reciban las notificaciones de alertas de seguridad del repositorio. GitHub las envía a administradores y responsables de seguridad que siguen toda la actividad o se suscriben a **Security alerts**, y que tienen habilitadas las notificaciones. Ambas personas deben configurar **Watch → Custom → Security alerts** (o All Activity) y habilitar el canal de notificaciones correspondiente en su cuenta. Después de activarlo, hay que probar que las notificaciones lleguen.
5. Confirmar que **Security → Advisories** muestre **Report a vulnerability**. Si no se puede habilitar la función o no hay dos personas que puedan recibir los reportes de forma confiable, no anuncies el proyecto hasta que el equipo apruebe y documente otro canal privado que se supervise.

Instrucciones de GitHub: [configurar los reportes privados de vulnerabilidades](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/configure-vulnerability-reporting/configure-for-a-repository). Los issues públicos no son un canal apropiado para informar problemas de seguridad que todavía no se divulgaron.

El equipo asignó el rol principal, pero todavía no otorgó el acceso al repositorio. La persona suplente y su cuenta siguen pendientes. No inventes un correo ni un usuario. Antes del lanzamiento público, confirmá la cuenta principal con la persona responsable y designá una suplencia.

Las personas responsables deben recibir y clasificar los reportes en privado, reproducirlos solo con fixtures sintéticos o en entornos locales aislados, coordinar una corrección y su divulgación con quien reportó el problema, y publicar un aviso cuando corresponda. No pidan ni acepten registros reales de estudiantes, credenciales de producción ni contenido privado de Chispa. Todavía no hay un compromiso de plazo de respuesta. Si GitHub Private Vulnerability Reporting no se puede habilitar para el futuro repositorio, no lo publiquen hasta que el equipo apruebe y documente aquí otro canal privado supervisado.

## Alcance

Los reportes pertinentes para este código incluyen casos reproducibles en los que el paquete:

- expone valores de entrada mediante errores, logs, resultados o solicitudes de red;
- no bloquea un procesamiento no compatible, fallido o incierto;
- produce un resultado que conserva contenido fuente en contra de lo documentado para ese formato;
- permite que el análisis contextual o la política del usuario anulen una detección crítica;
- importa código privado de la aplicación o recursos externos de ejecución que no se revisaron.

Usá datos sintéticos en los reportes. No pruebes contra Chispa en producción, cuentas reales, estudiantes reales ni servicios de terceros.

## Límites de seguridad conocidos

El baseline textual y contextual tiene falsos negativos medidos, incluidos nombres, datos de salud, vínculos familiares e identificadores indirectos. En el diagnóstico de políticas de la Fase 8 se permitieron casos etiquetados para sanitización o bloqueo. La protección de imágenes no está validada y las imágenes siguen bloqueadas. El procesamiento de PDF es experimental y bloquea muchas estructuras, incluidos escaneos y resultados de OCR con baja confianza o capas que no coinciden. La generación de candidatos TXT/CSV/PDF no demuestra que la detección sea completa. Un cliente modificado puede saltarse los controles locales; el backend de la aplicación debe verificar el contenido por separado antes de almacenarlo o enviarlo a un proveedor.

Consultá el [modelo de amenazas](THREAT_MODEL.md), las [limitaciones](LIMITATIONS.md) y el [informe de la Fase 8](benchmarks/PHASE8_REPORT.md).

## Respuesta

Cuando se confirmen una persona de contacto responsable y un canal privado, los reportes se clasificarán, se reproducirán con fixtures sintéticos, se corregirán con pruebas de regresión cuando sea posible y se documentarán. Todavía no hay un plazo de respuesta comprometido.
