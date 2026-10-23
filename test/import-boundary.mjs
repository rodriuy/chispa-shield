import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { unlink, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const packageRoot = resolve(fileURLToPath(new URL('..', import.meta.url)))
const fixture = resolve(packageRoot, 'test/.boundary-fixture.mjs')
const checker = resolve(packageRoot, 'scripts/check-import-boundary.mjs')
for (const specifier of ['outside-private-package', '../../outside-private-package.mjs', '/outside-private-package.mjs']) {
  try {
    await writeFile(fixture, String.fromCharCode(105, 109, 112, 111, 114, 116, 32, 39) + specifier + String.fromCharCode(39, 10))
    const result = spawnSync(process.execPath, [checker], { cwd: packageRoot, encoding: 'utf8' })
    assert.notEqual(result.status, 0, `Boundary checker accepted ${specifier}`)
  } finally {
    await unlink(fixture).catch(() => undefined)
  }
}
process.stdout.write('Import boundary mutation checks passed (bare, traversal, and absolute paths rejected).\n')
