import assert from 'node:assert/strict'
import test from 'node:test'
import { createWorkerWithTimeout, LocalProcessingTimeoutError } from '../dist/image/workerTimeout.js'

test('terminates a worker that resolves after initialization timeout', async () => {
  let resolveWorker
  let terminateCount = 0
  const workerPromise = new Promise((resolve) => { resolveWorker = resolve })
  await assert.rejects(createWorkerWithTimeout(workerPromise, 5), LocalProcessingTimeoutError)
  resolveWorker({ terminate: async () => { terminateCount += 1 } })
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(terminateCount, 1)
})

test('keeps a worker that initializes before the timeout', async () => {
  let terminateCount = 0
  const worker = { terminate: async () => { terminateCount += 1 } }
  assert.equal(await createWorkerWithTimeout(Promise.resolve(worker), 100), worker)
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(terminateCount, 0)
})
