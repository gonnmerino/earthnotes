import Popover from "../../ui/Popover.jsx";
import {useState} from "react";
import {btnPrimary, btnSoft, sectionLabel} from "../../utils/menuStyles.js";
import {useI18n} from "../../i18n/useI18n.js";

export default function ShareMenu({link, role, onClose}) {
  const {t} = useI18n();
  const [copied, setCopied] = useState(false);
  const isReader = role === "lector";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Popover onClose={onClose}>
      <p className={`${sectionLabel} mb-2`}>{isReader ? t("Enlace de lectura") : t("Enlace de colaboración")}</p>
      <p className="mb-3 text-sm text-ink-soft">
        {isReader
          ? t("Quien tenga el enlace puede leer el documento sin iniciar sesión.")
          : t("Quien tenga el enlace y una cuenta puede editar el documento.")}
      </p>
      <div className="flex items-center justify-end gap-2">
        <button type="button" onClick={onClose} className={btnSoft}>
          {t("Cerrar")}
        </button>
        <button type="button" onClick={copy} className={btnPrimary}>
          {copied ? t("Enlace copiado") : t("Copiar enlace")}
        </button>
      </div>
    </Popover>
  );
}
