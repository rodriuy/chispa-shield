export interface NormalizedText {
  text: string
  originalStart: number[]
  originalEnd: number[]
  toOriginalRange(start: number, end: number): { start: number; end: number } | null
}

interface MappedCharacter {
  value: string
  start: number
  end: number
}

const substitutions: Readonly<Record<string, string>> = {
  '０':'0','１':'1','２':'2','３':'3','４':'4','５':'5','６':'6','７':'7','８':'8','９':'9',
  '﹫':'@','．':'.','。':'.','，':',','‐':'-','‑':'-','–':'-','—':'-','／':'/',
  'Ｏ':'O','о':'o','І':'I','і':'i','З':'3','з':'3','Ｓ':'S','ｓ':'s'
}

function isCombiningMark(value: string): boolean {
  return /\p{M}/u.test(value)
}

function normalizedCharacters(input: string): MappedCharacter[] {
  const source: Array<{ value: string; start: number; end: number }> = []
  let offset = 0
  for (const value of input) {
    source.push({ value, start: offset, end: offset + value.length })
    offset += value.length
  }

  const mapped: MappedCharacter[] = []
  for (let index = 0; index < source.length;) {
    const first = source[index]
    if (!first) break
    let endIndex = index + 1
    while (endIndex < source.length && isCombiningMark(source[endIndex]?.value ?? '')) endIndex += 1
    const cluster = source.slice(index, endIndex)
    const clusterEnd = cluster.at(-1)?.end ?? first.end
    const raw = cluster.map((entry) => entry.value).join('')
    const substituted = [...raw].map((character) => substitutions[character] ?? character).join('')
    const normalized = substituted.normalize('NFKC')
    for (const value of normalized) mapped.push({ value, start: first.start, end: clusterEnd })
    index = endIndex
  }
  return mapped
}

export function normalizeText(input: string): NormalizedText {
  const sourceCharacters = normalizedCharacters(input)
  const compact: MappedCharacter[] = []
  for (const character of sourceCharacters) {
    if (/\s/u.test(character.value)) {
      const previous = compact.at(-1)
      if (previous?.value === ' ') previous.end = character.end
      else compact.push({ value: ' ', start: character.start, end: character.end })
    } else {
      compact.push(character)
    }
  }

  while (compact[0]?.value === ' ') compact.shift()
  while (compact.at(-1)?.value === ' ') compact.pop()

  const originalStart: number[] = []
  const originalEnd: number[] = []
  const text = compact.map(({ value, start, end }) => {
    for (let unit = 0; unit < value.length; unit += 1) {
      originalStart.push(start)
      originalEnd.push(end)
    }
    return value
  }).join('')

  return {
    text,
    originalStart,
    originalEnd,
    toOriginalRange(start, end) {
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start || end > text.length) return null
      const originalRangeStart = originalStart[start]
      const originalRangeEnd = originalEnd[end - 1]
      return originalRangeStart === undefined || originalRangeEnd === undefined
        ? null
        : { start: originalRangeStart, end: originalRangeEnd }
    }
  }
}
