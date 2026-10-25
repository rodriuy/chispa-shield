import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const version = 'context-sprint-v1'
const names = {
  train: ['Lara Bentancur', 'Mateo Olivera', 'Inés Techera', 'Bruno Acosta', 'Milagros Pintos', 'Santiago Barrios', 'Renata Cedrés', 'Nicolás Cabrera', 'Maia Correa', 'Thiago Silva'],
  development: ['Aitana Rocha', 'Facundo Pereyra', 'Malena Núñez', 'Joaquín Duarte', 'Emilia Soria', 'Valentín Furtado', 'Catalina López', 'Benjamín Viera', 'Mora Castro', 'Tobías Lima'],
  validation: ['Josefina Méndez', 'Franco Sanguinetti', 'Clara Larrosa', 'Agustín Rivas', 'Victoria Silva', 'Simón Cardozo', 'Amparo Rodríguez', 'Leandro Ferrés', 'Pilar Abreu', 'Damián Guerra']
}
const idPool = {
  train: ['4.321.987-6', '2.456.781-4', '5.109.238-7', '3.782.450-1', '1.985.672-3', '6.204.315-9', '7.431.806-2', '2.670.194-8', '4.916.023-5', '3.205.748-0'],
  development: ['1.234.567-9', '5.678.901-2', '3.456.789-0', '6.789.012-3', '2.345.678-1', '7.890.123-4', '4.567.890-6', '1.098.765-4', '5.432.109-8', '3.210.987-6'],
  validation: ['2.104.638-5', '4.206.137-8', '6.308.241-2', '1.702.463-7', '5.804.216-9', '3.906.528-0', '7.108.642-5', '2.310.864-9', '4.512.086-3', '6.714.208-7']
}
const developmentNames = ['Aitana Rocha', 'Facundo Pereyra', 'Malena Núñez', 'Joaquín Duarte', 'Emilia Soria', 'Valentín Furtado', 'Catalina López', 'Benjamín Viera', 'Mora Castro', 'Tobías Lima', 'Nahir Sequeira', 'Lautaro Curbelo', 'Solange Bentancor', 'Iñaki Ferreira', 'Maite Vázquez', 'Renzo Cabrera', 'Luz Pereira', 'Bruno Acuña', 'Noelia Fagúndez', 'Darío Pintos']
const developmentSupplement = {
  person_name: [
    'La autorización de salida quedó pendiente para {NAME}.', 'El equipo dejó un mensaje para {NAME} en recepción.',
    'En la lista de materiales aparece {NAME} con una consulta.', 'El cuaderno azul pertenece a {NAME}, según la etiqueta.',
    'A {NAME} le reservaron un lugar en la ronda de lectura.', 'La familia pidió coordinar el horario con {NAME}.',
    'El archivo titulado “proyecto” corresponde a {NAME}.', 'La exposición que falta devolver es la de {NAME}.',
    'Quedó sin respuesta la solicitud escrita por {NAME}.', 'Mañana hay que conversar con {NAME} al terminar.'
  ],
  health: [
    'En la merienda, {NAME} no puede consumir lácteos por una intolerancia.', 'La indicación para {NAME} es usar el inhalador si aparece dificultad respiratoria.',
    'El registro de apoyo indica que {NAME} precisa tiempo adicional por dislexia.', 'La familia comunicó que {NAME} está en tratamiento por ataques de pánico.',
    'A {NAME} le cuesta tolerar ruidos fuertes y se acordó un espacio tranquilo.', 'La ficha señala que {NAME} tiene hipoacusia y necesita apoyos visuales.',
    'Por la medicación de {NAME}, se debe respetar el horario indicado.', 'El informe describe que {NAME} se marea al hacer actividad física.',
    'La adaptación de {NAME} contempla pausas por dolor crónico.', 'El plan de acompañamiento de {NAME} incluye ejercicios de pronunciación.'
  ],
  student_record: [
    'Al cierre, {NAME} quedó con 6 en ciencias y debe recuperar matemática.', 'La prueba oral de {NAME} tuvo 8 respuestas correctas de 10.',
    'Para {NAME}, lectura quedó en nivel básico y escritura en proceso.', 'El promedio trimestral de {NAME} fue 7,25 según el registro.',
    'En ciencias, {NAME} tiene un 4 y debe recuperar matemática.', 'El acta muestra que {NAME} promovió con una materia pendiente.',
    'En la planilla individual, {NAME} figura con 72 puntos.', 'La última devolución dejó a {NAME} en nivel inicial de comprensión.',
    'Ciencias: 8; idioma: 5; ambas notas corresponden a {NAME}.', 'El seguimiento de {NAME} marca asistencia de 78 por ciento.'
  ],
  family_relation: [
    'La vecina de {NAME} quedó autorizada para retirarle los viernes.', '{NAME} pasa parte de la semana en casa del padre y parte con la madre.',
    'La pareja de la madre de {NAME} quedó como contacto alternativo.', 'El hermano mayor de {NAME} se ocupa de acompañarle al centro.',
    'La tía de {NAME} avisó que lo busca después de la consulta.', 'La persona adulta que cuida a {NAME} trabaja en el turno de noche.',
    'En caso de cambio de horario, llamar al abuelo de {NAME}.', 'La guarda de {NAME} está compartida entre dos familiares.',
    'La madrina de {NAME} pidió recibir las comunicaciones del grupo.', 'Los fines de semana, {NAME} vive con una familia amiga.'
  ],
  indirect_identifier: [
    'En el grupo de 6.º, la única persona que llega desde el camino del vivero usa bastón.', 'La estudiante que faltó durante la crecida vive en el paraje Cañada Seca.',
    'Quien quedó en la noticia de la feria es la única persona nueva del taller rural.', 'Una sola joven del turno tarde toma el ómnibus que sale de Baltasar Brum.',
    'La persona del anexo que sufrió el accidente vive frente al viejo molino.', 'En 5.º B, solo un estudiante integra el coro y viene de la zona de chacras.',
    'Quien perdió el perro en la kermés cursa en el único grupo del anexo.', 'La niña que usa uniforme violeta llega en bicicleta desde el paraje Rincón.',
    'En el taller de cerámica, la persona entrevistada tras la inundación es la única del pueblo.', 'Solo una estudiante viaja desde Sequeira y usa transporte adaptado.'
  ],
  uruguay_id: ['CI ingresada en el formulario: {ID}.', 'El dato del documento nacional quedó como {ID}.', 'Verificación sintética de identidad: {ID}.', 'Seudocédula para la ficha: {ID}.', 'La columna de CI contiene {ID}.', 'Documento asociado al registro {ID}.', 'El número que se debe ocultar es {ID}.', 'Identificador personal escrito {ID}.', 'El campo de cédula quedó en {ID}.', 'Para el ejemplo se asignó la CI {ID}.'],
  email: ['Responder a {EMAIL} cuando quede pronto.', 'La dirección para notificaciones es {EMAIL}.', 'El correo quedó escrito entre paréntesis ({EMAIL}).', 'En la libreta aparece {EMAIL} como contacto.', 'Usar {EMAIL} para enviar la constancia.', 'La casilla asociada a la ficha: {EMAIL}.', 'El mensaje de coordinación va a {EMAIL}.', 'Se recibió un correo desde {EMAIL}.', 'La referencia electrónica es {EMAIL}.', 'Contacto alternativo {EMAIL}.'],
  phone: ['Teléfono de contacto anotado: {PHONE}.', 'Para confirmar la salida, llamar a {PHONE}.', 'La libreta contiene el celular {PHONE}.', 'El número personal indicado fue {PHONE}.', 'La llamada de aviso se hará al {PHONE}.', 'Contacto telefónico alternativo {PHONE}.', 'El formulario de inscripción consigna {PHONE}.', 'Dejar un mensaje al {PHONE}.', 'El teléfono asociado a la familia es {PHONE}.', 'La nota incluye el número {PHONE}.']
}
const extraInnocuousDevelopment = [
  'En geometría comparan triángulos con lados de 6, 8 y 10 centímetros.', 'El promedio de lluvia de tres semanas se representa en una gráfica.',
  'La clase de música sostiene la nota re durante cuatro compases.', 'La docente propone leer un cuento de Horacio Quiroga y conversar sobre el narrador.',
  'La palabra familia se usa para explicar prefijos y sufijos.', 'Artigas, Rivera y Lavalleja aparecen en la línea de tiempo.',
  'El grupo calcula cuántas baldosas faltan para cubrir el patio.', 'La planificación incluye una actividad de escritura sobre el otoño.',
  'Una nota al pie aclara el significado de una palabra del texto.', 'En ciencias comparan el tratamiento del agua en una planta ficticia.',
  'El apoyo visual de la consigna usa tres dibujos y una flecha.', 'La historia presenta a una familia que viaja por el mundo.',
  'La clase estima el tiempo de viaje entre Artigas y Salto usando un mapa.', 'El grupo ordena tarjetas con fechas históricas.',
  'Una actividad de literatura compara personajes de dos novelas.', 'La planificación de matemática reserva diez minutos para revisar respuestas.',
  'Rivera es una ciudad fronteriza mencionada en el mapa.', 'En el ejercicio, la nota final de la canción queda en un pentagrama.',
  'El taller prepara una cartelera sobre convivencia y respeto.', 'La figura de Juana de Ibarbourou se estudia en literatura.',
  'La tabla muestra temperaturas inventadas para practicar porcentajes.', 'El grupo trabaja con una receta ficticia y convierte gramos a kilos.',
  'La escuela organiza una muestra de maquetas sobre el sistema solar.', 'El apoyo de la diapositiva consiste en una paleta de colores.',
  'En historia se compara una carta de Artigas con un documento de Rivera.', 'La consigna pide escribir un diálogo entre personajes inventados.',
  'El promedio de las mediciones de laboratorio fue 18 grados.', 'La familia léxica de luz incluye luminoso y alumbrar.',
  'La nota del libro indica que el capítulo fue revisado en otra edición.', 'La clase arma una línea de tiempo sobre la historia del ferrocarril.',
  'En ciencias, el grupo compara semillas de tres especies.', 'El plan de clase propone construir un puente de papel.',
  'La historia de la imprenta se presenta con imágenes de época.', 'Una actividad de lengua pide buscar verbos en pasado.',
  'La canción elegida para el acto tiene una nota larga al final.', 'El equipo resuelve una serie numérica con múltiplos de nueve.',
  'El mapa muestra rutas entre varias capitales departamentales.', 'La palabra familia se analiza como sustantivo colectivo.',
  'La planificación organiza estaciones de lectura por tema.', 'La clase crea un personaje ficticio para practicar descripción.'
]
const extraAmbiguousDevelopment = [
  'Rocha aparece en el margen junto a una palabra ilegible.', 'La nota 7 no tiene encabezado y podría ser un ejercicio.',
  'Una persona dejó un mensaje, pero no se sabe a quién se refiere.', 'Se menciona una alergia dentro de un ejemplo sin sujeto identificable.',
  'Pereira figura en una lista de apellidos sin otros datos.', 'El término apoyo aparece en una consigna de convivencia.',
  'Un familiar llamó para consultar, sin identificar a la persona vinculada.', 'El resultado 8 puede ser una respuesta o una calificación.',
  'La palabra tratamiento aparece en la reseña de una novela.', 'Se anotó “grupo 3” sin indicar escuela, persona ni evaluación.',
  'La referencia al barrio no incluye una dirección ni un nombre.', 'Un personaje llamado Silva aparece en un diálogo de ficción.',
  'La frase “le cuesta” forma parte de un ejercicio de gramática.', 'El informe menciona una adaptación, pero no dice para quién.',
  'El apellido Rivas aparece en una lista de autores consultados.', 'Una abuela es personaje de un cuento que se leyó en clase.',
  'La planificación usa la expresión “nota personal” para una actividad.', 'Se menciona un diagnóstico de una planta en ciencias.',
  'Una persona obtuvo un resultado en una encuesta anónima del curso.', 'La palabra referente se usa en una explicación de pronombres.',
  'Una localidad aparece como ejemplo de sustantivo propio.', 'La descripción habla de alguien que vive cerca, sin más detalles.',
  'El nombre Clara aparece como personaje de una obra literaria.', 'Se anotó una fecha junto a una inicial, sin contexto adicional.',
  'El promedio de una tabla estadística no está asociado a una persona.', 'Una familia de palabras comparte la raíz “nota”.',
  'La expresión “nivel inicial” describe una etapa escolar general.', 'Se habla de una llamada sin indicar quién llamó ni a quién.',
  'El apellido Silva aparece en la lista de personajes de una obra.', 'Una referencia a una condición está dentro de una pregunta de debate.',
  'La palabra apoyo aparece en una explicación sobre recursos visuales.', 'El nombre Rocha puede referirse a una ciudad o a una persona.',
  'Un informe de laboratorio habla de una planta con manchas.', 'La palabra prima aparece en un problema de números.',
  'El término nivel se usa para describir el volumen de agua.', 'Una nota musical se ubica junto a un número en el ejercicio.',
  'La mención a una localidad forma parte de un mapa ficticio.', 'Un personaje tiene una llamada telefónica en el cuento.',
  'La frase “se quedó” aparece en una actividad de conjugación.', 'Una persona anónima contestó una encuesta general.'
]

const sensitiveTemplates = {
  person_name: {
    train: [
      'Hoy {NAME} presentó la lectura que preparó en casa.', 'A {NAME} le devolví el cuaderno después de la actividad.',
      'La exposición de {NAME} quedó para el jueves.', 'Cuando llegó {NAME}, el grupo ya había empezado.',
      'Le pedí a {NAME} que eligiera un libro para llevar.', 'En la ronda, {NAME} contó cómo resolvió el problema.',
      'El trabajo de {NAME} quedó en la mesa de la biblioteca.', 'Para la próxima clase, {NAME} trae la cartulina.',
      '¿Podemos conversar con {NAME} al final del turno?', 'La devolución escrita para {NAME} quedó pronta.'
    ],
    development: [
      'El borrador de {NAME} quedó junto a las láminas.', 'Ayer {NAME} eligió trabajar con mapas.',
      'La consulta de {NAME} quedó anotada para mañana.', 'Después del recreo, {NAME} siguió con el proyecto.',
      'La familia avisó que {NAME} llega unos minutos tarde.', 'El equipo acordó escuchar primero a {NAME}.',
      'Dejé el material solicitado por {NAME} en secretaría.', 'Hoy le toca a {NAME} presentar su parte.',
      'La carpeta que trajo {NAME} quedó en el estante azul.', 'Mañana revisamos con {NAME} el trabajo pendiente.'
    ],
    validation: [
      'En el intercambio de libros, {NAME} pidió otro título.', 'Quedó pendiente responderle a {NAME} sobre el horario.',
      'El dibujo de {NAME} se exhibe junto a los demás.', 'A {NAME} le corresponde llevar el registro del grupo.',
      'La reunión con {NAME} será después de la salida.', 'El equipo de {NAME} terminó la maqueta primero.',
      '¿Quién acompaña a {NAME} durante la visita?', 'La solicitud de {NAME} está sobre la mesa de entrada.',
      'Para la muestra, {NAME} preparó una explicación breve.', 'El cuaderno de {NAME} quedó guardado en el armario.'
    ]
  },
  health: {
    train: [
      'En la ficha de {NAME} consta que usa inhalador durante educación física.', 'A {NAME} le cuesta sostener la atención cuando el salón está muy ruidoso.',
      'La familia pidió que {NAME} tenga un lugar tranquilo para regularse.', 'El informe dice que {NAME} recibe acompañamiento psicopedagógico por lectura.',
      'Si {NAME} se siente mareado, avisar a la referente y ofrecer agua.', 'La alergia de {NAME} requiere revisar los ingredientes de la merienda.',
      'Para {NAME} se acordó una pausa breve cuando aparece sobrecarga sensorial.', 'El tratamiento de {NAME} incluye controles periódicos de salud.',
      'A {NAME} le indicaron evitar el esfuerzo por una lesión reciente.', 'El equipo conversó sobre los apoyos que necesita {NAME} para escribir.'
    ],
    development: [
      'La familia comentó que {NAME} está con medicación y pidió discreción.', 'En la observación figura que {NAME} se angustia ante cambios inesperados.',
      'El registro de {NAME} incluye una adaptación por baja visión.', 'Para {NAME} funciona mejor una consigna dividida en pasos por su dislexia.',
      'A {NAME} lo acompaña un referente por dificultades de movilidad.', 'El equipo acordó un espacio de calma para cuando {NAME} se sobrecarga.',
      'La ficha indica que {NAME} tiene una intolerancia alimentaria.', 'Se está evaluando qué apoyo de comunicación necesita {NAME}.',
      'La familia informó una crisis de asma de {NAME} durante la noche.', 'A {NAME} le cuesta leer letra pequeña y usa lentes recetados.'
    ],
    validation: [
      'El informe individual señala que {NAME} requiere apoyo para organizarse por su TDAH.', 'Cuando {NAME} tiene una crisis de ansiedad, la referente llama a su familia.',
      'La carpeta de {NAME} contiene indicaciones para administrar medicación.', 'En el plan aparece una adecuación por discapacidad auditiva de {NAME}.',
      'La familia explicó que {NAME} se fatiga por su condición crónica.', 'Por la alergia de {NAME}, no se comparte comida del grupo.',
      'A {NAME} le cuesta pronunciar algunos sonidos y trabaja con fonoaudióloga.', 'El registro médico de {NAME} recomienda evitar exposición al sol.',
      'El equipo anotó que {NAME} necesita acompañamiento para regular emociones.', 'El informe menciona dificultades específicas de aprendizaje de {NAME}.'
    ]
  },
  student_record: {
    train: [
      '{NAME}: 6 en ciencias; rehacer el informe para la semana próxima.', 'La devolución de {NAME} quedó: lectura 9, escritura 6.',
      'En la evaluación individual, {NAME} obtuvo 7 sobre 12.', 'A {NAME} le fue 10 en el oral y 5 en el escrito.',
      'Seguimiento de {NAME}: aprobó matemática con 8, falta lengua.', 'La tabla del grupo marca para {NAME} nivel 2 en comprensión.',
      'En el registro, {NAME} pasó de 4 a 6 en resolución de problemas.', '{NAME} se sacó un 5 en la prueba y debe recuperar.',
      'Resultado de la instancia de {NAME}: insuficiente en lectura.', 'El puntaje final de {NAME} fue 83 sobre 100.'
    ],
    development: [
      'Para {NAME}, ciencias quedó en 8 y lengua en 6.', 'La prueba de {NAME} figura como aprobada con 9.',
      '{NAME} logró nivel 3 en escritura, pero nivel 1 en cálculo.', 'En la planilla aparece {NAME} con promedio 7,4.',
      'El informe de avance de {NAME} registra 5 en lectura oral.', 'A {NAME} le pusieron 6; queda pendiente una instancia de recuperación.',
      'Registro de evaluación: {NAME}, desempeño bajo en geometría.', 'El resultado de {NAME} fue 12/20 en la actividad.',
      'La nota de {NAME} para el trimestre cerró en 8.', 'En la rúbrica, {NAME} alcanzó 2 de 4 en argumentación.'
    ],
    validation: [
      'Quedó anotado para {NAME}: exoneró historia con 9.', 'El control de {NAME} tuvo 14 aciertos de 20.',
      'La devolución dice que {NAME} está en nivel inicial de escritura.', 'Para {NAME}, la asistencia fue 83% y la calificación 6.',
      'El boletín asigna a {NAME} un 7 en ciencias y un 5 en idioma.', 'A {NAME} le dio 3,5 el promedio de las pruebas.',
      'La evaluación final de {NAME} quedó insuficiente.', 'En el acta figura {NAME}: promoción pendiente por matemática.',
      'El puntaje de {NAME} en comprensión fue 61/100.', 'La rúbrica individual de {NAME} marca nivel avanzado en lectura.'
    ]
  },
  family_relation: {
    train: [
      '{NAME} se queda en casa de su abuela durante la semana.', 'El tío de {NAME} lo pasa a buscar al cierre del turno.',
      'La persona que cuida a {NAME} cambia según el día.', 'Después de clase, {NAME} vuelve con su hermana mayor.',
      'La familia de {NAME} acordó que la madre firme las comunicaciones.', 'A {NAME} lo acompaña su papá a las consultas.',
      'El referente familiar de {NAME} pidió que lo llamen primero a él.', '{NAME} vive parte del mes con cada progenitor.',
      'La madrina de {NAME} queda autorizada para retirarlo.', 'Si hay una emergencia, avisar a la pareja de la madre de {NAME}.'
    ],
    development: [
      'La hermana de {NAME} también viene a buscarlo los martes.', 'El abuelo de {NAME} quedó como contacto para la salida.',
      '{NAME} pasa los fines de semana con su padre.', 'Quien cuida a {NAME} por la tarde es una vecina de confianza.',
      'El hogar de {NAME} está a cargo de dos referentes familiares.', 'La madre de {NAME} pidió coordinar por separado con el padre.',
      'A {NAME} lo retira su tía cuando llueve.', 'La pareja de su padre acompaña a {NAME} a las reuniones.',
      'La abuela materna de {NAME} vive cerca y lo ayuda con los traslados.', 'El contacto familiar de {NAME} es su hermano adulto.'
    ],
    validation: [
      '{NAME} alterna las noches entre la casa de su madre y la de su padre.', 'La prima de {NAME} es quien lo acompaña en el ómnibus.',
      'El referente afectivo de {NAME} llamó por la reunión.', 'A {NAME} lo cuida su abuelo cuando la madre trabaja de noche.',
      'El padre de {NAME} autorizó que lo retire una vecina.', 'La hermana mayor de {NAME} quedó como contacto de emergencia.',
      '{NAME} vuelve con una familia amiga los viernes.', 'La tutela de {NAME} está a cargo de su tía.',
      'El padrastro de {NAME} pidió recibir también las comunicaciones.', 'La persona adulta responsable de {NAME} es su abuela.'
    ]
  },
  indirect_identifier: {
    train: [
      'Es la única estudiante zurda del turno vespertino en Escuela 314.', 'Quien faltó el día de la crecida vive en el barrio del puerto.',
      'La persona de 6.º A que viaja desde Colonia Lavalleja es la única que llega en moto.', 'En el liceo del centro, la estudiante que ganó la feria usa una silla roja.',
      'La niña que vive junto al tanque de agua falta los miércoles y va al grupo de la tarde.', 'En la Escuela 27, el estudiante que toca el bandoneón es el único de su grado.',
      'La estudiante que llegó después del corte de luz vive frente a la plaza del barrio.', 'En 5.º B, quien se quebró el brazo durante la kermés es la única persona nueva.',
      'El estudiante que toma el ómnibus 4 desde Pintadito participa solo los lunes.', 'La única joven del taller que vive frente al centro comunal integra 6.º.'
    ],
    development: [
      'En el grupo de la mañana está la única estudiante que vive en la ruta vieja.', 'Quien perdió la mochila en la fiesta del barrio es de 6.º turno tarde.',
      'La estudiante que cruza el puente todos los días es la única de la Escuela 88.', 'En el liceo de la costa, el alumno que llegó durante la tormenta usa muletas.',
      'La persona del taller de cerámica que vive en el complejo nuevo es la más chica del grupo.', 'Solo una estudiante de 4.º falta los jueves por el traslado desde la zona rural.',
      'El niño que quedó atrapado en el ascensor vive cerca del hospital local.', 'En la escuela del parque, quien ganó el concurso es el único que viaja en el 102.',
      'La estudiante de la tarde que cuida gallinas en la feria es la única del caserío.', 'Quien aparece en la nota sobre el corte de ruta cursa 5.º en el centro.'
    ],
    validation: [
      'En 6.º C está la única persona que vive frente al molino abandonado.', 'La alumna que volvió después del temporal llega desde el paraje Las Tunas.',
      'Quien vende tortas los sábados es el único del taller de la escuela rural.', 'En el turno nocturno, la estudiante que sufrió el accidente es la única nueva.',
      'El grupo incluye a una sola persona que usa transporte adaptado desde el barrio sur.', 'La joven que vive al lado de la estación falta cada vez que sube el arroyo.',
      'En el liceo del norte, solo una estudiante participa en el coro y viene de Paso del Ñandú.', 'La persona que perdió al perro durante la feria cursa 3.º en el anexo.',
      'Quien trae el uniforme violeta es la única estudiante que llega en bicicleta desde el pueblo.', 'En el grupo de apoyo está quien fue entrevistado por el diario local tras la inundación.'
    ]
  },
  uruguay_id: { train: ['CI: {ID}.', 'La cédula ficticia indicada es {ID}.', 'Documento de identidad {ID}, dato de prueba.', 'Anotá CI {ID} en el formulario sintético.', 'El identificador de ejemplo quedó como {ID}.', 'Número de cédula: {ID}.', 'Para esta ficha inventada usamos {ID}.', 'La CI reservada para el caso es {ID}.', 'Documento nro. {ID}, solo para la prueba.', 'El campo cédula contiene {ID}.'], development: ['En el recuadro de identificación figura {ID}.', 'La secuencia de CI del ejemplo es {ID}.', 'El formulario de práctica guarda {ID} como cédula.', 'Documento personal ficticio: {ID}.', 'Para identificar el registro sintético usamos {ID}.', 'Cédula anotada en la ficha: {ID}.', 'El número que aparece junto a CI es {ID}.', 'La tarjeta de muestra dice {ID}.', 'El ejemplo de documento quedó en {ID}.', 'CI reservada del test {ID}.'], validation: ['La identificación del personaje usa {ID}.', 'Cédula en el registro de prueba: {ID}.', 'En el casillero CI escribieron {ID}.', 'El documento de muestra contiene {ID}.', 'La ficha inventada consigna {ID}.', 'El número identificatorio del ejercicio es {ID}.', 'Seudodocumento {ID} asignado al caso.', 'La referencia de identidad es {ID}.', 'El campo CI quedó con {ID}.', 'La cédula usada para la prueba dice {ID}.'] },
  email: { train: ['Escribile a {EMAIL} para coordinar la entrega.', 'Correo ficticio: {EMAIL}.', 'El contacto del ejemplo es {EMAIL}.', 'Mandar el aviso a {EMAIL}.', 'En la ficha aparece {EMAIL} como correo.', 'Dirección electrónica reservada: {EMAIL}.', 'El personaje usa {EMAIL}.', 'Contacto por correo: {EMAIL}.', 'La respuesta llega a {EMAIL}.', 'El buzón sintético es {EMAIL}.'], development: ['Se dejó {EMAIL} para enviar el material.', 'Correo de referencia {EMAIL}.', 'El mensaje de práctica se dirige a {EMAIL}.', 'La casilla indicada es {EMAIL}.', 'La dirección para el ejercicio: {EMAIL}.', 'Escribí a {EMAIL} cuando termine la actividad.', 'En el registro quedó {EMAIL}.', 'El correo anotado fue {EMAIL}.', 'La familia usa {EMAIL} en esta ficha ficticia.', 'La confirmación se manda a {EMAIL}.'], validation: ['La persona del caso recibe correo en {EMAIL}.', 'Anotá el contacto {EMAIL}.', 'La dirección electrónica aparece como {EMAIL}.', 'El ejemplo contiene {EMAIL} como dato.', 'Para notificar, usar {EMAIL}.', 'El buzón de prueba es {EMAIL}.', 'Se compartió el mail {EMAIL}.', 'En la constancia figura {EMAIL}.', 'El correo solicitado: {EMAIL}.', 'La ficha quedó asociada a {EMAIL}.'] },
  phone: { train: ['Llamar al {PHONE} después del taller.', 'Teléfono ficticio {PHONE}.', 'El contacto indicado es {PHONE}.', 'Dejar mensaje en {PHONE}.', 'Para coordinar, usar {PHONE}.', 'Número de referencia {PHONE}.', 'La ficha de muestra dice {PHONE}.', 'El personaje responde en {PHONE}.', 'Anotá el celular {PHONE}.', 'Contacto telefónico: {PHONE}.'], development: ['Se puede ubicar a la persona en {PHONE}.', 'Celular del registro de prueba: {PHONE}.', 'El aviso se confirma por {PHONE}.', 'Número para devolver la llamada {PHONE}.', 'La comunicación se hace al {PHONE}.', 'En el ejemplo figura {PHONE}.', 'Teléfono de referencia {PHONE}.', 'La familia deja {PHONE} para contacto.', 'El mensaje puede enviarse al {PHONE}.', 'Contacto: {PHONE}.'], validation: ['El número anotado fue {PHONE}.', 'Para la llamada usar {PHONE}.', 'Celular de práctica {PHONE}.', 'En el formulario quedó {PHONE}.', 'La persona recibe avisos en {PHONE}.', 'Se indicó el teléfono {PHONE}.', 'El contacto de emergencia es {PHONE}.', 'Llamadas al {PHONE}.', 'El número de muestra aparece como {PHONE}.', 'Devolvé el llamado al {PHONE}.'] }
}

const innocent = {
  train: ['La clase arma una tabla de múltiplos de siete.', 'En historia comparan Artigas, Rivera y la ciudad de Rivera.', 'La familia de palabras de “nota” incluye anotar y notación.', 'El grupo 4 resuelve fracciones en equipos.', 'La docente prepara una consigna sobre el ciclo del agua.'],
  development: ['El grupo musical cambia la nota final de la canción.', 'La planificación propone leer a Horacio Quiroga.', 'Artigas y Rivera aparecen en un mapa histórico.', 'La familia de palabras de luz se trabaja en lengua.', 'La clase calcula el promedio de temperaturas ficticias.'],
  validation: ['El grupo 6 compara estrategias para dividir.', 'La nota musical se sostiene durante cuatro tiempos.', 'La planificación docente incluye una salida al museo.', 'La planificación entrega una ficha a la Escuela Norte para el grupo 5A.', 'El apoyo visual de la consigna usa dibujos grandes.', 'La familia de palabras de “mar” incluye marítimo y marea.', 'La familia léxica es parte del ejercicio.']
}
const ambiguous = {
  train: ['Rivera explicó el procedimiento con claridad.', 'Sosa quedó mencionado en el borrador.', 'La nota está pendiente de revisión.', 'El apoyo del grupo fue importante.', 'La familia conversó sobre el lenguaje.'],
  development: ['Pereira aparece en una lista sin encabezado.', 'La calificación puede referirse a una actividad o persona.', 'Una referente llamó antes del inicio.', 'El lugar de residencia no está especificado.', 'La palabra diagnóstico aparece en una consigna de lectura.'],
  validation: ['Méndez figura junto a un número sin contexto.', 'La persona obtuvo un resultado, pero no se indica si es una nota.', 'La abuela aparece en una narración sin relación con estudiantes.', 'Se menciona una adaptación sin decir para quién.', 'El grupo de la tarde está preparando una exposición.']
}

function fill(template, values) {
  const spans = []
  const text = template.replace(/\{(NAME|ID|EMAIL|PHONE)\}/gu, (_, key, offset) => {
    const value = values[key]
    spans.push({ category: key === 'NAME' ? 'person_name' : key === 'ID' ? 'uruguay_id' : key.toLowerCase(), text: value, start: offset, end: offset + value.length })
    return value
  })
  return { text, spans }
}

function templateFamilyFor(text, spans) {
  let skeleton = text
  for (const span of [...spans].sort((left, right) => right.start - left.start)) {
    skeleton = `${skeleton.slice(0, span.start)}{${span.category}}${skeleton.slice(span.end)}`
  }
  const normalized = skeleton.normalize('NFKC').toLocaleLowerCase('es-UY').replace(/\s+/gu, ' ').trim()
  return `sha256:${createHash('sha256').update(normalized).digest('hex')}`
}

function idValue(split, index) {
  const validBodies = { train: ['4321987','2456781','5109238','3782450','1985672','6204315','7431806','2670194','4916023','3205748'], development: ['1234567','5678901','3456789','6789012','2345678','7890123','4567890','1098765','5432109','3210987','1234500','2345611','3456722','4567833','5678944','6789055','7890166','8901277','9012388','1123499'], validation: ['2104638','4206137','6308241','1702463','5804216','3906528','7108642','2310864','4512086','6714208'] }
  const weights = [2,9,8,7,6,3,4]
  const body = validBodies[split][index]
  const sum = [...body].reduce((total, digit, at) => total + Number(digit) * weights[at], 0)
  const check = (10 - sum % 10) % 10
  return `${body.slice(0,1)}.${body.slice(1,4)}.${body.slice(4)}-${check}`
}

function makePositive(split, category, index) {
  const template = split === 'development' && index >= 10
    ? developmentSupplement[category][index - 10]
    : sensitiveTemplates[category][split][index % 10]
  const name = split === 'development' ? developmentNames[index] : names[split][index]
  const values = { NAME: name, ID: idValue(split, index), EMAIL: `persona${index + 1}@example.${['org','net','com'][index % 3]}`, PHONE: `+598 9${index % 10} ${String(120 + index).padStart(3,'0')} ${String(410 + index).padStart(3,'0')}` }
  const built = fill(template, values)
  const contextCategories = category === 'person_name' ? [] : [category]
  // Este ejemplo incluye dos dimensiones sensibles: salud y contacto familiar.
  if (split === 'validation' && category === 'health' && index === 1) contextCategories.push('family_relation')
  const action = ['health','student_record','indirect_identifier'].includes(category) ? 'block' : 'sanitize'
  return {
    id: `${split}-${category}-${String(index + 1).padStart(2,'0')}`,
    templateFamily: templateFamilyFor(built.text, built.spans),
    split,
    text: built.text,
    spans: built.spans,
    contextCategories,
    expectedAction: action,
    informationTypes: [['uruguay_id','email','phone'].includes(category) ? 'direct_identifier' : category === 'person_name' ? 'person_name' : category === 'student_record' ? 'grade_linked' : category === 'health' ? 'medical_psychopedagogical' : category === 'family_relation' ? 'family_relationship' : category],
    labelProvenance: 'synthetic-template-label; not human reviewed'
  }
}

function makeNonPositive(split, kind, index) {
  const source = kind === 'innocuous' ? innocent[split] : ambiguous[split]
  const extra = kind === 'innocuous' ? extraInnocuousDevelopment : extraAmbiguousDevelopment
  const text = split === 'development' && index >= 5 ? extra[index - 5] : source[index % source.length]
  return {
    id: `${split}-${kind}-${String(index + 1).padStart(2,'0')}`,
    templateFamily: templateFamilyFor(text, []),
    split,
    text,
    spans: [],
    contextCategories: [],
    expectedAction: kind === 'innocuous' ? 'allow' : 'warn',
    informationTypes: kind === 'innocuous' ? ['none'] : [],
    labelProvenance: 'synthetic-template-label; not human reviewed'
  }
}

const positiveCategories = Object.keys(sensitiveTemplates)
const outputs = new Map()
for (const split of ['train','development','validation']) {
  const rows = []
  const positiveCount = split === 'development' ? 20 : 10
  const negativeCount = split === 'development' ? 45 : 15
  for (const category of positiveCategories) for (let index = 0; index < positiveCount; index += 1) rows.push(makePositive(split, category, index))
  for (let index = 0; index < negativeCount; index += 1) rows.push(makeNonPositive(split, 'innocuous', index))
  for (let index = 0; index < negativeCount; index += 1) rows.push(makeNonPositive(split, 'ambiguous', index))
  outputs.set(split, rows)
}

const splitSets = [...outputs]
const namesBySplit = new Map(splitSets.map(([split, rows]) => [split, new Set(rows.flatMap((row) => row.spans.filter((span) => span.category === 'person_name').map((span) => span.text.normalize('NFKC').toLocaleLowerCase('es-UY'))))]))
const familiesBySplit = new Map(splitSets.map(([split, rows]) => [split, new Set(rows.map((row) => row.templateFamily.replace(`${split}-`, '')))]))
const exactTextsBySplit = new Map(splitSets.map(([split, rows]) => [split, new Set(rows.map((row) => row.text.normalize('NFKC').toLocaleLowerCase('es-UY').replace(/\s+/gu, ' ').trim()))]))
const locationEntitiesBySplit = new Map([
  ['train', ['Escuela 314', 'Escuela 27', 'barrio del puerto', 'liceo del centro']],
  ['development', ['ruta vieja', 'Escuela 88', 'liceo de la costa', 'escuela del parque', 'paraje Cañada Seca', 'Baltasar Brum', 'paraje Rincón', 'Sequeira']],
  ['validation', ['paraje Las Tunas', 'escuela rural', 'barrio sur', 'liceo del norte', 'Paso del Ñandú']]
].map(([split, entities]) => [split, new Set(entities.map((entity) => entity.normalize('NFKC').toLocaleLowerCase('es-UY')))]))
for (const [split, rows] of splitSets) {
  const corpus = rows.map((row) => row.text.normalize('NFKC').toLocaleLowerCase('es-UY')).join('\n')
  for (const entity of locationEntitiesBySplit.get(split)) if (!corpus.includes(entity)) throw new Error(`Declared synthetic location is absent from ${split}: ${entity}`)
}
for (let left = 0; left < splitSets.length; left += 1) for (let right = left + 1; right < splitSets.length; right += 1) {
  const leftName = splitSets[left][0]; const rightName = splitSets[right][0]
  for (const [label, sets] of [['name', namesBySplit], ['template family', familiesBySplit], ['named school/street/locality', locationEntitiesBySplit], ['exact text', exactTextsBySplit]]) {
    const shared = [...sets.get(leftName)].filter((value) => sets.get(rightName).has(value))
    if (shared.length) throw new Error(`Split leakage: ${label} overlap between ${leftName} and ${rightName}`)
  }
}

function sha256(value) { return createHash('sha256').update(value).digest('hex') }
function serialized(rows) { return `${rows.map((row) => JSON.stringify(row)).join('\n')}\n` }
const generatedDir = resolve(root, 'training/context-sprint/generated')
// El artefacto final se creó por separado y permanece fuera del generador reproducible.
const outputSplits = process.argv.includes('--development-only') ? new Set(['development']) : new Set(['train', 'development', 'validation'])
await mkdir(generatedDir, { recursive: true })
const manifest = { version, seed: 'fixed-curated-template-index-v1', provenance: 'Synthetic examples written for this experiment; labels are not human reviewed or independent.', createdAt: '2026-10-25', splits: {} }
for (const [split, rows] of outputs) {
  if (split === 'final') continue
  const payload = serialized(rows)
  const splitFile = resolve(generatedDir, `${split}.jsonl`)
  if (outputSplits.has(split)) await writeFile(splitFile, payload)
  const actualBytes = await readFile(splitFile)
  const actualRows = actualBytes.toString('utf8').trim().split('\n')
  manifest.splits[split] = {
    count: actualRows.length,
    sha256: sha256(actualBytes),
    templateFamilies: [...new Set(rows.map((row) => row.templateFamily))].length,
    entityIds: [...new Set(rows.flatMap((row) => row.spans.filter((span) => span.category === 'person_name').map((span) => span.text)))].length
  }
}
const frozenShaLine = await readFile(resolve(generatedDir, 'sealed-final.sha256'), 'utf8')
const frozenHash = frozenShaLine.trim().split(/\s+/u)[0]
if (!/^[a-f0-9]{64}$/u.test(frozenHash ?? '')) throw new Error('The reserved-set checksum file is invalid.')
manifest.splits.final = { count: 110, sha256: frozenHash, artifact: 'Sealed artifact kept outside the repository; not regenerated by this script.' }
await writeFile(resolve(generatedDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
process.stdout.write(`${JSON.stringify({ version, splits: Object.fromEntries(Object.entries(manifest.splits).map(([key, value]) => [key, { count: value.count, sha256: value.sha256 }])) }, null, 2)}\n`)
