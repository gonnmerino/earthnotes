export const GAP = 16

// Alturas tipo "Pinterest": cada lugar de la grilla tiene la suya (al azar pero siempre la misma)
// y cada tarjeta se acomoda en la columna más corta, así no quedan huecos entre tarjetas.
const HEIGHTS = [168, 208, 256, 304, 352, 400]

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

// Columnas que caben según el ancho de la pantalla (mismos cortes que md, xl y 2xl de Tailwind)
export const columnsAt = (viewport, columns) => {
  if (viewport >= 1536) return columns
  if (viewport >= 1280) return Math.min(columns, 4)
  if (viewport >= 768) return Math.min(columns, 3)
  return Math.min(columns, 2)
}

export const SIDES_FROM = 4
export const SIDES_VIEWPORT = 1536

export const hashOf = (text) => {
  let hash = 2166136261
  for (const char of text) {
    hash ^= char.charCodeAt(0)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

export const slotHeight = (index) => HEIGHTS[hashOf(`slot-${index}`) % HEIGHTS.length]

// Cada nota va en la columna más baja. `offsets` son los alto ocupados al empezar (por ejemplo, bajo el saludo).
export function place(heights, offsets) {
  const tops = [...offsets]
  const positions = heights.map((height) => {
    let column = 0
    for (let c = 1; c < tops.length; c++) if (tops[c] < tops[column]) column = c
    const y = tops[column]
    tops[column] += height + GAP
    return {column, y}
  })
  return {positions, bottom: Math.max(0, ...tops) - GAP}
}
