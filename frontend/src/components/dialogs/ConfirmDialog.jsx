import {useEffect, useRef} from "react";
import {btnDanger, btnPrimary, btnSoft, dialogTitle, modal, sectionLabel} from "../../utils/menuStyles.js";
import {useI18n} from "../../i18n/useI18n.js";

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  danger = false,
  onConfirm,
  onCancel,
}) {
  const {t} = useI18n();
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const handleCancel = (e) => {
    e.preventDefault();
    onCancel();
  };

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) onCancel();
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={handleCancel}
      onClick={handleBackdropClick}
      aria-labelledby="confirm-title"
      aria-describedby="confirm-message"
      className={modal}
    >
      <div className="p-6">
        <p className={`${sectionLabel} mb-3`}>{t("Confirmación")}</p>
        <h2 id="confirm-title" className={`${dialogTitle} mb-2`}>
          {title}
        </h2>
        <p id="confirm-message" className="text-sm leading-relaxed text-ink-soft">
          {message}
        </p>

        <div className="mt-6 flex justify-end gap-2">
          {cancelLabel !== null && (
            <button type="button" onClick={onCancel} className={btnSoft}>
              {cancelLabel ?? t("Cancelar")}
            </button>
          )}
          <button type="button" onClick={onConfirm} className={danger ? `${btnDanger} bg-red-600/10` : btnPrimary}>
            {confirmLabel ?? t("Confirmar")}
          </button>
        </div>
      </div>
    </dialog>
  );
}
