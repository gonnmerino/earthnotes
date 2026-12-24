import {useEffect, useRef, useState} from "react";
import {apiFetch} from "../../utils/client.js";
import {useI18n} from "../../i18n/useI18n.js";

const VOLUME = 0.5;
const FADE_IN_MS = 4500;
const FADE_OUT_MS = 800;
const FADE_STEP_MS = 50;

// Reproductor de una canción aleatoria del artista de la nota (previews de 30 s de iTunes)
export default function NotePlayer({noteId, artist, settled = true}) {
  const {t} = useI18n();
  const audioRef = useRef(null);
  const fadeRef = useRef(0);
  const trackRef = useRef(null);
  // Cada vez que cambia la nota o el artista (y al desmontar) se invalida la sesión anterior:
  // una búsqueda que llega tarde no debe crear un audio que nadie puede pausar
  const sessionRef = useRef(0);
  const [track, setTrack] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState("");
  // En móvil se oculta al bajar y vuelve al subir, para no quitarle espacio a la lectura
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let last = 0;
    const onScroll = (event) => {
      // El scroll de la nota ocurre en <main>; el resto de los scrolls no cuentan
      if (event.target?.tagName !== "MAIN") return;
      const top = event.target.scrollTop;
      const delta = top - last;
      last = top;
      if (top <= 0) setHidden(false);
      else if (delta > 6) setHidden(true);
      else if (delta < -6) setHidden(false);
    };
    document.addEventListener("scroll", onScroll, {capture: true, passive: true});
    return () => document.removeEventListener("scroll", onScroll, {capture: true});
  }, []);

  // Al minimizar la app o cambiar de pestaña se pausa; al volver queda en pausa hasta que el usuario le dé play
  useEffect(() => {
    const onVisibility = () => {
      if (!document.hidden) return;
      clearInterval(fadeRef.current);
      audioRef.current?.pause();
      setPlaying(false);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const fade = (from, to, ms, done) => {
    clearInterval(fadeRef.current);
    const audio = audioRef.current;
    if (!audio) return done?.();
    const steps = Math.max(1, ms / FADE_STEP_MS);
    let step = 0;
    fadeRef.current = setInterval(() => {
      step += 1;
      // Curva suave (smoothstep): arranca y termina despacio, sin saltos audibles
      const progress = step / steps;
      const eased = progress * progress * (3 - 2 * progress);
      audio.volume = Math.max(0, Math.min(1, from + (to - from) * eased));
      if (step >= steps) {
        clearInterval(fadeRef.current);
        done?.();
      }
    }, FADE_STEP_MS);
  };

  const start = async (session) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = 0;
    try {
      await audio.play();
      if (session !== sessionRef.current) {
        audio.pause();
        return;
      }
      setPlaying(true);
      fade(0, VOLUME, FADE_IN_MS);
    } catch {
      // El navegador bloquea el audio hasta que el usuario toque algo
      setPlaying(false);
    }
  };

  const loadTrack = async (session) => {
    const current = () => session === sessionRef.current;
    const exclude = trackRef.current?.id ?? "";
    const params = new URLSearchParams({artist: artist.name, exclude});
    const res = await apiFetch(`/music/random?${params}`);
    if (!current()) return;
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      if (current()) setError(data.error ?? t("No se pudo cargar la música"));
      return;
    }
    const next = await res.json();
    if (!current()) return;
    setError("");
    trackRef.current = next;
    setTrack(next);
    audioRef.current?.pause();
    const audio = new Audio(next.preview);
    audio.onended = () => loadTrack(session);
    audioRef.current = audio;
    await start(session);
  };

  // Al cambiar de nota o de artista: se apaga suave lo que suena y se busca otra canción
  useEffect(() => {
    if (!artist) return undefined;
    const session = ++sessionRef.current;
    trackRef.current = null;
    loadTrack(session);
    return () => {
      sessionRef.current++;
      const audio = audioRef.current;
      fade(audio?.volume ?? 0, 0, FADE_OUT_MS, () => audio?.pause());
      audioRef.current = null;
      setPlaying(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noteId, artist?.name]);

  if (!artist) return null;

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      fade(audio.volume, 0, 300, () => audio.pause());
      setPlaying(false);
    } else {
      start(sessionRef.current);
    }
  };

  return (
    // Fila compacta debajo del título; en pantallas muy anchas se convierte en un recuadro fijo a la derecha.
    // Posición igual a la barra superior: borde derecho = px-6 (24px) y separación con los botones = gap-2 (8px) bajo su borde (barra h-16, botones h-11 centrados: bottom 54px)
    <div className={`print:hidden flex items-center gap-3 rounded-ui bg-tint p-2 pr-3 transition-[opacity,translate] duration-500 ${settled ? "" : "opacity-0"} ${hidden ? "max-lg:translate-y-[calc(100%+8rem)] max-lg:z-0" : "max-lg:z-20"} max-lg:fixed max-lg:inset-x-3 max-lg:bottom-[calc(6.5rem+env(safe-area-inset-bottom))] max-lg:mx-auto max-lg:max-w-[41.5rem] max-lg:bg-surface max-lg:shadow-lift max-lg:ring-1 max-lg:ring-line 2xl:fixed 2xl:right-6 2xl:top-[62px] 2xl:w-[16.5rem] 2xl:flex-col 2xl:items-stretch 2xl:gap-3 2xl:overflow-hidden 2xl:p-0`}>
      {track?.artwork ? (
        <img src={track.artwork} alt="" className="size-10 shrink-0 rounded-ui object-cover 2xl:size-auto 2xl:aspect-square 2xl:w-full 2xl:rounded-t-ui 2xl:rounded-b-none"/>
      ) : (
        <span className="size-10 shrink-0 rounded-ui bg-line 2xl:size-auto 2xl:aspect-square 2xl:w-full 2xl:rounded-t-ui 2xl:rounded-b-none"/>
      )}
      <div className="min-w-0 flex-1 2xl:flex-none 2xl:px-3 2xl:pt-1">
        <p className="truncate text-sm font-bold text-ink">{error || track?.title || artist.name}</p>
        <p className="truncate text-xs text-ink-faint">{artist.name} · {t("Vista previa de iTunes")}</p>
      </div>
      <div className="flex items-center gap-3 2xl:justify-between 2xl:px-3 2xl:pb-3">
        <button type="button" onClick={toggle} disabled={!track} aria-label={playing ? t("Pausar") : t("Reproducir")} className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full bg-ink text-sm text-on-ink disabled:opacity-40">
          {playing ? "❚❚" : "▶"}
        </button>
        <button type="button" onClick={() => loadTrack()} aria-label={t("Otra canción")} className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-ink-soft hover:bg-ink/[0.06]">
          ↻
        </button>
      </div>
    </div>
  );
}
