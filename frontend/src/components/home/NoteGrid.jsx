import {useLayoutEffect, useRef, useState} from "react";
import {createPortal} from "react-dom";
import {useNoteDrag} from "./useNoteDrag.js";
import {summaryOf} from "../../utils/notePreview.js";
import {columnsFor, layoutOf, rowSize, rowsFor, sizeOf} from "../../utils/noteLayout.js";
import NoteCard from "./NoteCard.jsx";

const LINE_WEIGHT = 45;

const weightOf = (note) => {
  const lines = (note.content ?? "").split("\n").filter((line) => line.trim()).length;
  return Math.max(summaryOf(note).replace(/\s+/g, " ").length, lines * LINE_WEIGHT);
};

const template = (columns) => `repeat(${columns}, minmax(0, 1fr))`;

const FULL = "1 / -1";
const SIDES_FROM = 4;

const centerAt = (columns) => {
  if (columns < SIDES_FROM) return FULL;
  return `2 / span ${columns - 2}`;
};

function useHeightInRows(active) {
  const ref = useRef(null);
  const [rows, setRows] = useState(40);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!active || !element) return;
    const update = () => setRows(rowsFor(element.offsetHeight));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [active]);

  return [ref, rows];
}

export default function NoteGrid({notes, onOpen, lead, onReorder, onMenu}) {
  const columns = columnsFor(notes.length);
  const around = columns >= SIDES_FROM;
  const [leadRef, leadRows] = useHeightInRows(around);
  const gridRef = useRef(null);
  const {drag, bind} = useNoteDrag({gridRef, notes, onReorder, onMenu});
  const style = {
    "--columns-base": template(Math.min(columns, 2)),
    "--columns-md": template(Math.min(columns, 3)),
    "--columns-xl": template(Math.min(columns, 4)),
    "--columns-2xl": template(columns),
    "--lead-base": FULL,
    "--lead-md": FULL,
    "--lead-xl": FULL,
    "--lead-2xl": centerAt(columns),
    gridAutoRows: rowSize,
  };

  const grid = (
    <div ref={gridRef} style={style} className="mx-auto grid w-full max-w-(--grid-width) grid-flow-dense grid-cols-(--columns-base) gap-x-4 md:grid-cols-(--columns-md) xl:grid-cols-(--columns-xl) 2xl:grid-cols-(--columns-2xl)">
      {around && (
        <div style={{gridRow: `1 / span ${leadRows}`}} className="col-(--lead-base) md:col-(--lead-md) xl:col-(--lead-xl) 2xl:col-(--lead-2xl)">
          <div ref={leadRef} className="pb-8">{lead}</div>
        </div>
      )}
      {notes.map((note, index) => {
        const size = sizeOf(weightOf(note));
        const layout = layoutOf(note, size, columns > 1 && notes.length > 3);
        const state = drag?.note.id === note.id ? "dragging" : drag?.overId === note.id ? "target" : undefined;
        return <NoteCard key={note.id} note={note} index={index} layout={layout} onOpen={onOpen} bind={bind(note, layout)} state={state}/>;
      })}
      {drag && createPortal(
        <div style={{position: "fixed", left: drag.x - drag.offsetX, top: drag.y - drag.offsetY, width: drag.width, zIndex: 60, rotate: "2deg", scale: "1.04"}} className="pointer-events-none shadow-lift [border-radius:var(--radius-ui)]">
          <NoteCard ghost note={drag.note} index={0} layout={drag.layout} onOpen={() => {}}/>
        </div>,
        document.body,
      )}
    </div>
  );

  return around ? grid : <>{lead}{grid}</>;
}
