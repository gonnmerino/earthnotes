import {useEffect, useRef, useState} from "react";
import {useEditorState} from "@tiptap/react";
import {BubbleMenu} from "@tiptap/react/menus";
import {menuSurface, menuItem, menuItemActive, menuTitle, sectionLabel, tool, toolIdle, toolOn} from "../../utils/menuStyles.js";
import {ITEMS} from "../../utils/slashCommand.js";
import Icon from "../../ui/Icon.jsx";
import MenuIcon from "../../ui/MenuIcon.jsx";
import {useI18n} from "../../i18n/useI18n.js";

const BLOCK_ITEMS = ITEMS.filter((item) => item.group !== "Formato");

const TOUCH_OPTIONS = {placement: "bottom", offset: 48};
const touchDevice = () => window.matchMedia("(pointer: coarse)").matches;

// El menú de bloques se abre hacia donde haya lugar: al final de una nota no queda espacio debajo
const LIST_MAX = 320;
const LIST_MIN = 200;
const BOTTOM_RESERVED = 100; // el dock flotante ocupa el borde inferior
const EDGE_GAP = 16;

const listPlacement = (trigger) => {
  const rect = trigger.getBoundingClientRect();
  const viewport = window.visualViewport?.height ?? window.innerHeight;
  const below = viewport - rect.bottom - BOTTOM_RESERVED;
  const above = rect.top - EDGE_GAP;
  const up = below < LIST_MIN && above > below;
  return {up, max: Math.max(Math.min(LIST_MAX, up ? above : below), 120)};
};

const INLINE = [
  {name: "bold", title: "Negrita", label: "B", style: "font-bold", run: (c) => c.toggleBold()},
  {name: "italic", title: "Cursiva", label: "I", style: "italic", run: (c) => c.toggleItalic()},
  {name: "strike", title: "Tachado", label: "S", style: "line-through", run: (c) => c.toggleStrike()},
  {name: "code", title: "Código", label: "<>", style: "font-mono", run: (c) => c.toggleCode()},
  {name: "highlight", title: "Resaltado", label: "H", style: "", run: (c) => c.toggleHighlight()},
];

const currentBlock = (editor) => {
  for (let level = 1; level <= 3; level++) {
    if (editor.isActive("heading", {level})) return `Título ${level}`;
  }
  if (editor.isActive("bulletList")) return "Lista en puntos";
  if (editor.isActive("orderedList")) return "Lista numerada";
  if (editor.isActive("taskList")) return "Lista de tareas";
  if (editor.isActive("blockquote")) return "Cita";
  if (editor.isActive("codeBlock")) return "Código";
  return "Texto";
};

export const BubbleToolbar = ({editor}) => {
    const {t} = useI18n();
    const [open, setOpen] = useState(false);
    const [placement, setPlacement] = useState({up: false, max: LIST_MAX});
    const trigger = useRef(null);

    const state = useEditorState({
      editor,
      selector: ({editor}) => {
        if (!editor) return null;
        return {
          block: currentBlock(editor),
          bold: editor.isActive("bold"),
          italic: editor.isActive("italic"),
          strike: editor.isActive("strike"),
          code: editor.isActive("code"),
          highlight: editor.isActive("highlight"),
        };
      },
    });

    useEffect(() => {
      if (!editor) return;
      const close = () => setOpen(false);
      editor.on("selectionUpdate", close);
      return () => editor.off("selectionUpdate", close);
    }, [editor]);

    if (!editor || !state) return null;

    const applyBlock = (item) => {
      const {from} = editor.state.selection;
      item.command({editor, range: {from: from, to: from}});
    };

    const keepFocus = (e) => e.preventDefault();

    return (
      <BubbleMenu editor={editor} options={touchDevice() ? TOUCH_OPTIONS : undefined} className={`${menuSurface} relative flex items-center gap-1`}>
        <button
          ref={trigger}
          type="button"
          aria-expanded={open}
          onMouseDown={(e) => {
            keepFocus(e);
            if (!open) setPlacement(listPlacement(trigger.current));
            setOpen(!open);
          }}
          className={`${tool} w-36 justify-between px-3 max-sm:w-28 ${open ? toolOn : toolIdle}`}
        >
          <span className="truncate">{t(state.block)}</span>
          <Icon name="chevronDown" size={16}/>
        </button>

        <span aria-hidden="true" className="mx-1 h-6 w-px bg-line"/>

        {INLINE.map((btn) => (
          <button
            key={btn.name}
            type="button"
            title={t(btn.title)}
            aria-label={t(btn.title)}
            aria-pressed={state[btn.name]}
            onMouseDown={(e) => {
              keepFocus(e);
              btn.run(editor.chain().focus()).run();
            }}
            className={`${tool} ${btn.style} ${state[btn.name] ? toolOn : toolIdle}`}
          >
            {btn.label}
          </button>
        ))}

        {open && (
          <div style={{maxHeight: placement.max}} className={`${menuSurface} scroll-soft absolute left-0 w-72 overflow-y-auto ${placement.up ? "bottom-full mb-2" : "top-full mt-2"}`}>
            {BLOCK_ITEMS.map((item, index) => (
              <div key={item.title}>
                {(index === 0 || BLOCK_ITEMS[index - 1].group !== item.group) && (
                  <p className={`${sectionLabel} px-2 pb-2 ${index === 0 ? "pt-1" : "pt-4"}`}>{t(item.group)}</p>
                )}
                <button
                  type="button"
                  onMouseDown={(e) => {
                    keepFocus(e);
                    applyBlock(item);
                    setOpen(false);
                  }}
                  className={`${menuItem} ${item.title === state.block ? menuItemActive : ""}`}
                >
                  <MenuIcon icon={item.icon}/>
                  <span className={menuTitle}>{t(item.title)}</span>
                  {item.title === state.block && <Icon name="check" size={18}/>}
                </button>
              </div>
            ))}
          </div>
        )}
      </BubbleMenu>
    )};
