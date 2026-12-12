import {iconButton, menuItemCompact, menuSurface, menuTitle, navItem, navItemActive, sectionLabel} from "../../utils/menuStyles.js";
import {useAuth} from "../../auth/AuthContext.jsx";
import {useState} from "react";
import Brand from "../../ui/Brand.jsx";
import Icon from "../../ui/Icon.jsx";
import SettingsDialog from "../dialogs/SettingsDialog.jsx";
import TrashDialog from "../dialogs/TrashDialog.jsx";

const noteButton = "flex h-11 cursor-pointer items-center gap-3 rounded-ui text-left text-sm font-bold text-ink-soft transition-colors duration-300 hover:text-ink focus-visible:outline-none active:scale-95 active:duration-100";

export default function Sidebar({open, view, notes, activeId, onClose, onSearch, onSelect, onHome, onCalendar, onAdmin, onNewNote, togglePinned, onRestore}) {
  const {user, logout} = useAuth()
  const [trashOpen, setTrashOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const sections = [
    {title: "Fijadas", list: notes.filter((note) => note.is_pinned)},
    {title: "Notas", list: notes.filter((note) => !note.is_pinned)},
  ]

  return (
    <>
      <div
        onClick={onClose}
        aria-hidden="true"
        className={`fixed inset-0 z-30 bg-ink/40 print:hidden transition-opacity duration-700 ease-expo lg:hidden ${open ? "" : "pointer-events-none opacity-0"}`}
      />
      <aside
        aria-label="Barra lateral"
        inert={!open}
        className={`fixed inset-y-0 left-0 z-40 print:hidden w-[85vw] max-w-80 transition-[translate,visibility] duration-700 ease-expo lg:static lg:z-auto lg:max-w-none lg:shrink-0 lg:translate-x-0 lg:overflow-hidden lg:transition-[width] ${open ? "lg:w-72" : "-translate-x-full max-lg:invisible lg:w-0"}`}>
        <div className={`flex h-full w-full flex-col p-3 transition-[translate,opacity] duration-700 ease-expo lg:w-72 lg:pr-0 ${open ? "" : "lg:-translate-x-full lg:opacity-0"}`}>
          <div className="flex min-h-0 flex-1 flex-col rounded-ui border border-ink/10 bg-surface p-2 shadow-md lg:bg-surface/80">
            <header className="flex items-center justify-between gap-3 py-2 pl-2">
              <Brand/>
              <button type="button" onClick={onClose} aria-label="Ocultar barra lateral" className={iconButton}>
                <Icon name="panel"/>
              </button>
            </header>

            <button type="button" onClick={onSearch} className={`${navItem} mb-4 mt-2 border border-ink/10 bg-surface/60`}>
              <Icon name="search"/>
              Buscar
              <kbd className="ml-auto rounded-ui bg-ink/[0.07] px-2 py-1 text-xs font-bold text-ink-faint max-lg:hidden">Ctrl Space</kbd>
            </button>

            <nav aria-label="Páginas" className="scroll-soft flex flex-1 flex-col gap-6 overflow-y-auto">
              <div className="flex flex-col gap-1">
                <button onClick={onHome} type="button" className={`${navItem} ${view === "home" ? navItemActive : ""}`}>
                  <Icon name="sun"/>
                  Hoy
                </button>
                <button onClick={onCalendar} type="button" className={`${navItem} ${view === "calendar" ? navItemActive : ""}`}>
                  <Icon name="calendar"/>
                  Calendario
                </button>
                <button onClick={onNewNote} type="button" className={navItem}>
                  <Icon name="plus"/>
                  Nueva nota
                </button>
              </div>

              {sections.map(({title, list}) => (
                <section key={title}>
                  <h2 className={`${sectionLabel} px-4 pb-2`}>{title}</h2>
                  <ul className="flex flex-col gap-1">
                    {list.map((note) => (
                      <li key={note.id} className={`flex items-stretch rounded-ui transition-colors duration-300 hover:bg-ink/[0.06] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ink/20 has-[:focus-visible]:outline-offset-2 ${note.id === activeId ? navItemActive : ""}`}>
                        {!note.shared_role && (
                          <button onClick={() => togglePinned(note.id)} type="button" aria-label={note.is_pinned ? "Desfijar nota" : "Fijar nota"} className={`${noteButton} shrink-0 px-3 ${note.is_pinned ? "text-ink" : "text-ink-faint"}`}>
                            <Icon name="pin" filled={note.is_pinned}/>
                          </button>
                        )}
                        <button onClick={() => onSelect(note.id)} type="button" className={`${noteButton} min-w-0 flex-1 pr-4 ${note.shared_role ? "pl-4" : "pl-1"}`}>
                          <span className={`${menuTitle} truncate`}>{note.title || "Sin título"}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </nav>

            <button onClick={() => setTrashOpen(true)} type="button" className={`${navItem} my-2`}>
              <Icon name="trash"/>
              Papelera
            </button>

            <TrashDialog open={trashOpen} onClose={() => setTrashOpen(false)} onRestore={onRestore}/>

            <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)}/>

            <footer className="group relative border-t border-ink/10 pt-2">
              <div className="absolute inset-x-0 bottom-full hidden pb-2 group-focus-within:block group-hover:block">
                <div className={`${menuSurface} flex flex-col gap-1`}>
                  {user.role === "admin" && (
                    <button type="button" onClick={onAdmin} className={menuItemCompact}>
                      <Icon name="users"/>
                      <span className={menuTitle}>Administración</span>
                    </button>
                  )}
                  <button type="button" onClick={() => setSettingsOpen(true)} className={menuItemCompact}>
                    <Icon name="settings"/>
                    <span className={menuTitle}>Configuración</span>
                  </button>
                  <button type="button" onClick={logout} className={menuItemCompact}>
                    <Icon name="logout"/>
                    <span className={menuTitle}>Cerrar sesión</span>
                  </button>
                </div>
              </div>
              <button type="button" onClick={(e) => e.currentTarget.focus()} aria-label="Menú de usuario" className="flex h-11 w-full cursor-pointer items-center gap-3 rounded-ui px-2 text-left transition-colors duration-300 hover:bg-ink/[0.06]">
                <span
                  aria-hidden="true"
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-ui bg-ink text-sm font-extrabold text-on-ink">
                  {user.name.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-bold text-ink">{user.name}</span>
              </button>
            </footer>
          </div>
        </div>
      </aside>
    </>
  );
}
