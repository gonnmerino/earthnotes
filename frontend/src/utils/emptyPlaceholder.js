import {Extension} from "@tiptap/core";
import {Plugin, PluginKey} from "@tiptap/pm/state";
import {Decoration, DecorationSet} from "@tiptap/pm/view";

// Muestra un texto guía mientras el documento está vacío. Es solo una decoración:
// no se guarda en el contenido, así que desaparece en cuanto el usuario escribe.
export const EmptyPlaceholder = Extension.create({
  name: "emptyPlaceholder",

  addOptions() {
    return {text: ""};
  },

  addProseMirrorPlugins() {
    const {text} = this.options;
    return [
      new Plugin({
        key: new PluginKey("emptyPlaceholder"),
        props: {
          decorations(state) {
            const {doc} = state;
            const only = doc.firstChild;
            if (doc.childCount !== 1 || !only || only.type.name !== "paragraph" || only.content.size > 0) return null;
            return DecorationSet.create(doc, [
              Decoration.node(0, only.nodeSize, {class: "is-empty-placeholder", "data-placeholder": text}),
            ]);
          },
        },
      }),
    ];
  },
});
