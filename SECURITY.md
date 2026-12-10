<p><span>Español</span> · <a href="SECURITY.en.md">English</a></p>

# Política de seguridad

Chispa Shield es un proyecto experimental. **Todavía no está validado para proteger datos personales reales** y no debe usarse como única medida de privacidad. Las limitaciones actuales están documentadas en [LIMITATIONS.md](LIMITATIONS.md).

## Cómo reportar una vulnerabilidad

Si encontraste un posible problema de seguridad, usá **Security → Advisories → Report a vulnerability** para enviarnos un reporte privado. No publiques detalles de vulnerabilidades sin corregir en issues o discusiones públicas.

Para ayudarnos a investigarlo, contanos qué ocurre, cómo reproducirlo y qué comportamiento esperabas. Usá únicamente datos ficticios: no incluyas información real de estudiantes, contraseñas ni contenido de sistemas de producción.

## Qué problemas nos interesa investigar

- Información sensible que aparece inesperadamente en resultados, errores, registros o solicitudes de red.
- Casos en los que un archivo o una operación debería bloquearse y no se bloquea.
- Datos que permanecen en un archivo procesado cuando deberían haberse eliminado.
- Solicitudes de red o cargas de recursos externos que el paquete no debería realizar.

## Qué pasa después

Revisaremos los reportes y, si confirmamos un problema, buscaremos corregirlo y coordinar su divulgación con la persona que lo informó. Somos un equipo pequeño y no podemos garantizar un plazo de respuesta.

## Limitaciones conocidas

El detector de texto todavía tiene falsos negativos, el procesamiento de PDF es experimental y las fotografías siguen bloqueadas. Ningún resultado de la API autoriza a transmitir contenido a terceros (`transmittable: false`; categorías de `coverage` con `validated: false`).

Para conocer el alcance de estas limitaciones, consultá el [modelo de amenazas](THREAT_MODEL.md), las [limitaciones](LIMITATIONS.md) y los [resultados de las pruebas](docs/PROGRESO.md).
