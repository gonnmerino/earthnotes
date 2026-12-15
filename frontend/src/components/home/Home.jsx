import {useEffect, useMemo, useState} from "react";
import {useAuth} from "../../auth/AuthContext.jsx";
import {centerHome, pageTitle} from "../../utils/menuStyles.js";
import {isTransitioning, withTransition} from "../../utils/viewTransition.js";
import {isMobileNow, useKeyboardInset} from "../../utils/mobile.js";
import {gridWidth} from "../../utils/noteLayout.js";
import ChangeIsland from "./ChangeIsland.jsx";
import Composer from "./Composer.jsx";
import NoteGrid from "./NoteGrid.jsx";
import TopBar from "../shell/TopBar.jsx";

const today = () => {
  const text = new Intl.DateTimeFormat("es-AR", {weekday: "long", day: "numeric", month: "long"}).format(new Date());
  return text.charAt(0).toUpperCase() + text.slice(1);
};

const moment = () => {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return {greeting: "Buenos días", question: "¿Cómo arranca tu día?"};
  if (hour >= 12 && hour < 20) return {greeting: "Buenas tardes", question: "¿Cómo va tu día?"};
  return {greeting: "Buenas noches", question: "¿Cómo te fue hoy?"};
};

const updatedAt = (note) => Date.parse(note.updated_at) || 0;

export default function Home({sidebarOpen, onOpenSidebar, notes, result, onResult, onNotesChanged, onOpenNote, onOpenCalendar, onComposing}) {
  const {user} = useAuth();
  const sorted = useMemo(
    () => [...notes].sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned) || updatedAt(b) - updatedAt(a)),
    [notes],
  );

  const keyboard = useKeyboardInset();
  const [composing, setComposing] = useState(false);

  useEffect(() => () => onComposing(false), [onComposing]);

  const changeFocus = (focused) => {
    const next = focused && isMobileNow();
    setComposing(next);
    onComposing(next);
  };

  const {greeting, question} = moment();
  const [rise] = useState(() => !isTransitioning());
  const entry = rise ? "animate-rise" : "";
  const openNote = (note, origin) => withTransition(() => onOpenNote(note.id), {origin});

  const lead = (
    <div className="mx-auto flex w-full max-w-[41.5rem] flex-col gap-8 sm:gap-12">
      <header className={`flex ${entry} flex-col items-center gap-2 text-center`}>
        <p className="text-sm font-semibold text-ink-faint">{today()}</p>
        <h1 className={`${pageTitle} !ml-0`}>{greeting}, {user.name.split(" ")[0]}</h1>
        <p className="text-base text-ink-faint">{question}</p>
      </header>

      <div
        style={{animationDelay: "80ms", "--keyboard": `${keyboard}px`}}
        className={`flex ${entry} flex-col gap-4 max-lg:fixed max-lg:inset-x-3 max-lg:z-20 max-lg:mx-auto max-lg:max-w-[41.5rem] max-lg:flex-col-reverse max-lg:gap-2 max-lg:transition-[bottom] max-lg:duration-500 max-lg:ease-expo ${composing ? "max-lg:bottom-[calc(max(var(--keyboard),env(safe-area-inset-bottom))+0.75rem)]" : "max-lg:bottom-[calc(6.5rem+env(safe-area-inset-bottom))]"}`}
      >
        <Composer onResult={onResult} onNotesChanged={onNotesChanged} onFocusChange={changeFocus}/>
        <ChangeIsland result={result} onResult={onResult} onOpenNote={onOpenNote} onOpenCalendar={onOpenCalendar} onUndone={onNotesChanged}/>
      </div>
    </div>
  );

  return (
    <>
      <TopBar sidebarOpen={sidebarOpen} onOpenSidebar={onOpenSidebar}/>
      <main className={`flex-1 overflow-y-auto ${centerHome(sidebarOpen)}`}>
        <div style={{"--grid-width": gridWidth(sorted.length)}} className="mx-auto flex w-full max-w-[calc(max(var(--grid-width),41.5rem)+3rem)] flex-col gap-8 px-6 pb-32 pt-4 max-lg:pb-60 sm:gap-12">
          {sorted.length > 0 ? <NoteGrid notes={sorted} onOpen={openNote} lead={lead}/> : lead}
        </div>
      </main>
    </>
  );
}
