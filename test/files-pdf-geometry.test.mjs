import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mapExtractedRegionsToOcr } from '../dist/files/pdfFile.js'

const detection = { category: 'uruguay_id' }

test('PDF redaction expands a shifted OCR box to include the complete extracted sensitive extent', () => {
  const extracted = [{ category: 'uruguay_id', box: { x: 10, y: 20, width: 100, height: 20 } }]
  const observed = [{ detection, box: { x: 100, y: 20, width: 20, height: 20 } }]
  const mapped = mapExtractedRegionsToOcr(extracted, observed)
  assert.deepEqual(mapped, [{ x: 10, y: 20, width: 110, height: 20 }])
})

test('PDF layer matching fails closed when text and OCR regions do not overlap', () => {
  const extracted = [{ category: 'uruguay_id', box: { x: 10, y: 20, width: 100, height: 20 } }]
  const observed = [{ detection, box: { x: 300, y: 300, width: 20, height: 20 } }]
  assert.equal(mapExtractedRegionsToOcr(extracted, observed), undefined)
})
