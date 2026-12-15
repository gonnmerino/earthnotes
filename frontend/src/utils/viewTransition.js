import {flushSync} from "react-dom"

const DURATION = 800
const EASING = "cubic-bezier(0.16, 1, 0.3, 1)"

let active = false

export const isTransitioning = () => active

const unsupported = () => !document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches

export const originOf = (event) => {
  const rect = event.currentTarget.getBoundingClientRect()
  if (event.detail !== 0) return {x: event.clientX, y: event.clientY, rect}
  return {x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, rect}
}

const name = (element, value) => {
  if (element) element.style.viewTransitionName = value
}

const RADIUS = 28

const startOf = (card, area) => {
  const scale = Math.max(card.width / area.width, card.height / area.height)
  const shiftX = card.left + card.width / 2 - (area.left + area.width / 2)
  const shiftY = card.top + card.height / 2 - (area.top + area.height / 2)
  const insetX = (area.width - card.width / scale) / 2
  const insetY = (area.height - card.height / scale) / 2
  return {
    transform: `translate(${shiftX}px, ${shiftY}px) scale(${scale})`,
    clipPath: `inset(${insetY}px ${insetX}px ${insetY}px ${insetX}px round ${RADIUS / scale}px)`,
  }
}

export function withTransition(update, {origin}) {
  if (unsupported()) {
    update()
    return
  }

  active = true
  let note = null

  const transition = document.startViewTransition(() => {
    flushSync(update)
    note = document.querySelector("[data-note-root]")
    name(note, "note")
  })

  transition.ready.then(() => {
    if (!note) return
    const from = startOf(origin.rect, note.getBoundingClientRect())
    document.documentElement.animate(
      {
        transform: [from.transform, "translate(0px, 0px) scale(1)"],
        clipPath: [from.clipPath, "inset(0px 0px 0px 0px round 0px)"],
        transformOrigin: ["50% 50%", "50% 50%"],
      },
      {duration: DURATION, easing: EASING, fill: "both", pseudoElement: "::view-transition-new(note)"},
    )
  })

  transition.finished.finally(() => {
    active = false
    name(note, "")
  })
}
