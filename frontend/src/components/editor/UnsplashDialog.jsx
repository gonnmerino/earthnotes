import {useEffect, useRef, useState} from "react";
import {searchUnsplash} from "../../utils/images.js";
import {btnSoft, glass} from "../../utils/menuStyles.js";
import Icon from "../../ui/Icon.jsx";
import {useI18n} from "../../i18n/useI18n.js";

const SEARCH_DELAY_MS = 400;

export default function UnsplashDialog({onPick, onClose}) {
  const {t} = useI18n();
  const dialogRef = useRef(null);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [photos, setPhotos] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [picking, setPicking] = useState(null);
  const [error, setError] = useState("");
  const term = query.trim();

  useEffect(() => {
    dialogRef.current.showModal();
  }, []);

  useEffect(() => {
    if (!term) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const data = await searchUnsplash(term, page, controller.signal);
        setPhotos((current) => page === 1 ? data.photos : [...current, ...data.photos]);
        setHasMore(data.has_more);
      } catch (e) {
        if (!controller.signal.aborted) setError(e.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, page === 1 ? SEARCH_DELAY_MS : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, page]);

  const pick = async (photo) => {
    if (picking) return;
    setPicking(photo.id);
    setError("");
    try {
      await onPick(photo);
      onClose();
    } catch (e) {
      setError(e.message);
      setPicking(null);
    }
  };

  const handleCancel = (event) => {
    event.preventDefault();
    if (!picking) onClose();
  };

  const handleBackdropClick = (event) => {
    if (event.target === event.currentTarget && !picking) onClose();
  };

  const shown = term ? photos : [];

  return (
    <dialog
      ref={dialogRef}
      onCancel={handleCancel}
      onClick={handleBackdropClick}
      aria-label={t("Buscar fotos en Unsplash")}
      className={`${glass} mx-auto mt-[6vh] mb-auto w-[calc(100%-1.5rem)] max-w-2xl rounded-ui p-2 text-ink backdrop:bg-ink/30 backdrop:backdrop-blur-sm open:animate-sheet sm:mt-[10vh]`}
    >
      <div className="flex items-center gap-3 px-4 text-ink-faint">
        <Icon name="search" size={24}/>
        <input
          autoFocus
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setPage(1);
          }}
          placeholder={t("Buscar fotos en Unsplash")}
          aria-label={t("Buscar fotos en Unsplash")}
          className="h-16 w-full bg-transparent text-xl font-semibold text-ink outline-none placeholder:text-ink-faint"
        />
      </div>

      <div className="scroll-soft max-h-[60dvh] overflow-y-auto border-t border-line p-2">
        {shown.length > 0 && (
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {shown.map((photo) => (
              <li key={photo.id}>
                <button
                  type="button"
                  onClick={() => pick(photo)}
                  disabled={Boolean(picking)}
                  aria-label={photo.alt || t("Foto de {author}", {author: photo.author})}
                  style={{backgroundColor: photo.color}}
                  className={`group relative block aspect-[4/3] w-full cursor-pointer overflow-hidden rounded-ui transition-[transform,scale,color,background-color,box-shadow] duration-500 ease-expo hover:scale-[1.02] active:scale-95 active:duration-100 disabled:cursor-default ${picking === photo.id ? "animate-pulse" : ""} ${picking && picking !== photo.id ? "opacity-40" : ""}`}
                >
                  <img src={photo.thumb} alt="" loading="lazy" className="size-full object-cover"/>
                  <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/50 to-transparent px-3 pb-2 pt-6 text-left text-xs font-semibold text-white opacity-0 transition-opacity duration-300 group-hover:opacity-100">{photo.author}</span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {!term && <p className="px-4 py-8 text-center text-sm text-ink-faint">{t("Escribí algo para buscar fotos")}</p>}
        {term && !loading && !error && shown.length === 0 && <p className="px-4 py-8 text-center text-sm text-ink-faint">{t("No hay fotos para esa búsqueda")}</p>}
        {loading && <p className="px-4 py-6 text-center text-sm font-semibold text-ink-faint">{t("Buscando…")}</p>}
        {error && <p role="alert" className="px-4 py-4 text-center text-sm font-semibold text-red-600">{error}</p>}

        {hasMore && !loading && (
          <button type="button" onClick={() => setPage(page + 1)} className={`${btnSoft} mx-auto mt-3 flex`}>{t("Ver más")}</button>
        )}
      </div>

      <p className="border-t border-line px-4 pt-3 pb-2 text-center text-xs text-ink-faint">
        {t("Fotos de")} <a href="https://unsplash.com/?utm_source=my-editor&utm_medium=referral" target="_blank" rel="noreferrer" className="cursor-pointer font-bold underline">Unsplash</a>
      </p>
    </dialog>
  );
}
