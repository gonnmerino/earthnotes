import Image from "@tiptap/extension-image";
import {Plugin, PluginKey} from "@tiptap/pm/state";
import {Decoration, DecorationSet} from "@tiptap/pm/view";
import {translate} from "../i18n/i18n.js";
import {IMAGE_ACCEPT, imageSrc, storedSrc, uploadImage} from "./images.js";

const RESIZE = {
  enabled: true,
  directions: ["top-left", "top-right", "bottom-left", "bottom-right"],
  minWidth: 80,
  minHeight: 80,
  alwaysPreserveAspectRatio: true,
};

const uploadKey = new PluginKey("imageUpload");
const ERROR_VISIBLE_MS = 4000;

const imageFiles = (list) => [...(list ?? [])].filter((file) => file.type.startsWith("image/"));

async function uploadAt(editor, noteId, file, pos) {
  const view = editor.view;
  const id = {};
  const element = document.createElement("div");
  element.className = "image-uploading";
  element.textContent = translate("Subiendo imagen…");
  view.dispatch(view.state.tr.setMeta(uploadKey, {add: {id, pos, element}}));

  const findWidget = () => uploadKey.getState(view.state).find(undefined, undefined, (spec) => spec.id === id)[0];
  const removeWidget = () => {
    if (!editor.isDestroyed) view.dispatch(view.state.tr.setMeta(uploadKey, {remove: {id}}));
  };

  try {
    const image = await uploadImage(noteId, file);
    if (editor.isDestroyed) return;
    const widget = findWidget();
    if (!widget) return;
    editor
      .chain()
      .insertContentAt(widget.from, {type: "image", attrs: {src: `/images/${image.id}`, width: image.width, height: image.height}})
      .command(({tr}) => {
        tr.setMeta(uploadKey, {remove: {id}});
        return true;
      })
      .run();
  } catch (error) {
    element.textContent = error.message;
    element.classList.add("image-uploading-error");
    setTimeout(removeWidget, ERROR_VISIBLE_MS);
  }
}

export const NoteImage = Image.extend({
  addOptions() {
    return {...this.parent?.(), noteId: null, onUnsplash: null, resize: RESIZE};
  },

  addAttributes() {
    return {
      ...this.parent?.(),
      src: {
        default: null,
        parseHTML: (element) => storedSrc(element.getAttribute("src")),
        // Tambien lo usa la vista redimensionable, por eso se resuelve aca y no en renderHTML del nodo
        renderHTML: (attributes) => ({src: imageSrc(attributes.src)}),
      },
    };
  },

  addCommands() {
    return {
      pickUnsplash: () => ({editor}) => {
        this.options.onUnsplash?.(editor);
        return true;
      },

      pickImage: () => ({editor}) => {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = IMAGE_ACCEPT;
        input.onchange = () => {
          const file = input.files?.[0];
          if (file) uploadAt(editor, this.options.noteId, file, editor.state.selection.from);
        };
        input.click();
        return true;
      },
    };
  },

  addProseMirrorPlugins() {
    const upload = (files, pos) => files.forEach((file) => uploadAt(this.editor, this.options.noteId, file, pos));

    return [
      new Plugin({
        key: uploadKey,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, set) {
            let next = set.map(tr.mapping, tr.doc);
            const action = tr.getMeta(uploadKey);
            if (action?.add) {
              next = next.add(tr.doc, [Decoration.widget(action.add.pos, action.add.element, {id: action.add.id, side: -1})]);
            }
            if (action?.remove) {
              next = next.remove(next.find(undefined, undefined, (spec) => spec.id === action.remove.id));
            }
            return next;
          },
        },
        props: {
          decorations(state) {
            return uploadKey.getState(state);
          },
          handlePaste: (view, event) => {
            const files = imageFiles(event.clipboardData?.files);
            if (files.length === 0) return false;
            event.preventDefault();
            upload(files, view.state.selection.from);
            return true;
          },
          handleDrop: (view, event, _slice, moved) => {
            if (moved) return false;
            const files = imageFiles(event.dataTransfer?.files);
            if (files.length === 0) return false;
            event.preventDefault();
            const pos = view.posAtCoords({left: event.clientX, top: event.clientY})?.pos ?? view.state.selection.from;
            upload(files, pos);
            return true;
          },
        },
      }),
    ];
  },
});
