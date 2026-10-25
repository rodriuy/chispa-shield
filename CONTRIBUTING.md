<p><span>Español</span> · <a href="CONTRIBUTING.en.md">English</a></p>

# Cómo contribuir

Gracias por considerar una contribución. Chispa Shield es software experimental de privacidad; los cambios deben conservar el bloqueo y el manejo explícito de fallos, y no deben exagerar lo que demuestran las pruebas.

## Antes de proponer un cambio

- Revisá `LIMITATIONS.md`, `THREAT_MODEL.md` y el informe de benchmarks vigente.
- Mantené los cambios dentro de los límites actuales del paquete. El núcleo no debe importar código de la aplicación Chispa, Firebase ni proveedores de IA.
- Usá fixtures sintéticos o recursos con licencias compatibles y procedencia documentada. Nunca agregues conversaciones reales, registros de estudiantes, documentos educativos privados, credenciales ni logs de producción.
- Registrá en `LICENSES.md` la procedencia y la licencia de cada dependencia, modelo, conjunto de datos o recurso visual nuevo, como parte del mismo cambio.
- No agregues pesos de modelos ni conjuntos de datos cuyos derechos de redistribución no estén resueltos.

## Comprobaciones de desarrollo

Desde el directorio de este paquete:

```sh
npm ci
npm run check
npm run benchmark:node
npm run verify:clean-install
```

Las comprobaciones locales del Lab requieren Chromium de Playwright y preparan recursos locales de PDF/OCR a partir de dependencias fijadas. Ejecutá `npm run lab:test` para verificar sus flujos y el control de red. La suite de integración del monorepositorio privado no está incluida en esta copia independiente. Si el entorno no permite ejecutar una comprobación, decilo expresamente; no la informes como aprobada.

## Idioma y nombres en el código

El proyecto se documenta y explica primero en español. Los comentarios y los nombres de variables **internas** pueden escribirse en español cuando ayuden a entender mejor el algoritmo; no hace falta traducir identificadores por apariencia. Conservamos los nombres públicos de las funciones, tipos, propiedades JSON y códigos de estado en inglés porque ya forman parte del contrato de la biblioteca TypeScript y su cambio podría romper integraciones o pruebas. Si alguna vez se modifica esa API, debe tratarse como una migración versionada con compatibilidad, no como un simple cambio de estilo.

## Requisitos de seguridad y privacidad

- El resultado de un detector o un candidato sanitizado no autoriza una transmisión. Mantené `transmittable: false` y el comportamiento de bloqueo del paquete.
- No debilites umbrales ni cambies etiquetas del benchmark para que una demostración o un resultado parezcan mejores.
- Informá por separado la detección de entidades, la clasificación contextual, la acción de política y la eficacia de sanitización.
- No incluyas contenido fuente en logs, excepciones, resultados de benchmarks ni telemetría. Usá cadenas testigo sintéticas para las pruebas de filtración.
- Volver a analizar con el mismo detector no es evidencia independiente de que el resultado esté libre de información sensible.
- Agregá pruebas de regresión para cada defecto corregido y describí los falsos negativos y los tipos de entrada que siguen sin soporte.

## Revisión y proceso de contribución

Explicá el problema, el alcance, los comandos de prueba y sus resultados reales, los cambios de licencia o procedencia y las limitaciones pendientes. No afirmes que hubo una revisión independiente si no la realizó otra persona. El código original del proyecto está bajo Apache License 2.0. Al aportar cambios, confirmá que tenés derecho a compartirlos bajo una licencia compatible y registrá los avisos de terceros. Una contribución no implica validación de protección de datos.
