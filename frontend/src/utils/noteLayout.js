import {summaryOf} from "./notePreview.js"

export const GAP = 16
export const STEP = 8
export const MIN_HEIGHT = 120
export const MAX_HEIGHT = 640

// Alturas tipo "Pinterest": cada nota tiene la suya (según su contenido, o la que eligió el usuario)
// y se acomoda en la columna más corta, así no quedan huecos entre tarjetas.
const HEIGHTS = {
  short: [152, 200, 248],
  medium: [200, 248, 296],
  long: [248, 296, 344],
  full: [296, 344, 392, 440],
  cover: [200, 248, 296, 344, 392],
}

export const PRESETS = [176, 256, 360, 480]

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

const LINE_WEIGHT = 45

const weightOf = (note) => {
  const lines = (note.content ?? "").split("\n").filter((line) => line.trim()).length
  return Math.max(summaryOf(note).replace(/\s+/g, " ").length, lines * LINE_WEIGHT)
}

const sizeOf = (length) => {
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

export const clampHeight = (height) => Math.max(MIN_HEIGHT, Math.min(MAX_HEIGHT, Math.round(height / STEP) * STEP))

export function heightFor(note, sizes) {
  const saved = sizes?.[note.id]
  if (typeof saved === "number") return clampHeight(saved)
  const heights = HEIGHTS[note.cover ? "cover" : sizeOf(weightOf(note))]
  return heights[(hashOf(note.id) >>> 4) % heights.length]
}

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
