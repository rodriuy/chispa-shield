import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, webkit } from 'playwright'

const labRoot = resolve(fileURLToPath(new URL('..', import.meta.url)))
const packageRoot = resolve(labRoot, '..')
const viteBin = resolve(packageRoot, 'node_modules/vite/bin/vite.js')
const port = 4179
const origin = `http://127.0.0.1:${port}`
const localWebSocketOrigin = `ws://127.0.0.1:${port}`
const screenshots = resolve(process.env.SHIELD_LAB_SCREENSHOT_DIR ?? join(tmpdir(), 'chispa-shield-lab-screenshots'))
const webkitPngFixture = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXioAAAAASUVORK5CYII=', 'base64')
await mkdir(screenshots, { recursive: true })

const server = spawn(process.execPath, [viteBin, '--config', join(labRoot, 'vite.config.mjs'), '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
  cwd: packageRoot,
  stdio: ['ignore', 'pipe', 'pipe']
})
let serverOutput = ''
server.stdout.on('data', (chunk) => { serverOutput += chunk.toString().slice(0, 1000) })
server.stderr.on('data', (chunk) => { serverOutput += chunk.toString().slice(0, 2000) })
const waitForServer = async () => {
  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    try {
      const response = await fetch(origin)
      if (response.ok) return
    } catch { /* El servidor de desarrollo todavía está iniciando. */ }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error('LAB_SERVER_START_TIMEOUT')
}

let browser
const webkitRun = process.argv.includes('--webkit')
try {
  await waitForServer()
  browser = await (webkitRun ? webkit : chromium).launch({ headless: true })
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 }, acceptDownloads: true })
  const unexpectedRequests = []
  const localRequests = []
  const pageErrors = []
  const consoleErrors = []
  const externalWebSockets = []
  await context.routeWebSocket('**/*', (route) => {
    if (new URL(route.url()).origin === localWebSocketOrigin) return route.connectToServer()
    externalWebSockets.push('EXTERNAL_WEBSOCKET')
    return route.close()
  })
  await context.route('**/*', (route) => {
    const url = route.request().url()
    if (new URL(url).origin === origin) return route.continue()
    unexpectedRequests.push('EXTERNAL_HTTP_REQUEST')
    return route.abort()
  })
  const page = await context.newPage()
  page.on('request', (request) => {
    if (new URL(request.url()).origin === origin) localRequests.push(new URL(request.url()).pathname)
  })
  page.on('pageerror', (error) => { if (pageErrors.length < 3) pageErrors.push(error.message.slice(0, 300)) })
  page.on('console', (message) => { if (message.type() === 'error' && consoleErrors.length < 5) consoleErrors.push(message.text().slice(0, 300)) })
  await page.goto(origin, { waitUntil: 'networkidle' })
  try { await page.getByRole('heading', { name: /Probá la protección/ }).waitFor({ timeout: 5_000 }) }
  catch { throw new Error(`LAB_DID_NOT_RENDER:${JSON.stringify({ title: await page.title(), body: (await page.locator('body').innerText()).slice(0, 300), pageErrors, consoleErrors, serverOutput: serverOutput.slice(-2000) })}`) }
  assert.equal(await page.locator('.brand-mark img').getAttribute('src'), '/assets/branding/chispa-shield-simbolo.svg')
  assert.equal(await page.locator('.brand-mark img').evaluate((image) => image.complete && image.naturalWidth > 0), true)
  assert.equal(await page.locator('.lab-icon img').evaluate((image) => image.complete && image.naturalWidth > 0), true)
  assert.equal(await page.locator('link[rel="icon"]').getAttribute('href'), '/assets/branding/chispa-shield-simbolo.svg')
  assert.equal(await page.locator('.status-pill').count(), 3)
  assert.deepEqual(localRequests.filter((path) => /tesseract|traineddata|onnxruntime|ort\.wasm/iu.test(path)), [])
  await page.screenshot({ path: join(screenshots, 'home.png'), fullPage: true })

  await page.locator('[data-example="text"]').click()
  await page.waitForFunction(() => ['SALIDA EXPERIMENTAL', 'BLOQUEADO'].includes(document.querySelector('#result-state')?.textContent ?? ''), undefined, { timeout: 10_000 })
  assert.equal(await page.locator('#result-state').textContent(), 'SALIDA EXPERIMENTAL', `Text demo state: ${await page.locator('#result-meta').textContent()}; console: ${consoleErrors.slice(0, 2).join(' | ')}`)
  const textInput = await page.locator('#text-input').inputValue()
  const sanitizedText = await page.locator('#sanitized-text').textContent()
  assert.match(textInput, /1234567-2/u)
  assert.ok(sanitizedText)
  assert.doesNotMatch(sanitizedText, /1234567-2|Ana Pérez/u)
  assert.match(sanitizedText, /Estudiante 1/u)
  assert.ok(await page.locator('#detections-list').getByText(/Cédula uruguaya/u).count())
  await page.screenshot({ path: join(screenshots, 'text-before-after.png'), fullPage: true })
  const textDownload = page.waitForEvent('download')
  await page.getByRole('button', { name: /Descargar copia local/u }).click()
  assert.match((await textDownload).suggestedFilename(), /texto-sanitizado\.txt/u)
  await page.getByRole('status').filter({ hasText: /experimental y no está validada/u }).waitFor()

  await page.getByRole('button', { name: /Dato médico/u }).click()
  await page.getByText('BLOQUEADO').waitFor()
  assert.equal(await page.locator('.download-button').isHidden(), true)

  await page.locator('[data-mode="documents"]').click()
  await page.locator('#document-file').setInputFiles({ name: 'damaged-synthetic.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7 damaged synthetic fixture') })
  await page.waitForFunction(() => document.querySelector('#result-state')?.textContent === 'BLOQUEADO' && document.querySelector('#result-meta')?.textContent?.includes('PDF_INVALID'), undefined, { timeout: 10_000 })
  assert.equal(await page.locator('.download-button').isHidden(), true)
  await page.locator('[data-example="csv"]').click()
  await page.waitForFunction(() => ['SALIDA EXPERIMENTAL', 'BLOQUEADO'].includes(document.querySelector('#result-state')?.textContent ?? ''))
  assert.equal(await page.locator('#result-state').textContent(), 'SALIDA EXPERIMENTAL')
  const csvOutput = await page.locator('.document-text').last().textContent()
  assert.doesNotMatch(csvOutput ?? '', /Ana Pérez/u)
  assert.match(csvOutput ?? '', /\[person_name\]/u)
  assert.equal(await page.getByRole('button', { name: /Descargar copia local/u }).isVisible(), true)
  await page.screenshot({ path: join(screenshots, 'csv-before-after.png'), fullPage: true })

  await page.locator('[data-example="grades"]').click()
  try { await page.waitForFunction(() => document.querySelector('#original-meta')?.textContent?.includes('boletin-ficticio.csv') ?? false, undefined, { timeout: 5_000 }) }
  catch { throw new Error(`GRADE_EXAMPLE_DID_NOT_START:${JSON.stringify(await page.evaluate(() => ({ mode: document.querySelector('#mode-title')?.textContent, meta: document.querySelector('#original-meta')?.textContent, fileName: document.querySelector('#file-name')?.textContent, examples: document.querySelector('#examples-row')?.innerHTML })))};pageErrors=${pageErrors.join('|')}`) }
  await page.waitForFunction(() => ['SALIDA EXPERIMENTAL', 'BLOQUEADO', 'ANALIZADO'].includes(document.querySelector('#result-state')?.textContent ?? ''), undefined, { timeout: 10_000 })
  assert.equal(await page.locator('#result-state').textContent(), 'BLOQUEADO', `Grade CSV state: ${await page.locator('#result-meta').textContent()}`)
  assert.match(await page.locator('#result-meta').textContent(), /POLICY_BLOCK/u)
  assert.equal(await page.locator('.download-button').isHidden(), true)
  await page.locator('#toast').evaluate((element) => { element.classList.remove('visible'); element.style.display = 'none' })
  await page.screenshot({ path: join(screenshots, 'csv-blocked.png'), fullPage: true })

  await page.locator('[data-example="txt"]').click()
  await page.waitForFunction(() => ['SALIDA EXPERIMENTAL', 'BLOQUEADO', 'ANALIZADO'].includes(document.querySelector('#result-state')?.textContent ?? ''), undefined, { timeout: 10_000 })
  const txtState = await page.locator('#result-state').textContent()
  assert.ok(['SALIDA EXPERIMENTAL', 'BLOQUEADO', 'ANALIZADO'].includes(txtState ?? ''))
  if (txtState === 'SALIDA EXPERIMENTAL') {
    assert.equal(await page.getByRole('button', { name: /Descargar copia local/u }).isVisible(), true)
  } else assert.equal(await page.locator('.download-button').isHidden(), true)

  await page.locator('[data-example="pdf"]').click()
  await page.waitForFunction(() => document.querySelector('#original-meta')?.textContent?.includes('informe-escolar-ficticio.pdf') ?? false, undefined, { timeout: 10_000 })
  await page.waitForFunction(() => !document.querySelector('#analyze-button')?.hasAttribute('disabled'), undefined, { timeout: 60_000 })
  const pdfState = await page.locator('#result-state').textContent()
  const pdfSchoolError = await page.locator('#result-meta').textContent()
  let pdfSchoolWitnessAbsentFromDownloadedQdf = null
  let pdfSchoolDownloadBytes = null
  if (webkitRun && pdfState === 'BLOQUEADO') {
    assert.equal(await page.locator('.download-button').isHidden(), true)
  } else {
    assert.equal(pdfState, 'SALIDA EXPERIMENTAL', `The synthetic school PDF should use the existing local sanitization path; meta=${pdfSchoolError}`)
    assert.ok(await page.locator('#original-content canvas.pdf-canvas').count())
    assert.ok(await page.locator('#result-content canvas.pdf-canvas').count())
    const pdfCanvasInk = await page.locator('#original-content canvas.pdf-canvas, #result-content canvas.pdf-canvas').evaluateAll((canvases) => canvases.map((canvas) => {
      const context = canvas.getContext('2d')
      if (!context) return 0
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
      let ink = 0
      for (let index = 0; index < pixels.length; index += 4) {
        if (pixels[index] < 248 || pixels[index + 1] < 248 || pixels[index + 2] < 248) ink += 1
      }
      return ink
    }))
    assert.equal(pdfCanvasInk.length, 2)
    assert.ok(pdfCanvasInk.every((ink) => ink > 100), `PDF previews must contain rendered page pixels: ${pdfCanvasInk.join(',')}`)
    assert.equal(await page.getByRole('button', { name: /Descargar copia local/u }).isVisible(), true)
    const pdfDownloadEvent = page.waitForEvent('download')
    await page.getByRole('button', { name: /Descargar copia local/u }).click()
    const pdfDownload = await pdfDownloadEvent
    const pdfDownloadPath = join(screenshots, pdfDownload.suggestedFilename())
    await pdfDownload.saveAs(pdfDownloadPath)
    const pdfQdfPath = `${pdfDownloadPath}.qdf`
    execFileSync('qpdf', ['--qdf', '--object-streams=disable', '--stream-data=uncompress', pdfDownloadPath, pdfQdfPath])
    const pdfQdf = await readFile(pdfQdfPath)
    pdfSchoolWitnessAbsentFromDownloadedQdf = !pdfQdf.includes(Buffer.from('1234567-2'))
    assert.equal(pdfSchoolWitnessAbsentFromDownloadedQdf, true, 'The downloaded PDF must not retain the synthetic identity witness in recoverable objects.')
    pdfSchoolDownloadBytes = (await readFile(pdfDownloadPath)).byteLength
    await rm(pdfQdfPath, { force: true })
    await rm(pdfDownloadPath, { force: true })
  }
  await page.locator('#toast').evaluate((element) => { element.classList.remove('visible'); element.style.display = 'none' })
  await page.locator('#compare-grid').screenshot({ path: join(screenshots, 'pdf-result.png') })

  await page.locator('[data-example="pdf-health"]').click()
  await page.waitForFunction(() => document.querySelector('#original-meta')?.textContent?.includes('informe-medico-ficticio.pdf') ?? false, undefined, { timeout: 10_000 })
  await page.waitForFunction(() => !document.querySelector('#analyze-button')?.hasAttribute('disabled'), undefined, { timeout: 60_000 })
  assert.equal(await page.locator('#result-state').textContent(), 'BLOQUEADO')
  assert.equal(await page.locator('.download-button').isHidden(), true)
  await page.screenshot({ path: join(screenshots, 'pdf-blocked.png'), fullPage: true })
  const pdfMedicalError = await page.locator('#result-meta').textContent()

  await page.locator('[data-mode="photos"]').click()
  if (webkitRun) await page.locator('#image-file').setInputFiles({ name: 'synthetic.png', mimeType: 'image/png', buffer: webkitPngFixture })
  else await page.locator('[data-example="illustration"]').click()
  await page.waitForFunction(() => document.querySelector('#original-meta')?.textContent?.match(/\.(png|jpg|jpeg)/iu) !== null, undefined, { timeout: 10_000 })
  await page.waitForFunction(() => !document.querySelector('#analyze-button')?.hasAttribute('disabled'), undefined, { timeout: 10_000 })
  assert.equal(await page.locator('#result-state').textContent(), 'BLOQUEADO')
  if (!webkitRun) assert.equal(await page.locator('.illustration-photo-tag').textContent(), 'ILUSTRACIÓN FICTICIA · NO ES UNA FOTO NI UNA SALIDA DEL DETECTOR')
  assert.equal(await page.locator('.download-button').isHidden(), true)
  await page.locator('#toast').evaluate((element) => { element.classList.remove('visible'); element.style.display = 'none' })
  await page.screenshot({ path: join(screenshots, 'photo-blocked.png'), fullPage: true })

  await page.locator('[data-mode="documents"]').click()
  await page.locator('[data-example="pdf"]').click()
  await page.waitForFunction(() => document.querySelector('#original-meta')?.textContent?.includes('informe-escolar-ficticio.pdf') ?? false, undefined, { timeout: 10_000 })
  await page.waitForFunction(() => document.querySelector('#analyze-button')?.hasAttribute('disabled') ?? false, undefined, { timeout: 10_000 })
  await page.locator('[data-mode="photos"]').click()
  if (webkitRun) await page.locator('#image-file').setInputFiles({ name: 'synthetic.png', mimeType: 'image/png', buffer: webkitPngFixture })
  else await page.locator('[data-example="illustration"]').click()
  await page.waitForFunction(() => document.querySelector('#result-state')?.textContent === 'BLOQUEADO', undefined, { timeout: 10_000 })
  await page.waitForTimeout(1_000)
  assert.equal(await page.locator('#result-state').textContent(), 'BLOQUEADO', 'A stale PDF result must not replace the current blocked photo state.')
  assert.equal(await page.locator('.download-button').isHidden(), true, 'A stale operation must not restore an old download.')
  assert.equal(await page.locator('#original-content .photo-preview img').count(), 1, 'A stale PDF preview must not replace the active image input.')
  assert.equal(await page.locator('#original-content canvas.pdf-canvas, #result-content canvas.pdf-canvas').count(), 0, 'A stale PDF render must not reappear after switching to photos.')

  await page.setViewportSize({ width: 1280, height: 720 })
  await page.locator('[data-mode="text"]').click()
  await page.screenshot({ path: join(screenshots, 'desktop-1280x720.png'), fullPage: true })
  const hasHorizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  assert.equal(hasHorizontalOverflow, false, 'Desktop view must not overflow horizontally.')
  assert.deepEqual(localRequests.filter((path) => /onnxruntime|ort\.wasm/iu.test(path)), [])
  assert.deepEqual(unexpectedRequests, [])
  assert.deepEqual(pageErrors, [])
  assert.deepEqual(externalWebSockets, [])
  const phase8Summary = {
    browser: `${webkitRun ? 'WebKit' : 'Chromium'}, 1600x900 and 1280x720`,
    outboundRequests: unexpectedRequests.length,
    localRequests: localRequests.length,
    externalWebSockets: externalWebSockets.length,
    pageErrors: pageErrors.length,
    text: 'actual analyzeText + sanitize; pseudonym map memory-only; local download verified',
    medicalText: 'blocked by actual policy',
    csvName: 'actual analyzeFile sanitization verified',
    csvGrades: 'blocked by actual analyzeFile policy',
    damagedPdf: 'PDF_INVALID; no download',
    txt: txtState,
    pdfSchool: pdfState,
    pdfSchoolWitnessAbsentFromDownloadedQdf,
    pdfSchoolDownloadBytes,
    pdfMedical: `blocked (${pdfMedicalError})`,
    photo: `blocked by actual analyzeImage path${webkitRun ? ' (local PNG upload; SVG illustration rasterization not exercised)' : ' (synthetic local illustration)'}`,
  }
  if (process.env.SHIELD_PHASE8_LAB_RESULT) {
    const resultPath = resolve(packageRoot, process.env.SHIELD_PHASE8_LAB_RESULT)
    const allowedRoot = resolve(packageRoot, 'benchmarks/results')
    const relativeResultPath = relative(allowedRoot, resultPath)
    if (!relativeResultPath || relativeResultPath === '..' || relativeResultPath.startsWith(`..${sep}`) || isAbsolute(relativeResultPath)) throw new Error('INVALID_PHASE8_RESULT_PATH')
    await writeFile(resultPath, `${JSON.stringify(phase8Summary, null, 2)}\n`)
  }
  process.stdout.write(`${JSON.stringify(phase8Summary, null, 2)}\n`)
  await context.close()
} finally {
  await browser?.close()
  server.kill('SIGTERM')
  await new Promise((resolve) => setTimeout(resolve, 200))
  if (server.exitCode === null) server.kill('SIGKILL')
}
