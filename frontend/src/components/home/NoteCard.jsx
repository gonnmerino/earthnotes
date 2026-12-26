import {useState} from "react";
import {thumbSrc} from "../../utils/images.js";
import {isTransitioning, originOf} from "../../utils/viewTransition.js";
import {useI18n} from "../../i18n/useI18n.js";
import NotePreview from "./NotePreview.jsx";

const card = "group relative flex w-full cursor-pointer flex-col overflow-hidden rounded-ui text-left transition-[transform,scale,box-shadow] duration-500 ease-expo hover:-translate-y-1 hover:shadow-lift active:scale-[0.97] active:duration-100 [-webkit-touch-callout:none] select-none";

const STATES = {
  dragging: "!scale-[0.97] opacity-30",
  target: "outline-2 outline-offset-4 outline-ink/50 !scale-[1.02]",
};

// `ghost` es la copia que sigue al puntero mientras se arrastra: no abre el documento ni se anima
const MOVE_EASE = "var(--ease-expo)"; // sin rebote: la curva spring sobrepasa el destino

export default function NoteCard({note, index, layout, moving = false, onOpen, bind, state, ghost = false}) {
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
    // Misma velocidad y curva suave que el panel de documentos de la barra
    transition: moving ? `transform 800ms ${MOVE_EASE}, height 800ms ${MOVE_EASE}` : undefined,
  };
  const cardStyle = {height: "100%", animationDelay: ghost ? undefined : `${delay}ms`};
  const entry = rise && !ghost ? "animate-rise" : "";
  const open = (event) => onOpen(note, originOf(event));
  // Las portadas no se levantan: el hover cambia el tono de la imagen, no la posición de la tarjeta
  const className = `${cover ? card.replace(" hover:-translate-y-1", "") : card} ${entry} ${state ? STATES[state] : ""} ${cover ? "bg-tint shadow-soft" : "bg-surface p-5 shadow-soft ring-1 ring-line"}`;

  const face = cover ? (
    <button type="button" data-note-id={note.id} onClick={open} onAnimationEnd={settle} aria-label={title} style={cardStyle} className={className}>
      <img src={thumbSrc(cover.id)} alt="" loading="lazy" draggable={false} className="absolute inset-0 size-full object-cover saturate-[0.82] brightness-[0.97] transition-[filter] duration-[1200ms] ease-[cubic-bezier(0.28,0.11,0.32,1)] group-hover:saturate-100 group-hover:brightness-100"/>
    </button>
  ) : (
    <button type="button" data-note-id={note.id} onClick={open} onAnimationEnd={settle} aria-label={title} style={cardStyle} className={className}>
      <NotePreview note={note}/>
    </button>
  );

  if (ghost) return <div style={{height: layout.height}} className="pointer-events-none">{face}</div>;

  return (
    <div style={wrapper} {...bind}>
      {face}
    </div>
  );
}
