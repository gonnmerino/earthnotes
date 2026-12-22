import {useEffect, useRef, useState} from "react";
import {STEP, clampHeight} from "../../utils/noteLayout.js";

// Estirar una tarjeta hacia abajo desde su borde inferior. Mientras se arrastra solo se dibuja el contorno
// de la altura nueva (en pasos de 8px); se aplica al soltar.
export function useNoteResize({onResize}) {
  const [resize, setResize] = useState(null);
  const stop = useRef(null);
  const latest = useRef(onResize);

  useEffect(() => {
    latest.current = onResize;
  });

  useEffect(() => () => stop.current?.(), []);

  const start = (event, note, layout) => {
    if (event.button !== 0 || stop.current) return;
    event.preventDefault();
    event.stopPropagation();

    const rect = event.currentTarget.parentElement.getBoundingClientRect();
    const startY = event.clientY;
    const pointerId = event.pointerId;
    const heightAt = (y) => clampHeight(layout.height + y - startY);
    const show = (y) => setResize({id: note.id, left: rect.left, top: rect.top, width: rect.width, height: heightAt(y)});

    const onMove = (e) => e.pointerId === pointerId && show(e.clientY);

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
      const height = heightAt(e.clientY);
      end();
      // El clic que sigue a soltar no debe abrir la nota
      const swallow = (click) => click.stopPropagation();
      window.addEventListener("click", swallow, {capture: true, once: true});
      setTimeout(() => window.removeEventListener("click", swallow, {capture: true}), 100);
      if (Math.abs(height - layout.height) >= STEP) latest.current(note.id, height);
    };

    const onCancel = (e) => e.pointerId === pointerId && end();

    stop.current = end;
    document.body.classList.add("resizing-card");
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    show(event.clientY);
  };

  return {resize, start};
}
