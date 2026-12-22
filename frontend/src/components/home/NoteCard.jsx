import {useState} from "react";
import {thumbSrc} from "../../utils/images.js";
import {isTransitioning, originOf} from "../../utils/viewTransition.js";
import {useI18n} from "../../i18n/useI18n.js";
import NotePreview from "./NotePreview.jsx";

const card = "group relative flex w-full cursor-pointer flex-col overflow-hidden rounded-ui text-left transition-all duration-500 ease-expo hover:-translate-y-1 hover:shadow-lift active:scale-[0.97] active:duration-100 [-webkit-touch-callout:none] select-none";

const STATES = {
  dragging: "!scale-[0.97] opacity-30",
  target: "outline-2 outline-offset-4 outline-ink/50 !scale-[1.02]",
};

// `ghost` es la copia que sigue al puntero mientras se arrastra: no abre la nota ni se anima
const EXPO = "cubic-bezier(0.16, 1, 0.3, 1)";

export default function NoteCard({note, index, layout, moving = false, onOpen, bind, onResizeStart, state, ghost = false}) {
  const {t} = useI18n();
  const cover = note.cover;
  const title = note.title || t("Sin título");
  const [rise, setRise] = useState(() => !isTransitioning());
  const [delay] = useState(() => Math.min(index, 12) * 40);
  // Al terminar la entrada se quita la animación: si no, al reordenar React mueve el nodo en el DOM y el navegador la repite
  const settle = (event) => event.target === event.currentTarget && setRise(false);
  const wrapper = {
    position: "absolute",
    left: 0,
    top: 0,
    width: layout.width,
    height: layout.height,
    transform: `translate(${layout.x}px, ${layout.y}px)`,
    transition: moving ? `transform 600ms ${EXPO}, height 400ms ${EXPO}` : undefined,
  };
  const cardStyle = {height: "100%", animationDelay: ghost ? undefined : `${delay}ms`};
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

  if (ghost) return <div style={{height: layout.height}} className="pointer-events-none">{face}</div>;

  return (
    <div style={wrapper} className="group/card" {...bind}>
      {face}
      <span
        aria-hidden="true"
        onPointerDown={onResizeStart}
        title={t("Cambiar tamaño")}
        className="absolute bottom-1 left-1/2 z-10 flex h-6 w-14 -translate-x-1/2 cursor-ns-resize touch-none items-center justify-center text-ink-faint opacity-0 transition-opacity duration-200 hover:text-ink group-hover/card:opacity-100 [@media(hover:none)]:hidden"
      >
        <span className="h-1 w-8 rounded-full bg-current opacity-60"/>
      </span>
    </div>
  );
}
