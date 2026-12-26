import {useEffect, useState} from "react";
import * as Y from "yjs";
import {btnPrimary, btnSoft, centerNote, pageTitle} from "../../utils/menuStyles.js";
import Tiptap from "./Tiptap.jsx";
import Icon from "../../ui/Icon.jsx";
import CollaborateMenu from "./CollaborateMenu.jsx";
import {isTransitioning} from "../../utils/viewTransition.js";
import ShareMenu from "./ShareMenu.jsx";
import TopBar from "../shell/TopBar.jsx";
import CoverPicker from "./CoverPicker.jsx";
import {useI18n} from "../../i18n/useI18n.js";

function NoteEditor({note, changeName, changeContent, changeDescription, changeCover, saveTitle, onPersistedChange, focusEditor}) {
  const {t} = useI18n();
  const [ydoc] = useState(() => new Y.Doc());
  const titleText = ydoc.getText("title");
  const [title, setTitle] = useState(note.title);
  const [status, setStatus] = useState("syncing");
  const readOnly = note.shared_role === "lector";
  const isOwner = !note.shared_role;

  useEffect(() => {
    const syncTitle = () => {
      const value = titleText.toString();
      setTitle(value);
      changeName(note.id, value);
    };
    titleText.observe(syncTitle);
    return () => titleText.unobserve(syncTitle);
  }, [titleText, note.id, changeName]);

  const handleTitle = (value) => {
    if (status === "live") {
      ydoc.transact(() => {
        titleText.delete(0, titleText.length);
        titleText.insert(0, value);
      });
      return;
    }
    setTitle(value);
    changeName(note.id, value);
    saveTitle(note.id, value);
  };

  return (
    <>
      {/* Impreso: bloque de título formal (título, subtítulo y una línea fina), sin la miniatura de portada */}
      <header className="mb-8 flex flex-col sm:mb-12 print:mb-6 print:border-b print:border-ink/25 print:pb-5">
        <div className="flex items-start gap-4">
          <CoverPicker note={note} isOwner={isOwner} onChange={changeCover}/>
          <div className={`flex min-w-0 flex-1 flex-col gap-2 ${note.cover ? "-mt-2 print:mt-0" : ""}`}>
            <h1>
              <textarea
                rows={1}
                className={`${pageTitle} block w-full resize-none overflow-hidden border-none bg-transparent outline-none field-sizing-content placeholder:text-ink-faint disabled:bg-transparent print:text-[24pt]! print:leading-[1.15] print:tracking-tight`}
                placeholder={t("Sin título")}
                value={title}
                disabled={readOnly || status === "syncing"}
                onChange={(e) => handleTitle(e.target.value.replaceAll(String.fromCharCode(10), " "))}
                onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
              />
            </h1>
            <input
              className={`w-full border-none bg-transparent text-base font-semibold text-ink-faint outline-none placeholder:text-ink-faint disabled:bg-transparent print:text-[11pt] print:font-medium print:text-ink-soft`}
              placeholder={t("Describí para qué sirve este documento")}
              value={note.description ?? ""}
              disabled={!isOwner}
              onChange={(e) => changeDescription(note.id, e.target.value)}
            />
          </div>
        </div>
      </header>
      <Tiptap
        ydoc={ydoc}
        noteId={note.id}
        content={note.content}
        readOnly={readOnly}
        status={status}
        focusEditor={focusEditor}
        onStatusChange={setStatus}
        onPersistedChange={onPersistedChange}
        onContentChange={(markdown) => changeContent(note.id, markdown)}
      />
    </>
  );
}

const SAVE_LABELS = {
  saved: {icon: "check", text: "Guardado"},
  saving: {icon: "clock", text: "Guardando…"},
  error: {icon: "close", text: "No se pudo guardar"},
};

const iconOnly = "max-sm:w-11 max-sm:px-0";

export default function NoteView({sidebarOpen, onOpenSidebar, currentNote, focusEditor, changeName, changeContent, changeDescription, changeCover, saveTitle, saveStatus, onDelete, onLeave, onShare, shareInfo, onCloseShare, onMembersChanged, aiEdit, onUndoAiEdit, onDismissAiEdit}) {
  const {t} = useI18n();
  const isOwner = !currentNote.shared_role;
  const [persisted, setPersisted] = useState(true);
  const [collabOpen, setCollabOpen] = useState(false);
  const [rise, setRise] = useState(() => !isTransitioning() && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const saveState = saveStatus === "error" ? "error" : saveStatus === "saving" || !persisted ? "saving" : "saved";
  const saveLabel = SAVE_LABELS[saveState];

  const closeMenus = () => {
    setCollabOpen(false);
    onCloseShare();
  };

  const toggleCollab = () => {
    const next = !collabOpen;
    closeMenus();
    if (!next) return;
    setCollabOpen(true);
    onShare(currentNote.id, "editor");
  };

  const share = () => {
    closeMenus();
    onShare(currentNote.id, "lector");
  };

  const exportPdf = async () => {
    closeMenus();
    await Promise.all([...document.images].map((image) => image.decode().catch(() => {})));
    const previousTitle = document.title;
    document.title = currentNote.title || t("Documento");
    try {
      window.print();
    } finally {
      document.title = previousTitle;
    }
  };

  return (
    <div data-note-root className="flex min-h-0 bg-paper min-w-0 flex-1 flex-col print:block">
      <TopBar sidebarOpen={sidebarOpen} onOpenSidebar={onOpenSidebar}>
        <p className="pointer-events-none ml-auto flex items-center gap-1 text-xs font-semibold text-ink-faint max-lg:hidden min-[1680px]:hidden">
          <Icon name={saveLabel.icon} size={16}/>
          {t(saveLabel.text)}
        </p>
        <p className={`pointer-events-none absolute inset-0 hidden items-center justify-center gap-1 text-xs font-semibold text-ink-faint transition-[padding] duration-800 ease-expo min-[1680px]:flex ${sidebarOpen ? "pr-72" : ""}`}>
          <Icon name={saveLabel.icon} size={16}/>
          {t(saveLabel.text)}
        </p>

        <div className="ml-auto flex items-center gap-2">
          <button type="button" aria-label={t("Descargar PDF")} onClick={exportPdf} className={`${btnSoft} ${iconOnly}`}>
            <Icon name="download"/><span className="max-sm:hidden">PDF</span>
          </button>
          {!isOwner && (
            <button type="button" aria-label={t("Salir del documento")} onClick={() => onLeave(currentNote)} className={`${btnSoft} ${iconOnly}`}>
              <Icon name="logout"/><span className="max-sm:hidden">{t("Salir")}</span>
            </button>
          )}
          {isOwner && (
            <>
            <button type="button" aria-label={t("Eliminar")} onClick={() => onDelete(currentNote.id)} className={`${btnSoft} ${iconOnly}`}>
              <Icon name="trash"/><span className="max-sm:hidden">{t("Eliminar")}</span>
            </button>
            <button type="button" aria-label={t("Compartir")} onClick={share} className={`${btnSoft} ${iconOnly}`}>
              <Icon name="share"/><span className="max-sm:hidden">{t("Compartir")}</span>
            </button>
            <button type="button" aria-label={t("Colaborar")} aria-expanded={collabOpen} onClick={toggleCollab} className={`${btnPrimary} ${iconOnly}`}>
              <Icon name="userPlus"/><span className="max-sm:hidden">{t("Colaborar")}</span>
            </button>
            </>
          )}
        </div>
        {collabOpen && (
          <CollaborateMenu noteId={currentNote.id} link={shareInfo?.role === "editor" ? shareInfo.link : null} onMembersChanged={onMembersChanged} onClose={closeMenus}/>
        )}
        {shareInfo?.role === "lector" && (
          <ShareMenu link={shareInfo.link} role={shareInfo.role} onClose={onCloseShare}/>
        )}
      </TopBar>

      <main className={`flex-1 overflow-y-auto print:overflow-visible ${centerNote(sidebarOpen)}`}>
        {aiEdit && (
          <div className="mx-auto w-full max-w-[42.5rem] px-6 pt-4 print:hidden">
            <div role="status" className="flex items-center gap-3 rounded-ui bg-tint py-2 pl-4 pr-2 text-ink-soft">
              <Icon name="check" size={16}/>
              <p className="min-w-0 flex-1 truncate text-sm font-semibold">{t("El asistente editó este documento")}</p>
              <button type="button" onClick={onUndoAiEdit} className={`${btnSoft} h-8 px-3 text-xs`}>{t("Deshacer")}</button>
              <button type="button" aria-label={t("Cerrar")} onClick={onDismissAiEdit} className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-ui text-ink-faint transition-colors duration-300 hover:bg-ink/[0.06] hover:text-ink">
                <Icon name="close" size={16}/>
              </button>
            </div>
          </div>
        )}
        {/* Al terminar la entrada se quita la animación: para que el artículo no conserve una transformación activa */}
        <article onAnimationEnd={(event) => event.target === event.currentTarget && setRise(false)} className={`mx-auto w-full max-w-[42.5rem] ${rise ? "animate-rise" : ""} px-6 pb-32 pt-4 print:animate-none print:pb-[20mm] print:pt-[8mm] print:[box-decoration-break:clone] print:[-webkit-box-decoration-break:clone]`}>
          <NoteEditor key={currentNote.id} note={currentNote} changeName={changeName} changeContent={changeContent} changeDescription={changeDescription} changeCover={changeCover} saveTitle={saveTitle} onPersistedChange={setPersisted} focusEditor={focusEditor}/>
        </article>
      </main>
    </div>
  );
}
