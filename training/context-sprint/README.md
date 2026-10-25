# Laboratorio de evaluación contextual

Este laboratorio compara el motor determinista de Chispa Shield con la revisión basada en PR #5 y con un clasificador experimental entrenado desde cero. Los ejemplos son sintéticos, escritos para este experimento y etiquetados por el propio generador. No fueron revisados por personas ni son representativos de conversaciones, escuelas o documentos reales.

## Conjuntos

| División | Casos | Uso |
| --- | ---: | --- |
| Entrenamiento | 110 | Ajuste del clasificador scratch. |
| Desarrollo | 250 | Diagnóstico de reglas, selección y umbrales del clasificador scratch. |
| Validación | 110 | Comparación del candidato y selección final del enfoque. |
| Evaluación reservada | 110 | Archivo sintético fuera del repositorio; reservado para una única ejecución después de congelar el candidato. |

Cada división incluida en el repositorio contiene ejemplos positivos de nombres, identificadores, salud y apoyos, calificaciones vinculadas, relaciones familiares e identificadores indirectos; también contiene casos inocuos y ambiguos. Las familias se calculan a partir de una forma normalizada del texto con los spans anotados sustituidos por su categoría. El generador comprueba que no se repitan entre entrenamiento, desarrollo y validación los textos, las familias exactas, los nombres personales anotados ni las localidades declaradas.

Las etiquetas siguen siendo etiquetas automáticas. La separación mecánica reduce algunas formas obvias de fuga, pero no demuestra diversidad lingüística ni generalización humana. La auditoría de nombres de lugares es heurística.

Los hashes reproducibles están en `generated/manifest.json`. La huella del conjunto reservado está en `generated/sealed-final.sha256`; su contenido y el marcador de uso quedan fuera del repositorio mediante `.gitignore`. El generador público recrea las tres divisiones de desarrollo, no el conjunto reservado.

## Reproducir desarrollo y validación

Desde la raíz del paquete:

```sh
npm run benchmark:context-sprint
```

El comando regenera entrenamiento, desarrollo y validación, compila el motor y escribe una nueva ejecución en `results/development-current.json`. No sobrescribe los resultados archivados en `results/validation-comparison.json`. El baseline corresponde al commit `2f101ed91f5f1192f7a590e699db4555ec028a1a`, que está en la historia actual de `main`. Para comparar contra ese estado, el evaluador acepta `--baseline-module=<ruta absoluta al dist/index.js compilado desde ese commit>`; la comparación solo funciona si el objeto Git sigue disponible en la historia clonada. El candidato evaluado (`7f149ab`) se integró por squash en `main` como `9eca1ce`, por lo que el SHA original del candidato no forma parte de la historia actual.

El benchmark mantiene separadas estas medidas:

- Etiquetas contextuales por documento.
- Spans de nombres e identificadores directos, con coincidencia exacta y por solapamiento.
- Decisión de política y casos críticos permitidos.
- Resultado de la API pública de sanitización, incluidos los bloqueos conservadores.
- Latencia Node p50/p95 y variación aproximada del heap del proceso.

El clasificador scratch no genera offsets. Por eso no se le atribuye precisión de spans ni capacidad de sanitización. Sus umbrales se eligen usando desarrollo y su comparación en desarrollo es de selección, no una estimación independiente.

## Evaluación reservada

La única ejecución reservada requería un commit congelado y el módulo compilado del baseline:

```sh
node training/src/context-sprint-evaluate.mjs final \
  --candidate-sha=<SHA completo del commit congelado> \
  --baseline-module=<ruta absoluta al dist/index.js del baseline>
```

Antes de calcular métricas el script comprueba la huella del archivo reservado y busca solapamientos exactos de texto, estructura de plantilla, nombres anotados y nombres de lugares reconocidos por una heurística. El marcador externo se crea antes de leer el conjunto. La ejecución se consume incluso si ocurre un error; no se debe borrar el marcador ni repetir la evaluación. Los resultados no autorizan procesar datos reales ni cambian `validated: false` o `transmittable: false`.

## Enfoques de modelo investigados

- **Reglas deterministas/contextuales:** candidato de ejecución; emite spans y se integra con la política existente.
- **Naive Bayes multilabel scratch con unigramas y bigramas:** diagnóstico clasificatorio; pequeño y rápido, pero sus predicciones no localizan fragmentos y no puede sanitizar.
- **NER preentrenado en español:** no integrado. El artefacto `es_core_news_sm` revisado declara GPL-3.0, pesa 12 MB y declara entre sus fuentes UD Spanish AnCora bajo GPL-3.0 y WikiNER bajo CC BY 4.0. No se descargó: no era compatible con las condiciones de redistribución buscadas y tampoco se verificó una ruta viable de inferencia en navegador. El candidato CAPITEL examinado antes no tiene derechos de todos los datos de entrenamiento suficientemente aclarados para distribuir sus pesos. No se descargó ni se incorporó.

Referencias técnicas consultadas: [Presidio Analyzer](https://microsoft.github.io/presidio/analyzer/) documenta una arquitectura con recognizers, patrones, contexto y NER; [metadatos oficiales de `es_core_news_sm` 3.8.0](https://github.com/explosion/spacy-models/blob/master/meta/es_core_news_sm-3.8.0.json) enumeran la licencia, el tamaño y las fuentes declaradas. Chispa Shield no incorpora Presidio ni spaCy.
