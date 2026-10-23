import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const packageRoot = resolve(fileURLToPath(new URL('..', import.meta.url)))
const temporaryRoot = await mkdtemp(join(tmpdir(), 'chispa-shield-clean-install-'))
const packDirectory = join(temporaryRoot, 'pack')
const consumerDirectory = join(temporaryRoot, 'consumer')
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'

try {
  await mkdir(packDirectory, { recursive: true })
  const packOutput = execFileSync(npm, ['pack', '--ignore-scripts', '--json', '--pack-destination', packDirectory], {
    cwd: packageRoot,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  })
  const pack = JSON.parse(packOutput)[0]
  const archivePath = join(packDirectory, pack.filename)
  const packedFiles = pack.files.map((file) => file.path)

  for (const forbidden of ['node_modules/', 'lab/', 'training/', 'test/']) {
    assert.equal(packedFiles.some((path) => path.startsWith(forbidden)), false, `Unexpected packaged path: ${forbidden}`)
  }
  assert.ok(packedFiles.includes('dist/index.js'))
  assert.ok(packedFiles.includes('dist/index.d.ts'))
  assert.ok(packedFiles.includes('examples/analyze-text.mjs'))

  await mkdir(consumerDirectory, { recursive: true })
  execFileSync(npm, ['install', '--offline', '--ignore-scripts', '--no-audit', '--no-fund', '--prefix', consumerDirectory, archivePath], {
    cwd: temporaryRoot,
    stdio: 'pipe'
  })

  const smokePath = join(consumerDirectory, 'smoke.mjs')
  await writeFile(smokePath, `import assert from 'node:assert/strict'\nimport { analyzeText } from '@chispa/shield'\nconst result = await analyzeText('La estudiante ficticia Ana Pérez prepara una actividad.')\nassert.equal(result.transmittable, false)\nassert.equal(result.analyzed, true)\nprocess.stdout.write('clean consumer import passed; transmittable=false\\n')\n`)
  const smoke = execFileSync(process.execPath, [smokePath], { cwd: consumerDirectory, encoding: 'utf8', stdio: 'pipe' })

  const example = execFileSync(process.execPath, [join(consumerDirectory, 'node_modules/@chispa/shield/examples/analyze-text.mjs')], {
    cwd: consumerDirectory,
    encoding: 'utf8',
    stdio: 'pipe'
  })
  assert.match(example, /"status":"sanitized"/u)

  const packageJson = JSON.parse(await readFile(join(packageRoot, 'package.json'), 'utf8'))
  process.stdout.write(`${JSON.stringify({
    package: packageJson.name,
    version: packageJson.version,
    archiveBytes: pack.size,
    unpackedBytes: pack.unpackedSize,
    files: packedFiles.length,
    cleanInstall: 'passed (offline, empty consumer directory)',
    smoke: smoke.trim(),
    example: 'passed with synthetic input',
    privateFlag: packageJson.private,
    license: packageJson.license
  }, null, 2)}\n`)
} finally {
  await rm(temporaryRoot, { recursive: true, force: true })
}
