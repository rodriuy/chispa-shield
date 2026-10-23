import { analyzeText, createMemoryPseudonymMap, createPolicy, sanitize } from '../dist/index.js'

const input = 'La estudiante sintética Nerea Silva necesita una propuesta de lectura.'
const policy = createPolicy()
const pseudonyms = createMemoryPseudonymMap()
try {
  const analysis = await analyzeText(input, { policy, context: { purpose: 'education' } })
  if (analysis.status === 'failed' || analysis.status === 'unsupported' || analysis.status === 'blocked') {
    process.stdout.write(`${JSON.stringify({ status: analysis.status, error: analysis.error?.code ?? analysis.risk?.action })}\n`)
    process.exitCode = 1
  } else {
    const result = await sanitize(input, analysis.detections, policy, { mode: 'pseudonym', pseudonyms })
    process.stdout.write(`${JSON.stringify({ status: result.status, text: result.text })}\n`)
  }
} finally {
  pseudonyms.destroy()
}
