import { createHash } from 'node:crypto'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const output = process.argv[2]
if (!output) {
  process.stderr.write('Usage: node scripts/stage-document-assets.mjs <application-public-directory>\n')
  process.exit(2)
}

const destination = resolve(output)
const source = join(packageRoot, 'node_modules/pdfjs-dist/build/pdf.worker.mjs')
const target = join(destination, 'shield/pdf/pdf.worker.mjs')
const bytes = await readFile(source)
await mkdir(dirname(target), { recursive: true })
await copyFile(source, target)
const licenseBytes = await readFile(join(packageRoot, 'node_modules/pdfjs-dist/LICENSE'))
await copyFile(join(packageRoot, 'node_modules/pdfjs-dist/LICENSE'), join(destination, 'shield/pdf/LICENSE'))
const manifest = {
  localOnly: true,
  files: [{
    path: 'shield/pdf/pdf.worker.mjs',
    bytes: bytes.byteLength,
    sha256: createHash('sha256').update(bytes).digest('hex')
  }, {
    path: 'shield/pdf/LICENSE',
    bytes: licenseBytes.byteLength,
    sha256: createHash('sha256').update(licenseBytes).digest('hex')
  }]
}
await writeFile(join(destination, 'shield/pdf/manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
process.stdout.write(`Staged the local PDF.js worker at ${target}\n`)
