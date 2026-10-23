<p><span>Español</span> · <a href="HOW_WE_BUILT_IT.md">English</a></p>

# Cómo lo hicimos: preguntas, pruebas y límites

Este resumen reúne decisiones y resultados que ya están documentados en el repositorio. No es un testimonio completo ni una evaluación independiente.

## De la conversación a una pregunta de trabajo

En octubre de 2026 participamos en EduIA Conf, organizado por Ceibal. En conversaciones sobre inteligencia artificial y educación apareció una preocupación por la información que se comparte con estas herramientas. Ceibal no creó ni validó Chispa Shield; el proyecto es una iniciativa independiente.

Empezamos preguntándonos si una aplicación podía detectar parte de la información personal localmente, antes de enviar texto o documentos a otro servicio. La idea fue construir un motor reutilizable, no un proveedor de IA ni una garantía de anonimización. También entendimos que la responsabilidad no debería descansar solo en que cada docente revise manualmente cada archivo: el software puede añadir barreras, aunque este prototipo todavía no cubre lo suficiente.

## Tres cosas que aprendimos al probar

### El contexto deja huecos que una regla no ve

El benchmark de Fase 8 reunió 35 casos sintéticos preparados por el equipo para esa evaluación; nadie los revisó de forma independiente. El detector exacto de nombres obtuvo 4 verdaderos positivos, 1 falso positivo y 5 falsos negativos: recall de 44,4 %. Para información de salud obtuvo 1 verdadero positivo y 3 falsos negativos: recall de 25 %. Las reglas contextuales omitieron los dos casos de parentesco y los dos de identificadores indirectos. La política permitió 4 de 8 casos etiquetados para bloqueo y 3 de 14 etiquetados para sanitización.

Al revisar esos casos, vimos que las señales contextuales necesarias no habían llegado al evaluador de riesgo; la política no puede bloquear una categoría que el detector no emitió. Es una explicación de esta muestra, no una conclusión sobre todo tipo de texto. Por eso `transmittable: false` sigue vigente y los falsos negativos permanecen publicados en el [informe de Fase 8](benchmarks/PHASE8_REPORT.md).

También investigamos un clasificador contextual entrenado desde cero y un NER preentrenado en español. El primero sigue siendo experimental y los resultados de validación sintética fueron insuficientes. El modelo preentrenado no se descargó ni ejecutó porque no pudimos verificar la procedencia y los derechos de los datos que lo entrenaron. La comparación completa está en [Resultados de entrenamiento](training/RESULTS.md); ningún modelo exploratorio se presenta como parte validada del motor.

### Las columnas importan, pero no resuelven toda la interpretación

En CSV, analizar encabezados y filas permite que el mismo motor textual use el contexto de columnas como “Estudiante” y “Nota”. Los tests sintéticos comprueban algunos bloqueos de tablas escolares y casos donde el contexto de la fila descubre un nombre que el análisis aislado de una celda omite. Eso demuestra esos recorridos de prueba, no que cualquier planilla real quede cubierta.

En PDF probamos una ruta más acotada. Compara texto extraíble con OCR y reconstruye ciertos documentos aceptados desde páginas rasterizadas. Escaneos, gráficos, estructuras no compatibles, OCR incierto y desacuerdos entre capas se bloquean. Una reconstrucción puede quitar objetos ocultos del original, pero no puede reparar un dato que el detector no reconoció. Las [limitaciones](LIMITATIONS.md) explican los casos exactos y por qué una salida local no autoriza a compartir el archivo.

### Cubrir más área no siempre protege mejor

Probamos detección facial local con YuNet y comparamos la ejecución ONNX Runtime Web con OpenCV sobre los mismos píxeles. La equivalencia entre implementaciones no mide cuántas caras encuentran frente a una referencia independiente. En los ocho paneles de desarrollo había cajas de cabeza completa, pero no cajas faciales revisadas por separado.

Una expansión de 5,15× cubrió las 18 cajas de cabeza de esos paneles, pero ocultó en promedio el 72,32 % de los píxeles. Ese costo visual no era aceptable y los paneles ya se habían reutilizado para desarrollo. Los experimentos no demuestran cobertura en fotos reales. Por eso la API de imágenes sigue bloqueando y no entrega una copia “protegida”. Los conteos y demás límites están en [Limitaciones](LIMITATIONS.md).

## Herramientas y decisiones humanas

Usamos asistentes de inteligencia artificial como apoyo en tareas de programación y documentación. También generamos con IA algunos recursos gráficos, incluida la escena de aula del Lab. El equipo definió el problema y el alcance, eligió qué caminos probar y decidió conservar los bloqueos cuando las pruebas no daban evidencia suficiente. No medimos porcentajes de código escrito por personas o por herramientas, y el uso de asistentes no cuenta como revisión humana independiente.

Las pruebas automatizadas ayudan a comprobar recorridos concretos. Una CI en verde no demuestra detección completa, privacidad en datos reales ni autorización para transmitir. El paquete sigue con `validated: false` y `transmittable: false`.

## Dónde consultar el detalle

- [Créditos](CREDITS.md) y [revisión de derechos](docs/ATTRIBUTION_REVIEW.md)
- [Arquitectura](docs/ARCHITECTURE.md), [API](docs/API.md) y [modelo de amenazas](THREAT_MODEL.md)
- [Benchmark de Fase 8](benchmarks/PHASE8_REPORT.md), [resultados de entrenamiento](training/RESULTS.md) y [limitaciones](LIMITATIONS.md)
