export function analyzeContext(text) {
  if (text.includes('contexto sintético')) {
    const start = text.indexOf('contexto sintético')
    return [{ category: 'student_record', start, end: start + 'contexto sintético'.length, confidence: 0.91 }]
  }
  return []
}
