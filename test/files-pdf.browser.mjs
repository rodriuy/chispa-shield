import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { extname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { chromium, webkit } from 'playwright'
import { PDFDocument } from 'pdf-lib'

const packageRoot = resolve(fileURLToPath(new URL('..', import.meta.url)))
const shiftedOcrOnly = process.argv.includes('--shifted-ocr-only')
const webkitRun = process.argv.includes('--webkit')
const temporaryRoot = await mkdtemp(join(tmpdir(), 'chispa-shield-f7-'))
const assetsRoot = join(temporaryRoot, 'assets')
const fixtureRoot = join(temporaryRoot, 'fixtures')
await import('node:fs/promises').then(({ mkdir }) => mkdir(fixtureRoot, { recursive: true }))
execFileSync(process.execPath, [join(packageRoot, 'scripts/stage-image-assets.mjs'), assetsRoot], { stdio: 'ignore' })
execFileSync(process.execPath, [join(packageRoot, 'scripts/stage-document-assets.mjs'), assetsRoot], { stdio: 'ignore' })

const sourcePdf = await PDFDocument.create()
sourcePdf.addPage([612, 792])
const sourcePath = join(fixtureRoot, 'unencrypted.pdf')
const encryptedPath = join(fixtureRoot, 'encrypted.pdf')
const encryptedEmptyUserPath = join(fixtureRoot, 'encrypted-empty-user.pdf')
await writeFile(sourcePath, await sourcePdf.save())
execFileSync('qpdf', ['--encrypt', 'local-user', 'local-owner', '256', '--', sourcePath, encryptedPath])
execFileSync('qpdf', ['--encrypt', '', 'local-owner', '256', '--', sourcePath, encryptedEmptyUserPath])

const mime = { '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.html': 'text/html; charset=utf-8', '.wasm': 'application/wasm', '.gz': 'application/gzip', '.pdf': 'application/pdf' }
const server = createServer(async (request, response) => {
  const pathname = new URL(request.url ?? '/', 'http://localhost').pathname
  let target
  if (pathname === '/') target = join(packageRoot, 'test/files-pdf.browser.html')
  else if (pathname.startsWith('/dist/')) target = resolve(packageRoot, `.${pathname}`)
  else if (pathname.startsWith('/node_modules/')) target = resolve(packageRoot, `.${pathname}`)
  else if (pathname.startsWith('/phase7-assets/')) target = resolve(assetsRoot, pathname.slice('/phase7-assets/'.length))
  else if (pathname === '/fixtures/encrypted.pdf') target = encryptedPath
  else if (pathname === '/fixtures/encrypted-empty-user.pdf') target = encryptedEmptyUserPath
  if (!target || (!target.startsWith(`${packageRoot}${sep}`) && !target.startsWith(`${assetsRoot}${sep}`) && !target.startsWith(`${fixtureRoot}${sep}`))) return response.writeHead(404).end()
  try {
    const body = await readFile(target)
    response.writeHead(200, { 'content-type': mime[extname(target)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(body)
  } catch { response.writeHead(404).end() }
})

await new Promise((listen) => server.listen(0, '127.0.0.1', listen))
const address = server.address()
assert.ok(address && typeof address === 'object')
const origin = `http://127.0.0.1:${address.port}`
const localWebSocketOrigin = `ws://127.0.0.1:${address.port}`
const browser = await (webkitRun ? webkit : chromium).launch({ headless: true })
try {
  const page = await browser.newPage()
  const unexpectedRequests = []
  const unexpectedWebSockets = []
  const localPaths = []
  await page.routeWebSocket('**/*', (route) => {
    if (new URL(route.url()).origin === localWebSocketOrigin) return route.connectToServer()
    unexpectedWebSockets.push('EXTERNAL_WEBSOCKET')
    return route.close()
  })
  await page.route('**/*', (route) => {
    if (route.request().url().startsWith(`${origin}/`)) return route.continue()
    unexpectedRequests.push('EXTERNAL_HTTP_REQUEST')
    return route.abort()
  })
  page.on('request', (request) => {
    if (request.url().startsWith(`${origin}/`)) localPaths.push(new URL(request.url()).pathname)
  })
  const pageErrors = []
  page.on('pageerror', (error) => pageErrors.push(`${error.name}:${error.message.slice(0, 160)}`))
  await page.goto(`${origin}${shiftedOcrOnly ? '?shifted-ocr-only' : ''}`, { waitUntil: 'load' })
  try {
    await page.waitForFunction(() => window.filesPdfResult !== undefined || window.filesPdfError !== undefined, undefined, { timeout: shiftedOcrOnly ? 20_000 : 240_000 })
  } catch {
    const state = await page.evaluate(() => ({ error: window.filesPdfError ?? null, resultReady: window.filesPdfResult !== undefined, title: document.title }))
    throw new Error(`PDF_BROWSER_HARNESS_TIMEOUT:${JSON.stringify({ state, pageErrors })}`)
  }
  assert.deepEqual(pageErrors, [])
  assert.equal(await page.evaluate(() => window.filesPdfError ?? null), null)
  const results = await page.evaluate(() => window.filesPdfResult)

  if (shiftedOcrOnly) {
    assert.deepEqual(unexpectedRequests, [])
    assert.deepEqual(unexpectedWebSockets, [])
    assert.equal(results.shiftedOcr.status, 'sanitized-harness')
    assert.equal(results.shiftedOcr.transmittable, false)
    assert.equal(results.shiftedOcr.testHarness, true)
    assert.equal(results.shiftedOcr.pixelVerification.passed, true)
    assert.ok(results.shiftedOcr.mappedBox.width > 0)
    process.stdout.write(JSON.stringify({
      runtime: 'Chromium local isolated geometry harness; no OCR injection into the Shield build',
      shiftedOcrGeometry: { status: results.shiftedOcr.status, mappedBox: results.shiftedOcr.mappedBox, pixelVerification: results.shiftedOcr.pixelVerification },
      transmittable: results.shiftedOcr.transmittable,
      externalRequests: unexpectedRequests.length,
      externalWebSockets: unexpectedWebSockets.length
    }, null, 2) + '\n')
  } else {

  assert.equal(results.safe.status, 'analyzed')
  assert.equal(results.safe.transmittable, false)
  assert.ok(results.safe.sanitizedBytes?.length > 0)
  assert.equal(results.safe.pageCount, 1)

  assert.ok(['blocked', 'sanitized'].includes(results.sensitive.status))
  assert.equal(results.sensitive.transmittable, false)
  assert.ok(results.sensitive.detections.some(({ category }) => category === 'uruguay_id'))
  if (results.sensitive.status === 'blocked') {
    assert.equal(results.sensitive.sanitizedBytes, undefined)
    assert.ok(['PDF_OCR_UNCERTAIN', 'PDF_LAYER_MISMATCH'].includes(results.sensitive.error.code))
  } else {
    assert.ok(results.sensitive.sanitizedBytes?.length > 0)
    assert.equal(results.sensitive.error, undefined)
    assert.equal(results.sensitive.pixelVerification.passed, true)
    assert.ok(results.sensitive.pixelVerification.regions > 0)
    assert.ok(results.sensitive.locations.some(({ category, box }) => category === 'uruguay_id' && box?.width > 0 && box?.height > 0))
  }
  assert.equal(JSON.stringify(results.sensitive).includes('12345672'), false)
  assert.equal(results.shiftedOcr.status, 'sanitized-harness')
  assert.equal(results.shiftedOcr.transmittable, false)
  assert.equal(results.shiftedOcr.testHarness, true)
  assert.equal(results.shiftedOcr.pixelVerification.passed, true)
  assert.ok(results.shiftedOcr.mappedBox.width > 0)
  assert.ok(results.shiftedOcr.detections.some(({ category }) => category === 'uruguay_id'))
  assert.equal(results.uncertain.status, 'blocked')
  assert.ok(['PDF_OCR_UNCERTAIN', 'PDF_LAYER_MISMATCH'].includes(results.uncertain.error.code))
  assert.ok(['blocked', 'sanitized'].includes(results.identifier.status))
  assert.equal(results.identifier.transmittable, false)
  assert.ok(results.identifier.detections.some(({ category }) => category === 'uruguay_id'))
  if (results.identifier.status === 'blocked') {
    assert.ok(['PDF_OCR_UNCERTAIN', 'PDF_LAYER_MISMATCH'].includes(results.identifier.error.code))
    assert.equal(results.identifier.sanitizedBytes, undefined)
  } else {
    assert.ok(results.identifier.sanitizedBytes?.length > 0)
    assert.equal(results.identifier.error, undefined)
    assert.equal(results.identifier.pixelVerification.passed, true)
    assert.ok(results.identifier.pixelVerification.regions > 0)
    assert.ok(results.identifier.locations.some(({ category, box }) => category === 'uruguay_id' && box?.width > 0 && box?.height > 0))
  }
  assert.equal(JSON.stringify(results.identifier).includes('12345672'), false)
  assert.equal(results.health.status, 'blocked')
  assert.equal(results.health.error.code, 'POLICY_BLOCK')
  assert.equal(results.drawing.status, 'blocked')
  assert.equal(results.drawing.error.code, 'PDF_VISUAL_CONTENT_UNSUPPORTED')
  assert.equal(results.attachment.status, 'blocked')
  assert.equal(results.attachment.error.code, 'PDF_VISUAL_CONTENT_UNSUPPORTED')
  assert.equal(results.encrypted.status, 'blocked')
  assert.equal(results.encrypted.error.code, 'PDF_ENCRYPTED')
  assert.equal(results.encryptedEmptyUser.status, 'blocked')
  assert.equal(results.encryptedEmptyUser.error.code, 'PDF_ENCRYPTED')
  assert.equal(results.damaged.status, 'blocked')
  assert.ok(['PDF_INVALID', 'PDF_ENCRYPTED'].includes(results.damaged.error.code))
  assert.ok(localPaths.includes('/phase7-assets/shield/pdf/pdf.worker.mjs'))
  assert.ok(localPaths.some((path) => path.endsWith('/spa.traineddata.gz')))
  assert.deepEqual(unexpectedRequests, [])
  assert.deepEqual(unexpectedWebSockets, [])

  const qdfCases = [['safe', results.safe], ['shifted-ocr', results.shiftedOcr]]
  if (results.sensitive.status === 'sanitized') qdfCases.push(['sensitive', results.sensitive])
  if (results.identifier.status === 'sanitized') qdfCases.push(['identifier', results.identifier])
  for (const [name, result] of qdfCases) {
    assert.ok(result.sanitizedBytes?.length > 0)
    const outputPath = join(temporaryRoot, `${name}-sanitized.pdf`)
    const bytes = Uint8Array.from(result.sanitizedBytes)
    await writeFile(outputPath, bytes)
    const check = execFileSync('qpdf', ['--check', outputPath], { encoding: 'utf8' })
    assert.match(check, /No syntax errors|checking/i)
    const qdfPath = join(temporaryRoot, `${name}-qdf.pdf`)
    execFileSync('qpdf', ['--qdf', '--object-streams=disable', '--stream-data=uncompress', outputPath, qdfPath])
    const qdf = await readFile(qdfPath)
    assert.equal(qdf.includes(Buffer.from('Synthetic private title')), false)
    assert.equal(qdf.includes(Buffer.from('Synthetic private author')), false)
    if (name === 'shifted-ocr' || name === 'sensitive' || name === 'identifier') assert.equal(qdf.includes(Buffer.from('1234567-2')), false)
  }

  const report = {
    runtime: `Prueba local de ${webkitRun ? 'WebKit' : 'Chromium'}; las solicitudes externas se interceptaron y no se observaron`,
      unexpectedRequests: unexpectedRequests.length,
      unexpectedWebSockets: unexpectedWebSockets.length,
    localRequests: localPaths.length,
    pageErrors: pageErrors.length,
    safePdf: { status: results.safe.status, outputBytes: results.safe.sanitizedBytes.length, inputBytes: results.safe.inputBytes,
      performance: results.safePerformance },
    sensitivePdf: { status: results.sensitive.status, error: results.sensitive.error?.code ?? null, categories: results.sensitive.detections.map(({ category }) => category) },
    shiftedOcrGeometry: { status: results.shiftedOcr.status, mappedBox: results.shiftedOcr.mappedBox, pixelVerification: results.shiftedOcr.pixelVerification, isolatedHarness: results.shiftedOcr.testHarness },
    higherConfidenceThreshold: { status: results.uncertain.status, error: results.uncertain.error.code },
    identifierPdf: { status: results.identifier.status, error: results.identifier.error?.code ?? null },
    health: { status: results.health.status, error: results.health.error.code },
    visualContent: { status: results.drawing.status, error: results.drawing.error.code },
    attachment: { status: results.attachment.status, error: results.attachment.error.code },
    encrypted: { status: results.encrypted.status, error: results.encrypted.error.code },
    encryptedWithoutUserPassword: { status: results.encryptedEmptyUser.status, error: results.encryptedEmptyUser.error.code },
    damaged: { status: results.damaged.status, error: results.damaged.error.code },
    independentChecker: 'qpdf --check y búsqueda QDF de testigos/metadatos pasaron'
  }
  if (process.env.SHIELD_PHASE8_PDF_RESULT) {
    const resultPath = resolve(packageRoot, process.env.SHIELD_PHASE8_PDF_RESULT)
    const allowedRoot = resolve(packageRoot, 'benchmarks/results')
    const relativeResultPath = relative(allowedRoot, resultPath)
    if (!relativeResultPath || relativeResultPath === '..' || relativeResultPath.startsWith(`..${sep}`) || isAbsolute(relativeResultPath)) throw new Error('INVALID_PHASE8_RESULT_PATH')
    await writeFile(resultPath, `${JSON.stringify(report, null, 2)}\n`)
  }
  process.stdout.write(JSON.stringify(report, null, 2) + '\n')
  }
} finally {
  await browser.close()
  await new Promise((close, reject) => server.close((error) => error ? reject(error) : close()))
  await rm(temporaryRoot, { recursive: true, force: true })
}
