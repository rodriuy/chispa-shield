import type { Detection, RecommendedAction, ShieldPolicy } from './types.js'
const defaultActions: Record<Detection['category'], RecommendedAction> = {
  uruguay_id: 'sanitize', phone: 'sanitize', email: 'sanitize', birth_date: 'sanitize', configured_id: 'sanitize',
  address: 'sanitize', person_name: 'sanitize', student_record: 'block', health: 'block', family_relation: 'sanitize', indirect_identifier: 'block'
}
const mandatoryContextualCategories: NonNullable<ShieldPolicy['contextualRequired']> = ['person_name', 'student_record', 'health', 'family_relation', 'indirect_identifier']

export function createPolicy(config: Partial<ShieldPolicy> = {}): ShieldPolicy {
  const rules: ShieldPolicy['rules'] = {
      ...config.rules,
      uruguay_id: { ...config.rules?.uruguay_id, action: 'sanitize', nonOverridable: true },
      health: { ...config.rules?.health, action: 'block', nonOverridable: true },
      student_record: { ...config.rules?.student_record, action: 'block', nonOverridable: true }
  }
  for (const rule of Object.values(rules)) if (rule) Object.freeze(rule)
  const contextualRequired = Object.freeze([...new Set([...mandatoryContextualCategories, ...(config.contextualRequired ?? [])])])
  return Object.freeze({
    rules: Object.freeze(rules),
    contextualRequired,
    fictionalConfirmationMayReduceRisk: config.fictionalConfirmationMayReduceRisk ?? true
  })
}

export function actionFor(detection: Detection, policy: ShieldPolicy): RecommendedAction {
  if (detection.category === 'uruguay_id') return 'sanitize'
  if (detection.category === 'health' || detection.category === 'student_record') return 'block'
  if (detection.category === 'indirect_identifier') return 'block'
  const minimumAction = ['phone', 'email', 'birth_date', 'configured_id', 'address', 'family_relation'].includes(detection.category)
    ? 'sanitize'
    : detection.category === 'person_name' && detection.subject !== 'teacher'
      ? 'sanitize'
      : undefined
  const rule = policy.rules[detection.category]
  const requested = rule?.action ?? defaultActions[detection.category]
  if (rule?.nonOverridable && requested !== 'allow' && requested !== 'warn') return requested
  if (minimumAction === 'sanitize' && (requested === 'allow' || requested === 'warn')) return 'sanitize'
  return requested
}
