import {useEffect, useRef, useState} from "react";
import {MAX_SPAN, columnGap, sizeKey, unitPitch} from "../../utils/noteLayout.js";

const clamp = (value, max) => Math.max(1, Math.min(max, value));

// Estirar una tarjeta desde su esquina inferior derecha. El tamaño se "pega" a la grilla (1 o 2 unidades)
// y mientras se arrastra solo se dibuja el contorno del tamaño nuevo; se aplica al soltar.
export function useNoteResize({columns, snapshot, onResize}) {
  const [resize, setResize] = useState(null);
  const stop = useRef(null);
  const latest = useRef({columns, snapshot, onResize});

  useEffect(() => {
    latest.current = {columns, snapshot, onResize};
  });

  useEffect(() => () => stop.current?.(), []);

  const start = (event, note, layout) => {
    if (event.button !== 0 || stop.current) return;
    event.preventDefault();
    event.stopPropagation();

    const wrapper = event.currentTarget.parentElement;
    const rect = wrapper.getBoundingClientRect();
    const unitWidth = (rect.width - (layout.cols - 1) * columnGap) / layout.cols;
    const maxCols = Math.min(MAX_SPAN, latest.current.columns);
    const pointerId = event.pointerId;

    const sizeAt = (x, y) => ({
      cols: clamp(Math.round((x - rect.left + columnGap) / (unitWidth + columnGap)), maxCols),
      rows: clamp(Math.round((y - rect.top + columnGap) / unitPitch), MAX_SPAN),
    });

    const show = (x, y) => {
      const next = sizeAt(x, y);
      setResize({
        id: note.id,
        size: sizeKey(next.cols, next.rows),
        left: rect.left,
        top: rect.top,
        width: next.cols * unitWidth + (next.cols - 1) * columnGap,
        height: next.rows * unitPitch - columnGap,
      });
    };

    const onMove = (e) => e.pointerId === pointerId && show(e.clientX, e.clientY);

    const end = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      document.body.classList.remove("resizing-card");
      stop.current = null;
      setResize(null);
    };

    const onUp = (e) => {
      if (e.pointerId !== pointerId) return;
      const next = sizeAt(e.clientX, e.clientY);
      end();
      // El clic que sigue a soltar no debe abrir la nota
      const swallow = (click) => click.stopPropagation();
      window.addEventListener("click", swallow, {capture: true, once: true});
      setTimeout(() => window.removeEventListener("click", swallow, {capture: true}), 100);
      const size = sizeKey(next.cols, next.rows);
      if (size === layout.size) return;
      latest.current.snapshot();
      latest.current.onResize(note.id, size);
    };

    const onCancel = (e) => e.pointerId === pointerId && end();

    stop.current = end;
    document.body.classList.add("resizing-card");
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    show(event.clientX, event.clientY);
  };

  return {resize, start};
}
