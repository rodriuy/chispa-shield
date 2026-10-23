import type { Category } from '../types.js'

export type ContextModelCategory = Extract<Category, 'person_name' | 'student_record' | 'health' | 'family_relation' | 'indirect_identifier' | 'address'>

export interface ContextModelCandidate {
  category: ContextModelCategory
  start: number
  end: number
  confidence: number
}

export interface LocalContextModel {
  analyzeContext(text: string): ContextModelCandidate[] | Promise<ContextModelCandidate[]>
}

export interface LocalContextModelOptions {
  /** URL del módulo local del modelo; debe ser del mismo origen que la aplicación. */
  modelUrl: string | URL
  timeoutMs?: number
}
