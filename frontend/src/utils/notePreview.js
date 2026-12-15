const MARKER = /^(#{1,6}|[-*+]|\d+\.|>)\s+(\[[ xX]\]\s+)?/gm

export const summaryOf = (note) => note.description || (note.content ?? "").replace(MARKER, "").trim()
