import type { AnalysisContext, Detection, RecommendedAction, RiskAssessment, Severity, ShieldPolicy } from '../types.js'
import { actionFor, createPolicy } from '../policy.js'

const severityOrder: Record<Severity, number> = { low: 0, medium: 1, high: 2, critical: 3 }
const safeReasons: Record<Detection['category'], string> = {
  uruguay_id: 'Uruguay identity-number pattern detected',
  phone: 'Phone-number pattern detected',
  email: 'Email-address pattern detected',
  birth_date: 'Birth-date context detected',
  configured_id: 'Configured identifier pattern detected',
  address: 'Address pattern detected',
  person_name: 'Person-name context detected',
  student_record: 'Student-record context detected',
  health: 'Sensitive health context detected',
  family_relation: 'Family relationship context detected',
  indirect_identifier: 'Potential indirect identifier combination detected'
}

export function evaluateRisk(
  detections: Detection[],
  context: AnalysisContext = {},
  policy: ShieldPolicy = createPolicy()
): RiskAssessment {
  let level: Severity = 'low'
  let action: RecommendedAction = 'allow'
  const reasons: RiskAssessment['reasons'] = []

  for (const detection of detections) {
    const detectionAction = actionFor(detection, policy)
    if (severityOrder[detection.severity] > severityOrder[level]) level = detection.severity
    if (detectionAction === 'block') action = 'block'
    else if (detectionAction === 'sanitize' && action !== 'block') action = 'sanitize'
    else if (detectionAction === 'warn' && action === 'allow') action = 'warn'
    reasons.push({ category: detection.category, reason: safeReasons[detection.category] })
  }

  const containsNonOverridableRisk = detections.some((detection) =>
    policy.rules[detection.category]?.nonOverridable === true ||
    ['uruguay_id', 'health', 'student_record'].includes(detection.category)
  )
  const canConfirmFiction = context.userConfirmedFictional === true &&
    policy.fictionalConfirmationMayReduceRisk === true && !containsNonOverridableRisk

  if (canConfirmFiction && level === 'medium' && action === 'warn') {
    level = 'low'
    action = 'allow'
  }

  return { level, reasons, action }
}
