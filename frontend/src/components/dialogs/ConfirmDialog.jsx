import {useEffect, useRef} from "react";
import {btnDanger, btnPrimary, btnSoft, dialogTitle, modal, sectionLabel} from "../../utils/menuStyles.js";

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  danger = false,
  onConfirm,
  onCancel,
}) {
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
        <p className={`${sectionLabel} mb-3`}>Confirmación</p>
        <h2 id="confirm-title" className={`${dialogTitle} mb-2`}>
          {title}
        </h2>
        <p id="confirm-message" className="text-sm leading-relaxed text-ink-soft">
          {message}
        </p>

        <div className="mt-6 flex justify-end gap-2">
          {cancelLabel && (
            <button type="button" onClick={onCancel} className={btnSoft}>
              {cancelLabel}
            </button>
          )}
          <button type="button" onClick={onConfirm} className={danger ? `${btnDanger} bg-red-600/10` : btnPrimary}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
