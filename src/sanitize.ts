import type { AnalysisOptions, Detection, SanitizationMode, SanitizationResult } from './types.js'
import { analyzeText } from './index.js'
import { actionFor, createPolicy } from './policy.js'
import { normalizeText } from './normalize.js'

export interface MemoryPseudonymMap {
  getOrCreateNext(key: string, prefix: string, original?: string): string
  linkAlias(aliasKey: string, canonicalKey: string): void
  findKnownReferences(text: string): Detection[]
  restoreForPrivateView(text: string): string
  destroy(): void
  readonly destroyed: boolean
}

export function createMemoryPseudonymMap(): MemoryPseudonymMap {
  const values = new Map<string, string>()
  const originalsByMarker = new Map<string, string>()
  const canonicalKeyByAlias = new Map<string, string>()
  const knownNameKeys = new Set<string>()
  let destroyedState = false
  let counter = 0
  return {
    get destroyed() { return destroyedState },
    getOrCreateNext(key, prefix, original) {
      if (destroyedState) throw new Error('PSEUDONYM_MAP_DESTROYED')
      if (key.length > 128 || knownNameKeys.size >= 500) throw new Error('PSEUDONYM_MAP_LIMIT')
      const existing = values.get(key)
      if (existing) {
        const canonicalKey = canonicalKeyByAlias.get(key) ?? key
        if (original && canonicalKey === key && originalsByMarker.get(existing)?.normalize('NFKC').toLocaleLowerCase('es') !== original.normalize('NFKC').toLocaleLowerCase('es')) {
          throw new Error('PSEUDONYM_ALIAS_CONFLICT')
        }
        return existing
      }
      counter += 1
      const marker = `${prefix} ${counter}`
      values.set(key, marker)
      canonicalKeyByAlias.set(key, key)
      knownNameKeys.add(key)
      originalsByMarker.set(marker, original ?? key)
      return marker
    },
    linkAlias(aliasKey, canonicalKey) {
      if (destroyedState) throw new Error('PSEUDONYM_MAP_DESTROYED')
      const marker = values.get(canonicalKey)
      if (!marker) throw new Error('PSEUDONYM_CANONICAL_KEY_MISSING')
      const existing = values.get(aliasKey)
      if (existing && existing !== marker) throw new Error('PSEUDONYM_ALIAS_CONFLICT')
      values.set(aliasKey, marker)
      knownNameKeys.add(aliasKey)
      canonicalKeyByAlias.set(aliasKey, canonicalKeyByAlias.get(canonicalKey) ?? canonicalKey)
    },
    findKnownReferences(text) {
      if (destroyedState) throw new Error('PSEUDONYM_MAP_DESTROYED')
      const normalized = normalizeText(text)
      const candidates: Detection[] = []
      for (const key of knownNameKeys) {
        if (!key || key.length > 128) continue
        const escaped = key.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')
        const regex = new RegExp(`(?<![\\p{L}])${escaped}(?![\\p{L}])`, 'giu')
        for (const match of normalized.text.matchAll(regex)) {
          const start = match.index ?? 0
          const range = normalized.toOriginalRange(start, start + match[0].length)
          if (range) candidates.push({ category: 'person_name', ...range, confidence: 0.96, severity: 'high', source: 'heuristic', subject: 'unknown', privacyContext: 'ambiguous', isNameReference: true, reasons: ['Referencia a seudónimo conocido en esta conversación'] })
        }
      }
      const selected: Detection[] = []
      for (const candidate of candidates.sort((left, right) => left.start - right.start || right.end - left.end)) {
        const overlap = selected.find((item) => candidate.start < item.end && item.start < candidate.end)
        if (!overlap) selected.push(candidate)
        else if (candidate.start >= overlap.start && candidate.end <= overlap.end) continue
        else throw new Error('OVERLAPPING_PSEUDONYM_REFERENCES')
      }
      return selected
    },
    restoreForPrivateView(text) {
      if (destroyedState) throw new Error('PSEUDONYM_MAP_DESTROYED')
      let restored = text
      for (const [marker, original] of [...originalsByMarker].sort(([left], [right]) => right.length - left.length)) {
        restored = restored.replaceAll(marker, () => original)
      }
      return restored
    },
    destroy() { destroyedState = true; values.clear(); originalsByMarker.clear(); canonicalKeyByAlias.clear(); knownNameKeys.clear() }
  }
}

export interface SanitizeOptions extends AnalysisOptions {
  mode?: SanitizationMode
  pseudonyms?: MemoryPseudonymMap
}

export async function sanitize(input: string, detections: Detection[], policyConfig: AnalysisOptions['policy'], options: SanitizeOptions = {}): Promise<SanitizationResult> {
  if (typeof input !== 'string' || !Array.isArray(detections) || detections.some((d) => !d || !Number.isInteger(d.start) || !Number.isInteger(d.end) || d.start < 0 || d.end <= d.start || d.end > input.length)) {
    return { status: 'failed', blocked: true, transmittable: false, detections: [], error: { code: 'INVALID_OFFSETS', message: 'Detection offsets do not match the input.' } }
  }
  if (options === null || typeof options !== 'object' || Array.isArray(options) ||
      (policyConfig != null && (typeof policyConfig !== 'object' || Array.isArray(policyConfig)))) {
    return { status: 'failed', blocked: true, transmittable: false, detections: [], error: { code: 'POLICY_BLOCK', message: 'Invalid sanitization options.' } }
  }
  const policy = policyConfig ?? createPolicy()
  const observed = await analyzeText(input, { ...options, policy, contextual: true })
  if (observed.status === 'failed' || observed.status === 'unsupported') {
    return { status: 'failed', blocked: true, transmittable: false, detections: [], error: { code: 'POLICY_BLOCK', message: 'Required analysis did not complete.' } }
  }
  if (observed.status === 'blocked') {
    return { status: 'blocked', blocked: true, transmittable: false, detections: observed.detections, error: { code: 'POLICY_BLOCK', message: 'Policy requires blocking this content.' } }
  }
  // Las posiciones aportadas por el integrador no son una prueba de análisis.
  // Siempre sanitizamos las detecciones que este motor obtuvo del texto actual.
  let effectiveDetections = observed.detections
  const mode = options.mode ?? 'pseudonym'
  if (mode === 'pseudonym' && options.pseudonyms) {
    try {
      const knownReferences = options.pseudonyms.findKnownReferences(input)
      effectiveDetections = [...effectiveDetections, ...knownReferences]
        .filter((detection, index, all) => all.findIndex((item) => item.start === detection.start && item.end === detection.end && item.category === detection.category) === index)
    } catch {
      return { status: 'failed', blocked: true, transmittable: false, detections: [], error: { code: 'POLICY_BLOCK', message: 'The in-memory pseudonym map is unavailable.' } }
    }
  }
  const ordered = [...effectiveDetections].sort((a, b) => a.start - b.start || a.end - b.end)
  for (let index = 1; index < ordered.length; index += 1) {
    const previous = ordered[index - 1]
    const current = ordered[index]
    if (previous && current && current.start < previous.end) return { status: 'blocked', blocked: true, transmittable: false, detections: observed.detections, error: { code: 'INVALID_OFFSETS', message: 'Overlapping detections cannot be sanitized safely.' } }
  }
  if (mode === 'pseudonym' && options.pseudonyms) {
    try {
      const entities = new Map<string, { original: string; aliases: Set<string>; prefix: string }>()
      const aliasOwners = new Map<string, Set<string>>()
      for (const detection of ordered) {
        if (detection.category !== 'person_name' || detection.isNameReference) continue
        const original = input.slice(detection.start, detection.end)
        const normalizedName = original.normalize('NFKC').toLocaleLowerCase('es')
        const aliases = new Set(normalizedName.split(/\s+/u).filter((part) => part.length >= 2 && !/^(?:de|del|la|las|los|y)$/u.test(part)))
        entities.set(normalizedName, { original, aliases, prefix: detection.subject === 'teacher' ? 'Docente' : 'Estudiante' })
        for (const alias of aliases) {
          const owners = aliasOwners.get(alias) ?? new Set<string>()
          owners.add(normalizedName)
          aliasOwners.set(alias, owners)
        }
      }
      for (const [canonical, entity] of entities) options.pseudonyms.getOrCreateNext(canonical, entity.prefix, entity.original)
      for (const [alias, owners] of aliasOwners) {
        if (owners.size !== 1) continue
        const canonical = owners.values().next().value
        if (canonical && alias !== canonical) options.pseudonyms.linkAlias(alias, canonical)
      }
    } catch {
      return { status: 'failed', blocked: true, transmittable: false, detections: [], error: { code: 'POLICY_BLOCK', message: 'The in-memory pseudonym map is unavailable.' } }
    }
  }
  const sorted = [...ordered].reverse()
  let text = input
  for (const detection of sorted) {
    if (actionFor(detection, policy) === 'allow') continue
    const original = input.slice(detection.start, detection.end)
    let replacement = ''
    if (mode === 'generalize' && detection.category === 'birth_date') {
      const year = original.match(/(?:19|20)\d{2}/u)?.[0]
      replacement = year ? `año ${year}` : '[fecha generalizada]'
    } else if (mode === 'pseudonym' && options.pseudonyms && detection.category === 'person_name') {
      const normalizedName = original.normalize('NFKC').toLocaleLowerCase('es')
      try {
        const prefix = detection.subject === 'teacher' ? 'Docente' : 'Estudiante'
        replacement = options.pseudonyms.getOrCreateNext(normalizedName, prefix, original)
      } catch {
        return { status: 'failed', blocked: true, transmittable: false, detections: [], error: { code: 'POLICY_BLOCK', message: 'The in-memory pseudonym map is unavailable.' } }
      }
    } else if (mode === 'remove') replacement = ''
    else replacement = `[${detection.category}]`
    text = text.slice(0, detection.start) + replacement + text.slice(detection.end)
  }
  const reanalysis = await analyzeText(text, { ...options, policy, contextual: true })
  if (reanalysis.status !== 'analyzed' || reanalysis.detections.some((d) => d.severity === 'critical' || actionFor(d, policy) === 'block')) {
    return { status: 'blocked', blocked: true, transmittable: false, detections: reanalysis.detections, error: { code: 'UNSAFE_REMAINDER', message: 'Sanitized content still requires blocking.' } }
  }
  return { status: 'sanitized', text, blocked: false, transmittable: false, detections: reanalysis.detections }
}
