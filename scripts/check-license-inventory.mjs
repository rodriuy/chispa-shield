import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const packageRoot = resolve(fileURLToPath(new URL('..', import.meta.url)))
const lock = JSON.parse(await readFile(resolve(packageRoot, 'package-lock.json'), 'utf8'))
const recorded = JSON.parse(await readFile(resolve(packageRoot, 'licenses/lock-manifest.json'), 'utf8'))
const packages = Object.entries(lock.packages)
  .filter(([path]) => path.startsWith('node_modules/'))
  .map(([path, metadata]) => {
    assert.ok(metadata.version, `Missing locked version: ${path}`)
    assert.ok(metadata.license, `Missing license metadata: ${path}`)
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
const expected = { schemaVersion: 1, generatedFrom: 'package-lock.json', packages }
assert.deepEqual(recorded, expected, 'License lock manifest is stale; regenerate it from the reviewed package lock.')
process.stdout.write(`${JSON.stringify({ packageEntries: packages.length, missingLicenseMetadata: 0, manifestMatchesLock: true }, null, 2)}\n`)
