<p><span>Español</span> · <a href="HOW_WE_BUILT_IT.md">English</a></p>

# Cómo lo hicimos: preguntas, pruebas y límites

## De una conversación a una pregunta

El 14 y 15 de octubre de 2026 participamos en EduIA Conf, organizado por Ceibal. Fuimos a hablar sobre lo que la inteligencia artificial puede aportar a la educación y, en varias conversaciones, apareció también una preocupación: **¿qué pasa con la información que compartimos al usarla?**

Pensemos en un docente que prepara una clase con ayuda de una herramienta de IA. El documento que utiliza puede contener nombres, cédulas, calificaciones u otros datos de estudiantes. No debería depender únicamente de que cada persona recuerde revisar todos los archivos: las herramientas también tendrían que ayudar a cuidar esa información.

De ahí salió nuestra pregunta: **¿podríamos reconocer parte de esos datos en el propio dispositivo, antes de que lleguen a otro servicio?** Empezamos a investigar, probar alternativas y construir un motor que otras personas pudieran estudiar y reutilizar. En el camino encontramos situaciones que no sabíamos resolver y decidimos documentarlas, no esconderlas.

Chispa Shield es una iniciativa independiente del equipo de Chispa. Ceibal organizó el encuentro que dio lugar a esas conversaciones, pero no desarrolló ni validó el proyecto.

## Tres cosas que aprendimos al probar

Lo que sigue reúne resultados de experimentos con datos ficticios. No es una evaluación independiente ni demuestra que Shield pueda proteger información personal real.

### El contexto deja huecos que una regla no ve

Reconocer una cédula con un formato conocido es distinto de darse cuenta de que una frase sobre la familia o varios detalles juntos podrían identificar a un estudiante. Para entender mejor esa diferencia, pusimos a prueba nuestras reglas con ejemplos sintéticos. Encontramos omisiones importantes.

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
