import {useCallback, useEffect, useRef, useState} from "react";
import {createPortal} from "react-dom";
import {Fragment} from "@tiptap/pm/model";
import {glass, menuTitle, press} from "../../utils/menuStyles.js";
import {animateBlocks, snapshotBlocks} from "../../utils/blockMotion.js";
import Icon from "../../ui/Icon.jsx";
import {useI18n} from "../../i18n/useI18n.js";

const HIDE_DELAY_MS = 250;
// Zona activa: el texto más el margen izquierdo donde está el handle, así se puede apuntar al ⋮⋮ sin salir de la zona
const ZONE_LEFT_PX = 84;
const HANDLE_HEIGHT_PX = 28;
const handleButton = `${press} grid h-7 w-6 cursor-pointer place-items-center rounded-md text-ink-faint hover:bg-ink/[0.06] hover:text-ink`;
const menuButton = "flex h-9 w-full cursor-pointer items-center rounded-md px-3 text-left text-sm font-medium text-ink transition-colors duration-150 hover:bg-ink/[0.06]";

// Al soltar (o cancelar) el arrastre se quita la selección que pudo quedar: si no, el navegador
// pinta el texto con el color de selección (blanco) y parece que desaparece hasta hacer clic
function clearSelection(editor) {
  window.getSelection()?.removeAllRanges();
  editor.commands.setTextSelection(editor.state.selection.from);
}

// Borde izquierdo visible del bloque, incluida la barra de una cita (es parte del bloque, no del texto).
// El handle se ancla a este borde para no quedar encima de la barra.
function textLeft(editor, pos, node, fallback) {
  const element = editor.view.nodeDOM(pos);
  return element instanceof HTMLElement ? element.getBoundingClientRect().left : fallback;
}

// Posición de la línea de texto a la que apunta el puntero dentro del bloque. En una lista o una cita el borde
// izquierdo del bloque cae sobre la sangría (sin texto) y ahí no hay línea que medir, así que se mira sobre el texto.
function pointedLinePos(editor, pos, node, fallback, clientY) {
  let start = null;
  editor.state.doc.nodesBetween(pos, pos + node.nodeSize, (child, at) => {
    if (start !== null) return false;
    if (child.isTextblock) {
      start = at + 1;
      return false;
    }
  });
  if (start === null) return fallback;
  const hit = editor.view.posAtCoords({left: editor.view.coordsAtPos(start).left + 2, top: clientY});
  return hit && hit.pos > pos && hit.pos < pos + node.nodeSize ? hit.pos : start;
}

// Alto y posición vertical de la línea a la que se alinea el handle. Un bloque sin texto (cita vacía,
// imagen, separador) no tiene línea de la que medir, así que se usa el rectángulo del propio bloque.
function lineBox(editor, pos, node, line) {
  const element = editor.view.nodeDOM(pos);
  if (!node.textContent && element instanceof HTMLElement) {
    const rect = element.getBoundingClientRect();
    return {top: rect.top, height: rect.height};
  }
  return {top: line.top, height: line.bottom - line.top};
}

// Posición (en el documento) donde quedaría el bloque según la altura del puntero, y la línea que la marca
function dropTarget(editor, clientY) {
  const {doc} = editor.state;
  let insertAt = doc.content.size;
  let lineY = null;
  doc.forEach((child, offset) => {
    if (insertAt !== doc.content.size) return;
    const element = editor.view.nodeDOM(offset);
    if (!(element instanceof HTMLElement)) return;
    const rect = element.getBoundingClientRect();
    if (clientY < rect.top + rect.height / 2) {
      insertAt = offset;
      lineY = rect.top;
    }
  });
  if (lineY === null) {
    const last = editor.view.nodeDOM(doc.content.size - (doc.lastChild?.nodeSize ?? 0));
    if (last instanceof HTMLElement) lineY = last.getBoundingClientRect().bottom;
  }
  return {insertAt, lineY};
}

// Handle a la izquierda de la línea que el puntero señala: "+" agrega un párrafo debajo
// y "⋮⋮" se arrastra completo para moverlo, o abre acciones: mover, duplicar o eliminar.
export default function BlockHandle({editor}) {
  const {t} = useI18n();
  const [target, setTarget] = useState(null); // {pos, node, top, height, left}
  const [menuOpen, setMenuOpen] = useState(false);
  const hideTimer = useRef(null);
  const drag = useRef(null); // {pos, node, before, insertAt, indicator} mientras dura un arrastre

  const cancelHide = useCallback(() => clearTimeout(hideTimer.current), []);
  // Da tiempo a llegar del texto al handle sin que se cierre en el medio
  const hideLater = useCallback(() => {
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setTarget(null), HIDE_DELAY_MS);
  }, []);

  useEffect(() => {
    if (!editor) return;

    const onMove = (event) => {
      if (menuOpen) return;
      // Mientras el puntero está sobre el handle no se cambia de bloque: si no, al cruzar hacia "+" el handle salta
      if (event.target instanceof Element && event.target.closest("[data-block-handle]")) return;
      const area = editor.view.dom.getBoundingClientRect();
      const inZone =
        event.clientX >= area.left - ZONE_LEFT_PX &&
        event.clientX <= area.right &&
        event.clientY >= area.top - 8 &&
        event.clientY <= area.bottom + 8;
      if (!inZone) {
        hideLater();
        return;
      }
      const hit = editor.view.posAtCoords({left: area.left + 2, top: event.clientY});
      if (!hit) return;
      const $pos = editor.state.doc.resolve(hit.pos);
      if ($pos.depth < 1) return;
      const pos = $pos.before(1);
      const node = editor.state.doc.nodeAt(pos);
      if (!node) return;
      const line = editor.view.coordsAtPos(pointedLinePos(editor, pos, node, hit.pos, event.clientY));
      cancelHide();
      setTarget({pos, node, ...lineBox(editor, pos, node, line), left: textLeft(editor, pos, node, area.left)});
    };
    const hide = () => !menuOpen && setTarget(null);

    document.addEventListener("mousemove", onMove);
    window.addEventListener("scroll", hide, true);
    return () => {
      cancelHide();
      document.removeEventListener("mousemove", onMove);
      window.removeEventListener("scroll", hide, true);
    };
  }, [editor, menuOpen, cancelHide, hideLater]);

  // El menú de acciones se cierra al hacer clic en cualquier otro lado o con Escape
  useEffect(() => {
    if (!menuOpen) return;
    const closeOutside = (event) => {
      if (event.target instanceof Element && event.target.closest("[data-block-handle]")) return;
      setMenuOpen(false);
      setTarget(null);
    };
    const closeOnEscape = (event) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      setTarget(null);
    };
    document.addEventListener("pointerdown", closeOutside, true);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside, true);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [menuOpen]);

  // Mientras dura el arrastre, toda la columna del documento acepta el bloque, no solo el renglón de texto
  const startDrag = (event, pos, node) => {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", "");
    setMenuOpen(false);

    const indicator = document.createElement("div");
    indicator.style.cssText = "position:fixed;height:2px;background:var(--color-ink);pointer-events:none;z-index:50;display:none;border-radius:2px";
    document.body.appendChild(indicator);
    drag.current = {pos, node, before: snapshotBlocks(editor.view, editor.state.doc), insertAt: null, indicator};

    const area = () => editor.view.dom.getBoundingClientRect();
    const onDragOver = (over) => {
      const current = drag.current;
      if (!current) return;
      const box = area();
      const inColumn = over.clientX >= box.left - ZONE_LEFT_PX && over.clientX <= box.right;
      if (!inColumn) {
        over.dataTransfer.dropEffect = "none";
        current.insertAt = null;
        current.indicator.style.display = "none";
        return;
      }
      over.preventDefault();
      over.dataTransfer.dropEffect = "move";
      const {insertAt, lineY} = dropTarget(editor, over.clientY);
      current.insertAt = insertAt;
      if (lineY === null) return;
      current.indicator.style.display = "block";
      current.indicator.style.left = `${box.left}px`;
      current.indicator.style.width = `${box.width}px`;
      current.indicator.style.top = `${lineY - 1}px`;
    };
    const onDrop = (over) => {
      const current = drag.current;
      if (!current) return;
      // Se corta acá: ProseMirror no debe insertar nada por su cuenta
      over.preventDefault();
      over.stopPropagation();
      const {insertAt} = current;
      const from = current.pos;
      const to = from + current.node.nodeSize;
      if (insertAt === null || (insertAt >= from && insertAt <= to)) return;
      const tr = editor.state.tr.delete(from, to);
      tr.insert(insertAt > to ? insertAt - current.node.nodeSize : insertAt, Fragment.from(current.node));
      editor.view.dispatch(tr);
      animateBlocks(editor.view, editor.state.doc, current.before);
    };

    document.addEventListener("dragover", onDragOver);
    document.addEventListener("drop", onDrop, true);
    drag.current.cleanup = () => {
      document.removeEventListener("dragover", onDragOver);
      document.removeEventListener("drop", onDrop, true);
      indicator.remove();
    };
  };

  const endDrag = () => {
    drag.current?.cleanup();
    drag.current = null;
    clearSelection(editor);
    setTarget(null);
  };

  if (!target) return null;

  const {pos, node} = target;
  const end = pos + node.nodeSize;
  const close = () => {
    setMenuOpen(false);
    setTarget(null);
  };

  // "+" crea un párrafo debajo y escribe "/" para abrir el menú de bloques, igual que si el usuario lo tipeara
  // El handle se queda en el párrafo nuevo, así no desaparece ni reaparece en otro lugar
  const addBelow = () => {
    editor.chain().insertContentAt(end, {type: "paragraph"}).focus(end + 1).insertContent("/").run();
    const created = editor.state.doc.nodeAt(end);
    const area = editor.view.dom.getBoundingClientRect();
    if (created) {
      const line = editor.view.coordsAtPos(end + 1);
      setTarget({pos: end, node: created, ...lineBox(editor, end, created, line), left: textLeft(editor, end, created, area.left)});
    }
    setMenuOpen(false);
  };

  const move = (direction) => {
    const {doc} = editor.state;
    const index = doc.resolve(pos).index(0);
    const sibling = doc.maybeChild(index + direction);
    if (!sibling) return;
    const before = snapshotBlocks(editor.view, doc);
    const tr = editor.state.tr;
    if (direction < 0) {
      tr.replaceWith(pos - sibling.nodeSize, end, Fragment.from([node, sibling]));
    } else {
      tr.replaceWith(pos, end + sibling.nodeSize, Fragment.from([sibling, node]));
    }
    editor.view.dispatch(tr);
    animateBlocks(editor.view, editor.state.doc, before);
    close();
  };

  const duplicate = () => {
    editor.chain().insertContentAt(end, node.toJSON()).run();
    close();
  };

  const remove = () => {
    editor.chain().deleteRange({from: pos, to: end}).run();
    close();
  };

  const index = editor.state.doc.resolve(pos).index(0);
  const count = editor.state.doc.childCount;
  // El handle se alinea con la línea que se está apuntando
  const top = Math.max(0, target.top + (target.height - HANDLE_HEIGHT_PX) / 2);
  // Se ancla el borde derecho del grupo 12px antes del texto: así el ancho de los botones no lo corre encima del texto
  const right = target.left - 12;

  return createPortal(
    <div data-block-handle onMouseEnter={cancelHide} style={{position: "fixed", top, left: right, transform: "translateX(-100%)", zIndex: 40}} className="flex items-center gap-0.5">
      <button type="button" aria-label={t("Agregar bloque debajo")} onMouseDown={(event) => event.preventDefault()} onClick={addBelow} className={handleButton}>
        <Icon name="plus" size={16}/>
      </button>
      <button
        type="button"
        draggable
        aria-label={t("Acciones del bloque")}
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((open) => !open)}
        onDragStart={(event) => startDrag(event, pos, node)}
        onDragEnd={endDrag}
        className={`${handleButton} cursor-grab active:cursor-grabbing`}
      >
        {/* Mismo viewBox y tamaño que el "+" para que ambos íconos queden simétricos */}
        <svg viewBox="0 0 24 24" width={16} height={16} fill="currentColor" aria-hidden="true" className="shrink-0">
          {[6, 12, 18].map((y) => (
            <g key={y}>
              <circle cx="9" cy={y} r="1.5"/>
              <circle cx="15" cy={y} r="1.5"/>
            </g>
          ))}
        </svg>
      </button>
      {menuOpen && (
        <div role="menu" className={`${glass} absolute left-0 top-full mt-1 w-48 animate-sheet rounded-ui p-1`}>
          {index > 0 && <button type="button" role="menuitem" onClick={() => move(-1)} className={menuButton}><span className={menuTitle}>{t("Mover arriba")}</span></button>}
          {index < count - 1 && <button type="button" role="menuitem" onClick={() => move(1)} className={menuButton}><span className={menuTitle}>{t("Mover abajo")}</span></button>}
          <button type="button" role="menuitem" onClick={duplicate} className={menuButton}><span className={menuTitle}>{t("Duplicar")}</span></button>
          <span aria-hidden="true" className="my-1 block h-px bg-line"/>
          <button type="button" role="menuitem" onClick={remove} className={`${menuButton} text-red-600 hover:bg-red-600/10`}><span className="text-sm font-medium">{t("Eliminar")}</span></button>
        </div>
      )}
    </div>,
    document.body,
  );
}
