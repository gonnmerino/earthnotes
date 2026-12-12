import {useEffect, useRef, useState} from "react";
import {useAuth} from "../../auth/AuthContext.jsx";
import {apiFetch} from "../../utils/client.js";
import {pageTitle, press, sectionLabel} from "../../utils/menuStyles.js";
import ChangeIsland from "./ChangeIsland.jsx";
import Icon from "../../ui/Icon.jsx";
import TopBar from "../shell/TopBar.jsx";

const today = () => {
  const text = new Intl.DateTimeFormat("es-AR", {weekday: "long", day: "numeric", month: "long"}).format(new Date());
  return text.charAt(0).toUpperCase() + text.slice(1);
};

const MARKER = /^(#{1,6}|[-*+]|\d+\.|>)\s+(\[[ xX]\]\s+)?/gm;
const plain = (markdown) => (markdown ?? "").replace(MARKER, "").trim();

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Buenos días";
  return hour < 20 ? "Buenas tardes" : "Buenas noches";
};

export default function Home({sidebarOpen, onOpenSidebar, notes, result, onResult, onNotesChanged, onOpenNote, onOpenCalendar}) {
  const {user} = useAuth();
  const pinnedNotes = notes.filter((note) => note.is_pinned);
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = "auto";
    input.style.height = `${input.scrollHeight}px`;
  }, [text]);

  const send = async () => {
    const message = text.trim();
    if (!message || pending) return;

    setPending(true);
    setError(null);
    onResult(null);
    try {
      const res = await apiFetch("/chat", {method: "POST", body: JSON.stringify({message})});
      if (res.ok) {
        const data = await res.json();
        setText("");
        onResult({batch_id: data.batch_id, changes: data.changes});
        onNotesChanged();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "No se pudo enviar el mensaje");
      }
    } catch {
      setError("No se pudo conectar con el servidor");
    }
    setPending(false);
    inputRef.current?.focus();
  };

  const onKeyDown = (event) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    send();
  };

  return (
    <>
      <TopBar sidebarOpen={sidebarOpen} onOpenSidebar={onOpenSidebar}/>
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-[47.5rem] flex-col gap-8 px-6 pb-32 pt-4 sm:gap-12 lg:pb-28">
          <header className="flex animate-rise flex-col gap-2">
            <p className={sectionLabel}>{greeting()}, {user.name}</p>
            <h1 className={pageTitle}>{today()}</h1>
          </header>

          <section style={{animationDelay: "80ms"}} className="animate-rise rounded-ui border border-line bg-surface p-4 shadow-sm sm:pl-6 transition-shadow duration-500 focus-within:shadow-md focus-within:ring-4 focus-within:ring-ink/[0.06]">
            <textarea
              ref={inputRef}
              autoFocus
              rows={3}
              value={text}
              readOnly={pending}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={onKeyDown}
              aria-label="Contale a tus notas lo que pasó"
              placeholder="¿Qué pasó hoy? Contalo y lo anoto en tus notas"
              className="block max-h-64 min-h-[4.5rem] w-full resize-none border-none bg-transparent py-1 text-base leading-6 text-ink outline-none placeholder:text-ink-faint"
            />
            <div className="mt-3 flex items-center justify-between gap-4">
              <p className="text-xs font-semibold text-ink-faint">Enter para enviar · Shift + Enter para nueva línea</p>
              <button
                type="button"
                onClick={send}
                disabled={!text.trim() || pending}
                aria-label={pending ? "Anotando" : "Anotar"}
                className={`${press} grid h-11 w-11 cursor-pointer place-items-center rounded-ui bg-ink text-on-ink shadow-md disabled:cursor-default disabled:opacity-40`}
              >
                <Icon name="arrowUp"/>
              </button>
            </div>
          </section>

          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

          <ChangeIsland result={result} onResult={onResult} onOpenNote={onOpenNote} onOpenCalendar={onOpenCalendar} onUndone={onNotesChanged}/>

          {pinnedNotes.length > 0 && (
            <section aria-label="Notas fijadas" style={{animationDelay: "240ms"}} className="flex animate-rise flex-col gap-4">
              <h2 className={sectionLabel}>Fijadas</h2>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-4">
                {pinnedNotes.map((note) => (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => onOpenNote(note.id)}
                    className="flex min-h-36 cursor-pointer flex-col gap-2 rounded-ui border border-line bg-surface p-6 text-left shadow-sm transition-all duration-500 ease-expo hover:-translate-y-1 hover:shadow-lift active:scale-[0.97] active:duration-100"
                  >
                    <h3 className="font-bold text-ink">{note.title || "Sin título"}</h3>
                    <p className="line-clamp-3 whitespace-pre-line text-sm text-ink-soft">{note.description || plain(note.content)}</p>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
    </>
  );
}
