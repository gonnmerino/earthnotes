import {useEffect, useLayoutEffect, useRef} from "react";
import {createPortal} from "react-dom";
import {btnDanger, btnSoft, glass, sectionLabel} from "../../utils/menuStyles.js";
import {useI18n} from "../../i18n/useI18n.js";

const EDGE_GAP = 8;

// Mismo lenguaje que los popovers de Compartir y Colaborar: vidrio, etiqueta de sección y botones de la app
const action = `${btnSoft} w-full justify-start`;
const danger = `${btnDanger} w-full justify-start`;

// Menú del clic derecho sobre una nota (Hoy, barra lateral y dock)
export default function NoteContextMenu({menu, onClose, onPin, onDelete, onLeave}) {
  const {t} = useI18n();
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menu) return;
    const onPointerDown = (event) => {
      if (!menuRef.current?.contains(event.target)) onClose();
    };
    const onKeyDown = (event) => event.key === "Escape" && onClose();
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onClose, true);
    window.addEventListener("resize", onClose);
    window.addEventListener("blur", onClose);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onClose, true);
      window.removeEventListener("resize", onClose);
      window.removeEventListener("blur", onClose);
    };
  }, [menu, onClose]);

  useLayoutEffect(() => {
    const element = menuRef.current;
    if (!menu || !element) return;
    const {width, height} = element.getBoundingClientRect();
    element.style.left = `${Math.max(EDGE_GAP, Math.min(menu.x, window.innerWidth - width - EDGE_GAP))}px`;
    element.style.top = `${Math.max(EDGE_GAP, Math.min(menu.y, window.innerHeight - height - EDGE_GAP))}px`;
  }, [menu]);

  useEffect(() => {
    if (menu) menuRef.current?.querySelector("button")?.focus();
  }, [menu]);

  if (!menu) return null;

  const {note} = menu;
  const isOwner = !note.shared_role;
  const run = (action) => () => {
    onClose();
    action(note);
  };

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      aria-label={t("Acciones del documento")}
      onContextMenu={(event) => event.preventDefault()}
      style={{position: "fixed", left: menu.x, top: menu.y, zIndex: 999}}
      className={`${glass} w-64 rounded-ui p-4 text-ink animate-sheet`}
    >
      <p className={`${sectionLabel} mb-3 px-1`}>{t("Documento")}</p>
      <p className="mb-3 truncate px-1 text-sm font-bold text-ink">{note.title || t("Sin título")}</p>
      <div className="flex flex-col gap-2">
        {isOwner ? (
          <>
            <button type="button" role="menuitem" onClick={run((target) => onPin(target.id, !target.is_pinned))} className={action}>
              {note.is_pinned ? t("Desfijar") : t("Fijar")}
            </button>
            <button type="button" role="menuitem" onClick={run(onDelete)} className={danger}>
              {t("Eliminar")}
            </button>
          </>
        ) : (
          <button type="button" role="menuitem" onClick={run(onLeave)} className={danger}>
            {t("Salir del documento")}
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}
