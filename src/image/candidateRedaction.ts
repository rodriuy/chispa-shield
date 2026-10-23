export interface CandidateRegion { x: number; y: number; width: number; height: number }
export interface RedactedImageCandidate {
  status: 'candidate' | 'blocked'
  blocked: true
  transmittable: false
  blob?: Blob
  regionsApplied: CandidateRegion[]
  error?: 'INVALID_REGION' | 'CANVAS_UNAVAILABLE' | 'ENCODE_FAILED' | 'VERIFY_FAILED'
}

/** Cubre únicamente las cajas recibidas y crea una copia PNG local; nunca autoriza la transmisión. / Redacts only supplied boxes and creates a local PNG candidate; it never approves transmission. */
export async function createRedactedImageCandidate(source: HTMLCanvasElement, regions: CandidateRegion[], marginRatio = 0.12): Promise<RedactedImageCandidate> {
  if (!source || !Number.isSafeInteger(source.width) || !Number.isSafeInteger(source.height) || source.width <= 0 || source.height <= 0 || source.width * source.height > 12_000_000 || !Number.isFinite(marginRatio) || marginRatio < 0 || marginRatio > 0.5) {
    return blocked('INVALID_REGION')
  }
  const applied: CandidateRegion[] = []
  for (const region of regions) {
    if (![region.x, region.y, region.width, region.height].every(Number.isFinite) || region.width <= 0 || region.height <= 0 || region.x < 0 || region.y < 0 || region.x + region.width > source.width || region.y + region.height > source.height) return blocked('INVALID_REGION')
    const margin = Math.ceil(Math.max(region.width, region.height) * marginRatio)
    const x = Math.max(0, Math.floor(region.x) - margin)
    const y = Math.max(0, Math.floor(region.y) - margin)
    const right = Math.min(source.width, Math.ceil(region.x + region.width) + margin)
    const bottom = Math.min(source.height, Math.ceil(region.y + region.height) + margin)
    applied.push({ x, y, width: right - x, height: bottom - y })
  }
  const output = document.createElement('canvas')
  output.width = source.width
  output.height = source.height
  const context = output.getContext('2d', { alpha: false, willReadFrequently: true })
  if (!context) return blocked('CANVAS_UNAVAILABLE')
  context.drawImage(source, 0, 0)
  context.fillStyle = '#000000'
  for (const region of applied) context.fillRect(region.x, region.y, region.width, region.height)
  const blob = await new Promise<Blob | undefined>((resolve) => output.toBlob((value) => resolve(value ?? undefined), 'image/png'))
  if (!blob) return blocked('ENCODE_FAILED')
  const structuralOk = await verifyPngWithoutMetadata(blob)
  const pixelsOk = applied.every((region) => {
    if (region.width < 1 || region.height < 1) return false
    const pixel = context.getImageData(region.x + Math.floor(region.width / 2), region.y + Math.floor(region.height / 2), 1, 1).data
    return pixel[0] === 0 && pixel[1] === 0 && pixel[2] === 0 && pixel[3] === 255
  })
  if (!structuralOk || !pixelsOk) return blocked('VERIFY_FAILED', applied)
  return { status: 'candidate', blocked: true, transmittable: false, blob, regionsApplied: applied }
}

async function verifyPngWithoutMetadata(blob: Blob): Promise<boolean> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  const signature = [137, 80, 78, 71, 13, 10, 26, 10]
  if (!signature.every((value, index) => bytes[index] === value)) return false
  let offset = 8
  const allowed = new Set(['IHDR', 'IDAT', 'IEND'])
  let sawHeader = false
  let sawData = false
  let sawEnd = false
  while (offset + 12 <= bytes.length) {
    const length = readU32(bytes, offset)
    if (length > bytes.length - offset - 12) return false
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8))
    if (!allowed.has(type)) return false
    if (type === 'IHDR') {
      if (sawHeader || offset !== 8 || length !== 13) return false
      sawHeader = true
    } else if (type === 'IDAT') sawData = true
    else if (type === 'IEND') {
      if (length !== 0 || offset + 12 !== bytes.length) return false
      sawEnd = true
    }
    offset += length + 12
  }
  return sawHeader && sawData && sawEnd && offset === bytes.length
}

function readU32(bytes: Uint8Array, offset: number): number { return (bytes[offset] * 0x1000000) + (bytes[offset + 1] << 16) + (bytes[offset + 2] << 8) + bytes[offset + 3] }
function blocked(error: NonNullable<RedactedImageCandidate['error']>, regionsApplied: CandidateRegion[] = []): RedactedImageCandidate { return { status: 'blocked', blocked: true, transmittable: false, regionsApplied, error } }
