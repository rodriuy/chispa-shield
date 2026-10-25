import { basename, dirname, extname } from 'node:path'

const allowedPublicHosts = new Set([
  '127.0.0.1', '[::1]', 'bne.es', 'docs.github.com', 'example.invalid', 'github.com', 'huggingface.co', 'localhost', 'microsoft.github.io', 'onnxruntime.ai',
  'odml.pa.googleapis.com', 'opencollective.com', 'plantl.digital.gob.es', 'registry.npmjs.org', 'shuoyang1213.me', 'storage.googleapis.com', 'tahecho.uy', 'tfhub.dev', 'tidelift.com', 'www.apache.org', 'www.w3.org', 'youtu.be'
])
const fileSuffixes = new Set(['csv', 'css', 'html', 'js', 'json', 'jsonl', 'md', 'mjs', 'pdf', 'png', 'ts', 'tsx'])

const forbiddenText = [
  { name: 'absolute home path', pattern: /(?:\/home\/[\s\S]*?|\/Users\/[\s\S]*?|[A-Z]:\\Users\\[\s\S]*?)(?=[\s"'`]|$)/u },
  { name: 'absolute local path', pattern: /(?:\/(?:tmp|mnt|workspace|Volumes)\/[\s\S]*?|\\Temp\\[\s\S]*?|file:\/\/\/[A-Za-z][\s\S]*?)(?=[\s"'`]|$)/iu },
  { name: 'Firebase project configuration', pattern: /(?:[a-z0-9-]+\.(?:firebaseapp\.com|web\.app|firebasestorage\.app|firebaseio\.com)|firebasestorage\.googleapis\.com|projectId\s*:\s*['"][^'"]+)/iu }
]

function normalizeUrlText(value) {
  return value
    .replace(/\\\//gu, '/')
    .replace(/%2f/giu, '/')
    .replace(/%2e/giu, '.')
    .replace(/%3a/giu, ':')
    .replace(/%40/giu, '@')
    .replace(/&#(?:x2f|47);/giu, '/')
    .replace(/&#(?:x3a|58);/giu, ':')
    .replace(/&#(?:x40|64);/giu, '@')
}

function hostIsAllowed(host) {
  const normalized = host.toLocaleLowerCase('en').replace(/\.$/u, '')
  return allowedPublicHosts.has(normalized)
}

function authorityHostname(authority, scheme) {
  const normalizedAuthority = authority.replace(/:\$\{[^}]+\}/u, '').replace(/[.,;)}\]]+$/u, '')
  try {
    return new URL(`${scheme}//${normalizedAuthority}`).hostname
  } catch {
    throw new Error('Malformed URL authority in export.')
  }
}

function assertAllowedUrlHosts(path, content) {
  const normalized = normalizeUrlText(content)
  const explicit = /\b(https?|wss?):\/\/([^\s/?#"'<>`]+)/giu
  const relative = /(?<!:)\/\/([^\s/?#"'<>`]+)/giu
  const bareDomain = /\b((?:[\p{L}\p{N}-]+\.)+[\p{L}]{2,}|(?:\d{1,3}\.){3}\d{1,3})(?::\d+)?\/(?!\/)[^\s"'<>`]*/giu
  for (const match of normalized.matchAll(explicit)) {
    if (!hostIsAllowed(authorityHostname(match[2], `${match[1]}:`))) throw new Error(`Unreviewed URL host in export: ${path}`)
  }
  for (const match of normalized.matchAll(relative)) {
    const authority = match[1].replace(/[.,;)}\]]+$/u, '')
    if (!/[.:]/u.test(authority)) continue
    if (!hostIsAllowed(authorityHostname(authority, 'http:'))) throw new Error(`Unreviewed URL host in export: ${path}`)
  }
  for (const match of normalized.matchAll(bareDomain)) {
    const host = match[1].replace(/:\d+$/u, '')
    if (fileSuffixes.has(host.split('.').at(-1))) continue
    if (!hostIsAllowed(authorityHostname(match[1], 'https:'))) throw new Error(`Unreviewed URL host in export: ${path}`)
  }
}

export function assertSafeExportText(path, content, { scanUrls = true } = {}) {
  for (const check of forbiddenText) {
    check.pattern.lastIndex = 0
    if (check.pattern.test(content)) throw new Error(`Privacy scan failed (${check.name}): ${path}`)
  }
  if (scanUrls) assertAllowedUrlHosts(path, content)
}

export function assertPngHasNoMetadata(bytes, path) {
  if (bytes.length < 8 || !bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    throw new Error(`Invalid PNG signature in export: ${path}`)
  }
  let offset = 8
  let chunkIndex = 0
  let sawHeader = false
  let sawData = false
  let dataEnded = false
  let sawEnd = false
  const permittedChunks = new Set(['IHDR', 'IDAT', 'IEND'])
  const crcTable = new Uint32Array(256)
  for (let value = 0; value < 256; value += 1) {
    let crc = value
    for (let bit = 0; bit < 8; bit += 1) crc = (crc & 1) ? (0xedb88320 ^ (crc >>> 1)) : (crc >>> 1)
    crcTable[value] = crc >>> 0
  }
  const calculateCrc = (start, end) => {
    let crc = 0xffffffff
    for (let index = start; index < end; index += 1) crc = crcTable[(crc ^ bytes[index]) & 0xff] ^ (crc >>> 8)
    return (crc ^ 0xffffffff) >>> 0
  }
  while (offset + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(offset)
    const type = bytes.toString('ascii', offset + 4, offset + 8)
    if (offset + 12 + length > bytes.length) throw new Error(`Malformed PNG screenshot in export: ${path}`)
    const dataStart = offset + 8
    const crcStart = offset + 4
    const crcEnd = dataStart + length
    if (bytes.readUInt32BE(crcEnd) !== calculateCrc(crcStart, crcEnd)) throw new Error(`PNG chunk CRC mismatch in export: ${path}`)
    if (!permittedChunks.has(type)) throw new Error(`PNG ancillary/unknown chunk is not allowed in export screenshots: ${path}`)
    if (chunkIndex === 0 && (type !== 'IHDR' || length !== 13)) throw new Error(`PNG must begin with one 13-byte IHDR chunk: ${path}`)
    if (type === 'IHDR') {
      if (sawHeader || chunkIndex !== 0) throw new Error(`PNG has an invalid IHDR position or duplicate: ${path}`)
      const width = bytes.readUInt32BE(dataStart)
      const height = bytes.readUInt32BE(dataStart + 4)
      if (width === 0 || height === 0 || bytes[dataStart + 10] !== 0 || bytes[dataStart + 11] !== 0 || bytes[dataStart + 12] > 1) {
        throw new Error(`PNG has invalid image dimensions or method fields: ${path}`)
      }
      sawHeader = true
    } else if (type === 'IDAT') {
      if (!sawHeader || dataEnded || sawEnd) throw new Error(`PNG has an invalid IDAT position: ${path}`)
      sawData = true
    } else if (type === 'IEND') {
      if (!sawHeader || !sawData || length !== 0 || sawEnd) throw new Error(`PNG has an invalid IEND chunk: ${path}`)
      sawEnd = true
    }
    if (sawData && type !== 'IDAT' && type !== 'IEND') dataEnded = true
    offset += length + 12
    chunkIndex += 1
    if (type === 'IEND') {
      break
    }
  }
  if (!sawHeader || !sawData || !sawEnd || offset !== bytes.length) throw new Error(`Malformed PNG screenshot in export: ${path}`)
}

export function assertReviewExportDestination(outputRoot, temporaryRoot) {
  if (dirname(outputRoot) !== temporaryRoot) throw new Error('Review export must be a direct child of the system temporary directory.')
  if (!/^chispa-shield-review-export-[A-Za-z0-9][A-Za-z0-9_-]{0,50}$/u.test(basename(outputRoot))) {
    throw new Error('Review export must use the dedicated temporary directory prefix.')
  }
}

export function assertSupportedScreenshotPath(path) {
  if (path.startsWith('screenshots/') && path !== 'screenshots/README.md' && extname(path).toLocaleLowerCase('en') !== '.png') {
    throw new Error(`Unsupported screenshot format in export: ${path}`)
  }
}
