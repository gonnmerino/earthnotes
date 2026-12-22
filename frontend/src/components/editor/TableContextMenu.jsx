import {useEffect, useLayoutEffect, useRef, useState} from "react";
import {createPortal} from "react-dom";
import {menuSurface, menuItem, menuTitle} from "../../utils/menuStyles.js";
import MenuIcon from "../../ui/MenuIcon.jsx";
import {useI18n} from "../../i18n/useI18n.js";

const ACTIONS = [
  {title: "Agregar columna a la izquierda", icon: "arrowLeft", run: (c) => c.addColumnBefore()},
  {title: "Agregar columna a la derecha", icon: "arrowRight", run: (c) => c.addColumnAfter()},
  {title: "Eliminar columna", icon: "minus", run: (c) => c.deleteColumn()},
  {separator: true},
  {title: "Agregar fila arriba", icon: "arrowUp", run: (c) => c.addRowBefore()},
  {title: "Agregar fila abajo", icon: "arrowDown", run: (c) => c.addRowAfter()},
  {title: "Eliminar fila", icon: "minus", run: (c) => c.deleteRow()},
  {separator: true},
  {title: "Eliminar tabla", icon: "trash", run: (c) => c.deleteTable(), danger: true},
];

const EDGE_GAP = 8;

export const TableContextMenu = ({editor}) => {
  const {t} = useI18n();
  const [position, setPosition] = useState(null);
  const menuRef = useRef(null);

  useEffect(() => {
    const dom = editor.view.dom;

    const onContextMenu = (event) => {
      if (!editor.isEditable) return;
      if (!event.target.closest("td, th")) return;

      event.preventDefault();
      const hit = editor.view.posAtCoords({left: event.clientX, top: event.clientY});
      if (hit) editor.chain().focus().setTextSelection(hit.pos).run();
      setPosition({x: event.clientX, y: event.clientY});
    };

    dom.addEventListener("contextmenu", onContextMenu);
    return () => dom.removeEventListener("contextmenu", onContextMenu);
  }, [editor]);

  useEffect(() => {
    if (!position) return;

    const close = () => setPosition(null);
    const onMouseDown = (event) => {
      if (!menuRef.current?.contains(event.target)) close();
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") close();
    };

    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    window.addEventListener("blur", close);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("blur", close);
    };
  }, [position]);

  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!position || !menu) return;
    const {width, height} = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(EDGE_GAP, Math.min(position.x, window.innerWidth - width - EDGE_GAP))}px`;
    menu.style.top = `${Math.max(EDGE_GAP, Math.min(position.y, window.innerHeight - height - EDGE_GAP))}px`;
  }, [position]);

  if (!position) return null;

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      style={{position: "fixed", left: position.x, top: position.y, zIndex: 999}}
      className={`${menuSurface} w-72`}
    >
      {ACTIONS.map((action, index) =>
        action.separator ? (
          <div key={index} className="mx-2 my-2 h-px bg-line"/>
        ) : (
          <button
            key={action.title}
            type="button"
            role="menuitem"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              action.run(editor.chain().focus()).run();
              setPosition(null);
            }}
            className={`${menuItem} ${action.danger ? "hover:bg-red-600/10" : ""}`}
          >
            <MenuIcon icon={action.icon} className={action.danger ? "bg-red-600/10 text-red-600" : ""}/>
            <span className={`${menuTitle} ${action.danger ? "text-red-600" : ""}`}>{t(action.title)}</span>
          </button>
        ),
      )}
    </div>,
    document.body,
  );
};
