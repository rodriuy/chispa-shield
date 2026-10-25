import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { access, copyFile, mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { assertPngHasNoMetadata, assertReviewExportDestination, assertSafeExportText, assertSupportedScreenshotPath } from './export-safety.mjs'

const packageRoot = resolve(fileURLToPath(new URL('..', import.meta.url)))
const monorepoRoot = resolve(packageRoot, '../..')
const outputArgument = process.argv.find((argument) => argument.startsWith('--output='))?.slice('--output='.length)
const temporaryRoot = await realpath(tmpdir())
const outputRoot = outputArgument ? resolve(outputArgument) : join(temporaryRoot, `chispa-shield-review-export-${randomUUID()}`)
const gitleaksBinary = process.env.GITLEAKS_BIN ?? 'gitleaks'
const excludedDirectories = new Set(['node_modules', 'dist', '.git', 'coverage', 'public/assets', 'lab/public/assets'])
const excludedSubtrees = new Set(['test/fixtures/image-phase6'])
const excludedFiles = new Set([
  'test/image-pipeline.browser.mjs', 'test/image-pipeline.browser.html',
  'test/yunet-runtime-comparison.browser.mjs', 'test/yunet-runtime-comparison.browser.html',
  'test/prepare-yunet-comparison.py'
])
const includedRoots = [
  'src', 'test', 'docs', 'examples', 'benchmarks', 'lab', 'licenses', 'training/src', 'training/test', '.github/workflows', 'branding'
]
const includedRootFiles = new Set([
  '.gitignore', 'package.json', 'package-lock.json', 'tsconfig.json', 'README.md', 'README.en.md',
  'LICENSES.md', 'LIMITATIONS.md', 'THREAT_MODEL.md', 'CONTRIBUTING.md', 'SECURITY.md', 'CHANGELOG.md', 'CREDITS.md', 'CREDITS.en.md', 'TRADEMARKS.md', 'COMO_LO_HICIMOS.md', 'HOW_WE_BUILT_IT.md',
  'LICENSE', 'NOTICE'
])
const includedScripts = new Set([
  'check-import-boundary.mjs', 'stage-document-assets.mjs', 'stage-image-assets.mjs',
  'verify-clean-install.mjs', 'export-review.mjs', 'export-safety.mjs', 'check-license-inventory.mjs', 'update-license-manifest.mjs', 'review-export-files.json'
])
const includedTrainingFiles = new Set([
  'training/LABELS.md', 'training/README.md', 'training/RESULTS.md',
  'training/context-sprint/README.md',
  'training/context-sprint/RESULTS.md',
  'training/context-sprint/generated/manifest.json',
  'training/context-sprint/generated/sealed-final.sha256',
  'training/context-sprint/generated/train.jsonl',
  'training/context-sprint/generated/development.jsonl',
  'training/context-sprint/generated/validation.jsonl',
  'training/context-sprint/results/baseline-comparison.json',
  'training/context-sprint/results/sealed-final-result.json',
  'training/context-sprint/results/validation-comparison.json',
])
const forbiddenPath = /(?:^|\/)(?:\.env(?:\..*)?|service[-_]?account[^/]*|credentials?[^/]*|secrets?[^/]*|privacy-audit\.md|shield-progress\.md|test\.jsonl|challenge\.jsonl)(?:$|\/)/iu
const forbiddenExtension = /\.(?:onnx|pt|pth|ckpt|pem|key|p12|pfx)$/iu

function fail(message) {
  throw new Error(message)
}

function included(relativePath) {
  const normalized = relativePath.split(sep).join('/')
  if (includedRootFiles.has(normalized) || includedTrainingFiles.has(normalized)) return true
  if (normalized.startsWith('scripts/')) return includedScripts.has(normalized.slice('scripts/'.length))
  if (includedRoots.some((root) => normalized === root || normalized.startsWith(`${root}/`))) return true
  return normalized.startsWith('screenshots/')
}

async function collect(directory, prefix = '') {
  const result = []
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const relativePath = prefix ? `${prefix}/${entry.name}` : entry.name
    if (entry.isFile()) assertSupportedScreenshotPath(relativePath)
    if (excludedSubtrees.has(relativePath) || excludedFiles.has(relativePath)) continue
    if (excludedDirectories.has(relativePath) || excludedDirectories.has(entry.name)) continue
    if (entry.isDirectory()) result.push(...await collect(join(directory, entry.name), relativePath))
    else if (entry.isFile() && included(relativePath) && !forbiddenPath.test(relativePath) && !forbiddenExtension.test(relativePath)) result.push(relativePath)
  }
  return result.sort()
}

function run(command, args, options = {}) {
  return execFileSync(command, args, { stdio: 'pipe', ...options })
}

let outputCreated = false
try {
  assertReviewExportDestination(outputRoot, temporaryRoot)
  let outputExists = true
  try { await access(outputRoot) }
  catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error
    outputExists = false
  }
  assert.equal(outputExists, false, 'Review export destination already exists; choose a new temporary child. Existing paths are never deleted.')
  await mkdir(outputRoot, { mode: 0o700 })
  outputCreated = true
  const paths = await collect(packageRoot)
  const inventoryPath = join(packageRoot, 'scripts/review-export-files.json')
  const inventory = JSON.parse(await readFile(inventoryPath, 'utf8'))
  assert.ok(Array.isArray(inventory) && inventory.every((path) => typeof path === 'string'), 'Review export file inventory is malformed.')
  assert.deepEqual(paths, inventory, 'Export candidate differs from the reviewed file inventory; review the exact paths before regenerating the inventory.')
  assert.ok(paths.includes('package.json') && paths.includes('package-lock.json') && paths.includes('src/index.ts'))
  assert.equal(paths.some((file) => forbiddenPath.test(file) || forbiddenExtension.test(file)), false)

  for (const path of paths) {
    const source = join(packageRoot, path)
    const target = join(outputRoot, path)
    await mkdir(dirname(target), { recursive: true })
    await copyFile(source, target)
  }

  const files = await collect(outputRoot)
  assert.deepEqual(files, paths, 'Export content changed while copying.')
  const rootFiles = await readdir(outputRoot)
  assert.equal(rootFiles.includes('LICENSE'), false, 'Do not invent or synthesize a project license.')

  for (const path of paths) {
    const bytes = await readFile(join(outputRoot, path))
    if (extname(path).toLocaleLowerCase('en') === '.png') assertPngHasNoMetadata(bytes, path)
    if (!['.md', '.json', '.mjs', '.ts', '.html', '.css', '.svg', '.js'].includes(extname(path))) continue
    const content = bytes.toString('utf8')
    if (path === 'scripts/export-review.mjs' || path === 'scripts/export-safety.mjs') continue
    assertSafeExportText(path, content, { scanUrls: path !== 'test/export-scan.test.mjs' })
  }

  const formatDigest = (digest) => digest.match(/.{1,8}/gu).join(':')
  const fileSha256 = Object.fromEntries(await Promise.all(paths.map(async (path) => {
    const bytes = await readFile(join(outputRoot, path))
    return [path, formatDigest(createHash('sha256').update(bytes).digest('hex'))]
  })))
  const treeSha256 = formatDigest(createHash('sha256').update(paths.map((path) => `${path}\0${fileSha256[path].replaceAll(':', '')}\n`).join('')).digest('hex'))
  const manifest = {
    exportType: 'private-review-snapshot',
    publicReleaseReady: false,
    reason: 'This export is a private review snapshot, not a public distribution. Source licensing is Apache-2.0; repository visibility, branding permissions and production privacy validation must be checked separately before public release.',
    digestFormat: 'SHA-256 lowercase hex, displayed in 8-character groups separated by colons; remove colons to verify.',
    includedFiles: paths,
    fileSha256,
    treeSha256,
    exclusions: ['private Chispa audit/progress documents', 'text test/challenge splits', 'visual training materials and experimental YuNet test harnesses', 'model weights', 'node_modules', 'generated build output']
  }
  await writeFile(join(outputRoot, 'REVIEW_ONLY.json'), `${JSON.stringify(manifest, null, 2)}\n`)

  run('git', ['init', '-b', 'main'], { cwd: outputRoot })
  run('git', ['add', '.'], { cwd: outputRoot })
  run('git', ['-c', 'commit.gpgsign=false', '-c', 'user.name=Chispa Shield Review Snapshot', '-c', 'user.email=review-snapshot@invalid', 'commit', '-m', 'Create private review snapshot'], { cwd: outputRoot })

  const help = run(gitleaksBinary, ['--help'], { encoding: 'utf8' }).toString()
  const secretReportDirectory = await mkdtemp(join(temporaryRoot, 'chispa-shield-secret-report-'))
  const secretReport = join(secretReportDirectory, 'report.json')
  try {
    const command = help.includes('dir')
      ? ['dir', outputRoot, '--report-format', 'json', '--report-path', secretReport, '--redact=100']
      : ['detect', '--no-git', '--source', outputRoot, '--report-format', 'json', '--report-path', secretReport, '--redact=100']
    run(gitleaksBinary, command)
    const report = JSON.parse(await readFile(secretReport, 'utf8'))
    if (report.length !== 0) fail(`Gitleaks found ${report.length} potential secret(s); review privately before export.`)
  } finally {
    await rm(secretReportDirectory, { recursive: true, force: true })
  }

  process.stdout.write(`${JSON.stringify({ output: outputRoot, files: paths.length, initializedHistory: true, secrets: 'none detected', license: 'pending; export explicitly marked review-only', publicReleaseReady: false }, null, 2)}\n`)
} catch (error) {
  if (outputCreated) await rm(outputRoot, { recursive: true, force: true }).catch(() => {})
  process.stderr.write(`${error instanceof Error ? error.message : 'REVIEW_EXPORT_FAILED'}\n`)
  process.exitCode = 1
}
