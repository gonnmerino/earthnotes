import {menuItemCompact, menuSurface, menuTitle, navItem, navItemActive} from "../../utils/menuStyles.js";
import {useAuth} from "../../auth/AuthContext.jsx";
import {useCallback, useState} from "react";
import NoteContextMenu from "../home/NoteContextMenu.jsx";
import Brand from "../../ui/Brand.jsx";
import Icon from "../../ui/Icon.jsx";
import SettingsDialog from "../dialogs/SettingsDialog.jsx";
import TrashDialog from "../dialogs/TrashDialog.jsx";
import {avatarSrc} from "../../utils/images.js";
import SidebarNotes from "./SidebarNotes.jsx";
import {useI18n} from "../../i18n/useI18n.js";


export default function Sidebar({open, view, notes, activeId, onClose, onSearch, onSelect, onHome, onCalendar, onAdmin, onNewNote, togglePinned, onRestore, onDelete, onLeave}) {
  const {user, logout} = useAuth()
  const {t} = useI18n()
  const [trashOpen, setTrashOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [menu, setMenu] = useState(null)
  const closeMenu = useCallback(() => setMenu(null), [])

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
        className={`fixed inset-y-0 left-0 z-40 print:hidden bg-paper w-[85vw] max-w-80 transition-[translate,visibility] duration-800 ease-expo lg:static lg:z-auto lg:max-w-none lg:shrink-0 lg:translate-x-0 lg:overflow-hidden lg:transition-[width] ${open ? "lg:w-72" : "-translate-x-full max-lg:invisible lg:w-0"}`}>
        <div className={`flex h-full w-full flex-col px-3 pb-3 transition-[translate,opacity] duration-800 ease-expo lg:w-72 ${open ? "" : "lg:-translate-x-full lg:opacity-0"}`}>
          <div className="flex min-h-0 flex-1 flex-col px-2 pb-2">
            {/* Misma altura (h-16) y mismo eje que la barra superior: el logo no salta al abrir o cerrar el sidebar.
                El logo arranca en la misma línea que los íconos de la lista (pl-4) y el botón termina donde termina el atajo de Buscar */}
            <header className="flex h-16 shrink-0 items-center justify-between gap-3 pl-4 pr-2">
              <Brand alwaysName/>
              <button type="button" onClick={onClose} aria-label={t("Ocultar barra lateral")} className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-ui text-ink-faint transition-[color,background-color] duration-300 hover:bg-ink/[0.06] hover:text-ink">
                <Icon name="panel" size={18}/>
              </button>
            </header>

            <button type="button" onClick={onSearch} className={`${navItem} mb-2 mt-1`}>
              <Icon name="search"/>
              {t("Buscar")}
              <kbd className="ml-auto rounded-ui bg-ink/[0.06] px-2 py-1 text-xs font-bold text-ink-faint max-lg:hidden">Ctrl Space</kbd>
            </button>

            <span aria-hidden="true" className="mx-2 mb-2 h-px shrink-0 bg-ink/10"/>

            <nav aria-label={t("Páginas")} className="scroll-soft flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
              <div className="flex flex-col gap-1">
                <button onClick={onHome} type="button" className={`${navItem} ${view === "home" ? navItemActive : ""}`}>
                  <Icon name="sun"/>
                  {t("Hoy")}
                </button>
                <button onClick={onCalendar} type="button" className={`${navItem} ${view === "calendar" ? navItemActive : ""}`}>
                  <Icon name="calendar"/>
                  {t("Calendario")}
                </button>
                <button onClick={onNewNote} type="button" className="mt-1 flex h-11 cursor-pointer items-center gap-3 rounded-ui bg-ink px-4 text-left text-sm font-bold text-on-ink transition-colors duration-300 hover:bg-ink/85 active:scale-95 active:duration-100">
                  <Icon name="plus"/>
                  {t("Nuevo documento")}
                </button>
              </div>

              <SidebarNotes notes={notes} activeId={activeId} onSelect={onSelect} onMenu={setMenu} togglePinned={togglePinned}/>
              <NoteContextMenu menu={menu} onClose={closeMenu} onPin={togglePinned} onDelete={onDelete} onLeave={onLeave}/>
            </nav>

            <span aria-hidden="true" className="mx-2 my-2 h-px shrink-0 bg-ink/10"/>

            <button onClick={() => setTrashOpen(true)} type="button" className={navItem}>
              <Icon name="trash"/>
              {t("Papelera")}
            </button>

            <TrashDialog open={trashOpen} onClose={() => setTrashOpen(false)} onRestore={onRestore}/>

            <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)}/>

            <footer className="group relative mt-1">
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
                  className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-ui bg-ink/[0.08] text-sm font-extrabold text-ink-soft">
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
