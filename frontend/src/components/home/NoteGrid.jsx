import {useEffect, useLayoutEffect, useMemo, useRef, useState} from "react";
import {createPortal} from "react-dom";
import {useNoteDrag} from "./useNoteDrag.js";
import {useNoteResize} from "./useNoteResize.js";
import {GAP, SIDES_FROM, SIDES_VIEWPORT, columnsAt, columnsFor, heightFor, place} from "../../utils/noteLayout.js";
import NoteCard from "./NoteCard.jsx";

function useViewportWidth() {
  const [width, setWidth] = useState(() => window.innerWidth);
  useEffect(() => {
    const update = () => setWidth(window.innerWidth);
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return width;
}

function useSize(active, key) {
  const ref = useRef(null);
  const [size, setSize] = useState({width: 0, height: 0});

  useLayoutEffect(() => {
    const element = ref.current;
    if (!active || !element) return;
    const update = () => setSize((current) => current.width === element.clientWidth && current.height === element.offsetHeight ? current : {width: element.clientWidth, height: element.offsetHeight});
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [active, key]);

  return [ref, size];
}

export default function NoteGrid({notes, sizes, onOpen, lead, onReorder, onResize, onMenu}) {
  const columns = columnsFor(notes.length);
  const viewport = useViewportWidth();
  const cols = columnsAt(viewport, columns);
  // En pantallas muy anchas el saludo va en el medio y las notas lo rodean; si no, va arriba
  const sides = columns >= SIDES_FROM && viewport >= SIDES_VIEWPORT;

  const [gridRef, {width}] = useSize(true);
  const [leadRef, {height: leadHeight}] = useSize(sides && width > 0, width);
  const [moving, setMoving] = useState(false);
  const {drag, bind} = useNoteDrag({gridRef, notes, onReorder, onMenu});
  const {resize, start} = useNoteResize({onResize});

  // Recién después de la primera pintura las tarjetas se animan al cambiar de lugar
  const measured = width > 0;
  useEffect(() => {
    if (!measured) return;
    const frame = requestAnimationFrame(() => setMoving(true));
    return () => cancelAnimationFrame(frame);
  }, [measured]);

  const columnWidth = width > 0 ? (width - GAP * (cols - 1)) / cols : 0;
  const heights = useMemo(() => notes.map((note) => heightFor(note, sizes)), [notes, sizes]);
  const {positions, bottom} = useMemo(() => {
    const offsets = Array.from({length: cols}, (_, column) => sides && column > 0 && column < cols - 1 ? leadHeight : 0);
    return place(heights, offsets);
  }, [heights, cols, sides, leadHeight]);

  const grid = (
    <div ref={gridRef} style={{height: width > 0 ? Math.max(bottom, sides ? leadHeight : 0) : undefined}} className="relative mx-auto w-full max-w-(--grid-width)">
      {sides && width > 0 && (
        <div ref={leadRef} style={{position: "absolute", top: 0, left: columnWidth + GAP, width: (cols - 2) * columnWidth + (cols - 3) * GAP}} className="pb-8">{lead}</div>
      )}
      {width > 0 && notes.map((note, index) => {
        const {column, y} = positions[index];
        const layout = {x: column * (columnWidth + GAP), y, width: columnWidth, height: heights[index]};
        const state = drag?.note.id === note.id ? "dragging" : drag?.overId === note.id ? "target" : undefined;
        return <NoteCard key={note.id} note={note} index={index} layout={layout} moving={moving} onOpen={onOpen} bind={bind(note, layout)} onResizeStart={(event) => start(event, note, layout)} state={state}/>;
      })}
      {resize && createPortal(
        <div style={{position: "fixed", left: resize.left, top: resize.top, width: resize.width, height: resize.height, zIndex: 60}} className="pointer-events-none border-2 border-dashed border-ink/50 bg-ink/5 transition-[height] duration-100 [border-radius:var(--radius-ui)]"/>,
        document.body,
      )}
      {drag && createPortal(
        <div style={{position: "fixed", left: drag.x - drag.offsetX, top: drag.y - drag.offsetY, width: drag.width, zIndex: 60, rotate: "2deg", scale: "1.04"}} className="pointer-events-none shadow-lift [border-radius:var(--radius-ui)]">
          <NoteCard ghost note={drag.note} index={0} layout={drag.layout} onOpen={() => {}}/>
        </div>,
        document.body,
      )}
    </div>
  );

  return sides ? grid : <>{lead}{grid}</>;
}
