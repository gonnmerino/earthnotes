import {useEffect, useLayoutEffect, useRef, useState} from "react";

const HOLD_MS = 350; // en pantallas táctiles el arrastre empieza con una pulsación larga, para no pisar el scroll
const MOUSE_MOVE_PX = 6;
const TOUCH_CANCEL_PX = 10;
const SCROLL_EDGE_PX = 72;
const SCROLL_STEP_PX = 14;
const MOVE_MS = 600;
const MOVE_EASING = "cubic-bezier(0.16, 1, 0.3, 1)";

const noteIdAt = (x, y) => document.elementFromPoint(x, y)?.closest("[data-note-id]")?.dataset.noteId;

// Arrastrar para ordenar las notas de Hoy y menú contextual (clic derecho).
// Mientras se arrastra solo se marca el destino; el orden cambia al soltar, con animación.
export function useNoteDrag({gridRef, notes, sizes, onReorder, onMenu}) {
  const [drag, setDrag] = useState(null);
  const session = useRef(null);
  const before = useRef(null);
  const lastPointer = useRef("mouse");
  const latest = useRef({notes, onReorder, onMenu});

  useEffect(() => {
    latest.current = {notes, onReorder, onMenu};
  });

  // Anima cada nota desde donde estaba hasta su nuevo lugar
  useLayoutEffect(() => {
    const rects = before.current;
    before.current = null;
    if (!rects || !gridRef.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    gridRef.current.querySelectorAll("[data-flip]").forEach((element) => {
      const from = rects.get(element.dataset.flip);
      if (!from) return;
      const to = element.getBoundingClientRect();
      const dx = from.left - to.left;
      const dy = from.top - to.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      element.animate(
        [{transform: `translate(${dx}px, ${dy}px)`}, {transform: "none"}],
        {duration: MOVE_MS, easing: MOVE_EASING},
      );
    });
  }, [notes, sizes, gridRef]);

  const measure = () => new Map(
    [...gridRef.current.querySelectorAll("[data-flip]")].map((element) => [element.dataset.flip, element.getBoundingClientRect()]),
  );

  const snapshot = () => {
    before.current = measure();
  };

  const finish = () => {
    const s = session.current;
    if (!s) return;
    session.current = null;
    clearTimeout(s.timer);
    cancelAnimationFrame(s.frame);
    window.removeEventListener("pointermove", s.onMove);
    window.removeEventListener("pointerup", s.onUp);
    window.removeEventListener("pointercancel", s.onCancel);
    window.removeEventListener("touchmove", s.onTouchMove);
    document.body.classList.remove("dragging-card");
    setDrag(null);
  };

  const targetAt = (s, x, y) => {
    const id = noteIdAt(x, y);
    if (!id || id === s.note.id) return null;
    const over = latest.current.notes.find((note) => note.id === id);
    // Las fijadas y las demás se ordenan por separado
    return over && Boolean(over.is_pinned) === Boolean(s.note.is_pinned) ? id : null;
  };

  const refresh = (s) => {
    const overId = targetAt(s, s.x, s.y);
    setDrag((current) => current && {...current, x: s.x, y: s.y, overId});
  };

  const autoScroll = (s) => {
    const scroller = gridRef.current?.closest("main");
    if (!scroller) return;
    const tick = () => {
      if (session.current !== s) return;
      const {top, bottom} = scroller.getBoundingClientRect();
      const step = s.y < top + SCROLL_EDGE_PX ? -SCROLL_STEP_PX : s.y > bottom - SCROLL_EDGE_PX ? SCROLL_STEP_PX : 0;
      if (step) {
        scroller.scrollTop += step;
        refresh(s);
      }
      s.frame = requestAnimationFrame(tick);
    };
    s.frame = requestAnimationFrame(tick);
  };

  const activate = (s) => {
    s.active = true;
    clearTimeout(s.timer);
    navigator.vibrate?.(12);
    document.body.classList.add("dragging-card");
    setDrag({note: s.note, layout: s.layout, x: s.x, y: s.y, offsetX: s.offsetX, offsetY: s.offsetY, width: s.width, overId: null});
    autoScroll(s);
  };

  const begin = (event, note, layout) => {
    lastPointer.current = event.pointerType;
    if (event.button !== 0 || session.current || latest.current.notes.length < 2) return;
    const card = event.currentTarget.querySelector("[data-note-id]");
    if (!card) return;
    const rect = card.getBoundingClientRect();

    const s = {
      note, layout, active: false, type: event.pointerType, pointerId: event.pointerId,
      startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY,
      offsetX: event.clientX - rect.left, offsetY: event.clientY - rect.top, width: rect.width,
      timer: 0, frame: 0,
    };

    s.onMove = (e) => {
      if (e.pointerId !== s.pointerId) return;
      s.x = e.clientX;
      s.y = e.clientY;
      if (!s.active) {
        const moved = Math.hypot(s.x - s.startX, s.y - s.startY);
        if (s.type === "touch") {
          if (moved > TOUCH_CANCEL_PX) finish();
        } else if (moved > MOUSE_MOVE_PX) {
          activate(s);
        }
        return;
      }
      refresh(s);
    };

    s.onUp = (e) => {
      if (e.pointerId !== s.pointerId) return;
      const dragged = s.active;
      const overId = dragged ? targetAt(s, e.clientX, e.clientY) : null;
      if (dragged) {
        // El clic que sigue a soltar no debe abrir una nota
        const swallow = (click) => click.stopPropagation();
        window.addEventListener("click", swallow, {capture: true, once: true});
        setTimeout(() => window.removeEventListener("click", swallow, {capture: true}), 100);
      }
      finish();
      if (overId) {
        snapshot();
        latest.current.onReorder?.(s.note.id, overId);
      }
    };

    s.onCancel = (e) => e.pointerId === s.pointerId && finish();
    s.onTouchMove = (e) => s.active && e.cancelable && e.preventDefault();

    session.current = s;
    window.addEventListener("pointermove", s.onMove);
    window.addEventListener("pointerup", s.onUp);
    window.addEventListener("pointercancel", s.onCancel);
    window.addEventListener("touchmove", s.onTouchMove, {passive: false});
    if (s.type === "touch") s.timer = setTimeout(() => activate(s), HOLD_MS);
  };

  useEffect(() => finish, []);

  const menu = (event, note) => {
    event.preventDefault();
    // En pantallas táctiles la pulsación larga es para arrastrar
    if (lastPointer.current === "touch" || session.current?.active) return;
    const keyboard = event.clientX === 0 && event.clientY === 0;
    const rect = event.currentTarget.getBoundingClientRect();
    latest.current.onMenu?.({note, x: keyboard ? rect.left : event.clientX, y: keyboard ? rect.top : event.clientY});
  };

  const bind = (note, layout) => ({
    onPointerDown: (event) => begin(event, note, layout),
    onContextMenu: (event) => menu(event, note),
    onDragStart: (event) => event.preventDefault(),
  });

  return {drag, bind, snapshot};
}
