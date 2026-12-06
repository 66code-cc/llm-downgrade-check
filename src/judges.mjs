/**
 * Deterministic answer judges aligned with the 66code /intelligence benchmark suite.
 */

export function stripFence(answer) {
  return String(answer || '')
    .trim()
    .replace(/^```[a-zA-Z]*\s*/, '')
    .replace(/\s*```$/, '')
    .trim()
}

export function pickOption(answer, expected) {
  const text = stripFence(answer)
  const marked = Array.from(text.matchAll(/\(\s*([A-Ga-g])\s*\)/g), (item) =>
    item[1].toUpperCase()
  )
  if (marked.length > 0) {
    return marked[marked.length - 1] === expected
  }
  const lead = text
    .slice(0, 12)
    .toUpperCase()
    .match(/^([A-G])(?![A-Z])/)
  return lead ? lead[1] === expected : false
}

export function lastNumber(text) {
  const found = String(text || '')
    .replace(/,/g, '')
    .match(/-?\d+(?:\.\d+)?/g)
  if (!found || found.length === 0) return null
  return Number(found[found.length - 1])
}

export function pickNumber(answer, expected) {
  return lastNumber(stripFence(answer)) === expected
}

export function pickJsonNumber(answer, expected) {
  const text = stripFence(answer)
  const object = text.match(/\{[\s\S]*\}/)
  if (object) {
    try {
      const parsed = JSON.parse(object[0])
      const value = parsed?.answer
      if (typeof value === 'number') return value === expected
      if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) {
        return Number(value.trim()) === expected
      }
    } catch {
      // fall back to lastNumber
    }
  }
  return lastNumber(text) === expected
}

export function pickYesNo(answer, expected) {
  const hits = Array.from(stripFence(answer).matchAll(/\b(yes|no)\b/gi), (item) =>
    item[1].toLowerCase()
  )
  if (hits.length === 0) return false
  return hits[hits.length - 1] === expected.toLowerCase()
}

export function pickBool(answer, expected) {
  const hits = Array.from(stripFence(answer).matchAll(/\b(true|false)\b/gi), (item) =>
    item[1].toLowerCase()
  )
  if (hits.length === 0) return false
  return hits[hits.length - 1] === expected.toLowerCase()
}

export function pickBrackets(answer, expected) {
  const compact = stripFence(answer).replace(/["'`\s]/g, '')
  if (compact === expected) return true
  return compact.length <= 6 && /^[)\]}>]+$/.test(compact) && compact.endsWith(expected)
}

export function judgeSvg(answer) {
  const text = stripFence(answer)
  const low = text.toLowerCase()
  if (text.length < 800) return false
  if (!low.includes('<svg') || !low.includes('</svg>')) return false
  if (!/(<animate|@keyframes|animation\s*:)/.test(low)) return false
  const shapes = (
    low.match(/<(path|circle|ellipse|rect|line|polygon|polyline)\b/g) || []
  ).length
  if (shapes < 12) return false
  if ((low.match(/<circle\b/g) || []).length < 2) return false
  return /dog|小狗|狗/.test(low)
}
