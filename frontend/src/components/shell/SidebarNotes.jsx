import {memo, useMemo} from "react";
import {menuTitle, navItemActive, sectionLabel} from "../../utils/menuStyles.js";
import Icon from "../../ui/Icon.jsx";
import NoteThumb from "./NoteThumb.jsx";
import AvatarStack from "../../ui/AvatarStack.jsx";
import {useI18n} from "../../i18n/useI18n.js";

const noteButton = "flex h-11 cursor-pointer items-center gap-3 rounded-ui text-left text-sm font-bold text-ink-soft transition-colors duration-300 hover:text-ink focus-visible:outline-none active:scale-95 active:duration-100";

const NoteRow = memo(function NoteRow({note, active, onSelect, togglePinned}) {
  const {t} = useI18n();
  return (
    <li className={`relative flex items-stretch rounded-ui transition-colors duration-300 hover:bg-ink/[0.06] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ink/20 has-[:focus-visible]:outline-offset-2 ${active ? navItemActive : ""}`}>
      {note.shared_role ? <span aria-hidden="true" className="w-11 shrink-0"/> : (
        <button onClick={() => togglePinned(note.id, !note.is_pinned)} type="button" aria-label={note.is_pinned ? t("Desfijar nota") : t("Fijar nota")} className={`${noteButton} shrink-0 pl-4 pr-2 ${note.is_pinned ? "text-ink" : "text-ink-faint"}`}>
          <Icon name="pin" filled={note.is_pinned}/>
        </button>
      )}
      <button onClick={() => onSelect(note.id)} type="button" className={`${noteButton} min-w-0 flex-1 pl-1 ${note.collaborators?.length ? "pr-14" : "pr-4"}`}>
        {note.cover && <NoteThumb note={note}/>}
        <span className={`${menuTitle} min-w-0 flex-1 truncate`}>{note.title || t("Sin título")}</span>
      </button>
      {note.collaborators?.length > 0 && <AvatarStack people={note.collaborators}/>}
    </li>
  );
});

export default memo(function SidebarNotes({notes, activeId, onSelect, togglePinned}) {
  const {t} = useI18n();
  const sections = useMemo(() => [
    {title: t("Fijadas"), list: notes.filter((note) => note.is_pinned)},
    {title: t("Notas"), list: notes.filter((note) => !note.is_pinned)},
  ], [notes, t]);

  return sections.map(({title, list}) => (
    <section key={title}>
      <h2 className={`${sectionLabel} px-4 pb-2`}>{title}</h2>
      <ul className="flex flex-col gap-1">
        {list.map((note) => (
          <NoteRow key={note.id} note={note} active={note.id === activeId} onSelect={onSelect} togglePinned={togglePinned}/>
        ))}
      </ul>
    </section>
  ));
});
