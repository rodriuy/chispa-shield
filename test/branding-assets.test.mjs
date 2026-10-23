import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

const vectorFiles = ['branding/chispa-shield-simbolo.svg', 'branding/chispa-shield-completo.svg']

test('selected vector marks are self-contained, passive SVG documents', async () => {
  for (const relativePath of vectorFiles) {
    const svg = await readFile(new URL(`../${relativePath}`, import.meta.url), 'utf8')
    assert.match(svg, /^<svg\s+xmlns=/u, `${relativePath} has an SVG root`)
    assert.match(svg, /\bviewBox="[\d. -]+"/u, `${relativePath} defines a viewBox`)
    assert.doesNotMatch(svg, /<(?:script|foreignObject|image|iframe|audio|video)\b/iu, `${relativePath} has no active or embedded content`)
    assert.doesNotMatch(svg, /\son[a-z]+\s*=/iu, `${relativePath} has no event handlers`)
    assert.doesNotMatch(svg, /\b(?:href|src)\s*=\s*["'](?!#)/iu, `${relativePath} has no external references`)
    assert.doesNotMatch(svg, /url\(\s*["']?(?!#)/iu, `${relativePath} has no external CSS/SVG resource URLs`)
    assert.match(svg, /<path\b/u, `${relativePath} contains vector paths`)

    const ids = new Set([...svg.matchAll(/\bid="([^"]+)"/gu)].map((match) => match[1]))
    const references = [...svg.matchAll(/url\(#([^)]+)\)/gu)].map((match) => match[1])
    for (const reference of references) assert.ok(ids.has(reference), `${relativePath} references missing fragment #${reference}`)
    const titleReference = svg.match(/\baria-labelledby="([^"]+)"/u)?.[1]
    if (titleReference) assert.ok(ids.has(titleReference), `${relativePath} references missing accessible title`)
  }
})
