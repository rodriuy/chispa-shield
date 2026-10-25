<p><span>Español</span> · <a href="HOW_WE_BUILT_IT.md">English</a></p>

# Cómo lo hicimos

## De una conversación a una pregunta

El 14 y 15 de octubre de 2026 participamos en EduIA Conf, organizado por Ceibal. Fuimos a conversar sobre las posibilidades de la inteligencia artificial en la educación y volvimos pensando también en la información que compartimos al usarla.

Un documento para preparar una clase puede incluir nombres, cédulas o calificaciones de estudiantes. Nos preguntamos si podíamos detectar parte de esos datos en el propio dispositivo, antes de que llegaran a otro servicio. Chispa Shield nació de esa pregunta. Ceibal organizó el encuentro, pero no desarrolló ni validó el proyecto.

## Lo que aprendimos al probar

### Detectar un formato no alcanza para entender el contexto

Las cédulas con un formato reconocible fueron más fáciles de detectar que nombres, información de salud, vínculos familiares o detalles que identifican a alguien solo al combinarse. En el diagnóstico de 35 textos sintéticos, la política permitió 4 de 8 ejemplos que el equipo había etiquetado para bloqueo. Los falsos negativos y el método están en el [informe de Fase 8](benchmarks/PHASE8_REPORT.md).

Después comparamos dos versiones del motor en otro conjunto sintético reservado. La candidata cubrió más casos sensibles según el criterio del experimento, pero también dejó pasar casos que debían bloquearse. Las etiquetas las generó el equipo y el conjunto reservado no está en este repositorio. Los resultados completos están en [el informe del sprint contextual](training/context-sprint/RESULTS.md).

### Sanitizar un archivo no valida su detección

TXT y CSV reutilizan el motor textual. El PDF aceptado se reconstruye desde páginas rasterizadas, y el verificador busca restos estructurales y cadenas testigo. Eso sirve para comprobar un archivo de prueba, pero no descubre texto que el OCR o el reconocedor nunca encontraron. Por eso el PDF admite pocos casos y bloquea escaneos, OCR incierto y estructuras que no puede procesar. Los límites están en [Limitaciones](LIMITATIONS.md).

### Dos detectores pueden coincidir y aun así omitir caras

Comparamos YuNet en ONNX Runtime Web y OpenCV sobre los mismos píxeles. Que ambas implementaciones devolvieran cajas parecidas solo comprobó que ejecutaban el mismo modelo de forma equivalente; no midió cuántas caras encontraba frente a una referencia independiente. Otros experimentos con MODNet y HOG tampoco dieron una base para habilitar fotos. Sus imágenes, anotaciones y scripts no están en el árbol actual, así que los resultados visuales históricos no se pueden repetir desde este repositorio. La API sigue bloqueando imágenes. Más detalle en [Limitaciones](LIMITATIONS.md) y [Benchmarks](benchmarks/PHASE8_REPORT.md).

## Herramientas y decisiones

Usamos asistentes de IA como apoyo en programación y documentación, y generamos con IA algunos recursos visuales, incluida la escena de aula del Lab. No medimos porcentajes de código escrito por personas o herramientas. Las decisiones sobre alcance, pruebas y bloqueos fueron del equipo; el uso de asistentes no equivale a revisión humana independiente.

Mantenemos `validated: false` en las categorías de cobertura y `transmittable: false` en los resultados. Una prueba automatizada puede comprobar un recorrido; no demuestra que el motor detecte todos los datos sensibles.

## Para revisar el trabajo

- [Benchmark de Fase 8](benchmarks/PHASE8_REPORT.md).
- [Resultados del sprint contextual](training/context-sprint/RESULTS.md) y [método](training/context-sprint/README.md).
- [API](docs/API.md), [arquitectura](docs/ARCHITECTURE.md) y [modelo de amenazas](THREAT_MODEL.md).
- [Créditos](CREDITS.md) y [limitaciones](LIMITATIONS.md).
