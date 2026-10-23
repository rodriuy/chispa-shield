import { createHash } from 'node:crypto'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const output = process.argv[2]
if (!output) {
  process.stderr.write('Usage: node scripts/stage-image-assets.mjs <application-public-directory>\n')
  process.exit(2)
}

const destination = resolve(output)
const files = [
  ['node_modules/tesseract.js/dist/worker.min.js', 'tesseract/worker.min.js'],
  ...['tesseract-core.wasm.js', 'tesseract-core-simd.wasm.js', 'tesseract-core-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js']
    .map((name) => [`node_modules/tesseract.js-core/${name}`, `tesseract/core/${name}`]),
  ['node_modules/@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz', 'tesseract/lang/spa.traineddata.gz'],
  ['node_modules/onnxruntime-web/dist/ort.wasm.min.mjs', 'ort/ort.wasm.min.mjs'],
  ['node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs', 'ort/ort-wasm-simd-threaded.mjs'],
  ['node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm', 'ort/ort-wasm-simd-threaded.wasm']
]

const manifest = []
for (const [sourcePath, relativeDestination] of files) {
  const source = join(packageRoot, sourcePath)
  const target = join(destination, relativeDestination)
  const bytes = await readFile(source)
  await mkdir(dirname(target), { recursive: true })
  await copyFile(source, target)
  manifest.push({ path: relativeDestination, bytes: bytes.byteLength, sha256: createHash('sha256').update(bytes).digest('hex') })
}
await writeFile(join(destination, 'manifest.json'), `${JSON.stringify({ localOnly: true, files: manifest }, null, 2)}\n`)
process.stdout.write(`Staged ${manifest.length} image runtime assets at ${destination}\n`)
