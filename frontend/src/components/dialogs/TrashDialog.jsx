import {useEffect, useRef, useState} from "react";
import {btnDanger, btnSoft, dialogTitle, modal, sectionLabel} from "../../utils/menuStyles.js";
import {apiFetch} from "../../utils/client.js";
import ConfirmDialog from "./ConfirmDialog.jsx";
import {useI18n} from "../../i18n/useI18n.js";

export default function TrashDialog({open, onClose, onRestore}) {
  const {t, locale} = useI18n();
  const dialogRef = useRef(null);
  const [trashed, setTrashed] = useState([]);
  const [noteToPurge, setNoteToPurge] = useState(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const loadTrash = async () => {
      const res = await apiFetch("/notes/trash");
      if (!res.ok) return;
      setTrashed(await res.json());
    };
    loadTrash();
  }, [open]);

  const restoreNote = async (id) => {
    const res = await apiFetch(`/notes/${id}/restore`, {method: "POST"});
    if (!res.ok) return;

    const restored = await res.json();
    setTrashed((prev) => prev.filter((note) => note.id !== id));
    onRestore(restored);
  };

  const purgeNote = async () => {
    const id = noteToPurge.id;
    setNoteToPurge(null);
    const res = await apiFetch(`/notes/${id}/permanent`, {method: "DELETE"});
    if (!res.ok) return;

    setTrashed((prev) => prev.filter((note) => note.id !== id));
  };

  const handleCancel = (e) => {
    e.preventDefault();
    onClose();
  };

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) onClose();
  };

  return (
    <>
      <dialog
        ref={dialogRef}
        onCancel={handleCancel}
        onClick={handleBackdropClick}
        aria-labelledby="trash-title"
        className={modal}
      >
        <div className="p-6">
          <p className={`${sectionLabel} mb-3`}>{t("Papelera")}</p>
          <h2 id="trash-title" className={`${dialogTitle} mb-4`}>
            {t("Documentos eliminados")}
          </h2>

          {trashed.length === 0 ? (<p className="py-6 text-center text-sm text-ink-faint">{t("La papelera está vacía")}</p>) : (
            <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto">
              {trashed.map((note) => (<li key={note.id} className="flex items-center gap-3 rounded-ui px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-ink">{note.title}</p>
                    <p className="text-xs text-ink-faint">
                      {t("Eliminada el {date}", {date: new Date(note.deleted_at).toLocaleDateString(locale)})}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button type="button" onClick={() => restoreNote(note.id)} className={btnSoft}>
                      {t("Restaurar")}
                    </button>
                    <button type="button" onClick={() => setNoteToPurge(note)} className={btnDanger}>
                      {t("Eliminar")}
                    </button>
                  </div>
                </li>))}
            </ul>)}

          <div className="mt-6 flex justify-end">
            <button type="button" onClick={onClose} className={btnSoft}>
              {t("Cerrar")}
            </button>
          </div>
        </div>
      </dialog>

      <ConfirmDialog
        open={noteToPurge !== null}
        title={t("¿Eliminar para siempre?")}
        message={t("\"{title}\" se borrará definitivamente. Esta acción no se puede deshacer.", {title: noteToPurge?.title || t("Sin título")})}
        confirmLabel={t("Eliminar para siempre")}
        danger
        onConfirm={purgeNote}
        onCancel={() => setNoteToPurge(null)}
      />
    </>
  );
}
