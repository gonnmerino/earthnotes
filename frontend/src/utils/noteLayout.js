const ROW = 8
const GAP = 16

// Una "unidad" de alto son 32 filas de 8px: 240px de tarjeta + 16px de separación.
// Todas las notas ocupan una unidad; el usuario puede estirarlas a 2 de ancho y/o de alto.
export const UNIT_ROWS = 32
export const MAX_SPAN = 2
export const DEFAULT_SIZE = "1x1"
export const SIZES = ["1x1", "2x1", "1x2", "2x2"]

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

export const sizeKey = (cols, rows) => `${cols}x${rows}`

export function layoutOf(size, columns) {
  const [cols, rows] = (SIZES.includes(size) ? size : DEFAULT_SIZE).split("x").map(Number)
  return {size: sizeKey(Math.min(cols, columns), rows), cols: Math.min(cols, columns), rows: rows * UNIT_ROWS}
}

export const heightOf = (rows) => rows * ROW - GAP

export const rowsFor = (height) => Math.ceil((height + GAP) / ROW)

// Alto de un bloque que ocupa unidades enteras de la grilla (así las tarjetas de al lado no dejan huecos)
export const unitRowsFor = (height) => Math.ceil(rowsFor(height) / UNIT_ROWS) * UNIT_ROWS

export const unitPitch = UNIT_ROWS * ROW
export const columnGap = GAP
