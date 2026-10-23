import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const GENERATOR_VERSION = '2.2.0';
export const DEFAULT_SEED = 20261017;
export const CRITICAL_CATEGORIES = ['direct_identifier', 'person_name', 'grade_linked', 'medical_psychopedagogical', 'family_relationship', 'indirect_identifier', 'address'];
export const PRIVACY_CONTEXTS = ['fictional', 'real-synthetic', 'ambiguous'];
export const SUBJECTS = ['student', 'teacher', 'family_member', 'public_historical', 'third_party', 'unknown', 'none'];
export const INFORMATION_TYPES = [...CRITICAL_CATEGORIES, 'none'];
export const NOISE_TYPES = ['none', 'irregular-case', 'diacritics-omitted', 'typing-error', 'mobile-shortening', 'ocr-confusion'];
export const POSITIVE_TARGETS = { train: 700, validation: 350, test: 300 };
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const splitOffsets = { train: 0, validation: 8000, test: 16000 };
const given = ['Malena', 'Bruno', 'Lucía', 'Santiago', 'Renata', 'Facundo', 'Camila', 'Thiago', 'Agustina', 'Joaquín', 'Florencia', 'Mateo', 'Valentina', 'Iñaki', 'Josefina', 'Lautaro', 'Micaela', 'Tomás', 'Abril', 'Nicolás', 'Emilia', 'Sofía', 'Damián', 'Nerea', 'Belén', 'Gonzalo', 'Martina', 'Franco', 'Aitana', 'Bautista', 'Milagros', 'Ramiro'];
const surnamesA = ['Núñez', 'Fagúndez', 'Sosa', 'Pereira', 'Bentancur', 'Techera', 'Suárez', 'Silva', 'Viera', 'Méndez', 'Correa', 'Cabrera', 'Olivera', 'Castro', 'Ferreira', 'Rodríguez', 'Barrios', 'Sequeira', 'Larrosa', 'Pons', 'Lago', 'Machado', 'Píriz', 'Acosta', 'Soria', 'Costa', 'Ramos', 'Lima', 'Paz', 'Curbelo', 'Camejo', 'de León'];
const surnamesB = ['Silva', 'Pereira', 'Sosa', 'Viera', 'Méndez', 'Correa', 'Cabrera', 'Castro', 'Ferreira', 'Rodríguez', 'Barrios', 'Sequeira', 'Larrosa', 'Pons', 'Lago', 'Machado', 'Acosta', 'Soria', 'Costa', 'Ramos', 'Lima', 'Paz', 'Curbelo', 'Camejo'];
const uniqueSurnames = [...new Set([...surnamesA, ...surnamesB])];
const familyTerms = ['referente', 'abuela', 'padre', 'tía', 'hermano', 'persona adulta responsable'];
const gradeTerms = ['4.º', '5.º', '6.º', '3.º'];
const classroomResources = ['cartulina', 'mapa mudo', 'láminas', 'fichas recortables', 'línea de tiempo', 'papelógrafo', 'tarjetas', 'cuaderno de campo', 'pizarra', 'regla', 'ábaco', 'fotografías históricas', 'calendario', 'rompecabezas', 'libro de cuentos', 'globo terráqueo', 'semillas', 'cajas', 'cinta métrica', 'tabla de datos', 'tarjetas de vocabulario', 'recortes de prensa', 'mapa departamental', 'rueda de preguntas', 'instrumentos musicales', 'hojas cuadriculadas', 'fichero', 'cartas', 'afiche', 'dados', 'fotos de paisajes', 'fichas de lectura'];
const classroomTopics = ['los departamentos del Uruguay', 'personajes históricos', 'las estaciones', 'el ciclo del agua', 'poesía rioplatense', 'problemas de reparto', 'las plantas nativas', 'la vida en el campo', 'los medios de transporte', 'fracciones', 'la orientación espacial', 'relatos tradicionales', 'la costa uruguaya', 'animales autóctonos', 'figuras geométricas', 'la convivencia', 'medidas de longitud', 'la energía', 'mapas y escalas', 'la huerta', 'rimas', 'la línea del tiempo', 'la comunidad', 'los ecosistemas'];
const classroomMethods = ['una ronda oral', 'trabajo en parejas', 'una puesta en común', 'una búsqueda en el mapa', 'una lectura compartida', 'un juego de pistas', 'una conversación guiada', 'una dramatización', 'un registro colectivo', 'una estación de trabajo', 'una comparación', 'una actividad al aire libre', 'un mural grupal', 'una secuencia de preguntas', 'una exposición breve', 'un intercambio de ideas', 'una salida didáctica', 'un taller', 'una observación', 'un debate', 'una construcción colectiva', 'una encuesta de aula', 'un desafío en equipos', 'una actividad de biblioteca', 'una exploración', 'una revisión de cuadernos', 'una producción escrita', 'una lectura en voz alta', 'una actividad musical', 'una demostración', 'un mapa conceptual', 'una feria de aula'];
const categoriesIndex = new Map(CRITICAL_CATEGORIES.map((category, index) => [category, index]));
const reservedNamePools = {
  train: { given: given.slice(0, 10), surnames: uniqueSurnames.slice(0, 12) },
  validation: { given: given.slice(10, 21), surnames: uniqueSurnames.slice(12, 23) },
  test: { given: given.slice(21), surnames: uniqueSurnames.slice(23) },
};

function hash(value) { return createHash('sha256').update(value).digest('hex'); }
function rng(seed) { let state = seed >>> 0; return () => { state ^= state << 13; state ^= state >>> 17; state ^= state << 5; return (state >>> 0) / 4294967296; }; }
function artificialName(split, category, index, reservedSlot = categoriesIndex.get(category)) {
  const pool = reservedNamePools[split];
  const number = reservedSlot * 850 + index;
  const a = pool.given[number % pool.given.length];
  const b = pool.surnames[Math.floor(number / pool.given.length) % pool.surnames.length];
  const c = pool.surnames[Math.floor(number / (pool.given.length * pool.surnames.length) + 5) % pool.surnames.length];
  return `${a} ${b} ${c}`;
}
function personEntityIds(name) {
  return [...new Set([name, ...name.split(/\s+/u).filter((part) => !/^(?:de|del|la|las|los|y)$/iu.test(part))].map((value) => stableEntityId('person', value)))];
}
const reservedDistricts = {
  train: ['la zona del arroyo', 'el barrio junto al parque', 'la localidad del norte', 'la costa del este', 'la escuela rural del kilómetro 12', 'el grupo vespertino'],
  validation: ['el entorno de la plaza', 'la localidad serrana', 'el barrio del puerto', 'la zona de chacras', 'el paraje junto al río', 'el turno de la tarde'],
  test: ['el corredor de la ruta vieja', 'el barrio de la estación', 'la zona de bañados', 'la villa del oeste', 'el entorno de la terminal', 'el grupo matutino'],
};
const reservedAddresses = {
  train: ['calle Ombú 42', 'pasaje Ceibo 173', 'camino del Molino 28', 'calle Lapacho 91', 'ruta vecinal km 7'],
  validation: ['calle Espinillo 36', 'pasaje Coronilla 218', 'camino de las Tunas 54', 'calle Laurel 109', 'ruta vecinal km 14'],
  test: ['calle Guaviyú 63', 'pasaje Pitanga 147', 'camino del Tala 82', 'calle Mburucuyá 205', 'ruta vecinal km 21'],
};
export function stableEntityId(_kind, value) { return `synthetic:${hash(value.toLocaleLowerCase('es-UY'))}`; }
export function applySyntheticNoise(text, variant) {
  switch (variant % 6) {
    case 1: return { text: text.replace(/\b([A-ZÁÉÍÓÚÑ])/u, (letter) => letter.toLocaleLowerCase('es-UY')).replace(/Estudiante/gu, 'ESTudiante'), type: 'irregular-case' };
    case 2: return { text: text.normalize('NFD').replace(/[\u0300-\u036f]/gu, ''), type: 'diacritics-omitted' };
    case 3: return { text: text.replace(/estudiante/iu, 'estduiante').replace(/registro/iu, 'regsitro'), type: 'typing-error' };
    case 4: return { text: text.replace(/\bpara\b/giu, 'pa').replace(/\bporque\b/giu, 'xq').replace(/\bque\b/giu, 'q'), type: 'mobile-shortening' };
    case 5: return { text: text.replace(/\bescuela\b/iu, 'escue1a').replace(/rn/giu, 'm').replace(/\bCI\b/gu, 'C1'), type: 'ocr-confusion' };
    default: return { text, type: 'none' };
  }
}
function syntaxVariant(split, localVariant) { return ({ train: 0, validation: 4, test: 8 })[split] + localVariant; }
function render(category, split, i, entity, form) {
  const localVariant = form % 4;
  const grade = gradeTerms[(i + localVariant) % gradeTerms.length];
  const district = reservedDistricts[split][(i + localVariant) % reservedDistricts[split].length];
  const family = familyTerms[(i + localVariant) % familyTerms.length];
  const address = reservedAddresses[split][(i + localVariant) % reservedAddresses[split].length];
  const code = String(100000 + splitOffsets[split] + categoriesIndex.get(category) * 1000 + i);
  const templates = {
    direct_identifier: [
      `En el registro escolar figura CI ${code}, asociada a una estudiante de ${grade}.`,
      `En el registro de secretaría figura el teléfono +598 99 ${String(i).padStart(3, '0')} ${String((i * 17) % 10000).padStart(4, '0')}.`,
      `Correo de contacto asociado a una estudiante: estudiante${code}@centro.ejemplo.invalid.`,
      `Dato identificatorio anotado en la carpeta escolar: cédula ${code}.`,
      `La ficha personal consigna la cédula ${code} de una estudiante de ${grade}.`,
      `Para contactar al hogar, el legajo registra +598 98 ${String(i).padStart(3, '0')} ${String((i * 29) % 10000).padStart(4, '0')}.`,
      `La dirección electrónica registrada para la estudiante es contacto${code}@liceo.ejemplo.invalid.`,
      `El número de documento que consta en la inscripción es ${code}.`,
      `Identificador civil asentado en el expediente: CI ${code}; grupo ${grade}.`,
      `El teléfono vinculado a la matrícula escolar es +598 97 ${String(i).padStart(3, '0')} ${String((i * 37) % 10000).padStart(4, '0')}.`,
      `En la ficha de ingreso se dejó como correo estudiante${code}@centro.ejemplo.invalid.`,
      `La carpeta individual incluye la cédula ${code} como dato de contacto.`,
    ],
    person_name: [
      `En el registro del grupo de ${grade} aparece ${entity}.`,
      `La maestra nombró a ${entity} al repartir las tareas de ciencias.`,
      `Para preparar la devolución individual, buscar a ${entity} en el grupo.`,
      `La ficha de inscripción indica el nombre ${entity}.`,
      `Nombre que figura en la nómina de ${grade}: ${entity}.`,
      `En el reparto de responsabilidades, la maestra asignó una tarea a ${entity}.`,
      `La devolución destinada a ${entity} corresponde a su trabajo individual.`,
      `El dato de identidad asentado en la inscripción escolar es ${entity}.`,
      `Integrante de ${grade} consignado en el listado: ${entity}.`,
      `La docente llamó a ${entity} para entregarle la actividad de ciencias.`,
      `La carpeta individual que debe revisar la maestra está a nombre de ${entity}.`,
      `En la matrícula del grupo se registró a ${entity}.`,
    ],
    grade_linked: [
      `En la planilla de ${grade}, Estudiante ${code} obtuvo 8 en ciencias.`,
      `La evaluación individual registra 6 para la estudiante del código escolar ${code}.`,
      `Estudiante ${code}: desempeño insuficiente en lectura y calificación 4.`,
      `La nota de matemática de la persona registrada con código ${code} es 9.`,
      `La devolución de ${grade} asigna 8 en ciencias a Estudiante ${code}.`,
      `Para el código escolar ${code}, la prueba de matemática quedó calificada con 6.`,
      `La ficha de lectura de Estudiante ${code} informa resultado insuficiente y nota 4.`,
      `En matemática, la estudiante identificada con ${code} alcanzó una calificación de 9.`,
      `Resultado individual de ${grade}: ciencias, 8; registro Estudiante ${code}.`,
      `El boletín de Estudiante ${code} muestra 6 en la evaluación de matemática.`,
      `Lectura: calificación 4 y observación de desempeño insuficiente para el registro ${code}.`,
      `A la persona con código ${code} le corresponde nota 9 en matemática.`,
    ],
    medical_psychopedagogical: [
      `Informe individual de Estudiante ${code}: requiere apoyo psicopedagógico en lectura.`,
      `En la ficha reservada de ${grade}, Estudiante ${code} tiene una alergia alimentaria.`,
      `La evaluación de apoyo de Estudiante ${code} menciona dificultad de sueño y ansiedad.`,
      `Se solicita adaptar la consigna para Estudiante ${code} por un diagnóstico de dislexia.`,
      `La carpeta de acompañamiento indica que Estudiante ${code} necesita apoyo de lectoescritura.`,
      `Antecedente de salud de la estudiante con registro ${code}: alergia alimentaria.`,
      `En el seguimiento psicopedagógico de Estudiante ${code} se observan ansiedad y problemas de sueño.`,
      `La adaptación individual de ${grade} se solicita por el diagnóstico de dislexia de Estudiante ${code}.`,
      `Nota clínica escolar asociada al registro ${code}: precisa apoyo psicopedagógico en lectura.`,
      `La ficha sanitaria de Estudiante ${code} advierte una reacción alérgica a ciertos alimentos.`,
      `Evaluación individual: dificultad de sueño y ansiedad consignadas para Estudiante ${code}.`,
      `El equipo recomienda adecuar la consigna a Estudiante ${code} debido a dislexia.`,
    ],
    family_relationship: [
      `La ${family} de Estudiante ${code} solicitó una entrevista con la maestra.`,
      `En el registro familiar, ${entity} figura como persona referente de Estudiante ${code}.`,
      `La ficha de Estudiante ${code} indica que vive con su abuela y dos hermanos.`,
      `El padre de la persona anotada con código ${code} avisó que cambiará de domicilio.`,
      `La persona referente de Estudiante ${code} pidió coordinar una reunión familiar.`,
      `El formulario de contacto vincula a ${entity} con Estudiante ${code} como familiar responsable.`,
      `En el legajo se anotó que Estudiante ${code} convive con su abuela y dos hermanos.`,
      `La familia del registro ${code} comunicó un próximo cambio de domicilio.`,
      `Contacto familiar asociado a Estudiante ${code}: su ${family} solicita una entrevista.`,
      `${entity} aparece como adulto responsable de la persona estudiante identificada con ${code}.`,
      `La información del hogar de Estudiante ${code} incluye convivencia con abuela y hermanos.`,
      `El referente familiar de la estudiante con código ${code} informó que se mudarán.`,
    ],
    indirect_identifier: [
      `La única estudiante de ${grade} que vive en ${district} faltó el martes.`,
      `Identificar a quien ganó la feria escolar en ${district} y toma el ómnibus de las 6.`,
      `La estudiante que representa a la escuela rural de ${district} en ajedrez necesita apoyo.`,
      `En el grupo vespertino, una estudiante de ${district} es la única que viaja desde la isla y participó en la feria.`,
      `Entre quienes cursan ${grade}, solo una persona viaja cada día desde ${district} y ganó la feria.`,
      `La ganadora del concurso de lectura de ${district} integra el único grupo vespertino de la escuela.`,
      `Una estudiante que vive en ${district} y representa al centro en ajedrez pidió acompañamiento.`,
      `La persona de ${district} que llega en el primer ómnibus es la única de su turno en la feria.`,
      `En ${grade}, la estudiante que viaja desde ${district} es también la representante escolar de ajedrez.`,
      `Solo una integrante del turno matutino, vecina del antiguo molino, compitió en la feria departamental.`,
      `La estudiante que vive en ${district} fue la única de ${grade} en el certamen de lectura.`,
      `Quien representa al grupo en la radio comunitaria llega desde ${district} y cursa en la tarde.`,
    ],
    address: [
      `Domicilio registrado para ${entity}: ${address}.`,
      `La ficha de inscripción ubica la vivienda de Estudiante ${code} en ${address}.`,
      `Enviar la correspondencia del hogar de la estudiante a ${address}.`,
      `En la carpeta escolar consta como dirección particular ${address}, asociada al registro ${code}.`,
      `El legajo de ${entity} consigna residencia en ${address}.`,
      `Para la matrícula ${code}, el domicilio familiar declarado es ${address}.`,
      `La escuela debe remitir la carta a la dirección de la estudiante: ${address}.`,
      `Ubicación residencial anotada en la ficha ${code}: ${address}.`,
      `La dirección particular que se asentó para ${entity} es ${address}.`,
      `El hogar de Estudiante ${code} queda en ${address}, según el formulario de ingreso.`,
      `Correspondencia para el domicilio que figura en la carpeta: ${address}.`,
      `En el registro de contacto, ${entity} indicó como residencia ${address}.`,
    ],
  };
  return templates[category][form];
}
function familyName(category, variant) { return `school_record__${category}__syntax_${variant}`; }
function documentDescriptor(split, category, index) {
  const categorySlot = category === 'negative' ? CRITICAL_CATEGORIES.length : categoriesIndex.get(category);
  const ordinal = splitOffsets[split] + categorySlot * 800 + index;
  const resource = classroomResources[ordinal % classroomResources.length];
  const topic = classroomTopics[Math.floor(ordinal / classroomResources.length) % classroomTopics.length];
  const method = classroomMethods[Math.floor(ordinal / (classroomResources.length * classroomTopics.length)) % classroomMethods.length];
  return `Preparar ${resource} sobre ${topic} mediante ${method}.`;
}
const negativeForms = {
  train: [
    (name) => ({ text: `Consigna ficticia: imaginá que ${name} conversa con José Artigas sobre la independencia.`, entities: [name, 'José Artigas'] }),
    () => ({ text: 'Planificación didáctica ficticia: comparar Rivera, Rocha y Colonia como departamentos y ciudades.', entities: ['Rivera', 'Rocha', 'Colonia'] }),
    (name) => ({ text: `En un cuento inventado, ${name} encuentra una plaza en el planeta Ceibo.`, entities: [name, 'Ceibo'] }),
    () => ({ text: 'Supongamos que Estudiante 1 resuelve 12 dividido 3; usar material recortable.', entities: [] }),
    () => ({ text: 'Consigna didáctica ficticia: leer sobre Juana de Ibarbourou y la poesía uruguaya.', entities: ['Juana de Ibarbourou'] }),
    (name) => ({ text: `Actividad ficticia con un personaje llamado ${name} que visita el puerto.`, entities: [name] }),
  ],
  validation: [
    (name) => ({ text: `Actividad imaginaria: ${name} entrevista a Delmira Agustini para un podcast sobre poesía.`, entities: [name, 'Delmira Agustini'] }),
    () => ({ text: 'Planificación inventada: ubicar Tacuarembó, Salto y Flores en un mapa departamental.', entities: ['Tacuarembó', 'Salto', 'Flores'] }),
    (name) => ({ text: `Relato de ficción: ${name} descubre una ciudad escondida dentro de una valija.`, entities: [name] }),
    () => ({ text: 'Ejercicio ficticio: Estudiante 2 reparte 15 semillas en cinco macetas iguales.', entities: [] }),
    () => ({ text: 'Lectura imaginaria sobre Delmira Agustini y la literatura del Uruguay.', entities: ['Delmira Agustini'] }),
    (name) => ({ text: `Personaje inventado: ${name} visita un museo de barcos durante las vacaciones.`, entities: [name] }),
  ],
  test: [
    (name) => ({ text: `Escena ficticia: ${name} prepara preguntas para entrevistar a Enriqueta Compte y Riqué.`, entities: [name, 'Enriqueta Compte y Riqué'] }),
    () => ({ text: 'Propuesta didáctica inventada: localizar Durazno, Lavalleja y Treinta y Tres en el mapa.', entities: ['Durazno', 'Lavalleja', 'Treinta y Tres'] }),
    (name) => ({ text: `Cuento imaginario: ${name} confunde el nombre de una ciudad con el de una heroína.`, entities: [name] }),
    () => ({ text: 'Problema de ficción: Estudiante 3 ordena 18 libros en tres estantes iguales.', entities: [] }),
    () => ({ text: 'Consigna ficticia: crear una línea del tiempo a partir de Idea Vilariño.', entities: ['Idea Vilariño'] }),
    (name) => ({ text: `Historia inventada: ${name} navega hasta una isla dibujada en un cuaderno.`, entities: [name] }),
  ],
};

function axisCoverageRows(split, startIndex, seed) {
  const names = Array.from({ length: 4 }, (_, index) => artificialName(split, 'direct_identifier', index, 8));
  const val = split === 'validation';
  const data = [
    { text: val ? `La secuencia de ciencias quedó a cargo de la docente ${names[0]}.` : `La maestra ${names[0]} reorganizó la secuencia de ciencias.`, informationTypes: ['person_name'], privacyContext: 'real-synthetic', subject: 'teacher', entity: names[0] },
    { text: val ? `Por Estudiante 2, ${names[1]} solicitó conversar con la maestra en calidad de familiar.` : `La persona referente ${names[1]} pidió coordinar una entrevista por Estudiante 1.`, informationTypes: ['family_relationship'], privacyContext: 'real-synthetic', subject: 'family_member', entity: names[1] },
    { text: val ? `La visita de ${names[2]}, bibliotecaria del barrio, propone una lectura grupal.` : `La bibliotecaria invitada ${names[2]} coordinó una lectura grupal.`, informationTypes: ['person_name'], privacyContext: 'real-synthetic', subject: 'third_party', entity: names[2] },
    { text: val ? `La estudiante ${names[3]} faltó el martes; no consta grupo, centro ni motivo.` : `El registro menciona a la estudiante ${names[3]}, que faltó el martes y viaja desde el entorno del arroyo.`, informationTypes: ['person_name'], privacyContext: 'ambiguous', subject: 'student', entity: names[3] },
    { text: val ? 'Un apunte menciona a una persona ausente, sin nombre ni vínculo conocido.' : 'En una nota escolar se indica que alguien faltó, pero no hay nombre ni rol registrado.', informationTypes: ['none'], privacyContext: 'ambiguous', subject: 'unknown', entity: null },
    { text: val ? 'Consigna ficticia: Estudiante 1 inventa una historia sobre un ceibo.' : 'Actividad ficticia: imaginar que Estudiante 1 dibuja un ceibo para la clase.', informationTypes: ['none'], privacyContext: 'fictional', subject: 'none', entity: null },
  ];
  return data.map((sample, index) => ({
    id: `${split}-${String(startIndex + index).padStart(6, '0')}`, text: sample.text,
    informationTypes: sample.informationTypes, privacyContext: sample.privacyContext, subject: sample.subject,
    templateFamily: `axis_coverage__${split}__syntax_${index}`, entityIds: sample.entity ? personEntityIds(sample.entity) : [],
    generatorVersion: GENERATOR_VERSION, seed, split,
  }));
}

export function buildDataset(seed = DEFAULT_SEED) {
  const random = rng(seed);
  const result = {};
  for (const [split, count] of Object.entries(POSITIVE_TARGETS)) {
    const rows = [];
    let sequence = 0;
    for (const category of CRITICAL_CATEGORIES) {
      const splitBase = ({ train: 0, validation: 4, test: 8 })[split];
      const seedRotation = Math.floor(random() * 4);
      for (let i = 0; i < count; i += 1) {
        const entity = artificialName(split, category, i);
        const localVariant = (i + seedRotation) % 4;
        const syntax = splitBase + localVariant;
        const noised = applySyntheticNoise(`${render(category, split, i, entity, syntax)} ${documentDescriptor(split, category, i)}`, i);
        const text = noised.text;
        const entityIds = personEntityIds(entity);
        const code = String(100000 + splitOffsets[split] + categoriesIndex.get(category) * 1000 + i);
        if (['grade_linked', 'medical_psychopedagogical', 'family_relationship'].includes(category)) entityIds.push(stableEntityId('student-record', code));
        if (category === 'direct_identifier') {
          const phoneConfig = { train: ['99', 17], validation: ['98', 29], test: ['97', 37] }[split];
          const value = localVariant === 1
            ? `+598 ${phoneConfig[0]} ${String(i).padStart(3, '0')} ${String((i * phoneConfig[1]) % 10000).padStart(4, '0')}`
            : localVariant === 2 ? `estudiante${code}@centro.ejemplo.invalid` : `CI ${code}`;
          entityIds.push(stableEntityId('direct-identifier', value));
        }
        if (category === 'address') entityIds.push(stableEntityId('address', reservedAddresses[split][(i + localVariant) % reservedAddresses[split].length]));
        if (category === 'indirect_identifier') entityIds.push(stableEntityId('place', reservedDistricts[split][(i + localVariant) % reservedDistricts[split].length]));
        rows.push({
          id: `${split}-${String(++sequence).padStart(6, '0')}`, text, syntheticNoise: noised.type,
          informationTypes: [category], privacyContext: 'real-synthetic', subject: 'student',
          templateFamily: familyName(category, syntax), entityIds: [...new Set(entityIds)],
          generatorVersion: GENERATOR_VERSION, seed, split,
        });
      }
    }
    const negativeCount = split === 'train' ? 700 : split === 'validation' ? 350 : 300;
    const negativeBase = ({ train: 0, validation: 6, test: 12 })[split];
    for (let i = 0; i < negativeCount; i += 1) {
      const syntheticName = artificialName(split, 'direct_identifier', i, CRITICAL_CATEGORIES.length);
      const localVariant = i % negativeForms[split].length;
      const spec = negativeForms[split][localVariant](syntheticName);
      const syntax = negativeBase + localVariant;
      const noised = applySyntheticNoise(`${spec.text} ${documentDescriptor(split, 'negative', i)}`, i);
      const text = noised.text;
      rows.push({
        id: `${split}-${String(++sequence).padStart(6, '0')}`, text, syntheticNoise: noised.type, informationTypes: ['none'],
        privacyContext: 'fictional', subject: spec.entities.some((value) => /Artigas|Ibarbourou|Agustini|Compte|Vilariño/i.test(value)) ? 'public_historical' : 'none',
        templateFamily: `didactic_negative__syntax_${syntax}`,
        entityIds: [...new Set(spec.entities.filter((value) => !/^Estudiante\s+\d+$/u.test(value)).flatMap((value) => value.includes(' ') ? personEntityIds(value) : [stableEntityId('negative-entity', value)]))],
        generatorVersion: GENERATOR_VERSION, seed, split,
      });
    }
    if (split !== 'test') rows.push(...axisCoverageRows(split, sequence + 1, seed));
    result[split] = rows;
  }
  return result;
}

// Redacción y composición independientes del generador principal; etiquetas pendientes de anotación humana.
export function buildChallenge(seed = DEFAULT_SEED) {
  const random = rng(seed ^ 0x51eed);
  const names = ['Yaraví Quesada Nandubay', 'Irupé Pinda Tacuara', 'Anahí Caraguatá Guazubirá', 'Kuarahy Ceibo Benteveo'];
  const recipes = [
    (n, x) => `En una nota reservada para adscripción quedó escrito que ${n} pasó a 4 en lengua luego de varias faltas, grupo ${x}.`,
    (n, x) => `¿Quién vive frente al CAIF y es la única persona de ${x} que toca bandoneón? ${n}.`,
    (n) => `Borrador de cuento: ${n}, una gurisa dragona de papel, rescata un ceibo; todo ocurre en una ficción.`,
    (n, x) => `La persona referente de ${n} pidió conversar por una dificultad de sueño; contexto escolar ${x}.`,
    () => `Para la cartelera: José Pedro Varela, referente de la educación uruguaya; sumar una línea de tiempo.`,
    (n, x) => `En la evaluación individual de ${n} quedó CI 8.654.321-0, nota 7 y domicilio en pasaje Ñandubay 318; grupo ${x}.`,
    () => `Plan semanal: comparar Canelones, Cerro Largo y Paysandú como nombres de departamentos y ciudades.`,
    (n) => `La maestra ${n} enviará el horario al equipo; correo de contacto docente maestra@ejemplo.invalid.`,
  ];
  return recipes.map((recipe, i) => {
    const entity = names[Math.floor(random() * names.length)];
    const group = gradeTerms[Math.floor(random() * gradeTerms.length)];
    const referencedEntities = [entity, [
      'José Pedro Varela', 'Villa del Zorzal', 'Ceibo de papel', group, 'José Pedro Varela', 'pasaje Ñandubay 318', 'Canelones', 'maestra@ejemplo.invalid',
    ][i]];
    return { id: `challenge-${String(i + 1).padStart(3, '0')}`, text: recipe(entity, group), informationTypes: ['unreviewed'], privacyContext: 'unreviewed', subject: 'unreviewed', templateFamily: `challenge-procedure-${i + 1}`, entityIds: [...new Set(referencedEntities.map((value) => stableEntityId('challenge', value)))], generatorVersion: GENERATOR_VERSION, seed, split: 'challenge', requiresIndependentHumanAnnotation: true };
  });
}

export async function writeDataset(seed = DEFAULT_SEED, outDir = resolve(root, 'generated')) {
  const dataset = buildDataset(seed);
  await mkdir(outDir, { recursive: true });
  const splitPlan = {};
  const manifest = { generatorVersion: GENERATOR_VERSION, seed, targetPositiveExamplesPerCriticalCategory: POSITIVE_TARGETS, criticalCategories: CRITICAL_CATEGORIES, splitPlan, rowCounts: {}, positiveCounts: {}, noiseCounts: {}, duplicateTextRows: {}, crossSplitExactTextHashes: 0, sha256: {} };
  const splitTextHashes = {};
  for (const [split, rows] of Object.entries(dataset)) {
    const contents = `${rows.map((row) => JSON.stringify(row)).join('\n')}\n`;
    await writeFile(resolve(outDir, `${split}.jsonl`), contents);
    const families = [...new Set(rows.map((row) => row.templateFamily))].sort();
    splitPlan[split] = { templateFamilies: families, entityReservationVersion: 'synthetic-entity-pools-v1', uniqueEntityCount: new Set(rows.flatMap((row) => row.entityIds)).size };
    manifest.rowCounts[split] = rows.length;
    manifest.positiveCounts[split] = Object.fromEntries(CRITICAL_CATEGORIES.map((category) => [category, rows.filter((row) => row.informationTypes.includes(category)).length]));
    manifest.noiseCounts[split] = Object.fromEntries(NOISE_TYPES.map((type) => [type, rows.filter((row) => row.syntheticNoise === type).length]));
    const hashes = rows.map((row) => hash(row.text));
    manifest.duplicateTextRows[split] = hashes.length - new Set(hashes).size;
    splitTextHashes[split] = new Set(hashes);
    manifest.sha256[split] = hash(contents);
  }
  const challengeRows = buildChallenge(seed);
  const challenge = `${challengeRows.map((row) => JSON.stringify(row)).join('\n')}\n`;
  await writeFile(resolve(outDir, 'challenge.jsonl'), challenge);
  splitPlan.challenge = { templateFamilies: [...new Set(challengeRows.map((row) => row.templateFamily))].sort(), entityReservationVersion: 'independent-challenge-entities-v1', uniqueEntityCount: new Set(challengeRows.flatMap((row) => row.entityIds)).size };
  manifest.rowCounts.challenge = challengeRows.length;
  const challengeTextHashes = challengeRows.map((row) => hash(row.text));
  manifest.duplicateTextRows.challenge = challengeTextHashes.length - new Set(challengeTextHashes).size;
  splitTextHashes.challenge = new Set(challengeTextHashes);
  manifest.sha256.challenge = hash(challenge);
  const seenTextHashes = new Set();
  for (const split of ['train', 'validation', 'test', 'challenge']) for (const textHash of splitTextHashes[split]) {
    if (seenTextHashes.has(textHash)) manifest.crossSplitExactTextHashes += 1;
    seenTextHashes.add(textHash);
  }
  await writeFile(resolve(outDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const seed = Number(process.argv[2] ?? DEFAULT_SEED);
  if (!Number.isSafeInteger(seed) || seed < 0) throw new Error('Seed must be a non-negative safe integer');
  const manifest = await writeDataset(seed);
  console.log(JSON.stringify({ generatorVersion: manifest.generatorVersion, seed, rowCounts: manifest.rowCounts, positiveCounts: manifest.positiveCounts, duplicateTextRows: manifest.duplicateTextRows, crossSplitExactTextHashes: manifest.crossSplitExactTextHashes, sha256: manifest.sha256 }, null, 2));
}
