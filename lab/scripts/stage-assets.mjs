import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const publicRoot = resolve(packageRoot, 'lab/public/assets')
const sources = [
  ['screenshots/classroom-ai-generated.png', 'classroom-ai-generated.png'],
  ['branding/chispa-shield-simbolo.svg', 'branding/chispa-shield-simbolo.svg'],
  ['branding/chispa-shield-completo.svg', 'branding/chispa-shield-completo.svg'],
  ['node_modules/pdfjs-dist/build/pdf.worker.mjs', 'shield/pdf/pdf.worker.mjs'],
  ['node_modules/pdfjs-dist/LICENSE', 'shield/pdf/LICENSE'],
  ['node_modules/tesseract.js/dist/worker.min.js', 'tesseract/worker.min.js'],
  ...['tesseract-core.wasm.js', 'tesseract-core-simd.wasm.js', 'tesseract-core-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js']
    .map((name) => [`node_modules/tesseract.js-core/${name}`, `tesseract/core/${name}`]),
  ['node_modules/@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz', 'tesseract/lang/spa.traineddata.gz']
]
const manifest = []
for (const [relativeSource, relativeTarget] of sources) {
  const source = join(packageRoot, relativeSource)
  const target = join(publicRoot, relativeTarget)
  const bytes = await readFile(source)
  await mkdir(dirname(target), { recursive: true })
  await copyFile(source, target)
  manifest.push({ path: relativeTarget, bytes: bytes.byteLength, sha256: createHash('sha256').update(bytes).digest('hex') })
}
await writeFile(join(publicRoot, 'manifest.json'), `${JSON.stringify({ localOnly: true, files: manifest }, null, 2)}\n`)
process.stdout.write(`Staged ${manifest.length} local PDF/OCR assets in lab/public/assets\n`)
