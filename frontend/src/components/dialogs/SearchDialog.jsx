import {useEffect, useRef, useState} from "react";
import {glass, navItem, navItemActive} from "../../utils/menuStyles.js";
import Icon from "../../ui/Icon.jsx";
import NoteThumb from "../shell/NoteThumb.jsx";
import {useI18n} from "../../i18n/useI18n.js";

export default function SearchDialog({notes, onSelect, onClose}) {
  const {t} = useI18n();
  const dialogRef = useRef(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const results = notes.filter((note) => note.title.toLowerCase().includes(query.toLowerCase())).slice(0, 8);

  useEffect(() => {
    dialogRef.current.showModal();
  }, []);

  const handleKeyDown = (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((active + 1) % Math.max(results.length, 1));
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((active - 1 + results.length) % Math.max(results.length, 1));
    }
    if (event.key === "Enter" && results[active]) onSelect(results[active].id);
  };

  const handleCancel = (e) => {
    e.preventDefault();
    onClose();
  };

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={handleCancel}
      onClick={handleBackdropClick}
      aria-label={t("Buscar documentos")}
      className={`${glass} mx-auto mt-[8vh] mb-auto w-[calc(100%-1.5rem)] max-w-xl rounded-ui p-2 text-ink backdrop:bg-ink/30 backdrop:backdrop-blur-sm open:animate-sheet sm:mt-[15vh]`}
    >
      <div className="flex items-center gap-3 px-4 text-ink-faint">
        <Icon name="search" size={24}/>
        <input
          autoFocus
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={handleKeyDown}
          placeholder={t("Buscar en tus documentos")}
          aria-label={t("Buscar en tus documentos")}
          className="h-16 w-full bg-transparent text-xl font-semibold text-ink outline-none placeholder:text-ink-faint"
        />
      </div>

      {results.length > 0 ? (
        <ul className="scroll-soft mt-1 max-h-80 overflow-y-auto border-t border-line pt-2">
          {results.map((note, index) => (
            <li key={note.id}>
              <button
                type="button"
                onClick={() => onSelect(note.id)}
                onMouseEnter={() => setActive(index)}
                className={`${navItem} w-full ${index === active ? navItemActive : ""}`}
              >
                <NoteThumb note={note}/>
                <span className="truncate">{note.title || t("Sin título")}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-t border-line px-4 py-6 text-center text-sm text-ink-faint">{t("No hay documentos que coincidan")}</p>
      )}
    </dialog>
  );
}
