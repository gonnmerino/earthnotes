import {useState} from "react";
import {thumbSrc} from "../../utils/images.js";
import {heightOf} from "../../utils/noteLayout.js";
import {isTransitioning, originOf} from "../../utils/viewTransition.js";
import {useI18n} from "../../i18n/useI18n.js";
import NotePreview from "./NotePreview.jsx";

const card = "group relative flex w-full cursor-pointer flex-col overflow-hidden rounded-ui text-left transition-all duration-500 ease-expo hover:-translate-y-1 hover:shadow-lift active:scale-[0.97] active:duration-100 [-webkit-touch-callout:none] select-none";

const STATES = {
  dragging: "!scale-[0.97] opacity-30",
  target: "outline-2 outline-offset-4 outline-ink/50 !scale-[1.02]",
};

// `ghost` es la copia que sigue al puntero mientras se arrastra: no abre la nota ni se anima
export default function NoteCard({note, index, layout, onOpen, bind, state, ghost = false}) {
  const {t} = useI18n();
  const cover = note.cover;
  const title = note.title || t("Sin título");
  const [rise, setRise] = useState(() => !isTransitioning());
  const [delay] = useState(() => Math.min(index, 12) * 40);
  // Al terminar la entrada se quita la animación: si no, al reordenar React mueve el nodo en el DOM y el navegador la repite
  const settle = (event) => event.target === event.currentTarget && setRise(false);
  const wrapper = {gridRow: `span ${layout.rows}`, gridColumn: layout.wide ? "span 2" : undefined};
  const cardStyle = {height: heightOf(layout.rows), animationDelay: ghost ? undefined : `${delay}ms`};
  const entry = rise && !ghost ? "animate-rise" : "";
  const open = (event) => onOpen(note, originOf(event));
  const className = `${card} ${entry} ${state ? STATES[state] : ""} ${cover ? "bg-tint shadow-soft" : "bg-surface p-5 shadow-soft ring-1 ring-line"}`;

  const face = cover ? (
    <button type="button" data-note-id={note.id} onClick={open} onAnimationEnd={settle} aria-label={title} style={cardStyle} className={className}>
      <img src={thumbSrc(cover.id)} alt="" loading="lazy" draggable={false} className="absolute inset-0 size-full object-cover transition-transform duration-800 ease-expo group-hover:scale-[1.05]"/>
    </button>
  ) : (
    <button type="button" data-note-id={note.id} onClick={open} onAnimationEnd={settle} aria-label={title} style={cardStyle} className={className}>
      <NotePreview note={note}/>
    </button>
  );

  if (ghost) return <div style={{height: cardStyle.height}} className="pointer-events-none">{face}</div>;

  return (
    <div style={wrapper} data-flip={note.id} {...bind}>
      {face}
    </div>
  );
}
