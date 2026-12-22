import {useEffect, useLayoutEffect, useRef} from "react";
import {createPortal} from "react-dom";
import {menuItem, menuSurface, menuTitle} from "../../utils/menuStyles.js";
import {useI18n} from "../../i18n/useI18n.js";
import MenuIcon from "../../ui/MenuIcon.jsx";

const EDGE_GAP = 8;

// Menú del clic derecho sobre una nota de Hoy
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
      aria-label={t("Acciones de la nota")}
      onContextMenu={(event) => event.preventDefault()}
      style={{position: "fixed", left: menu.x, top: menu.y, zIndex: 999}}
      className={`${menuSurface} w-60`}
    >
      {isOwner ? (
        <>
          <button type="button" role="menuitem" onClick={run((target) => onPin(target.id, !target.is_pinned))} className={menuItem}>
            <MenuIcon icon="pin"/>
            <span className={menuTitle}>{note.is_pinned ? t("Desfijar") : t("Fijar")}</span>
          </button>
          <button type="button" role="menuitem" onClick={run(onDelete)} className={`${menuItem} hover:bg-red-600/10`}>
            <MenuIcon icon="trash" className="bg-red-600/10 text-red-600"/>
            <span className={`${menuTitle} text-red-600`}>{t("Eliminar")}</span>
          </button>
        </>
      ) : (
        <button type="button" role="menuitem" onClick={run(onLeave)} className={`${menuItem} hover:bg-red-600/10`}>
          <MenuIcon icon="logout" className="bg-red-600/10 text-red-600"/>
          <span className={`${menuTitle} text-red-600`}>{t("Salir de la nota")}</span>
        </button>
      )}
    </div>,
    document.body,
  );
}
