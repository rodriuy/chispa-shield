<p><span>Español</span> · <a href="THREAT_MODEL.en.md">English</a></p>

# Borrador del modelo de amenazas

## Protección prevista

Este paquete puede reconocer un conjunto limitado de patrones de texto sensibles y aplicar acciones configuradas antes de que una aplicación integradora envíe ese texto. Sus resultados orientan un control local, pero por sí solos no constituyen una frontera de seguridad.

## Supuestos

- Quien integra el paquete proporciona directamente el texto original y usa los offsets que devuelve, sin modificarlos.
- La aplicación integradora respeta `blocked` y `failed`, evita registrar el contenido y solo envía un resultado sanitizado que aceptó explícitamente.
- El servidor verifica el contenido de manera independiente. No se confía en el cliente, y una declaración `alreadyScanned` no demuestra que el contenido sea seguro.
- Las extensiones, los scripts inyectados, otro código de la página y un entorno de ejecución controlado por el usuario pueden observar o modificar el contenido local.

## Amenazas fuera de alcance o sin resolver

- Clientes modificados, extensiones del navegador, scripts maliciosos, dispositivos comprometidos, inspección de memoria, capturas de pantalla, gestores del portapapeles o telemetría del sistema operativo.
- Ofuscación deliberada, Unicode adversarial, idiomas y formatos no compatibles, contenido de imágenes/PDF o contenido que supere los límites de quien integra el paquete.
- Reidentificación por contexto después de quitar identificadores directos.
- Falsos negativos, ambigüedad en los nombres y datos sensibles que se infieren al combinar detalles que, por separado, parecen inocuos.
- Los datos que el producto necesita transmitir para funcionar, los datos de cuenta o sesión y los logs independientes del servidor o la retención de proveedores fuera de este paquete.
- Datos almacenados o enviados antes de que una aplicación integradora adopte un control verificado.

Que estas pruebas del paquete pasen no demuestra que se haya detectado cada dato personal ni que ningún dato pueda salir del producto.
