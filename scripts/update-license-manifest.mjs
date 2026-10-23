import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const packageRoot = resolve(fileURLToPath(new URL('..', import.meta.url)))
const lock = JSON.parse(await readFile(resolve(packageRoot, 'package-lock.json'), 'utf8'))
const packages = Object.entries(lock.packages)
  .filter(([path]) => path.startsWith('node_modules/'))
  .map(([path, metadata]) => {
    if (!metadata.version || !metadata.license) throw new Error(`Missing version or license metadata: ${path}`)
    return {
      path,
      name: path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length),
      version: metadata.version,
      license: metadata.license,
      ...(metadata.resolved ? { resolved: metadata.resolved } : {}),
      ...(metadata.integrity ? { integrity: metadata.integrity } : {}),
      ...(metadata.optional ? { optional: true } : {})
    }
  })
  .sort((left, right) => left.path.localeCompare(right.path))
const manifest = { schemaVersion: 1, generatedFrom: 'package-lock.json', packages }
const destination = resolve(packageRoot, 'licenses/lock-manifest.json')
await mkdir(resolve(packageRoot, 'licenses'), { recursive: true })
await writeFile(destination, `${JSON.stringify(manifest, null, 2)}\n`)
process.stdout.write(`Wrote license lock manifest for ${packages.length} packages.\n`)
