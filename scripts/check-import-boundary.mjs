import { readdir, readFile } from 'node:fs/promises'
import { dirname, join, relative, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const imports = /(?:\bfrom\s*|\bimport\s*(?:\(\s*)?|\brequire\s*\(\s*)['"]([^'"]+)['"]/gu
const violations = []
async function walk(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === 'lab') continue
    const path = join(directory, entry.name)
    if (entry.isDirectory()) await walk(path)
    else if (/\.(?:ts|js|mjs)$/u.test(entry.name)) {
      const source = await readFile(path, 'utf8')
      for (const match of source.matchAll(imports)) {
        const specifier = match[1] ?? ''
        if (specifier.startsWith('.')) {
          const target = resolve(dirname(path), specifier)
          if (target !== root && !target.startsWith(`${root}/`)) violations.push(`${relative(root, path)} -> ${specifier}`)
        } else if (specifier === 'playwright' && ['test/browser-smoke.mjs', 'test/files-pdf.browser.mjs'].includes(relative(root, path))) {
          // Herramienta de desarrollo disponible en el repositorio; no forma parte del paquete publicado.
        } else if (specifier === 'tesseract.js' && relative(root, path) === 'src/image/ocrLocal.ts') {
          // Integración opcional; el consumidor debe proveer el paquete y assets same-origin.
        } else if (['pdfjs-dist', 'pdf-lib'].includes(specifier) && relative(root, path) === 'src/files/pdfFile.ts') {
          // Procesadores opcionales de documentos; el consumidor los instala y sirve PDF.js desde su origen.
        } else if (['playwright', 'pdf-lib'].includes(specifier) && relative(root, path) === 'test/files-pdf.browser.mjs') {
          // Dependencias exclusivas del harness local de documentos.
        } else if (specifier === 'onnxruntime-web/wasm' && relative(root, path) === 'src/image/faceLocal.ts') {
          // Runtime opcional para evaluación local; el consumidor debe servir los assets WASM desde el mismo origen.
        } else if (specifier === '@chispa/shield' && relative(root, path) === 'scripts/verify-clean-install.mjs') {
          // Este harness importa el tarball instalado en un consumidor temporal y vacío.
        }
        else if (!specifier.startsWith('node:')) violations.push(`${relative(root, path)} -> ${specifier}`)
      }
    }
  }
}
await walk(root)
if (violations.length) {
  process.stderr.write(`Forbidden imports in package: ${violations.join(', ')}\n`)
  process.exitCode = 1
} else process.stdout.write('Import boundary passed.\n')
