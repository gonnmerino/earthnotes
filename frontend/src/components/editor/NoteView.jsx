import {useEffect, useState} from "react";
import * as Y from "yjs";
import {btnPrimary, btnSoft, pageTitle} from "../../utils/menuStyles.js";
import Tiptap from "./Tiptap.jsx";
import Icon from "../../ui/Icon.jsx";
import CollaborateMenu from "./CollaborateMenu.jsx";
import ExportMenu from "./ExportMenu.jsx";
import PrintHeader from "./PrintHeader.jsx";
import {loadExportOptions, saveExportOptions} from "../../utils/exportOptions.js";
import ShareMenu from "./ShareMenu.jsx";
import TopBar from "../shell/TopBar.jsx";

function NoteEditor({note, changeName, changeContent, changeDescription, saveTitle, onPersistedChange, exportOptions, focusEditor}) {
  const [ydoc] = useState(() => new Y.Doc());
  const titleText = ydoc.getText("title");
  const [title, setTitle] = useState(note.title);
  const [status, setStatus] = useState("syncing");
  const readOnly = note.shared_role === "lector";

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
      <header className="mb-8 flex flex-col gap-2 sm:mb-12 print:mb-0">
        <PrintHeader title={title} description={note.description} content={note.content} options={exportOptions}/>
        <h1 className="print:hidden">
          <input
            className={`${pageTitle} w-full border-none bg-transparent outline-none placeholder:text-ink-faint disabled:bg-transparent`}
            placeholder="Sin título"
            value={title}
            disabled={readOnly || status === "syncing"}
            onChange={(e) => handleTitle(e.target.value)}
          />
        </h1>
        <input
          className={`w-full border-none bg-transparent text-base font-semibold text-ink-faint outline-none placeholder:text-ink-faint disabled:bg-transparent print:hidden`}
          placeholder="Describí para qué sirve esta nota"
          value={note.description ?? ""}
          disabled={Boolean(note.shared_role)}
          onChange={(e) => changeDescription(note.id, e.target.value)}
        />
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

export default function NoteView({sidebarOpen, onOpenSidebar, currentNote, focusEditor, changeName, changeContent, changeDescription, saveTitle, saveStatus, onDelete, onShare, shareInfo, onCloseShare}) {
  const isOwner = !currentNote.shared_role;
  const [persisted, setPersisted] = useState(true);
  const [exportOpen, setExportOpen] = useState(false);
  const [collabOpen, setCollabOpen] = useState(false);
  const [exportOptions, setExportOptions] = useState(loadExportOptions);
  const saveState = saveStatus === "error" ? "error" : saveStatus === "saving" || !persisted ? "saving" : "saved";
  const saveLabel = SAVE_LABELS[saveState];

  const changeExportOptions = (options) => {
    setExportOptions(options);
    saveExportOptions(options);
  };

  const closeMenus = () => {
    setExportOpen(false);
    setCollabOpen(false);
    onCloseShare();
  };

  const toggleExport = () => {
    const next = !exportOpen;
    closeMenus();
    setExportOpen(next);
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

  const exportPdf = () => {
    setExportOpen(false);
    const previousTitle = document.title;
    document.title = currentNote.title || "Nota";
    window.print();
    document.title = previousTitle;
  };

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col print:block">
      <TopBar sidebarOpen={sidebarOpen} onOpenSidebar={onOpenSidebar}>
        <p className="pointer-events-none ml-auto flex items-center gap-1 text-xs font-semibold text-ink-faint max-lg:hidden">
          <Icon name={saveLabel.icon} size={16}/>
          {saveLabel.text}
        </p>

        <div className="flex items-center gap-2 max-lg:ml-auto">
          <button type="button" aria-label="Descargar PDF" aria-expanded={exportOpen} onClick={toggleExport} className={`${btnSoft} ${iconOnly}`}>
            <Icon name="download"/><span className="max-sm:hidden">PDF</span>
          </button>
          {isOwner && (
            <>
            <button type="button" aria-label="Eliminar" onClick={() => onDelete(currentNote.id)} className={`${btnSoft} ${iconOnly}`}>
              <Icon name="trash"/><span className="max-sm:hidden">Eliminar</span>
            </button>
            <button type="button" aria-label="Compartir" onClick={share} className={`${btnSoft} ${iconOnly}`}>
              <Icon name="share"/><span className="max-sm:hidden">Compartir</span>
            </button>
            <button type="button" aria-label="Colaborar" aria-expanded={collabOpen} onClick={toggleCollab} className={`${btnPrimary} ${iconOnly}`}>
              <Icon name="userPlus"/><span className="max-sm:hidden">Colaborar</span>
            </button>
            </>
          )}
        </div>
        {exportOpen && (
          <ExportMenu options={exportOptions} onChange={changeExportOptions} onDownload={exportPdf} onClose={() => setExportOpen(false)}/>
        )}
        {collabOpen && (
          <CollaborateMenu noteId={currentNote.id} link={shareInfo?.role === "editor" ? shareInfo.link : null} onClose={closeMenus}/>
        )}
        {shareInfo?.role === "lector" && (
          <ShareMenu link={shareInfo.link} role={shareInfo.role} onClose={onCloseShare}/>
        )}
      </TopBar>

      <main className="flex-1 overflow-y-auto print:overflow-visible">
        <article className="print-sheet mx-auto w-full max-w-[42.5rem] animate-rise px-6 pb-40 pt-4 print:max-w-none print:animate-none print:px-[16mm] print:py-[16mm]">
          <NoteEditor key={currentNote.id} note={currentNote} changeName={changeName} changeContent={changeContent} changeDescription={changeDescription} saveTitle={saveTitle} onPersistedChange={setPersisted} exportOptions={exportOptions} focusEditor={focusEditor}/>
        </article>
      </main>
    </div>
  );
}
