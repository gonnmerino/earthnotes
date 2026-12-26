import {memo} from "react";
import {navItem, navItemActive, sectionLabel} from "../../utils/menuStyles.js";
import NoteThumb from "./NoteThumb.jsx";
import AvatarStack from "../../ui/AvatarStack.jsx";
import useSectionDrag from "./useSectionDrag.js";
import {useI18n} from "../../i18n/useI18n.js";

const delay = (open, index) => ({transitionDelay: open ? `${90 + Math.min(index, 8) * 30}ms` : "0ms"});

const reveal = (open) => `transition-[opacity,translate] duration-500 ease-expo ${open ? "" : "translate-y-2 opacity-0"}`;

const DockRow = memo(function DockRow({note, active, open, index, dragging, dragProps, onPick, onMenu}) {
  const {t} = useI18n();
  // Clic derecho: fijar, desfijar, eliminar (como en Finder / macOS)
  const menu = (event) => {
    event.preventDefault();
    const keyboard = event.clientX === 0 && event.clientY === 0;
    const rect = event.currentTarget.getBoundingClientRect();
    onMenu({note, x: keyboard ? rect.left : event.clientX, y: keyboard ? rect.bottom : event.clientY});
  };
  return (
    <li {...dragProps} onContextMenu={menu} style={delay(open, index)} className={`relative flex items-stretch transition-[opacity,translate] duration-500 ease-expo ${open ? "" : "translate-y-2 opacity-0"} ${dragging ? "!opacity-40" : ""}`}>
      <button type="button" onClick={() => onPick(note.id)} className={`${navItem} ${active ? navItemActive : ""} min-w-0 flex-1 ${note.collaborators?.length ? "pr-14" : ""}`}>
        {note.cover && <NoteThumb note={note}/>}
        <span className="min-w-0 flex-1 truncate">{note.title || t("Sin título")}</span>
      </button>
      {note.collaborators?.length > 0 && <AvatarStack people={note.collaborators}/>}
    </li>
  );
});

export default memo(function DockNotes({notes, activeId, notesOpen, onPick, onMenu, togglePinned}) {
  const {t} = useI18n();
  const {sections, dragId, sectionProps, rowProps, dropHint} = useSectionDrag(notes, togglePinned);
  const visible = sections.filter((section) => section.list.length > 0 || dragId);

  let order = 0;

  return (
    <div className="scroll-soft flex flex-col gap-6 overflow-y-auto">
      {notes.length === 0 && <p className="px-4 py-4 text-sm font-semibold text-ink-faint">{t("No hay documentos todavía")}</p>}
      {visible.map((section) => {
        const {highlight, ...dropProps} = sectionProps(section);
        return (
          <section key={section.key} {...dropProps} className={`rounded-ui transition-colors duration-200 ${highlight ? "bg-ink/[0.05]" : ""}`}>
            <h2 style={delay(notesOpen, order++)} className={`${sectionLabel} px-4 pb-2 pt-1 ${reveal(notesOpen)}`}>{section.title}</h2>
            <ul className="flex flex-col gap-1">
              {section.list.map((note) => {
                const {dragging, ...dragProps} = rowProps(note);
                return (
                  <DockRow key={note.id} note={note} active={note.id === activeId} open={notesOpen} index={order++} dragging={dragging} dragProps={dragProps} onPick={onPick} onMenu={onMenu}/>
                );
              })}
              {section.list.length === 0 && dragId && (
                <li className="mx-4 rounded-ui border border-dashed border-line px-3 py-2 text-center text-xs font-semibold text-ink-faint">{dropHint}</li>
              )}
            </ul>
          </section>
        );
      })}
    </div>
  );
});
