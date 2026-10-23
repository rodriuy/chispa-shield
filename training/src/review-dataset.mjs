import { constants } from 'node:fs'
import { lstat, open, realpath, stat } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const defaultGeneratedDirectory = fileURLToPath(new URL('../generated/', import.meta.url))
const reviewableSplits = ['train.jsonl', 'validation.jsonl']
const sealedSplits = ['test.jsonl', 'challenge.jsonl']

function identity(info) {
  return `${info.dev}:${info.ino}`
}

async function splitSnapshot(generatedDirectory) {
  const result = new Map()
  for (const filename of [...reviewableSplits, ...sealedSplits]) {
    const path = join(generatedDirectory, filename)
    const linkInfo = await lstat(path)
    if (!linkInfo.isFile() || linkInfo.isSymbolicLink()) throw new Error('Training split files must be regular files, not symbolic links.')
    const canonicalPath = await realpath(path)
    if (canonicalPath !== path) throw new Error('Training split path is not canonical.')
    const fileInfo = await stat(path)
    if (identity(linkInfo) !== identity(fileInfo)) throw new Error('Training split identity changed during validation.')
    result.set(filename, { path, dev: fileInfo.dev, ino: fileInfo.ino })
  }
  const allowedIdentities = new Set(reviewableSplits.map((name) => identity(result.get(name))))
  for (const filename of sealedSplits) {
    if (allowedIdentities.has(identity(result.get(filename)))) {
      throw new Error('A reviewable training split shares an inode with sealed test/challenge data.')
    }
  }
  return result
}

export async function readReviewDataset(datasetPath, generatedDirectory = defaultGeneratedDirectory) {
  const canonicalRoot = await realpath(generatedDirectory)
  const allowed = await splitSnapshot(canonicalRoot)
  const canonicalInput = await realpath(resolve(datasetPath))
  const selected = [...reviewableSplits].map((name) => allowed.get(name)).find((entry) => entry.path === canonicalInput)
  if (!selected) throw new Error('Manual review accepts only canonical train.jsonl or validation.jsonl files; final test and challenge remain sealed.')

  const handle = await open(selected.path, constants.O_RDONLY | constants.O_NOFOLLOW)
  try {
    const openedInfo = await handle.stat()
    if (!openedInfo.isFile() || identity(openedInfo) !== identity(selected)) {
      throw new Error('Review dataset changed between validation and open; no content was read.')
    }
    const current = await splitSnapshot(canonicalRoot)
    for (const name of [...reviewableSplits, ...sealedSplits]) {
      if (identity(current.get(name)) !== identity(allowed.get(name))) {
        throw new Error('Training split identity changed before reading; no content was read.')
      }
    }
    return { path: selected.path, text: await handle.readFile('utf8') }
  } finally {
    await handle.close()
  }
}
