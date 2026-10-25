import { analyzeText } from '../index.js'
import { createPolicy } from '../policy.js'
import { evaluateRisk } from '../risk/evaluateRisk.js'
import type { AnalysisOptions, AnalysisResult, Detection } from '../types.js'
import type { ContextModelCandidate, LocalContextModelOptions } from './modelTypes.js'

const categorySet = new Set(['person_name', 'student_record', 'health', 'family_relation', 'indirect_identifier', 'address'])
let requestId = 0

/** Analiza con el motor base y un módulo contextual local. Siempre requiere que el módulo cargue correctamente. */
export async function analyzeTextWithLocalModel(
  text: string,
  model: LocalContextModelOptions,
  options: AnalysisOptions = {}
): Promise<AnalysisResult> {
  if (typeof text !== 'string') return failure('INVALID_INPUT', false)
  if (options === null || typeof options !== 'object' || Array.isArray(options)) return failure('INVALID_INPUT', true)
  if (!model || typeof model !== 'object' || Array.isArray(model)) return failure('INVALID_INPUT', true)
  if (!(typeof model.modelUrl === 'string' || model.modelUrl instanceof URL) ||
      (typeof model.modelUrl === 'string' && model.modelUrl.trim() === '')) return failure('INVALID_INPUT', true)
  if (!Number.isInteger(model.timeoutMs ?? 5_000) || (model.timeoutMs ?? 5_000) <= 0) return failure('INVALID_INPUT', true)

  const basePolicy = options.policy ? { ...options.policy, contextualRequired: [] } : createPolicy({ contextualRequired: [] })
  const base = await analyzeText(text, { ...options, policy: basePolicy, contextual: true })
  if (base.status === 'failed' || base.status === 'unsupported') return base

  const workerContext = createWorkerContext(model.modelUrl)
  if (!workerContext) return failure('CONTEXTUAL_UNAVAILABLE', true)

  const timeoutMs = model.timeoutMs ?? 5_000
  const id = ++requestId
  let worker: Worker | undefined
  try {
    worker = new Worker(new URL('./context.worker.js', import.meta.url), { type: 'module' })
    const candidates = await runWorker(worker, { id, modelUrl: workerContext.href, text }, timeoutMs)
    const modelDetections = mapCandidates(candidates, text)
    if (!modelDetections) return failure('ANALYSIS_FAILED', true)
    const detections = [...base.detections, ...modelDetections]
    const risk = evaluateRisk(detections, options.context, options.policy ?? createPolicy())
    const contextualCoverage = [...new Set(modelDetections.map((detection) => detection.category))]
      .map((category) => ({ category, mode: 'heuristic' as const, validated: false }))
    return {
      ...base,
      status: risk.action === 'block' ? 'blocked' : 'analyzed',
      blocked: risk.action === 'block',
      detections,
      risk,
      coverage: [...base.coverage, ...contextualCoverage]
    }
  } catch {
    return failure('CONTEXTUAL_UNAVAILABLE', true)
  } finally {
    worker?.terminate()
  }
}

function createWorkerContext(modelUrl: string | URL): URL | undefined {
  try {
    const location = globalThis.location
    if (!location || !['http:', 'https:'].includes(location.protocol)) return undefined
    const url = new URL(modelUrl, location.href)
    if (url.origin !== location.origin || url.username || url.password || url.hash) return undefined
    return url
  } catch {
    return undefined
  }
}

function runWorker(worker: Worker, message: { id: number; modelUrl: string; text: string }, timeoutMs: number): Promise<ContextModelCandidate[]> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Context model unavailable')), timeoutMs)
    worker.onmessage = (event: MessageEvent<{ id?: number; candidates?: ContextModelCandidate[]; error?: string }>) => {
      if (event.data?.id !== message.id) return
      clearTimeout(timer)
      if (event.data.error || !Array.isArray(event.data.candidates)) reject(new Error('Context model unavailable'))
      else resolve(event.data.candidates)
    }
    worker.onerror = () => {
      clearTimeout(timer)
      reject(new Error('Context model unavailable'))
    }
    worker.postMessage(message)
  })
}

function mapCandidates(candidates: ContextModelCandidate[], text: string): Detection[] | undefined {
  const result: Detection[] = []
  for (const candidate of candidates) {
    if (!candidate || !categorySet.has(candidate.category) || !Number.isInteger(candidate.start) ||
        !Number.isInteger(candidate.end) || candidate.start < 0 || candidate.end <= candidate.start ||
        candidate.end > text.length || !Number.isFinite(candidate.confidence)) return undefined
    result.push({
      category: candidate.category,
      start: candidate.start,
      end: candidate.end,
      confidence: Math.max(0, Math.min(1, candidate.confidence)),
      severity: ['health', 'student_record', 'indirect_identifier'].includes(candidate.category) ? 'critical' : 'high',
      source: 'heuristic',
      subject: 'unknown',
      privacyContext: 'ambiguous',
      reasons: ['Local contextual model signal']
    })
  }
  return result
}

function failure(code: NonNullable<AnalysisResult['error']>['code'], supported: boolean): AnalysisResult {
  return {
    status: 'failed', supported, analyzed: false, blocked: true, transmittable: false, detections: [], coverage: [],
    error: { code, message: code === 'INVALID_INPUT' ? 'Invalid contextual analysis options.' : 'Required contextual analysis is unavailable.' }
  }
}
