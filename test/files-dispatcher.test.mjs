import assert from 'node:assert/strict'
import { test } from 'node:test'
import { analyzeFile } from '../dist/files/analyzeFile.js'

const bytes = (text) => new TextEncoder().encode(text)

test('file dispatcher recognizes TXT and CSV locally, returning non-transmittable results', async () => {
  const text = await analyzeFile(new File([bytes('Contenido de clase sin identificadores.')], 'lesson.txt'))
  const csv = await analyzeFile(new File([bytes('Tema,Actividad\r\nHistoria,Leer sobre Artigas\r\n')], 'lesson.csv'))
  assert.equal(text.format, 'txt')
  assert.equal(text.status, 'analyzed')
  assert.equal(text.transmittable, false)
  assert.equal(csv.format, 'csv')
  assert.equal(csv.status, 'analyzed')
  assert.equal(csv.transmittable, false)
})

test('file dispatcher blocks unsupported formats and mismatched declarations', async () => {
  const docx = await analyzeFile(new File([bytes('not a supported document')], 'lesson.docx'))
  const mismatched = await analyzeFile(new File([bytes('Nombre,Nota\nAna,8\n')], 'lesson.pdf'))
  assert.equal(docx.status, 'unsupported')
  assert.equal(docx.blocked, true)
  assert.equal(docx.transmittable, false)
  assert.equal(mismatched.status, 'unsupported')
  assert.equal(mismatched.blocked, true)
})

test('file dispatcher fails closed on a PDF without local browser OCR assets', async () => {
  const pdf = new File([bytes('%PDF-1.7\n')], 'minimal.pdf')
  const result = await analyzeFile(pdf)
  assert.equal(result.format, 'pdf')
  assert.equal(result.status, 'blocked')
  assert.equal(result.error.code, 'PDF_OCR_UNAVAILABLE')
  assert.equal(result.blocked, true)
  assert.equal(result.transmittable, false)
})

test('file dispatcher blocks a PDF above its configured byte limit before loading processors', async () => {
  const pdf = new File([bytes('%PDF-1.7\nsynthetic oversized fixture')], 'oversized.pdf')
  const result = await analyzeFile(pdf, { maximumBytes: 8 })
  assert.equal(result.format, 'pdf')
  assert.equal(result.status, 'blocked')
  assert.equal(result.error.code, 'FILE_TOO_LARGE')
  assert.equal(result.blocked, true)
  assert.equal(result.transmittable, false)
})

test('file dispatcher converts local Blob read errors into a content-free blocked result', async () => {
  const blob = new Blob([bytes('safe')], { type: 'text/plain' })
  Object.defineProperty(blob, 'arrayBuffer', { value: () => Promise.reject(new Error('synthetic read failure')) })
  const result = await analyzeFile(blob, { fileName: 'lesson.txt' })
  assert.equal(result.status, 'failed')
  assert.equal(result.blocked, true)
  assert.equal(result.transmittable, false)
  assert.equal(result.error.code, 'INVALID_INPUT')
  assert.equal(JSON.stringify(result).includes('safe'), false)
})
