import {useEffect, useLayoutEffect, useRef} from "react";
import {createPortal} from "react-dom";
import {menuItem, menuSurface, menuTitle} from "../../utils/menuStyles.js";
import {useI18n} from "../../i18n/useI18n.js";
import MenuIcon from "../../ui/MenuIcon.jsx";
import {SIZES} from "../../utils/noteLayout.js";

const EDGE_GAP = 8;

const SIZE_LABELS = {"1x1": "Pequeña", "2x1": "Ancha", "1x2": "Alta", "2x2": "Grande"};

function SizeGlyph({size}) {
  const [cols, rows] = size.split("x").map(Number);
  return (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true">
      <rect x={12 - cols * 4.5} y={12 - rows * 4.5} width={cols * 9} height={rows * 9} rx="2.5" fill="currentColor" opacity="0.85"/>
    </svg>
  );
}

// Menú del clic derecho sobre una nota de Hoy
export default function NoteContextMenu({menu, size, onResize, onClose, onPin, onDelete, onLeave}) {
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
      <div role="group" aria-label={t("Tamaño")} className="flex items-center gap-1 border-b border-line px-1.5 pb-2 pt-1">
        {SIZES.map((option) => (
          <button
            key={option}
            type="button"
            role="menuitemradio"
            aria-checked={option === size}
            aria-label={t(SIZE_LABELS[option])}
            title={t(SIZE_LABELS[option])}
            onClick={run((target) => onResize(target.id, option))}
            className={`flex h-10 flex-1 cursor-pointer items-center justify-center rounded-xl text-ink-soft transition-colors hover:bg-ink/5 ${option === size ? "bg-ink/10 text-ink" : ""}`}
          >
            <SizeGlyph size={option}/>
          </button>
        ))}
      </div>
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
