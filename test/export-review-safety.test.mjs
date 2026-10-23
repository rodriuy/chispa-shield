import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const packageRoot = resolve(fileURLToPath(new URL('..', import.meta.url)))
const exporter = join(packageRoot, 'scripts/export-review.mjs')

test('review exporter refuses an existing destination without deleting its contents', async () => {
  const destination = await mkdtemp(join(tmpdir(), 'chispa-shield-review-export-protected-'))
  const sentinel = join(destination, 'keep.txt')
  await writeFile(sentinel, 'preserve-existing-directory')
  try {
    const result = spawnSync(process.execPath, [exporter, `--output=${destination}`], { encoding: 'utf8' })
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /destination already exists/u)
    assert.equal(await readFile(sentinel, 'utf8'), 'preserve-existing-directory')
  } finally {
    await rm(destination, { recursive: true, force: true })
  }
})
