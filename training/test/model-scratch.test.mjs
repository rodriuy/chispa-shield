import test from 'node:test'
import assert from 'node:assert/strict'
import { combineDetections, predictScratch, requireContextualModel, trainScratchClassifier } from '../src/model-scratch.mjs'

test('scratch classifier learns contextual labels without changing source detections', () => {
  const rows = [
    { text: 'Estudiante ficticia de 4.º obtuvo calificación 8', informationTypes: ['grade_linked'], privacyContext: 'real-synthetic', subject: 'student' },
    { text: 'Actividad sobre José Artigas para una lectura histórica', informationTypes: ['none'], privacyContext: 'fictional', subject: 'public_historical' },
    { text: 'La estudiante requiere apoyo psicopedagógico individual', informationTypes: ['medical_psychopedagogical'], privacyContext: 'ambiguous', subject: 'student' },
    { text: 'Resolver una división usando fichas de colores', informationTypes: ['none'], privacyContext: 'fictional', subject: 'none' }
  ]
  const model = trainScratchClassifier(rows)
  const output = predictScratch(model, 'La estudiante obtuvo calificación 8')
  assert.ok(output.informationTypes.grade_linked > 0)
  assert.ok(output.subject.student > 0)
})

test('contextual combination never removes or downgrades deterministic critical detections', () => {
  const critical = { category: 'uruguay_id', severity: 'critical', source: 'deterministic' }
  const contextual = { category: 'person_name', severity: 'medium', source: 'heuristic' }
  const combined = combineDetections([critical], [contextual])
  assert.deepEqual(combined, [critical, contextual])
  assert.equal(combined[0].severity, 'critical')
})

test('required contextual analysis fails closed if model is unavailable', () => {
  assert.deepEqual(requireContextualModel(undefined, true), {
    available: false,
    blocked: true,
    error: { code: 'CONTEXTUAL_UNAVAILABLE' }
  })
  assert.equal(requireContextualModel(undefined, false).blocked, false)
})
