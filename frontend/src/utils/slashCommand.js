import {Extension, ReactRenderer} from "@tiptap/react";
import Suggestion from "@tiptap/suggestion";
import {SlashMenu} from "../components/editor/SlashMenu.jsx";
import {translate} from "../i18n/i18n.js";

const cmd = (accion) => ({editor, range}) =>
  accion(editor.chain().focus().deleteRange(range)).run();

export const ITEMS = [
  {
    group: "Texto", title: "Texto", icon: "Aa", description: "Párrafo normal",
    command: cmd((c) => c.setParagraph())
  },

  {
    group: "Encabezados", title: "Título 1", icon: "H1", description: "Encabezado principal",
    command: cmd((c) => c.toggleHeading({level: 1}))
  },
  {
    group: "Encabezados", title: "Título 2", icon: "H2", description: "Subtítulo de la sección",
    command: cmd((c) => c.toggleHeading({level: 2}))
  },
  {
    group: "Encabezados", title: "Título 3", icon: "H3", description: "Encabezado pequeño",
    command: cmd((c) => c.toggleHeading({level: 3}))
  },

  {
    group: "Listas", title: "Lista en puntos", icon: "list", description: "Lista con viñetas",
    command: cmd((c) => c.toggleBulletList())
  },
  {
    group: "Listas", title: "Lista numerada", icon: "1.", description: "Lista ordenada",
    command: cmd((c) => c.toggleOrderedList())
  },
  {
    group: "Listas", title: "Lista de tareas", icon: "task", description: "Lista con casillas",
    command: cmd((c) => c.toggleTaskList())
  },

  {
    group: "Bloques", title: "Cita", icon: "quote", description: "Texto citado",
    command: cmd((c) => c.toggleBlockquote())
  },
  {
    group: "Bloques", title: "Código", icon: "code", description: "Bloque de código",
    command: cmd((c) => c.toggleCodeBlock())
  },
  {
    group: "Bloques", title: "Separador", icon: "minus", description: "Línea horizontal",
    command: cmd((c) => c.setHorizontalRule())
  },

  {
    group: "Bloques", title: "Imagen", icon: "image", description: "Subir una imagen",
    command: ({editor, range}) => {
      editor.chain().focus().deleteRange(range).run();
      editor.commands.pickImage();
    }
  },

  {
    group: "Bloques", title: "Foto de Unsplash", icon: "search", description: "Buscar una foto",
    command: ({editor, range}) => {
      editor.chain().focus().deleteRange(range).run();
      editor.commands.pickUnsplash();
    }
  },

  {
    group: "Bloques", title: "Tabla", icon: "table", description: "Tabla de 3 columnas con encabezado",
    command: cmd((c) => c.insertTable({rows: 3, cols: 3, withHeaderRow: true}))
  },

  {
    group: "Plantillas", title: "Plantilla de reunión", icon: "list", description: "Fecha, participantes, temas y próximos pasos",
    command: cmd((c) => c.insertContent(
      "<h2>Reunión</h2><p><strong>Fecha:</strong> </p><p><strong>Participantes:</strong> </p><h3>Temas</h3><ul><li><p></p></li></ul><h3>Próximos pasos</h3><ul><li><p></p></li></ul>"
    ))
  },
  {
    group: "Plantillas", title: "Plantilla de informe", icon: "file", description: "Resumen, hallazgos y conclusiones",
    command: cmd((c) => c.insertContent(
      "<h2>Informe</h2><h3>Resumen</h3><p></p><h3>Hallazgos</h3><ul><li><p></p></li></ul><h3>Conclusiones</h3><p></p>"
    ))
  },
  {
    group: "Plantillas", title: "Plantilla de idea", icon: "Aa", description: "Problema, propuesta y primer paso",
    command: cmd((c) => c.insertContent(
      "<h2>Idea</h2><p><strong>Problema:</strong> </p><p><strong>Propuesta:</strong> </p><p><strong>Primer paso:</strong> </p>"
    ))
  },

  {
    group: "Formato", title: "Negrita", icon: "B", description: "Texto en negrita",
    command: cmd((c) => c.toggleBold())
  },
  {
    group: "Formato", title: "Cursiva", icon: "I", description: "Texto en cursiva",
    command: cmd((c) => c.toggleItalic())
  },
  {
    group: "Formato", title: "Tachado", icon: "S", description: "Texto tachado",
    command: cmd((c) => c.toggleStrike())
  },
  {
    group: "Formato", title: "Resaltado", icon: "H", description: "Marcar texto",
    command: cmd((c) => c.toggleHighlight())
  },
  {
    group: "Formato", title: "Código en línea", icon: "code", description: "Fragmento de código",
    command: cmd((c) => c.toggleCode())
  },
];

export const SlashCommand = Extension.create({
  name: "slashCommand",

  addOptions() {
    return {
      suggestion: {
        char: "/",

        command: ({editor, range, props}) => {
          props.command({editor, range});
        },

        items: ({query}) => {
          const q = query.toLowerCase();
          // Se busca en el texto original y en el del idioma activo
          const matches = (text) => text.toLowerCase().includes(q) || translate(text).toLowerCase().includes(q);
          return ITEMS.filter((item) => matches(item.title) || matches(item.description) || matches(item.group));
        },

        render: () => {
          let component = null;
          let popup = null;

          const cleanup = () => {
            component?.destroy();
            popup?.remove();
            component = null;
            popup = null;
          };

          const updatePosition = (clientRect) => {
            const rect = clientRect?.();
            if (!rect || !popup) return;
            const {width, height} = popup.getBoundingClientRect();
            const viewport = window.visualViewport?.height ?? window.innerHeight;
            const below = rect.bottom + 8;
            const above = rect.top - 8 - height;
            popup.style.left = `${Math.max(12, Math.min(rect.left, window.innerWidth - width - 12))}px`;
            popup.style.top = `${below + height > viewport - 12 && above > 12 ? above : below}px`;
          };

          return {
            onStart: (props) => {
              component = new ReactRenderer(SlashMenu, {
                props,
                editor: props.editor,
              });

              popup = document.createElement("div");
              popup.style.position = "fixed";
              popup.style.zIndex = "999";
              popup.appendChild(component.element);
              document.body.appendChild(popup);

              updatePosition(props.clientRect);
            },

            onUpdate: (props) => {
              component?.updateProps(props);
              updatePosition(props.clientRect);
            },

            onKeyDown: (props) => {
              if (props.event.key === "Escape") {
                cleanup();
                return true;
              }
              return component?.ref?.onKeyDown(props) ?? false;
            },

            onExit: () => {
              cleanup();
            },
          };
        },
      },
    };
  },

  addProseMirrorPlugins() {
    return [
      Suggestion({
        editor: this.editor,
        ...this.options.suggestion,
      }),
    ];
  },
});
