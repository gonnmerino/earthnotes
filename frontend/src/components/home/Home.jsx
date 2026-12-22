import {useCallback, useEffect, useMemo, useState} from "react";
import {useAuth} from "../../auth/AuthContext.jsx";
import {centerHome, pageTitle} from "../../utils/menuStyles.js";
import {isTransitioning, withTransition} from "../../utils/viewTransition.js";
import {isMobileNow, useKeyboardInset} from "../../utils/mobile.js";
import {gridWidth, heightFor} from "../../utils/noteLayout.js";
import ChangeIsland from "./ChangeIsland.jsx";
import Composer from "./Composer.jsx";
import NoteGrid from "./NoteGrid.jsx";
import NoteContextMenu from "./NoteContextMenu.jsx";
import TopBar from "../shell/TopBar.jsx";
import {useI18n} from "../../i18n/useI18n.js";

const today = (locale) => {
  const text = new Intl.DateTimeFormat(locale, {weekday: "long", day: "numeric", month: "long"}).format(new Date());
  return text.charAt(0).toUpperCase() + text.slice(1);
};

const moment = (t) => {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return {greeting: t("Buenos días"), question: t("¿Cómo arranca tu día?")};
  if (hour >= 12 && hour < 20) return {greeting: t("Buenas tardes"), question: t("¿Cómo va tu día?")};
  return {greeting: t("Buenas noches"), question: t("¿Cómo te fue hoy?")};
};

// Solo se guardan alturas de notas que existen
const keepExisting = (sizes, ids) => Object.fromEntries(Object.entries(sizes).filter(([id, value]) => typeof value === "number" && ids.includes(id)));

const updatedAt = (note) => Date.parse(note.updated_at) || 0;

// Primero las fijadas; dentro de cada grupo, el orden que eligió el usuario. Las notas nuevas (sin lugar guardado) van al principio.
const arrange = (notes, order) => {
  const rank = new Map(order.map((id, index) => [id, index]));
  return [...notes].sort((a, b) => {
    const pinned = Number(b.is_pinned) - Number(a.is_pinned);
    if (pinned) return pinned;
    const ra = rank.get(a.id);
    const rb = rank.get(b.id);
    if (ra === undefined && rb === undefined) return updatedAt(b) - updatedAt(a);
    if (ra === undefined) return -1;
    if (rb === undefined) return 1;
    return ra - rb;
  });
};

export default function Home({sidebarOpen, onOpenSidebar, notes, layout, onLayoutChange, togglePinned, onDelete, onLeave, result, onResult, onNotesChanged, onOpenNote, onOpenCalendar, onComposing}) {
  const {user} = useAuth();
  const {t, locale} = useI18n();
  const sorted = useMemo(() => arrange(notes, layout.ids), [notes, layout.ids]);
  const [menu, setMenu] = useState(null);
  const closeMenu = useCallback(() => setMenu(null), []);

  const reorder = (movedId, targetId) => {
    const ids = sorted.map((note) => note.id);
    const from = ids.indexOf(movedId);
    const to = ids.indexOf(targetId);
    if (from < 0 || to < 0) return;
    [ids[from], ids[to]] = [ids[to], ids[from]];
    // Las dos notas también se intercambian el alto: así el resto de las tarjetas no se mueve
    const sizes = {...layout.sizes, [movedId]: heightFor(sorted[to], layout.sizes), [targetId]: heightFor(sorted[from], layout.sizes)};
    onLayoutChange({ids, sizes: keepExisting(sizes, ids)});
  };

  const resize = (id, height) => {
    const ids = sorted.map((note) => note.id);
    onLayoutChange({ids, sizes: keepExisting({...layout.sizes, [id]: height}, ids)});
  };

  const keyboard = useKeyboardInset();
  const [composing, setComposing] = useState(false);

  useEffect(() => () => onComposing(false), [onComposing]);

  const changeFocus = (focused) => {
    const next = focused && isMobileNow();
    setComposing(next);
    onComposing(next);
  };

  const {greeting, question} = moment(t);
  const [rise] = useState(() => !isTransitioning());
  const entry = rise ? "animate-rise" : "";
  const openNote = (note, origin) => withTransition(() => onOpenNote(note.id), {origin});

  const lead = (
    <div className="mx-auto flex w-full max-w-[41.5rem] flex-col gap-8 sm:gap-12">
      <header className={`flex ${entry} flex-col items-center gap-2 text-center`}>
        <p className="text-sm font-semibold text-ink-faint">{today(locale)}</p>
        <h1 className={`${pageTitle} !ml-0`}>{t("{greeting}, {name}", {greeting, name: user.name.split(" ")[0]})}</h1>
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
          {sorted.length > 0 ? <NoteGrid notes={sorted} sizes={layout.sizes} onOpen={openNote} lead={lead} onReorder={reorder} onResize={resize} onMenu={setMenu}/> : lead}
        </div>
      </main>
      <NoteContextMenu menu={menu} height={menu ? heightFor(menu.note, layout.sizes) : 0} onResize={resize} onClose={closeMenu} onPin={togglePinned} onDelete={onDelete} onLeave={onLeave}/>
    </>
  );
}
