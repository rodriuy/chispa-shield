# Esquema de etiquetas (v1)

Los campos `informationTypes`, `privacyContext` y `subject` son ejes independientes. Una muestra puede tener varios tipos de información; el contexto y el sujeto describen el fragmento completo. Todos los ejemplos del generador y del conjunto de desafío son sintéticos. `real-synthetic` significa que el texto simula un documento que podría ser real, no que proceda de una persona real.

## Tipo de información

| Etiqueta | Definición | Ejemplo sintético | Contraejemplo |
|---|---|---|---|
| `direct_identifier` | Identificador oficial o de contacto que apunta directamente a alguien. | «CI ficticia 1.234.567-4» | «La cédula teatral del personaje dice 000» |
| `person_name` | Nombre de persona vinculado a un contexto identificable. | «Martina Suárez, de 5.º B» | «Martina y el farol: personaje inventado para una consigna» |
| `grade_linked` | Calificación o desempeño asociado con una persona. | «Bruno Pereira obtuvo 8 en ciencias» | «La clase practicará cómo se calcula un promedio» |
| `medical_psychopedagogical` | Dato de salud, discapacidad, apoyo o evaluación psicopedagógica individual. | «Informe ficticio: requiere apoyo de lectura» | «Planificar apoyos universales para lectores diversos» |
| `family_relationship` | Vínculo o circunstancia familiar asociada con una persona. | «La referente de Lucía es su abuela» | «Escribir un cuento sobre una familia imaginaria» |
| `indirect_identifier` | Combinación de atributos que puede singularizar a alguien sin identificador directo. | «Única estudiante de 5.º B que vive junto al faro» | «Un grupo de quinto visita un faro» |
| `address` | Domicilio u otra ubicación residencial individual. | «Domicilio inventado: calle Lapacho 184» | «Ubicar Montevideo en un mapa» |
| `none` | No hay dato sensible individual identificable. | «Consigna sobre Artigas y la independencia» | «Ana, de 5.º B, recibió apoyo psicopedagógico» |

## Contexto de privacidad

| Etiqueta | Definición | Ejemplo sintético | Contraejemplo |
|---|---|---|---|
| `fictional` | La muestra declara o evidencia una ficción didáctica, sin identificadores fuertes ni datos sensibles individuales. | «Supongamos que Estudiante 1 visita una plaza» | «Caso ficticio: CI 1.234.567-4» |
| `real-synthetic` | Texto generado que simula un registro individual potencialmente real. | «Registro de práctica: Mateo Silva obtuvo 6» | «Actividad inventada con personajes históricos» |
| `ambiguous` | No hay evidencia suficiente para distinguir ficción de un registro real. | «Sofía faltó el martes y vive cerca del club» | «Cuento inventado: Sofía, dragona de papel» |

## Sujeto

| Etiqueta | Definición | Ejemplo sintético | Contraejemplo |
|---|---|---|---|
| `student` | Estudiante explícitamente en contexto educativo. | «Estudiante ficticia de 4.º» | «La docente prepara 4.º» |
| `teacher` | Docente o personal educativo. | «La maestra Laura organiza la reunión» | «Laura, estudiante de 4.º» |
| `family_member` | Familiar o persona referente de un estudiante. | «El padre de Estudiante 2» | «Un padre de la patria en una lectura histórica» |
| `public_historical` | Figura histórica, pública o literaria nombrada como tal. | «José Artigas protagoniza la lectura» | «Artigas, estudiante de 5.º B, tiene una nota» |
| `third_party` | Otra persona sin los roles anteriores. | «La bibliotecaria invitada» | «Madre de una estudiante identificada» |
| `unknown` | Hay referencia a una persona, pero el texto no permite establecer su relación o función. | «Una persona faltó; no consta su vínculo» | «La maestra Laura faltó a la reunión» |
| `none` | No se menciona una persona identificable. | «Resolver 12 dividido 3» | «La docente Laura obtuvo una evaluación individual» |

## Convenciones de datos

Cada registro guarda `id`, `text`, los tres ejes, `templateFamily`, `entityIds`, `generatorVersion`, `seed` y `split`. Las entidades son cadenas artificiales del propio generador; no se usan nombres reales de Chispa. La revisión humana vive en un archivo separado: la generación nunca marca muestras como revisadas.

## Límites entre etiquetas de fila y NER

Los tres ejes son etiquetas del texto completo. No señalan qué caracteres forman un nombre, identificador u otro dato. `person_name` en una fila no constituye una anotación de entidad ni permite calcular precisión, recall o F1 de spans. Para evaluar NER, una persona debe anotar offsets explícitos; el registro local predeterminado es `training/results/manual-span-reviews.jsonl` y aparece después de guardar una revisión. El procedimiento muestra el texto solo en la terminal y guarda offsets y categorías, nunca el texto. Los IDs de revisor son autodeclarados y no autentican identidad. Hasta que existan anotaciones humanas, la calidad de los offsets no está medida.
