import assert from 'node:assert/strict'
import { test } from 'node:test'
import { analyzeTextFile } from '../dist/files/textFile.js'
import { analyzeCsvFile, parseCsv } from '../dist/files/csvFile.js'
import { createPolicy } from '../dist/policy.js'
import { createMemoryPseudonymMap } from '../dist/sanitize.js'

const utf8 = (text, bom = false) => {
  const body = new TextEncoder().encode(text)
  return bom ? new Uint8Array([0xef, 0xbb, 0xbf, ...body]) : body
}
const decodeUtf8 = (bytes) => new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\uFEFF/u, '')
const noWitness = (result, witness) => assert.equal(JSON.stringify(result).includes(witness), false)

test('TXT analyzes and sanitizes a synthetic Uruguay identifier without returning its value', async () => {
  const witness = '1234567-2'
  const source = `Material de clase. CI ${witness}`
  const result = await analyzeTextFile(utf8(source), { sanitizationMode: 'marker' })
  assert.equal(result.status, 'sanitized')
  assert.equal(result.transmittable, false)
  assert.ok(result.sanitizedBytes instanceof Uint8Array)
  const output = decodeUtf8(result.sanitizedBytes)
  assert.equal(output.includes('1234567-2'), false)
  assert.equal(output.includes(witness), false)
  assert.ok(result.locations.some((item) => item.category === 'uruguay_id'))
  noWitness(result, witness)
})

test('TXT preserves benign UTF-8 bytes and supports a UTF-8 BOM', async () => {
  const source = 'Artigas escribió una carta para trabajar historia en clase.'
  const bytes = utf8(source, true)
  const result = await analyzeTextFile(bytes, { sanitizationMode: 'marker' })
  assert.equal(result.status, 'analyzed')
  assert.deepEqual(result.sanitizedBytes, bytes)
  assert.equal(decodeUtf8(result.sanitizedBytes), source)
})

test('TXT accepts BOM-marked UTF-16LE and preserves encoding when sanitizing', async () => {
  const source = 'CI 1234567-2'
  const utf16 = new Uint8Array(2 + source.length * 2)
  utf16.set([0xff, 0xfe])
  for (let index = 0; index < source.length; index += 1) {
    const code = source.charCodeAt(index)
    utf16[2 + index * 2] = code & 0xff
    utf16[3 + index * 2] = code >>> 8
  }
  const result = await analyzeTextFile(utf16, { sanitizationMode: 'marker' })
  assert.equal(result.status, 'sanitized')
  assert.deepEqual([...result.sanitizedBytes.slice(0, 2)], [0xff, 0xfe])
  const output = new TextDecoder('utf-16le', { fatal: true }).decode(result.sanitizedBytes.slice(2))
  assert.equal(output.includes('1234567-2'), false)
})

test('TXT blocks sensitive health records and rejects malformed or binary content', async () => {
  const health = await analyzeTextFile(utf8('La estudiante tiene diagnóstico de dislexia.'), { sanitizationMode: 'marker' })
  assert.equal(health.status, 'blocked')
  assert.equal(health.transmittable, false)

  const malformed = await analyzeTextFile(new Uint8Array([0xc3, 0x28]))
  assert.equal(malformed.status, 'unsupported')
  assert.equal(malformed.error.code, 'ENCODING_UNSUPPORTED')

  const binary = await analyzeTextFile(new Uint8Array([0x61, 0x00, 0x62]))
  assert.equal(binary.status, 'unsupported')
  assert.equal(binary.error.code, 'UNSUPPORTED_CONTENT')
})

test('TXT enforces byte and character ceilings with content-free errors', async () => {
  const overChars = await analyzeTextFile(utf8('x'.repeat(20_001)))
  assert.equal(overChars.status, 'blocked')
  assert.equal(overChars.error.code, 'FILE_TOO_LARGE')
  const overBytes = await analyzeTextFile(utf8('safe'), { maximumBytes: 2 })
  assert.equal(overBytes.status, 'blocked')
  assert.equal(overBytes.error.code, 'FILE_TOO_LARGE')
  assert.equal(JSON.stringify(overBytes).includes('safe'), false)
  assert.equal((await analyzeTextFile(utf8('safe'), { maximumBytes: Number.NaN })).error.code, 'INVALID_INPUT')
  assert.equal((await analyzeTextFile(utf8('safe'), { timeoutMs: 0 })).error.code, 'INVALID_INPUT')
})

test('CSV parser handles CRLF, quoted commas, escaped quotes and embedded newlines', () => {
  assert.deepEqual(parseCsv('Nombre,Comentario\r\nAna,"dice ""hola, mundo""\r\ny vuelve"\r\n'), [
    ['Nombre', 'Comentario'],
    ['Ana', 'dice "hola, mundo"\r\ny vuelve']
  ])
})

test('CSV blocks student grade tables regardless of attempts to weaken policy', async () => {
  const bytes = utf8('Nombre del estudiante,Nota\r\nAna Pérez,8\r\n')
  const policy = createPolicy({ rules: { student_record: { action: 'allow', nonOverridable: false } } })
  const result = await analyzeCsvFile(bytes, { policy, sanitizationMode: 'marker' })
  assert.equal(result.status, 'blocked')
  assert.equal(result.detections.some((item) => item.category === 'student_record'), true)
  assert.equal(result.locations[0].row, 2)
  assert.equal(result.locations[0].column, 2)
  assert.equal(result.sanitizedBytes, undefined)
  assert.equal(result.transmittable, false)
})

test('CSV blocks medical and psychopedagogical columns', async () => {
  const result = await analyzeCsvFile(utf8('Estudiante,Diagnóstico\r\nEstudiante 1,dislexia\r\n'), { sanitizationMode: 'marker' })
  assert.equal(result.status, 'blocked')
  assert.equal(result.detections.some((item) => item.category === 'health'), true)
})

test('CSV gives student-name columns the needed school context and sanitizes the name cell', async () => {
  const result = await analyzeCsvFile(utf8('Nombre,Actividad\r\nAna Pérez,lectura\r\n'), { sanitizationMode: 'marker' })
  assert.equal(result.status, 'sanitized')
  assert.ok(result.detections.some((item) => item.category === 'person_name' && item.subject === 'student'))
  assert.ok(result.locations.some((item) => item.category === 'person_name' && item.row === 2 && item.column === 1))
  assert.ok(result.locations.some((item) => item.category === 'person_name' && item.start === 0 && item.end === 'Ana Pérez'.length))
  const rows = parseCsv(decodeUtf8(result.sanitizedBytes))
  assert.deepEqual(rows[0], ['Nombre', 'Actividad'])
  assert.equal(rows[1][0], '[person_name]')
  assert.equal(rows[1][1], 'lectura')
  assert.equal(JSON.stringify(result).includes('Ana Pérez'), false)
})

test('CSV blocks when row context detects a name that the individual cell analysis misses', async () => {
  const input = utf8('Contexto,Actividad\r\nListado de estudiantes,Ana Pérez\r\n')
  const result = await analyzeCsvFile(input, { sanitizationMode: 'marker' })
  assert.equal(result.status, 'blocked')
  assert.equal(result.error.code, 'POLICY_BLOCK')
  assert.equal(result.sanitizedBytes, undefined)
  assert.ok(result.detections.some((item) => item.category === 'person_name'))
  assert.equal(JSON.stringify(result).includes('Ana Pérez'), false)
})

test('CSV pseudonyms stay consistent across rows in one in-memory map', async () => {
  const pseudonyms = createMemoryPseudonymMap()
  const input = utf8('Nombre,Actividad\r\nAna Pérez,lectura\r\nAna Pérez,escritura\r\n')
  const result = await analyzeCsvFile(input, { sanitizationMode: 'pseudonym', pseudonyms })
  assert.equal(result.status, 'sanitized')
  const rows = parseCsv(decodeUtf8(result.sanitizedBytes))
  assert.equal(rows[1][0], 'Estudiante 1')
  assert.equal(rows[2][0], 'Estudiante 1')
  assert.equal(JSON.stringify(result).includes('Ana Pérez'), false)
  pseudonyms.destroy()
})

test('CSV sanitizes direct identifiers, keeps rows and columns, and verifies the result', async () => {
  const witness = '1234567-2'
  const input = utf8(`CI,Comentario\r\n${witness},"un comentario, para revisar"\r\n`)
  const result = await analyzeCsvFile(input, { sanitizationMode: 'marker' })
  assert.equal(result.status, 'sanitized')
  assert.equal(result.transmittable, false)
  assert.ok(result.sanitizedBytes instanceof Uint8Array)
  const outputText = decodeUtf8(result.sanitizedBytes)
  assert.equal(outputText.includes(witness), false)
  const parsed = parseCsv(outputText)
  assert.deepEqual(parsed[0], ['CI', 'Comentario'])
  assert.equal(parsed.length, 2)
  assert.equal(parsed[1].length, 2)
  assert.ok(result.locations.some((item) => item.category === 'uruguay_id' && item.row === 2 && item.column === 1))
  noWitness(result, witness)
})

test('CSV blocks unrecognized identity columns and only proceeds with recognized configured identifiers', async () => {
  const unknown = await analyzeCsvFile(utf8('ID,Actividad\r\nA-991,lectura\r\n'), { sanitizationMode: 'marker' })
  assert.equal(unknown.status, 'blocked')
  assert.equal(unknown.detections[0].category, 'configured_id')

  const recognized = await analyzeCsvFile(utf8('Legajo,Actividad\r\nAB-991,lectura\r\n'), { sanitizationMode: 'marker' })
  assert.equal(recognized.status, 'sanitized')
  assert.equal(decodeUtf8(recognized.sanitizedBytes).includes('AB-991'), false)
  assert.ok(recognized.locations.some((item) => item.category === 'configured_id'))
})

test('CSV rejects malformed quoting, inconsistent width, duplicate or empty headers', async () => {
  for (const input of [
    'Nombre,Nota\nAna,8,extra',
    'Nombre,Nombre\nAna,Pérez',
    ',Nota\nAna,8',
    'Nombre,Nota\n"Ana,8'
  ]) {
    const result = await analyzeCsvFile(utf8(input))
    assert.equal(result.status, 'failed')
    assert.equal(result.error.code, 'CSV_INVALID')
    assert.equal(result.transmittable, false)
  }
})

test('CSV limits row, column, cell and file sizes', async () => {
  const tooManyRows = await analyzeCsvFile(utf8(`A\n${Array.from({ length: 2_000 }, () => 'x').join('\n')}`))
  assert.equal(tooManyRows.error.code, 'FILE_TOO_LARGE')

  const tooManyColumns = await analyzeCsvFile(utf8(`${Array.from({ length: 101 }, (_, index) => `C${index}`).join(',')}\n`))
  assert.equal(tooManyColumns.error.code, 'FILE_TOO_LARGE')

  const tooLargeCell = await analyzeCsvFile(utf8(`Comentario\n${'x'.repeat(20_001)}`))
  assert.equal(tooLargeCell.error.code, 'FILE_TOO_LARGE')

  const tooManyBytes = await analyzeCsvFile(utf8('A\nx'), { maximumBytes: 2 })
  assert.equal(tooManyBytes.error.code, 'FILE_TOO_LARGE')
  assert.equal((await analyzeCsvFile(utf8('A\nx'), { maximumBytes: Number.NaN })).error.code, 'INVALID_INPUT')
  assert.equal((await analyzeCsvFile(utf8('A\nx'), { timeoutMs: 0 })).error.code, 'INVALID_INPUT')
})

test('CSV benign educational content remains readable and never becomes transmittable', async () => {
  const source = utf8('Tema,Actividad\r\nHistoria,Artigas escribió una carta\r\n')
  const result = await analyzeCsvFile(source, { sanitizationMode: 'marker' })
  assert.equal(result.status, 'analyzed')
  assert.deepEqual(result.sanitizedBytes, source)
  assert.equal(result.transmittable, false)
})
