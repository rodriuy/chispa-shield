import type { ContextModelCandidate, LocalContextModel } from './modelTypes.js'

interface AnalyzeMessage {
  id: number
  modelUrl: string
  text: string
}

const candidateCategories = new Set(['person_name', 'student_record', 'health', 'family_relation', 'indirect_identifier', 'address'])

self.addEventListener('message', (event: MessageEvent<AnalyzeMessage>) => {
  void analyze(event.data)
})

async function analyze(message: AnalyzeMessage): Promise<void> {
  try {
    const module = await import(message.modelUrl) as Partial<LocalContextModel>
    if (typeof module.analyzeContext !== 'function') throw new Error('Invalid model module')
    const result = await module.analyzeContext(message.text)
    if (!Array.isArray(result)) throw new Error('Invalid model result')
    const candidates: ContextModelCandidate[] = result.map((candidate) => {
      if (!candidate || typeof candidate !== 'object' || !candidateCategories.has(candidate.category) ||
          !Number.isInteger(candidate.start) || !Number.isInteger(candidate.end) ||
          !Number.isFinite(candidate.confidence)) throw new Error('Invalid model candidate')
      return {
        category: candidate.category,
        start: candidate.start,
        end: candidate.end,
        confidence: candidate.confidence
      }
    })
    self.postMessage({ id: message.id, candidates })
  } catch {
    // El texto del usuario y errores del módulo no se exponen al hilo principal.
    self.postMessage({ id: message.id, error: 'CONTEXT_MODEL_FAILED' })
  }
}
