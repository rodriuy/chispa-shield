import assert from 'node:assert/strict'
import { deflateSync } from 'node:zlib'
import test from 'node:test'
import { assertPngHasNoMetadata, assertReviewExportDestination, assertSafeExportText, assertSupportedScreenshotPath } from '../scripts/export-safety.mjs'

test('export scan rejects unreviewed HTTP, WebSocket, protocol-relative and bare hosts', () => {
  const host = ['internal', 'example'].join('.')
  for (const text of [
    `https://${host}/path`,
    `https://github.com@${host}/path`,
    `wss://socket.${host}/connect`,
    'https://192.0.2.10/private',
    'https://[2001:db8::1]/private',
    `https%3A%2F%2F${host}/encoded-scheme`,
    `${['münchen', 'invalid'].join('.')}/international-host`,
    `evil%40${host}/encoded-userinfo`,
    `//${host}/path`,
    `${host}/path`,
    `https:\\/\\/${host}/path`,
    `https:%2f%2f${host}/path`
  ]) assert.throws(() => assertSafeExportText('sample.md', text), /(?:Unreviewed URL host|Malformed URL authority)/u)
})

test('export scan accepts reviewed documentation hosts', () => {
  assert.doesNotThrow(() => assertSafeExportText('README.md', 'https://github.com/example/project and https://registry.npmjs.org/pkg; https://tahecho.uy; https://youtu.be/mHNKuH-9OxU and https://microsoft.github.io/presidio/analyzer/ are reviewed sources; http://[::1]:4179 is local; PDF.js/pdf-lib are peer tools'))
})

test('PNG scan rejects metadata and unknown ancillary chunks', () => {
  const crc32 = (bytes) => {
    let crc = 0xffffffff
    for (const byte of bytes) {
      crc ^= byte
      for (let bit = 0; bit < 8; bit += 1) crc = (crc & 1) ? (0xedb88320 ^ (crc >>> 1)) : (crc >>> 1)
    }
    return (crc ^ 0xffffffff) >>> 0
  }
  const chunk = (type, payload = Buffer.alloc(0)) => {
    const header = Buffer.alloc(8)
    header.writeUInt32BE(payload.length, 0)
    header.write(type, 4, 'ascii')
    const body = Buffer.concat([header.subarray(4), payload])
    const checksum = Buffer.alloc(4)
    checksum.writeUInt32BE(crc32(body), 0)
    return Buffer.concat([header, payload, checksum])
  }
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(1, 0)
  ihdr.writeUInt32BE(1, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const idat = deflateSync(Buffer.from([0, 0, 0, 0, 0]))
  const valid = Buffer.concat([signature, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND')])
  const metadata = Buffer.concat([signature, chunk('IHDR', ihdr), chunk('tIME'), chunk('IDAT', idat), chunk('IEND')])
  const unknown = Buffer.concat([signature, chunk('IHDR', ihdr), chunk('vpAg'), chunk('IDAT', idat), chunk('IEND')])
  const corruptCrc = Buffer.from(valid)
  corruptCrc[corruptCrc.length - 5] ^= 0x01
  assert.doesNotThrow(() => assertPngHasNoMetadata(valid, 'capture.png'))
  assert.throws(() => assertPngHasNoMetadata(Buffer.from('not a png'), 'capture.png'), /Invalid PNG signature/u)
  assert.throws(() => assertPngHasNoMetadata(metadata, 'capture.png'), /chunk is not allowed/u)
  assert.throws(() => assertPngHasNoMetadata(unknown, 'capture.png'), /chunk is not allowed/u)
  assert.throws(() => assertPngHasNoMetadata(corruptCrc, 'capture.png'), /CRC mismatch/u)
})

test('export destination accepts only a new dedicated temp child path', () => {
  const temporaryRoot = ['', 'tmp'].join('/')
  assert.doesNotThrow(() => assertReviewExportDestination(`${temporaryRoot}/chispa-shield-review-export-final`, temporaryRoot))
  assert.throws(() => assertReviewExportDestination(`${temporaryRoot}/important-data`, temporaryRoot), /dedicated temporary/u)
  assert.throws(() => assertReviewExportDestination(`${['', 'home', 'user'].join('/')}/chispa-shield-review-export-final`, temporaryRoot), /direct child/u)
})

test('export screenshots accept only reviewed PNG files and their provenance index', () => {
  assert.doesNotThrow(() => assertSupportedScreenshotPath('screenshots/home.png'))
  assert.doesNotThrow(() => assertSupportedScreenshotPath('screenshots/README.md'))
  assert.throws(() => assertSupportedScreenshotPath('screenshots/future-photo.jpg'), /Unsupported screenshot format/u)
})
