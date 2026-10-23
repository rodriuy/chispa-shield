export type Category =
  | 'uruguay_id'
  | 'phone'
  | 'email'
  | 'birth_date'
  | 'configured_id'
  | 'address'
  | 'person_name'
  | 'student_record'
  | 'health'
  | 'family_relation'
  | 'indirect_identifier'

export type Severity = 'low' | 'medium' | 'high' | 'critical'
export type RecommendedAction = 'allow' | 'warn' | 'sanitize' | 'block'
export type PrivacyContext = 'fictional' | 'real' | 'ambiguous'
export type Subject = 'student' | 'teacher' | 'family' | 'public_person' | 'historical' | 'third_party' | 'unknown'
export type SanitizationMode = 'marker' | 'pseudonym' | 'remove' | 'generalize'

export interface Detection {
  category: Category
  start: number
  end: number
  confidence: number
  severity: Severity
  source: 'deterministic' | 'heuristic'
  subject: Subject
  privacyContext: PrivacyContext
  isNameReference?: boolean
  reasons: string[]
}

export interface AnalysisOptions {
  policy?: ShieldPolicy
  contextual?: boolean
  identifiers?: Array<{ name: string; pattern: string; flags?: string }>
  timeoutMs?: number
  context?: AnalysisContext
}

export interface DetectorCoverage {
  category: Category
  mode: 'pattern-only' | 'heuristic' | 'unsupported-without-context'
  validated: boolean
}

export interface AnalysisContext {
  conversationId?: string
  userConfirmedFictional?: boolean
  purpose?: 'education' | 'general'
}

export interface ShieldPolicy {
  rules: Partial<Record<Category, { action: RecommendedAction; nonOverridable?: boolean }>>
  contextualRequired?: readonly Category[]
  fictionalConfirmationMayReduceRisk?: boolean
}

export interface RiskAssessment {
  level: Severity
  reasons: Array<{ category: Category; reason: string }>
  action: RecommendedAction
}

export interface AnalysisResult {
  status: 'analyzed' | 'unsupported' | 'blocked' | 'failed'
  supported: boolean
  analyzed: boolean
  blocked: boolean
  /** El análisis no autoriza a transmitir contenido. Esta API siempre devuelve false. / Analysis is not approval to transmit content. This API always returns false. */
  transmittable: false
  detections: Detection[]
  coverage: DetectorCoverage[]
  risk?: RiskAssessment
  error?: { code: 'TIMEOUT' | 'INVALID_INPUT' | 'CONTEXTUAL_UNAVAILABLE' | 'ANALYSIS_FAILED' | 'UNSUPPORTED_CONTENT'; message: string }
}

export interface SanitizationResult {
  status: 'sanitized' | 'blocked' | 'failed'
  /** Una copia sanitizada no autoriza a transmitir; esta API siempre devuelve false. / A sanitized candidate is not authorization to transmit; this API always returns false. */
  transmittable: false
  text?: string
  detections: Detection[]
  blocked: boolean
  error?: { code: 'UNSAFE_REMAINDER' | 'POLICY_BLOCK' | 'INVALID_OFFSETS'; message: string }
}
