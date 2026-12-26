import {memo} from "react";
import {navItem, navItemActive, sectionLabel} from "../../utils/menuStyles.js";
import NoteThumb from "./NoteThumb.jsx";
import AvatarStack from "../../ui/AvatarStack.jsx";
import useSectionDrag from "./useSectionDrag.js";
import {useI18n} from "../../i18n/useI18n.js";

const NoteRow = memo(function NoteRow({note, active, dragging, onSelect, onMenu, dragProps}) {
  const {t} = useI18n();
  // Clic derecho: fijar, desfijar, eliminar (como en Finder / macOS)
  const menu = (event) => {
    event.preventDefault();
    const keyboard = event.clientX === 0 && event.clientY === 0;
    const rect = event.currentTarget.getBoundingClientRect();
    onMenu({note, x: keyboard ? rect.left : event.clientX, y: keyboard ? rect.bottom : event.clientY});
  };
  return (
    <li {...dragProps} onContextMenu={menu} className={`relative flex items-stretch transition-opacity duration-200 ${dragging ? "opacity-40" : ""}`}>
      <button onClick={() => onSelect(note.id)} type="button" className={`${navItem} ${active ? navItemActive : ""} min-w-0 flex-1 ${note.collaborators?.length ? "pr-14" : ""}`}>
        {note.cover && <NoteThumb note={note}/>}
        <span className="min-w-0 flex-1 truncate">{note.title || t("Sin título")}</span>
      </button>
      {note.collaborators?.length > 0 && <AvatarStack people={note.collaborators}/>}
    </li>
  );
});

export default memo(function SidebarNotes({notes, activeId, onSelect, onMenu, togglePinned}) {
  const {sections, dragId, sectionProps, rowProps, dropHint} = useSectionDrag(notes, togglePinned);

  // Una sección vacía solo aparece mientras se arrastra una nota, para poder soltarla ahí
  return sections.filter((section) => section.list.length > 0 || dragId).map((section) => {
    const {highlight, ...dropProps} = sectionProps(section);
    return (
      <section key={section.key} {...dropProps} className={`rounded-ui transition-colors duration-200 ${highlight ? "bg-ink/[0.05]" : ""}`}>
        <h2 className={`${sectionLabel} px-4 pb-2`}>{section.title}</h2>
        <ul className="flex flex-col gap-1">
          {section.list.map((note) => {
            const {dragging, ...dragProps} = rowProps(note);
            return (
              <NoteRow key={note.id} note={note} active={note.id === activeId} dragging={dragging} dragProps={dragProps} onSelect={onSelect} onMenu={onMenu}/>
            );
          })}
          {section.list.length === 0 && dragId && (
            <li className="mx-4 rounded-ui border border-dashed border-line px-3 py-2 text-center text-xs font-semibold text-ink-faint">{dropHint}</li>
          )}
        </ul>
      </section>
    );
  });
});
