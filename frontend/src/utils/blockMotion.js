// Animación suave al mover bloques: se mide la posición de cada bloque antes del cambio
// y, después, cada bloque que cambió de lugar se desliza desde su posición anterior hasta la nueva.

const DURATION_MS = 700;
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

// Posición vertical de cada bloque de primer nivel, con su nodo, antes del cambio
export function snapshotBlocks(view, doc) {
  const blocks = [];
  doc.forEach((node, offset) => {
    const element = view.nodeDOM(offset);
    if (element instanceof HTMLElement) blocks.push({node, top: element.getBoundingClientRect().top});
  });
  return blocks;
}

// Después del cambio: cada bloque que se movió arranca desde su posición anterior y llega a la nueva
export function animateBlocks(view, doc, before) {
  const used = new Set();
  doc.forEach((node, offset) => {
    const element = view.nodeDOM(offset);
    if (!(element instanceof HTMLElement)) return;
    const index = before.findIndex((item, i) => !used.has(i) && item.node.eq(node));
    if (index < 0) return;
    used.add(index);
    const delta = before[index].top - element.getBoundingClientRect().top;
    if (Math.abs(delta) < 1) return;
    element.animate(
      [{transform: `translateY(${delta}px)`}, {transform: "translateY(0)"}],
      {duration: DURATION_MS, easing: EASE},
    );
  });
}
