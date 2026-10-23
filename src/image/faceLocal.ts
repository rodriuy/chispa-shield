import { LocalProcessingTimeoutError, withTimeout, withTimeoutCleanup } from './workerTimeout.js'

export interface FaceBox { x: number; y: number; width: number; height: number }
export interface FaceDetection { box: FaceBox; confidence: number }
export interface FaceDetectionOptions {
  modelUrl: string
  wasmRoot: string
  timeoutMs?: number
  maximumFaces?: number
}
export interface FaceDetectionResult {
  status: 'analyzed' | 'blocked' | 'failed'
  analyzed: boolean
  imageBlocked: true
  transmittable: false
  inputWidth?: number
  inputHeight?: number
  faces: FaceDetection[]
  error?: { code: 'INVALID_ASSETS' | 'INVALID_IMAGE' | 'MODEL_FAILED' | 'MODEL_INTEGRITY' | 'LOW_CONFIDENCE' | 'TIMEOUT'; message: string }
}

const DEFAULT_TIMEOUT_MS = 15_000
const MODEL_MIN_CONFIDENCE = 0.6
const YUNET_2023MAR_BYTES = 232_589
const YUNET_2023MAR_SHA256 = '8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4'
const STRIDES = [8, 16, 32] as const
const EXPECTED_OUTPUTS = STRIDES.flatMap((stride) => [`cls_${stride}`, `obj_${stride}`, `bbox_${stride}`, `kps_${stride}`])
type OrtTensor = { data: Float32Array | number[]; dims: number[] }
type OrtSession = { inputNames: string[]; outputNames: string[]; inputMetadata: Array<{ name: string; shape: number[] }>; run(feeds: Record<string, unknown>): Promise<Record<string, OrtTensor>>; release(): Promise<void> }
type OrtApi = {
  env: { wasm: { numThreads: number; proxy: boolean; wasmPaths: string | { wasm: string; mjs: string } } }
  InferenceSession: { create(model: Uint8Array, options: Record<string, unknown>): Promise<OrtSession> }
  Tensor: new(type: 'float32', data: Float32Array, dims: number[]) => unknown
}

/** Desarrollo: ejecuta YuNet local y devuelve exclusivamente cajas; nunca aprueba una imagen. */
export async function detectFacesLocally(canvas: HTMLCanvasElement, options: FaceDetectionOptions): Promise<FaceDetectionResult> {
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const maximumFaces = options?.maximumFaces ?? 100
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0 || !Number.isSafeInteger(maximumFaces) || maximumFaces <= 0 || maximumFaces > 100) {
    return fail('failed', 'INVALID_IMAGE', 'Face detector limits are invalid.')
  }
  if (!canvas || canvas.width <= 0 || canvas.height <= 0 || canvas.width * canvas.height > 12_000_000) {
    return fail('blocked', 'INVALID_IMAGE', 'Image dimensions are unsupported.', canvas?.width, canvas?.height)
  }
  if (!isSameOrigin(options?.modelUrl) || !isSameOrigin(options?.wasmRoot)) return fail('blocked', 'INVALID_ASSETS', 'Model and runtime must be served from the same origin.', canvas.width, canvas.height)

  let session: OrtSession | undefined
  try {
    const modelBytes = await loadPinnedModel(options.modelUrl, timeoutMs)
    const ort = await import('onnxruntime-web/wasm') as unknown as OrtApi
    const wasmRoot = options.wasmRoot.replace(/\/$/u, '')
    ort.env.wasm.numThreads = 1
    ort.env.wasm.proxy = false
    ort.env.wasm.wasmPaths = {
      wasm: `${wasmRoot}/ort-wasm-simd-threaded.wasm`,
      mjs: `${wasmRoot}/ort-wasm-simd-threaded.mjs`
    }
    session = await withTimeoutCleanup(ort.InferenceSession.create(modelBytes, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }), timeoutMs, (lateSession) => lateSession.release())
    const inputName = session.inputNames[0]
    if (!inputName || session.inputNames.length !== 1 || session.outputNames.length !== 12 || !EXPECTED_OUTPUTS.every((name) => session?.outputNames.includes(name))) throw new Error('MODEL_CONTRACT')

    const inputTensor = await readModelInput(canvas, session, inputName, ort.Tensor)
    const outputs = await withTimeout(session.run({ [inputName]: inputTensor.tensor }), timeoutMs)
    const faces = decodeOutputs(outputs, inputTensor.width, inputTensor.height, inputTensor.scale, inputTensor.offsetX, inputTensor.offsetY, canvas.width, canvas.height, maximumFaces)
    return { status: 'analyzed', analyzed: true, imageBlocked: true, transmittable: false, inputWidth: canvas.width, inputHeight: canvas.height, faces }
  } catch (error) {
    const timeout = error instanceof LocalProcessingTimeoutError
    const integrity = error instanceof ModelIntegrityError
    return fail('failed', timeout ? 'TIMEOUT' : integrity ? 'MODEL_INTEGRITY' : 'MODEL_FAILED', timeout ? 'Local face analysis exceeded its time budget.' : integrity ? 'The local face model could not be verified.' : 'Local face analysis failed.', canvas.width, canvas.height)
  } finally {
    await session?.release().catch(() => undefined)
  }
}

async function loadPinnedModel(modelUrl: string, timeoutMs: number): Promise<Uint8Array> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(modelUrl, { credentials: 'omit', cache: 'no-store', redirect: 'error', signal: controller.signal })
    if (!response.ok || new URL(response.url).origin !== globalThis.location.origin || response.headers.get('content-length') !== String(YUNET_2023MAR_BYTES) || !response.body || !globalThis.crypto?.subtle) throw new ModelIntegrityError()
    const reader = response.body.getReader()
    const chunks: Uint8Array[] = []
    let total = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > YUNET_2023MAR_BYTES) { await reader.cancel(); throw new ModelIntegrityError() }
      chunks.push(value)
    }
    if (controller.signal.aborted) throw new LocalProcessingTimeoutError()
    if (total !== YUNET_2023MAR_BYTES) throw new ModelIntegrityError()
    const bytes = new Uint8Array(total)
    let offset = 0
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength }
    const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes)
    const actual = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
    if (actual !== YUNET_2023MAR_SHA256) throw new ModelIntegrityError()
    return bytes
  } catch (error) {
    if (controller.signal.aborted) throw new LocalProcessingTimeoutError()
    throw error
  } finally {
    clearTimeout(timer)
  }
}
class ModelIntegrityError extends Error {}

async function readModelInput(canvas: HTMLCanvasElement, session: OrtSession, inputName: string, Tensor: OrtApi['Tensor']): Promise<{ tensor: unknown; width: number; height: number; scale: number; offsetX: number; offsetY: number }> {
  const dims = session.inputMetadata.find((metadata) => metadata.name === inputName)?.shape
  if (!dims || dims.length !== 4 || dims[0] !== 1 || dims[1] !== 3 || !Number.isInteger(dims[2]) || !Number.isInteger(dims[3])) throw new Error('MODEL_CONTRACT')
  const height = dims[2]
  const width = dims[3]
  if (width <= 0 || height <= 0 || width > 1024 || height > 1024) throw new Error('MODEL_CONTRACT')
  const scale = Math.min(width / canvas.width, height / canvas.height)
  const resizedWidth = Math.max(1, Math.round(canvas.width * scale))
  const resizedHeight = Math.max(1, Math.round(canvas.height * scale))
  const offsetX = Math.floor((width - resizedWidth) / 2)
  const offsetY = Math.floor((height - resizedHeight) / 2)
  const resized = document.createElement('canvas')
  resized.width = width
  resized.height = height
  const context = resized.getContext('2d', { alpha: false, willReadFrequently: true })
  if (!context) throw new Error('CANVAS_UNAVAILABLE')
  context.fillStyle = '#000'
  context.fillRect(0, 0, width, height)
  context.drawImage(canvas, offsetX, offsetY, resizedWidth, resizedHeight)
  const { data } = context.getImageData(0, 0, width, height)
  const planar = new Float32Array(width * height * 3)
  const plane = width * height
  for (let index = 0; index < plane; index += 1) {
    const rgba = index * 4
    planar[index] = data[rgba + 2]
    planar[plane + index] = data[rgba + 1]
    planar[plane * 2 + index] = data[rgba]
  }
  return { tensor: new Tensor('float32', planar, [1, 3, height, width]), width, height, scale, offsetX, offsetY }
}

function decodeOutputs(outputs: Record<string, OrtTensor>, width: number, height: number, scale: number, offsetX: number, offsetY: number, imageWidth: number, imageHeight: number, maximumFaces: number): FaceDetection[] {
  const candidates: FaceDetection[] = []
  for (const stride of STRIDES) {
    const columns = Math.ceil(width / stride)
    const rows = Math.ceil(height / stride)
    const count = columns * rows
    const cls = outputs[`cls_${stride}`]?.data
    const obj = outputs[`obj_${stride}`]?.data
    const bbox = outputs[`bbox_${stride}`]?.data
    if (!cls || !obj || !bbox || cls.length !== count || obj.length !== count || bbox.length !== count * 4) throw new Error('MODEL_CONTRACT')
    for (let index = 0; index < count; index += 1) {
      const clsScore = cls[index]
      const objScore = obj[index]
      if (!Number.isFinite(clsScore) || !Number.isFinite(objScore)) throw new Error('MODEL_OUTPUT')
      const confidence = Math.sqrt(clamp(clsScore, 0, 1) * clamp(objScore, 0, 1))
      if (confidence < MODEL_MIN_CONFIDENCE) continue
      const row = Math.floor(index / columns)
      const column = index % columns
      const bx = bbox[index * 4]
      const by = bbox[index * 4 + 1]
      const bw = bbox[index * 4 + 2]
      const bh = bbox[index * 4 + 3]
      if (![bx, by, bw, bh].every(Number.isFinite) || Math.abs(bw) > 10 || Math.abs(bh) > 10) throw new Error('MODEL_OUTPUT')
      const centerX = (column + bx) * stride
      const centerY = (row + by) * stride
      const boxWidth = Math.exp(bw) * stride
      const boxHeight = Math.exp(bh) * stride
      const x = clamp((centerX - boxWidth / 2 - offsetX) / scale, 0, imageWidth)
      const y = clamp((centerY - boxHeight / 2 - offsetY) / scale, 0, imageHeight)
      const right = clamp((centerX + boxWidth / 2 - offsetX) / scale, 0, imageWidth)
      const bottom = clamp((centerY + boxHeight / 2 - offsetY) / scale, 0, imageHeight)
      if (right > x && bottom > y) candidates.push({ box: { x, y, width: right - x, height: bottom - y }, confidence })
    }
  }
  return suppressOverlaps(candidates, 0.3, maximumFaces)
}

function suppressOverlaps(faces: FaceDetection[], threshold: number, maximumFaces: number): FaceDetection[] {
  const selected: FaceDetection[] = []
  for (const candidate of faces.sort((left, right) => right.confidence - left.confidence)) {
    if (selected.some((face) => intersectionOverUnion(face.box, candidate.box) > threshold)) continue
    selected.push(candidate)
    if (selected.length >= maximumFaces) break
  }
  return selected
}
function intersectionOverUnion(left: FaceBox, right: FaceBox): number {
  const width = Math.max(0, Math.min(left.x + left.width, right.x + right.width) - Math.max(left.x, right.x))
  const height = Math.max(0, Math.min(left.y + left.height, right.y + right.height) - Math.max(left.y, right.y))
  const intersection = width * height
  return intersection / (left.width * left.height + right.width * right.height - intersection)
}
function isSameOrigin(value: string): boolean {
  try {
    if (!globalThis.location || !value.startsWith('/')) return false
    const url = new URL(value, globalThis.location.href)
    return url.origin === globalThis.location.origin && ['http:', 'https:'].includes(url.protocol)
  } catch { return false }
}
function clamp(value: number, low: number, high: number): number { return Math.max(low, Math.min(high, value)) }
function fail(status: FaceDetectionResult['status'], code: NonNullable<FaceDetectionResult['error']>['code'], message: string, inputWidth?: number, inputHeight?: number): FaceDetectionResult {
  return { status, analyzed: false, imageBlocked: true, transmittable: false, inputWidth, inputHeight, faces: [], error: { code, message } }
}
