import {iconButton, menuItemCompact, menuSurface, menuTitle, navItem, navItemActive} from "../../utils/menuStyles.js";
import {useAuth} from "../../auth/AuthContext.jsx";
import {useState} from "react";
import Brand from "../../ui/Brand.jsx";
import Icon from "../../ui/Icon.jsx";
import SettingsDialog from "../dialogs/SettingsDialog.jsx";
import TrashDialog from "../dialogs/TrashDialog.jsx";
import {avatarSrc} from "../../utils/images.js";
import SidebarNotes from "./SidebarNotes.jsx";
import {useI18n} from "../../i18n/useI18n.js";


export default function Sidebar({open, view, notes, activeId, onClose, onSearch, onSelect, onHome, onCalendar, onAdmin, onNewNote, togglePinned, onRestore}) {
  const {user, logout} = useAuth()
  const {t} = useI18n()
  const [trashOpen, setTrashOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)

  return (
    <>
      <div
        onClick={onClose}
        aria-hidden="true"
        className={`fixed inset-0 z-30 bg-ink/40 print:hidden transition-opacity duration-800 ease-expo lg:hidden ${open ? "" : "pointer-events-none opacity-0"}`}
      />
      <aside
        aria-label={t("Barra lateral")}
        inert={!open}
        className={`fixed inset-y-0 left-0 z-40 print:hidden w-[85vw] max-w-80 transition-[translate,visibility] duration-800 ease-expo lg:static lg:z-auto lg:max-w-none lg:shrink-0 lg:translate-x-0 lg:overflow-hidden lg:transition-[width] ${open ? "lg:w-72" : "-translate-x-full max-lg:invisible lg:w-0"}`}>
        <div className={`flex h-full w-full flex-col p-3 transition-[translate,opacity] duration-800 ease-expo lg:w-72 lg:pr-0 ${open ? "" : "lg:-translate-x-full lg:opacity-0"}`}>
          <div className="flex min-h-0 flex-1 flex-col rounded-ui border border-line bg-surface p-2 shadow-soft lg:bg-surface/80">
            <header className="flex items-center justify-between gap-3 py-2 pl-2">
              <Brand alwaysName/>
              <button type="button" onClick={onClose} aria-label={t("Ocultar barra lateral")} className={iconButton}>
                <Icon name="panel"/>
              </button>
            </header>

            <button type="button" onClick={onSearch} className={`${navItem} mb-4 mt-2 bg-surface/60 ring-1 ring-inset ring-line`}>
              <Icon name="search"/>
              {t("Buscar")}
              <kbd className="ml-auto rounded-ui bg-ink/[0.06] px-2 py-1 text-xs font-bold text-ink-faint max-lg:hidden">Ctrl Space</kbd>
            </button>

            <nav aria-label={t("Páginas")} className="scroll-soft flex flex-1 flex-col gap-6 overflow-y-auto">
              <div className="flex flex-col gap-1">
                <button onClick={onHome} type="button" className={`${navItem} ${view === "home" ? navItemActive : ""}`}>
                  <Icon name="sun"/>
                  {t("Hoy")}
                </button>
                <button onClick={onCalendar} type="button" className={`${navItem} ${view === "calendar" ? navItemActive : ""}`}>
                  <Icon name="calendar"/>
                  {t("Calendario")}
                </button>
                <button onClick={onNewNote} type="button" className={navItem}>
                  <Icon name="plus"/>
                  {t("Nueva nota")}
                </button>
              </div>

              <SidebarNotes notes={notes} activeId={activeId} onSelect={onSelect} togglePinned={togglePinned}/>
            </nav>

            <button onClick={() => setTrashOpen(true)} type="button" className={`${navItem} my-2`}>
              <Icon name="trash"/>
              {t("Papelera")}
            </button>

            <TrashDialog open={trashOpen} onClose={() => setTrashOpen(false)} onRestore={onRestore}/>

            <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)}/>

            <footer className="group relative border-t border-line pt-2">
              <div className="absolute inset-x-0 bottom-full hidden pb-2 group-focus-within:block group-hover:block">
                <div className={`${menuSurface} flex flex-col gap-1`}>
                  {user.role === "admin" && (
                    <button type="button" onClick={onAdmin} className={menuItemCompact}>
                      <Icon name="users"/>
                      <span className={menuTitle}>{t("Administración")}</span>
                    </button>
                  )}
                  <button type="button" onClick={() => setSettingsOpen(true)} className={menuItemCompact}>
                    <Icon name="settings"/>
                    <span className={menuTitle}>{t("Configuración")}</span>
                  </button>
                  <button type="button" onClick={logout} className={menuItemCompact}>
                    <Icon name="logout"/>
                    <span className={menuTitle}>{t("Cerrar sesión")}</span>
                  </button>
                </div>
              </div>
              <button type="button" onClick={(e) => e.currentTarget.focus()} aria-label={t("Menú de usuario")} className="flex h-11 w-full cursor-pointer items-center gap-3 rounded-ui px-2 text-left transition-colors duration-300 hover:bg-ink/[0.06]">
                <span
                  aria-hidden="true"
                  className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-ui bg-ink text-sm font-extrabold text-on-ink">
                  {user.avatar_id ? <img src={avatarSrc(user.avatar_id)} alt="" className="size-full object-cover"/> : user.name.charAt(0).toUpperCase()}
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
