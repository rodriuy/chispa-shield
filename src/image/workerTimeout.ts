export class LocalProcessingTimeoutError extends Error {}

export function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new LocalProcessingTimeoutError()), timeoutMs)
    promise.then((value) => { clearTimeout(timer); resolve(value) }, (error) => { clearTimeout(timer); reject(error) })
  })
}

export function withTimeoutCleanup<T>(promise: Promise<T>, timeoutMs: number, cleanup: (value: T) => Promise<unknown>): Promise<T> {
  let timedOut = false
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      timedOut = true
      reject(new LocalProcessingTimeoutError())
    }, timeoutMs)
    promise.then((value) => {
      clearTimeout(timer)
      if (timedOut) void cleanup(value).catch(() => undefined)
      else resolve(value)
    }, (error) => {
      clearTimeout(timer)
      if (!timedOut) reject(error)
    })
  })
}

export async function createWorkerWithTimeout<TWorker extends { terminate(): Promise<unknown> }>(promise: Promise<TWorker>, timeoutMs: number): Promise<TWorker> {
  return withTimeoutCleanup(promise, timeoutMs, (worker) => worker.terminate())
}
