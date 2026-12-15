const ROW = 8
const GAP = 16

const HEIGHTS = {
  short: [17, 20, 24, 28],
  medium: [20, 24, 28, 33],
  long: [24, 28, 33, 38],
  full: [28, 33, 38, 42],
  cover: [20, 24, 28, 33, 40],
}

export const columnsFor = (count) => {
  if (count <= 1) return 1
  if (count <= 3) return 2
  if (count <= 6) return 3
  if (count <= 11) return 4
  return 5
}

export const gridWidth = (count) => {
  const columns = columnsFor(count)
  return `${columns === 1 ? 22 : columns * 17}rem`
}

export const rowSize = `${ROW / 16}rem`

export const sizeOf = (length) => {
  if (length > 240) return "full"
  if (length > 120) return "long"
  if (length > 40) return "medium"
  return "short"
}

export const hashOf = (text) => {
  let hash = 2166136261
  for (const char of text) {
    hash ^= char.charCodeAt(0)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

export function layoutOf(note, size, canWide) {
  const hash = hashOf(note.id)
  const heights = HEIGHTS[note.cover ? "cover" : size]
  return {
    hash,
    rows: heights[(hash >>> 4) % heights.length],
    wide: canWide && (hash >>> 9) % 5 === 0,
  }
}

export const heightOf = (rows) => rows * ROW - GAP

export const rowsFor = (height) => Math.ceil((height + GAP) / ROW)
