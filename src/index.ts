import type { AnalysisOptions, AnalysisResult, Detection, RiskAssessment } from './types.js'
import { detectIdentifiers } from './detectors/identifiers.js'
import { detectContextual } from './detectors/contextual.js'
import { createPolicy } from './policy.js'
import { evaluateRisk } from './risk/evaluateRisk.js'
import { analyzeImage } from './image/analyzeImage.js'
import { analyzeFile } from './files/analyzeFile.js'

export type { AnalysisContext, AnalysisOptions, AnalysisResult, Category, Detection, DetectorCoverage, PrivacyContext, RecommendedAction, RiskAssessment, SanitizationMode, SanitizationResult, Severity, ShieldPolicy, Subject } from './types.js'
export { normalizeText } from './normalize.js'
export type { NormalizedText } from './normalize.js'
export { createPolicy } from './policy.js'
export { evaluateRisk } from './risk/evaluateRisk.js'
export { createMemoryPseudonymMap, sanitize } from './sanitize.js'
export type { MemoryPseudonymMap, SanitizeOptions } from './sanitize.js'

export const SHIELD_VERSION = '0.1.0'
export const MAX_TEXT_LENGTH = 20_000
const patternedCategories: Detection['category'][] = ['uruguay_id', 'phone', 'email', 'birth_date', 'configured_id', 'address']

export async function analyzeText(text: string, options: AnalysisOptions = {}): Promise<AnalysisResult> {
  if (typeof text !== 'string') return failed('INVALID_INPUT', 'Input must be text.', false)
  if (options === null || typeof options !== 'object' || Array.isArray(options)) return failed('INVALID_INPUT', 'Invalid analysis options.', true)
  if (text.length > MAX_TEXT_LENGTH) return failed('INVALID_INPUT', `Text exceeds the ${MAX_TEXT_LENGTH} character limit.`, true)
  if (options.timeoutMs !== undefined && (!Number.isFinite(options.timeoutMs) || options.timeoutMs <= 0)) {
    return failed('INVALID_INPUT', 'timeoutMs must be positive.', true)
  }

  const policy = options.policy ?? createPolicy()
  if (!policy || typeof policy !== 'object' || !policy.rules || typeof policy.rules !== 'object' ||
      (policy.contextualRequired !== undefined && !Array.isArray(policy.contextualRequired))) {
    return failed('INVALID_INPUT', 'Invalid analysis policy.', true)
  }
  // La lista obligatoria no se puede reducir pasando una política construida a mano.
  const requiredCategories = [...new Set([...(createPolicy().contextualRequired ?? []), ...(policy.contextualRequired ?? [])])]
  if (options.contextual === false && requiredCategories.length > 0) {
    return {
      ...failed('CONTEXTUAL_UNAVAILABLE', 'Required contextual analysis is unavailable.', true),
      coverage: requiredCategories.map((category) => ({ category, mode: 'unsupported-without-context' as const, validated: false }))
    }
  }

  const startedAt = globalThis.performance?.now() ?? Date.now()
  let detections: Detection[]
  try {
    detections = [
      ...detectIdentifiers(text, options.identifiers),
      ...(options.contextual === false ? [] : detectContextual(text, options.context?.purpose))
    ]
  } catch {
    return failed('ANALYSIS_FAILED', 'Analysis failed.', true)
  }
  const elapsedMs = (globalThis.performance?.now() ?? Date.now()) - startedAt
  if (options.timeoutMs !== undefined && elapsedMs > options.timeoutMs) return failed('TIMEOUT', 'Analysis exceeded its time budget.', true)

  const risk: RiskAssessment = evaluateRisk(detections, options.context, policy)
  const coverage = [
    ...patternedCategories.map((category) => ({ category, mode: 'pattern-only' as const, validated: false })),
    ...requiredCategories.map((category) => ({ category, mode: 'heuristic' as const, validated: false }))
  ]
  return { status: risk.action === 'block' ? 'blocked' : 'analyzed', supported: true, analyzed: true, blocked: risk.action === 'block', transmittable: false, detections, risk, coverage }
}

export { analyzeImage, analyzeFile }
export { analyzeImageTextLocally } from './image/ocrLocal.js'
export type { ImageTextRegion, LocalOcrOptions, LocalOcrResult, OcrBox } from './image/ocrLocal.js'
export { createLocalImageCandidate } from './image/imageCandidatePipeline.js'
export type { ImageCandidateDetection, ImageCandidateOptions, ImageCandidatePipelineResult } from './image/imageCandidatePipeline.js'
export { analyzeTextWithLocalModel } from './context/analyzeTextWithLocalModel.js'
export type { ContextModelCandidate, ContextModelCategory, LocalContextModel, LocalContextModelOptions } from './context/modelTypes.js'
export type { FileAnalysisOptions, FileAnalysisResult, FileDetectionLocation, FileFormat } from './files/contracts.js'

function failed(code: NonNullable<AnalysisResult['error']>['code'], message: string, supported: boolean): AnalysisResult {
  return { status: 'failed', supported, analyzed: false, blocked: true, transmittable: false, detections: [], coverage: [], error: { code, message } }
}
