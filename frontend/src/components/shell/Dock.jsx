import {useCallback, useRef, useState} from "react";
import NoteContextMenu from "../home/NoteContextMenu.jsx";
import {useAuth} from "../../auth/AuthContext.jsx";
import {glass, menuTitle, navItem, navItemActive} from "../../utils/menuStyles.js";
import Icon from "../../ui/Icon.jsx";
import {avatarSrc} from "../../utils/images.js";
import DockNotes from "./DockNotes.jsx";
import SettingsDialog from "../dialogs/SettingsDialog.jsx";
import TrashDialog from "../dialogs/TrashDialog.jsx";
import {useI18n} from "../../i18n/useI18n.js";

const row = "flex h-11 w-full cursor-pointer items-center gap-3 rounded-ui px-4 text-left transition-colors duration-300 hover:bg-ink/[0.06]";

const item =`${navItem} max-lg:h-16 max-lg:min-w-0 max-lg:flex-1 max-lg:flex-col max-lg:justify-center max-lg:gap-1 max-lg:px-0 max-lg:text-[11px]`;

export default function Dock({visible, view, notes, activeId, onOpenSidebar, onHome, onCalendar, onAdmin, onSearch, onNewNote, onSelect, onRestore, togglePinned, onDelete, onLeave}) {
  const {user, logout} = useAuth()
  const {t} = useI18n()
  const [panel, setPanel] = useState(null)
  const [menu, setMenu] = useState(null)
  const closeMenu = useCallback(() => setMenu(null), [])
  const [trashOpen, setTrashOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [origin, setOrigin] = useState(0)
  // Las notas del dock se montan recién la primera vez que se abre: no pagan su render mientras no se usan
  const [notesMounted, setNotesMounted] = useState(false)
  const notesButton = useRef(null)

  const closePanel = () => setPanel(null)
  const togglePanel = (name) => () => setPanel((current) => current === name ? null : name)
  const openNotes = () => {
    const button = notesButton.current
    setOrigin(button.offsetLeft + button.offsetWidth / 2)
    setNotesMounted(true)
    setPanel("notes")
  }
  const hoverNotes = (e) => e.pointerType === "mouse" && openNotes()
  const leaveNotes = (e) => e.pointerType === "mouse" && panel === "notes" && closePanel()
  const clickNotes = (e) => e.nativeEvent.pointerType !== "mouse" && panel === "notes" ? closePanel() : openNotes()
  const run = (action) => () => {
    closePanel()
    action()
  }
  const pick = useCallback((id) => {
    setPanel(null)
    onSelect(id)
  }, [onSelect])
  const notesOpen = visible && panel === "notes"
  const userOpen = visible && panel === "user"
  const stagger = (index) => ({transitionDelay: notesOpen ? `${90 + Math.min(index, 8) * 30}ms` : "0ms"})
  const reveal = `transition-[opacity,translate] duration-500 ease-expo ${notesOpen ? "" : "translate-y-2 opacity-0"}`
  const sheet = notesOpen
    ? "translate-y-0 scale-100 opacity-100 duration-800 ease-spring"
    : "pointer-events-none translate-y-3 scale-90 opacity-0 duration-500 ease-expo"

  return (
    <>
      <div
        inert={!visible}
        onKeyDown={(e) => e.key === "Escape" && closePanel()}
        className={`fixed lg:absolute inset-x-2 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] ${notesOpen || userOpen ? "z-30" : "z-10"} print:hidden mx-auto flex flex-col gap-2 transition duration-800 ease-spring lg:inset-x-0 lg:bottom-6 lg:w-fit ${visible ? "" : "translate-y-8 scale-90 opacity-0"}`}
      >
        {(notesOpen || userOpen) && <div onClick={closePanel} onMouseEnter={notesOpen ? closePanel : undefined} aria-hidden="true" className="fixed inset-0"/>}
        {userOpen && (
          <div role="dialog" aria-label={t("Cuenta")} className={`${glass} absolute bottom-full left-0 mb-2 flex w-64 flex-col gap-1 rounded-ui p-3`}>
            <p className="truncate px-4 pb-2 pt-1 text-sm font-bold text-ink">{user.name}</p>
            {user.role === "admin" && (
              <button type="button" onClick={run(onAdmin)} className={row}>
                <Icon name="users"/>
                <span className={menuTitle}>{t("Administración")}</span>
              </button>
            )}
            <button type="button" onClick={run(() => setSettingsOpen(true))} className={row}>
              <Icon name="settings"/>
              <span className={menuTitle}>{t("Configuración")}</span>
            </button>
            <button type="button" onClick={logout} className={row}>
              <Icon name="logout"/>
              <span className={menuTitle}>{t("Cerrar sesión")}</span>
            </button>
          </div>
        )}
        <div inert={!notesOpen} className={`absolute inset-x-0 bottom-full pb-2 ${notesOpen ? "" : "pointer-events-none"}`}>
        <div role="dialog" aria-label={t("Documentos")} style={{transformOrigin: `${origin}px 100%`}} className={`${glass} !bg-surface/90 flex max-h-[min(30rem,60dvh)] flex-col rounded-ui p-3 will-change-transform transition-[opacity,translate,scale] ${sheet}`}>
              {notesMounted && <DockNotes notes={notes} activeId={activeId} notesOpen={notesOpen} onPick={pick} onMenu={setMenu} togglePinned={togglePinned}/>}
              <div style={stagger(notes.length + 2)} className={`mt-3 shrink-0 ${reveal}`}>
                <button type="button" onClick={run(() => setTrashOpen(true))} className={row}>
                  <Icon name="trash"/>
                  <span className={menuTitle}>{t("Papelera")}</span>
                </button>
              </div>
        </div>
        </div>
        <nav aria-label={t("Principal")} className={`${glass} relative flex items-center gap-1 rounded-ui p-2 max-lg:gap-0`}>
          <button type="button" onPointerEnter={leaveNotes} onClick={togglePanel("user")} aria-label={t("Cuenta")} aria-expanded={userOpen} className={`grid h-11 w-11 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-ui text-sm font-extrabold hover:bg-ink/[0.08] max-lg:mx-1 max-lg:h-14 max-lg:w-11 ${userOpen ? "bg-ink/[0.08] text-ink" : "bg-ink/[0.08] text-ink-soft"}`}>
            {user.avatar_id ? <img src={avatarSrc(user.avatar_id)} alt="" className="size-full object-cover"/> : user.name.charAt(0).toUpperCase()}
          </button>
          <button type="button" onPointerEnter={leaveNotes} onClick={onOpenSidebar} aria-label={t("Mostrar barra lateral")} className={`${item} max-lg:hidden lg:w-11 lg:justify-center lg:px-0`}>
            <Icon name="panel"/>
          </button>
          <span aria-hidden="true" className="mx-1 h-6 w-px shrink-0 bg-ink/10 max-lg:hidden"/>
          <button type="button" onPointerEnter={leaveNotes} onClick={run(onHome)} className={`${item} ${view === "home" ? navItemActive : ""}`}>
            <Icon name="sun"/>{t("Hoy")}
          </button>
          <button ref={notesButton} type="button" onClick={clickNotes} onPointerEnter={hoverNotes} aria-expanded={notesOpen} className={`${item} ${notesOpen ? navItemActive : ""}`}>
            <Icon name="notebook"/>{t("Documentos")}
          </button>
          <button type="button" onPointerEnter={leaveNotes} onClick={run(onCalendar)} className={`${item} ${view === "calendar" ? navItemActive : ""}`}>
            <Icon name="calendar"/>{t("Calendario")}
          </button>
          <button type="button" onPointerEnter={leaveNotes} onClick={run(onSearch)} className={item}>
            <Icon name="search"/>{t("Buscar")}
            <kbd className="rounded-ui bg-ink/[0.06] px-2 py-1 text-xs font-bold text-ink-faint max-lg:hidden">Ctrl Space</kbd>
          </button>
          <span aria-hidden="true" className="mx-1 h-6 w-px shrink-0 bg-ink/10 max-lg:hidden"/>
          <button type="button" onPointerEnter={leaveNotes} onClick={run(onNewNote)} aria-label={t("Nuevo documento")} className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-ui bg-ink text-on-ink transition-[transform,scale,color,background-color,box-shadow] duration-500 ease-expo hover:scale-110 active:scale-90 active:duration-100 max-lg:mx-1 max-lg:h-14 max-lg:w-11">
            <Icon name="plus"/>
          </button>
        </nav>
      </div>
      <NoteContextMenu menu={menu} onClose={closeMenu} onPin={togglePinned} onDelete={onDelete} onLeave={onLeave}/>
      <TrashDialog open={trashOpen} onClose={() => setTrashOpen(false)} onRestore={onRestore}/>
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)}/>
    </>
  );
}
