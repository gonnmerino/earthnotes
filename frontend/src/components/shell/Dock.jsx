import {useState} from "react";
import {useAuth} from "../../auth/AuthContext.jsx";
import {glass, menuItemActive, menuSurface, menuTitle, navItem, navItemActive, sectionLabel} from "../../utils/menuStyles.js";
import Icon from "../../ui/Icon.jsx";
import SettingsDialog from "../dialogs/SettingsDialog.jsx";
import TrashDialog from "../dialogs/TrashDialog.jsx";

const row = "flex h-11 w-full cursor-pointer items-center gap-3 rounded-ui px-4 text-left transition-colors duration-300 hover:bg-ink/[0.06]";

const item =`${navItem} max-lg:h-16 max-lg:flex-1 max-lg:flex-col max-lg:justify-center max-lg:gap-1 max-lg:px-2 max-lg:text-xs`;

export default function Dock({visible, view, notes, activeId, onOpenSidebar, onHome, onCalendar, onAdmin, onSearch, onNewNote, onSelect, onRestore, togglePinned}) {
  const {user, logout} = useAuth()
  const [panel, setPanel] = useState(null)
  const [trashOpen, setTrashOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const sections = [
    {title: "Fijadas", list: notes.filter((note) => note.is_pinned)},
    {title: "Notas", list: notes.filter((note) => !note.is_pinned)},
  ].filter(({list}) => list.length > 0)

  const closePanel = () => setPanel(null)
  const togglePanel = (name) => () => setPanel((current) => current === name ? null : name)
  const run = (action) => () => {
    closePanel()
    action()
  }
  const notesOpen = visible && panel === "notes"
  const userOpen = visible && panel === "user"

  return (
    <>
      <div
        inert={!visible}
        onKeyDown={(e) => e.key === "Escape" && closePanel()}
        className={`absolute inset-x-2 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-10 print:hidden mx-auto flex flex-col gap-2 transition duration-700 ease-spring lg:inset-x-0 lg:bottom-6 lg:w-fit ${visible ? "" : "translate-y-8 scale-90 opacity-0"}`}
      >
        {(notesOpen || userOpen) && <div onClick={closePanel} aria-hidden="true" className="fixed inset-0"/>}
        {userOpen && (
          <div role="dialog" aria-label="Cuenta" className={`${menuSurface} absolute bottom-full left-0 mb-2 flex w-64 flex-col gap-1 p-3`}>
            <p className="truncate px-4 pb-2 pt-1 text-sm font-bold text-ink">{user.name}</p>
            {user.role === "admin" && (
              <button type="button" onClick={run(onAdmin)} className={row}>
                <Icon name="users"/>
                <span className={menuTitle}>Administración</span>
              </button>
            )}
            <button type="button" onClick={run(() => setSettingsOpen(true))} className={row}>
              <Icon name="settings"/>
              <span className={menuTitle}>Configuración</span>
            </button>
            <button type="button" onClick={logout} className={row}>
              <Icon name="logout"/>
              <span className={menuTitle}>Cerrar sesión</span>
            </button>
          </div>
        )}
        {notesOpen && (
          <>
            <div role="dialog" aria-label="Notas" className={`${menuSurface} relative flex max-h-[min(30rem,60dvh)] flex-col p-3 lg:min-w-[34rem]`}>
              <div className="scroll-soft flex flex-col gap-6 overflow-y-auto">
                {sections.length === 0 && <p className="px-4 py-4 text-sm font-semibold text-ink-faint">No hay notas todavía</p>}
                {sections.map(({title, list}) => (
                  <section key={title}>
                    <h2 className={`${sectionLabel} px-4 pb-3 pt-1`}>{title}</h2>
                    <ul className="flex flex-col gap-2">
                      {list.map((note) => (
                        <li key={note.id} className={`flex items-center rounded-ui transition-colors duration-300 hover:bg-ink/[0.06] ${note.id === activeId ? menuItemActive : ""}`}>
                          {!note.shared_role && (
                            <button type="button" onClick={() => togglePinned(note.id)} aria-label={note.is_pinned ? "Desfijar nota" : "Fijar nota"} className={`grid h-11 w-11 shrink-0 cursor-pointer place-items-center transition-colors duration-300 hover:text-ink ${note.is_pinned ? "text-ink" : "text-ink-faint"}`}>
                              <Icon name="pin" filled={note.is_pinned}/>
                            </button>
                          )}
                          <button type="button" onClick={run(() => onSelect(note.id))} className={`${row} min-w-0 flex-1 hover:bg-transparent ${note.shared_role ? "pl-4" : "pl-1"}`}>
                            <span className={`${menuTitle} truncate`}>{note.title || "Sin título"}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
              <button type="button" onClick={run(() => setTrashOpen(true))} className={`${row} mt-3 shrink-0`}>
                <Icon name="trash"/>
                <span className={menuTitle}>Papelera</span>
              </button>
            </div>
          </>
        )}
        <nav aria-label="Principal" className={`${glass} relative flex items-center gap-1 rounded-ui p-2 max-lg:gap-1`}>
          <button type="button" onClick={togglePanel("user")} aria-label="Cuenta" aria-expanded={userOpen} className={`grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-ui text-sm font-extrabold transition-all duration-500 ease-expo hover:bg-ink/[0.12] active:scale-90 active:duration-100 max-lg:hidden ${userOpen ? "bg-ink/[0.14] text-ink" : "bg-ink/[0.08] text-ink-soft"}`}>
            {user.name.charAt(0).toUpperCase()}
          </button>
          <button type="button" onClick={onOpenSidebar} aria-label="Mostrar barra lateral" className={`${item} max-lg:hidden lg:w-11 lg:justify-center lg:px-0`}>
            <Icon name="panel"/>
          </button>
          <span aria-hidden="true" className="mx-1 h-6 w-px shrink-0 bg-ink/10 max-lg:hidden"/>
          <button type="button" onClick={run(onHome)} className={`${item} ${view === "home" ? navItemActive : ""}`}>
            <Icon name="sun"/>Hoy
          </button>
          <button type="button" onClick={togglePanel("notes")} aria-expanded={notesOpen} className={`${item} ${notesOpen ? navItemActive : ""}`}>
            <Icon name="notebook"/>Notas
          </button>
          <button type="button" onClick={run(onCalendar)} className={`${item} ${view === "calendar" ? navItemActive : ""}`}>
            <Icon name="calendar"/>Calendario
          </button>
          <button type="button" onClick={run(onSearch)} className={item}>
            <Icon name="search"/>Buscar
            <kbd className="rounded-ui bg-ink/[0.07] px-2 py-1 text-xs font-bold text-ink-faint max-lg:hidden">Ctrl Space</kbd>
          </button>
          <span aria-hidden="true" className="mx-1 h-6 w-px shrink-0 bg-ink/10 max-lg:hidden"/>
          <button type="button" onClick={run(onNewNote)} aria-label="Nueva nota" className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-ui bg-ink text-on-ink transition-all duration-500 ease-expo hover:scale-110 active:scale-90 active:duration-100 max-lg:h-16 max-lg:w-14">
            <Icon name="plus"/>
          </button>
        </nav>
      </div>
      <TrashDialog open={trashOpen} onClose={() => setTrashOpen(false)} onRestore={onRestore}/>
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)}/>
    </>
  );
}
