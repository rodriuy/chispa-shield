import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { chromium } from 'playwright'

const packageRoot = resolve(import.meta.dirname, '..')
const mime = { '.js': 'text/javascript; charset=utf-8', '.html': 'text/html; charset=utf-8' }
const server = createServer(async (request, response) => {
  const relativePath = request.url === '/' ? '/test/browser-smoke.html' : request.url
  const target = resolve(packageRoot, `.${relativePath}`)
  if (target !== packageRoot && !target.startsWith(`${packageRoot}${sep}`)) {
    response.writeHead(400).end()
    return
  }
  try {
    const body = await readFile(target)
    response.writeHead(200, { 'content-type': mime[extname(target)] ?? 'application/octet-stream' }).end(body)
  } catch {
    response.writeHead(404).end()
  }
})
await new Promise((resolveListen) => server.listen(0, '127.0.0.1', resolveListen))
const address = server.address()
assert.ok(address && typeof address === 'object')
const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage()
  const externalRequests = []
  page.on('request', (request) => {
    if (!request.url().startsWith(`http://127.0.0.1:${address.port}/`)) externalRequests.push(request.url())
  })
  await page.goto(`http://127.0.0.1:${address.port}/`, { waitUntil: 'load' })
  await page.waitForFunction(() => window.shieldResult !== undefined)
  const result = await page.evaluate(() => window.shieldResult)
  assert.equal(result.baseline.status, 'analyzed')
  assert.ok(result.baseline.detections.some((detection) => detection.category === 'uruguay_id'))
  assert.equal(result.contextual.status, 'blocked')
  assert.ok(result.contextual.detections.some((detection) => detection.category === 'uruguay_id'))
  assert.ok(result.contextual.detections.some((detection) => detection.category === 'student_record'))
  assert.equal(result.rejectedRemoteModel.status, 'failed')
  assert.equal(result.rejectedRemoteModel.error.code, 'CONTEXTUAL_UNAVAILABLE')
  assert.equal(JSON.stringify(result).includes('12345672'), false)
  assert.equal(JSON.stringify(result).includes('texto privado'), false)
  assert.deepEqual(externalRequests, [])
  process.stdout.write('Browser smoke passed in Chromium on localhost; no external requests observed.\n')
} finally {
  await browser.close()
  await new Promise((resolveClose, rejectClose) => server.close((error) => error ? rejectClose(error) : resolveClose()))
}
