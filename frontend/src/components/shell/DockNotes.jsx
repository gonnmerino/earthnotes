import {memo, useMemo} from "react";
import {menuItemActive, menuTitle, sectionLabel} from "../../utils/menuStyles.js";
import Icon from "../../ui/Icon.jsx";
import NoteThumb from "./NoteThumb.jsx";
import AvatarStack from "../../ui/AvatarStack.jsx";
import {useI18n} from "../../i18n/useI18n.js";

const row = "flex h-11 w-full cursor-pointer items-center gap-3 rounded-ui px-4 text-left transition-colors duration-300 hover:bg-ink/[0.06]";

const delay = (open, index) => ({transitionDelay: open ? `${90 + Math.min(index, 8) * 30}ms` : "0ms"});

const reveal = (open) => `transition-[opacity,translate] duration-500 ease-expo ${open ? "" : "translate-y-2 opacity-0"}`;

const DockRow = memo(function DockRow({note, active, open, index, onPick, togglePinned}) {
  const {t} = useI18n();
  return (
    <li style={delay(open, index)} className={`relative flex items-center rounded-ui transition-[background-color,opacity,translate] [transition-duration:300ms,500ms,500ms] ease-expo hover:bg-ink/[0.06] ${open ? "" : "translate-y-2 opacity-0"} ${active ? menuItemActive : ""}`}>
      {!note.shared_role && (
        <button type="button" onClick={() => togglePinned(note.id, !note.is_pinned)} aria-label={note.is_pinned ? t("Desfijar nota") : t("Fijar nota")} className={`grid h-11 w-11 shrink-0 cursor-pointer place-items-center transition-colors duration-300 hover:text-ink ${note.is_pinned ? "text-ink" : "text-ink-faint"}`}>
          <Icon name="pin" filled={note.is_pinned}/>
        </button>
      )}
      <button type="button" onClick={() => onPick(note.id)} className={`${row} min-w-0 flex-1 hover:bg-transparent ${note.shared_role ? "pl-4" : "pl-1"} ${note.collaborators?.length ? "pr-14" : ""}`}>
        <NoteThumb note={note}/>
        <span className={`${menuTitle} truncate`}>{note.title || t("Sin título")}</span>
      </button>
      {note.collaborators?.length > 0 && <AvatarStack people={note.collaborators}/>}
    </li>
  );
});

export default memo(function DockNotes({notes, activeId, notesOpen, onPick, togglePinned}) {
  const {t} = useI18n();
  const sections = useMemo(() => [
    {title: t("Fijadas"), list: notes.filter((note) => note.is_pinned)},
    {title: t("Notas"), list: notes.filter((note) => !note.is_pinned)},
  ].filter(({list}) => list.length > 0), [notes, t]);

  let order = 0;

  return (
    <div className="scroll-soft flex flex-col gap-6 overflow-y-auto">
      {sections.length === 0 && <p className="px-4 py-4 text-sm font-semibold text-ink-faint">{t("No hay notas todavía")}</p>}
      {sections.map(({title, list}) => (
        <section key={title}>
          <h2 style={delay(notesOpen, order++)} className={`${sectionLabel} px-4 pb-3 pt-1 ${reveal(notesOpen)}`}>{title}</h2>
          <ul className="flex flex-col gap-2">
            {list.map((note) => (
              <DockRow key={note.id} note={note} active={note.id === activeId} open={notesOpen} index={order++} onPick={onPick} togglePinned={togglePinned}/>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
});
