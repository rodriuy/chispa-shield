<p><span>Español</span> · <a href="SECURITY.en.md">English</a></p>

# Política de seguridad

## Estado del proyecto

Chispa Shield es un paquete experimental. `validated: false` sigue vigente y ningún resultado de la API autoriza a transmitir o almacenar contenido original o procesado. No lo uses como única protección de datos personales o sensibles.

No hay una dirección de correo privado designada para reportes de seguridad. No incluyas datos personales, credenciales ni detalles confidenciales de una vulnerabilidad en issues públicos.

## Reportes privados

Cuando GitHub Private Vulnerability Reporting esté habilitado, usá **Security → Advisories → Report a vulnerability**. No publiques en un issue los detalles de una vulnerabilidad que todavía no se divulgó. El repositorio permanece privado hasta que el equipo autorice su publicación.

El responsable principal confirmado es Rodrigo Rodríguez (`rodriuy`). El equipo todavía no designó un suplente. No hay una dirección de correo alternativa ni un plazo de respuesta comprometido.

La persona responsable clasificará los reportes en privado, intentará reproducirlos con datos sintéticos y coordinará una corrección y su divulgación con quien los reportó. El equipo no solicita registros reales de estudiantes, credenciales de producción ni contenido privado de Chispa. Si GitHub Private Vulnerability Reporting no está disponible para el repositorio público, deberá acordarse y documentarse otro canal privado supervisado antes de anunciar el proyecto.

Instrucciones oficiales: [configurar los reportes privados de vulnerabilidades en GitHub](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/configure-vulnerability-reporting/configure-for-a-repository).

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
