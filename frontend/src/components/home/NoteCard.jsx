import {useState} from "react";
import {thumbSrc} from "../../utils/images.js";
import {heightOf} from "../../utils/noteLayout.js";
import {isTransitioning, originOf} from "../../utils/viewTransition.js";
import NotePreview from "./NotePreview.jsx";

const card = "group relative flex w-full cursor-pointer flex-col overflow-hidden rounded-ui text-left transition-all duration-500 ease-expo hover:-translate-y-1 hover:shadow-lift active:scale-[0.97] active:duration-100";

export default function NoteCard({note, index, layout, onOpen}) {
  const cover = note.cover;
  const title = note.title || "Sin título";
  const [rise] = useState(() => !isTransitioning());
  const wrapper = {gridRow: `span ${layout.rows}`, gridColumn: layout.wide ? "span 2" : undefined};
  const cardStyle = {height: heightOf(layout.rows), animationDelay: `${Math.min(index, 12) * 40}ms`};
  const entry = rise ? "animate-rise" : "";
  const open = (event) => onOpen(note, originOf(event));

  if (cover) {
    return (
      <div style={wrapper}>
        <button type="button" data-note-id={note.id} onClick={open} aria-label={title} style={cardStyle} className={`${card} ${entry} bg-tint shadow-soft`}>
          <img src={thumbSrc(cover.id)} alt="" loading="lazy" className="absolute inset-0 size-full object-cover transition-transform duration-800 ease-expo group-hover:scale-[1.05]"/>
        </button>
      </div>
    );
  }

  return (
    <div style={wrapper}>
      <button type="button" data-note-id={note.id} onClick={open} aria-label={title} style={cardStyle} className={`${card} ${entry} bg-surface p-5 shadow-soft ring-1 ring-line`}>
        <NotePreview note={note}/>
      </button>
    </div>
  );
}
