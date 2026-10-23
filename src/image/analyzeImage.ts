import type { AnalysisResult } from '../types.js'

export async function analyzeImage(_input: unknown): Promise<AnalysisResult> {
  return {
    status: 'unsupported',
    supported: false,
    analyzed: false,
    blocked: true,
    transmittable: false,
    detections: [],
    coverage: [],
    error: { code: 'UNSUPPORTED_CONTENT', message: 'Image analysis is not available; protected flows must block this input.' }
  }
}
