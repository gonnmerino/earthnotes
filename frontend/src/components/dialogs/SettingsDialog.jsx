import {useEffect, useRef, useState} from "react";
import {btnSoft, dialogTitle, modal, navItem, navItemActive} from "../../utils/menuStyles.js";
import Icon from "../../ui/Icon.jsx";
import McpSettings from "../mcp/McpSettings.jsx";
import ProfileSettings from "./ProfileSettings.jsx";
import LanguageSettings from "./LanguageSettings.jsx";
import GoogleCalendarSettings from "./GoogleCalendarSettings.jsx";
import {useI18n} from "../../i18n/useI18n.js";

const TABS = [
  {id: "profile", label: "Perfil", icon: "user", Panel: ProfileSettings},
  {id: "language", label: "Idioma", icon: "globe", Panel: LanguageSettings},
  {id: "connections", label: "Conexiones", icon: "link", Panel: McpSettings},
  {id: "calendar", label: "Calendario", icon: "calendar", Panel: GoogleCalendarSettings},
];

export default function SettingsDialog({open, onClose}) {
  const {t} = useI18n();
  const dialogRef = useRef(null);
  const [tab, setTab] = useState(TABS[0].id);
  const {Panel} = TABS.find((item) => item.id === tab);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const handleCancel = (e) => {
    e.preventDefault();
    onClose();
  };

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={handleCancel}
      onClick={handleBackdropClick}
      aria-labelledby="settings-title"
      className={`${modal} overflow-hidden sm:max-w-5xl!`}
    >
      <div className="relative flex h-[min(44rem,90dvh)] flex-col sm:flex-row">
        <nav aria-label={t("Secciones")} className="flex shrink-0 flex-col gap-4 bg-paper p-6 sm:w-64">
          <h2 id="settings-title" className={`${dialogTitle} px-1 sm:px-2 sm:pb-2`}>
            {t("Configuración")}
          </h2>
          <div role="tablist" aria-orientation="vertical" className="flex gap-1 overflow-x-auto sm:flex-col">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={item.id === tab}
                onClick={() => setTab(item.id)}
                className={`${navItem} ${item.id === tab ? navItemActive : ""}`}
              >
                <Icon name={item.icon}/>
                {t(item.label)}
              </button>
            ))}
          </div>
        </nav>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div role="tabpanel" className="scroll-soft min-h-0 flex-1 overflow-y-auto p-6 sm:p-12">
            {open && <Panel/>}
          </div>
          <div className="flex shrink-0 justify-end border-t border-line p-6">
            <button type="button" onClick={onClose} className={btnSoft}>
              {t("Cerrar")}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
