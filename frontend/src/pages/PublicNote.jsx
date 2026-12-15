import {useEffect, useState} from "react";
import {useEditor, EditorContent} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Highlight from "@tiptap/extension-highlight";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import {TableKit} from "@tiptap/extension-table";
import {Markdown} from "@tiptap/markdown";
import {NoteImage} from "../utils/noteImage.js";
import {apiFetch} from "../utils/client.js";
import {btnPrimary, pageTitle} from "../utils/menuStyles.js";
import {brand} from "../brand.js";
import Brand from "../ui/Brand.jsx";

export default function PublicNote() {
  const token = window.location.pathname.replace(/^\/view\//, "");
  const [note, setNote] = useState(null);
  const [failed, setFailed] = useState(false);

  const editor = useEditor({
    extensions: [StarterKit, Highlight, Markdown, TaskList, TaskItem, TableKit, NoteImage],
    editable: false,
  });

  useEffect(() => {
    const loadNote = async () => {
      const res = await apiFetch(`/public/shares/${token}`);
      if (!res.ok) {
        setFailed(true);
        return;
      }
      setNote(await res.json());
    };
    loadNote();
  }, [token]);

  useEffect(() => {
    if (note) document.title = `${note.title || "Sin título"} - ${brand.name}`;
  }, [note]);

  useEffect(() => {
    if (!editor || !note) return;
    editor.commands.setContent(note.content || "", {contentType: "markdown"});
  }, [editor, note]);

  return (
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      <header className="flex h-16 shrink-0 animate-rise items-center px-6">
        <Brand/>
        <p className="ml-auto grid h-9 place-items-center rounded-ui bg-tint px-4 text-xs font-bold text-ink-soft">Solo lectura</p>
      </header>

      {failed ? (
        <main className="grid flex-1 place-items-center px-6 pb-16">
          <section className="w-full max-w-md animate-rise rounded-ui border border-line bg-surface p-6 shadow-soft sm:p-8">
            <h1 className={`${pageTitle} mb-2`}>Enlace no válido</h1>
            <p className="mb-8 text-base text-ink-soft">Este enlace no es válido o ya fue revocado.</p>
            <a href="/" className={`${btnPrimary} w-full`}>Ir a {brand.name}</a>
          </section>
        </main>
      ) : (
        <main className="mx-auto w-full max-w-[42.5rem] flex-1 px-6 pb-32 pt-4">
          {!note ? (
            <p className="text-base font-semibold text-ink-faint">Cargando...</p>
          ) : (
            <article className="animate-rise">
              <h1 className={`${pageTitle} mb-8 sm:mb-12`}>
                {note.title}
              </h1>
              <EditorContent editor={editor}/>
            </article>
          )}
        </main>
      )}
    </div>
  );
}
