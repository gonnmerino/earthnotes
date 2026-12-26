import Sidebar from "./components/shell/Sidebar.jsx";
import NoteView from "./components/editor/NoteView.jsx";
import {useCallback, useEffect, useRef, useState} from "react";
import Home from "./components/home/Home.jsx";
import Calendar from "./components/calendar/Calendar.jsx";
import {apiFetch} from "./utils/client.js";
import ConfirmDialog from "./components/dialogs/ConfirmDialog.jsx";
import Dock from "./components/shell/Dock.jsx";
import SearchDialog from "./components/dialogs/SearchDialog.jsx";
import {useMatch, useNavigate} from "react-router";
import {useI18n} from "./i18n/useI18n.js";

const SYNC_INTERVAL_MS = 10000

const isDesktop = () => window.matchMedia("(min-width: 1024px)").matches

// Preferencia de escritorio: barra lateral ("open", por defecto) o dock ("closed"). En móvil siempre es el dock.
const SIDEBAR_KEY = "sidebar-pref"
const readSidebarPref = () => {
  try {
    return localStorage.getItem(SIDEBAR_KEY) !== "closed"
  } catch {
    return true
  }
}
const saveSidebarPref = (open) => {
  if (!isDesktop()) return
  try {
    localStorage.setItem(SIDEBAR_KEY, open ? "open" : "closed")
  } catch {
    // Sin almacenamiento disponible: la preferencia solo dura la sesión
  }
}

// Orden que eligió el usuario al arrastrar las documentos: vive en la base de datos, así es el mismo en todos sus dispositivos
async function fetchOrder() {
  try {
    const res = await apiFetch("/notes/order")
    if (!res.ok) return null
    const {ids} = await res.json()
    return Array.isArray(ids) ? ids : null
  } catch {
    return null
  }
}

async function fetchNotes() {
  const res = await apiFetch("/notes")
  if (!res.ok) return null
  const sharedRes = await apiFetch("/sharing/shared")
  return [...await res.json(), ...(sharedRes.ok ? await sharedRes.json() : [])]
}

export default function App() {
  const {t} = useI18n();
  const navigate = useNavigate();
  const noteMatch = useMatch("/n/:id");
  const calendarMatch = useMatch("/calendar");
  const activeNote = noteMatch?.params.id;
  const calendarOpen = calendarMatch !== null;
  const [notesLoaded, setNotesLoaded] = useState(false);
  // La app no se pinta hasta terminar la primera carga: así no aparece vacía y luego se rearma con las documentos
  const [booted, setBooted] = useState(false);
  const [notes, setNotes] = useState([]);
  const [order, setOrder] = useState([]);
  const changeOrder = useCallback((ids) => {
    setOrder(ids)
    apiFetch("/notes/order", {
      method: "PUT",
      body: JSON.stringify({ids}),
    }).catch(() => {})
  }, []);
  const [noteToDelete, setNoteToDelete] = useState(null);
  const [noteToLeave, setNoteToLeave] = useState(null);
  const [requestSent, setRequestSent] = useState(false);
  const [shareInfo, setShareInfo] = useState(null);
  const [chatResult, setChatResult] = useState(null);
  // Cambios del asistente por nota abierta: quedan marcados en el documento hasta que se descartan o se deshacen
  const [aiEdits, setAiEdits] = useState({});
  const changeChatResult = useCallback((value) => {
    const next = typeof value === "function" ? value(chatResult) : value;
    setChatResult(next);
    setAiEdits((prev) => {
      const updated = {...prev};
      for (const change of next?.changes ?? []) {
        if (change.type === "calendar") continue;
        if (change.undone) delete updated[change.note_id];
        else updated[change.note_id] = {batchId: next.batch_id, type: change.type, created: change.created};
      }
      return updated;
    });
  }, [chatResult]);
  const dismissAiEdit = useCallback((noteId) => setAiEdits((prev) => {
    const updated = {...prev};
    delete updated[noteId];
    return updated;
  }), []);
  const [sidebarOpen, setSidebarOpen] = useState(() => isDesktop() && readSidebarPref());
  const [searchOpen, setSearchOpen] = useState(false);
  const [composing, setComposing] = useState(false);
  const [focusNoteId, setFocusNoteId] = useState(null);

  // Vuelta de Google Calendar: ?calendar=connected o ?calendar_error=<motivo>
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const connected = params.has("calendar")
    const error = params.get("calendar_error")
    if (!connected && !error) return
    if (error) {
      try {
        sessionStorage.setItem("calendar-notice", error)
      } catch {
        // Sin almacenamiento: el error no se muestra, pero la app sigue funcionando
      }
    }
    window.history.replaceState(null, "", window.location.pathname)
    window.dispatchEvent(new Event("calendar:changed"))
  }, [])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (!event.ctrlKey || event.code !== "Space") return
      event.preventDefault()
      setSearchOpen((open) => !open)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  const loadNotes = useCallback(async () => {
    const [fresh, saved] = await Promise.all([fetchNotes(), fetchOrder()])
    if (!fresh) return
    setNotes(fresh)
    if (saved) setOrder(saved)
    setNotesLoaded(true)
  }, [])

  const syncNotes = useCallback(async () => {
    const fresh = await fetchNotes()
    if (!fresh) return
    setNotes((prev) => {
      const known = new Map(prev.map((note) => [note.id, note]))
      return fresh.map((note) => {
        const current = known.get(note.id)
        if (!current) return note
        const same = JSON.stringify(current.collaborators) === JSON.stringify(note.collaborators)
        return same ? current : {...current, collaborators: note.collaborators}
      })
    })
  }, [])

  const noteIds = notes.map((note) => note.id).sort().join()

  useEffect(() => {
    const refresh = async () => {
      if (document.hidden) return
      const res = await apiFetch("/notes/ids")
      if (!res.ok) return
      const ids = await res.json()
      if (ids.sort().join() !== noteIds) syncNotes()
    }
    const timer = setInterval(refresh, SYNC_INTERVAL_MS)
    document.addEventListener("visibilitychange", refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener("visibilitychange", refresh)
    }
  }, [noteIds, syncNotes])

  const joinStarted = useRef(false)

  useEffect(() => {
    if (joinStarted.current) return
    joinStarted.current = true

    const joinFromUrl = async () => {
      const match = window.location.pathname.match(/^\/join\/(.+)$/)
      if (match) {
        const res = await apiFetch(`/sharing/join/${match[1]}`, {method: "POST"})
        if (res.ok) {
          const data = await res.json()
          if (data.pending) {
            setRequestSent(true)
            navigate("/", {replace: true})
          } else {
            navigate(`/n/${data.noteId}`, {replace: true})
          }
        } else {
          navigate("/", {replace: true})
        }
      }
      try {
        await loadNotes()
      } finally {
        setBooted(true)
      }
    }

    joinFromUrl()
  }, [loadNotes, navigate])

  useEffect(() => {
    if (notesLoaded && noteMatch && !notes.some((note) => note.id === activeNote)) {
      navigate("/", {replace: true})
    }
  }, [notesLoaded, noteMatch, notes, activeNote, navigate])

  const ms = 600
  const [saveStatus, setSaveStatus] = useState("saved")
  const saveTimers = useRef({})
  const pendingSaves = useRef(new Map())

  const queueSave = (key, request) => {
    const ticket = Symbol()
    pendingSaves.current.set(key, ticket)
    setSaveStatus("saving")
    clearTimeout(saveTimers.current[key])
    saveTimers.current[key] = setTimeout(async () => {
      const failed = await request().then((res) => !res.ok, () => true)
      if (pendingSaves.current.get(key) === ticket) pendingSaves.current.delete(key)
      if (failed) setSaveStatus("error")
      else if (pendingSaves.current.size === 0) setSaveStatus("saved")
    }, ms)
  }

  const saveNote = (id, content) => {
    queueSave(`content-${id}`, () => apiFetch(`/notes/${id}/content`, {
      method: "PATCH",
      body: JSON.stringify({content})
    }))
  }

  const saveTitle = (id, title) => {
    queueSave(`title-${id}`, () => apiFetch(`/notes/${id}`, {
      method: "PATCH",
      body: JSON.stringify({title})
    }))
  }

  const patchNote = (id, patch) => {
    setNotes((prev) => {
      const current = prev.find((note) => note.id === id)
      if (!current || Object.keys(patch).every((key) => current[key] === patch[key])) return prev
      return prev.map((note) => note.id === id ? {...note, ...patch} : note)
    })
  }

  const changeName = (id, title) => patchNote(id, {title})
  const changeContent = (id, content) => {
    patchNote(id, {content})
    saveNote(id, content)
  }
  const changeDescription = (id, description) => {
    patchNote(id, {description})
    queueSave(`description-${id}`, () => apiFetch(`/notes/${id}`, {
      method: "PATCH",
      body: JSON.stringify({description})
    }))
  }
  const changeCover = (id, cover) => {
    setNotes((prev) => prev.map((note) => note.id === id ? {...note, cover} : note))
  }
  const togglePinned = useCallback(async (id, pinned) => {
    const res = await apiFetch(`/notes/${id}`, {
      method: "PATCH",
      body: JSON.stringify({is_pinned: pinned})
    })
    if (!res.ok) return

    const updated = await res.json()
    setNotes((prev) => prev.map((note) => note.id === updated.id ? updated : note));
  }, [])


  const closeSidebarOnMobile = () => {
    if (!isDesktop()) setSidebarOpen(false)
  }

  const navigateRef = useRef(navigate)
  useEffect(() => {
    navigateRef.current = navigate
  })

  const handleActiveNote = useCallback((id, focusEditor = false) => {
    navigateRef.current(id ? `/n/${id}` : "/");
    setFocusNoteId(focusEditor ? id : null);
    setShareInfo(null);
    setSearchOpen(false);
    if (!isDesktop()) setSidebarOpen(false);
  }, [])

  const openCalendar = () => {
    navigate("/calendar");
    setShareInfo(null);
    closeSidebarOnMobile();
  }

  const openAdmin = () => navigate("/admin");

  const deleteNote = async (id) => {
    const res = await apiFetch(`/notes/${id}`, {
      method: "DELETE"
    })
    if (!res.ok) return

    setNotes((prev) => prev.filter((note) => note.id !== id))
    if (id === activeNote) {
      navigate("/", {replace: true})
    }
  }


  const undoAiEdit = useCallback(async (noteId) => {
    const edit = aiEdits[noteId];
    if (!edit) return;
    const res = await apiFetch("/chat/undo", {
      method: "POST",
      body: JSON.stringify({type: edit.type, note_id: noteId, batch_id: edit.batchId, created: edit.created}),
    });
    if (!res.ok) return;
    dismissAiEdit(noteId);
    loadNotes();
  }, [aiEdits, dismissAiEdit, loadNotes]);

  const handleNewNote = async () => {
    const res = await apiFetch("/notes", {
      method: "POST",
      body: JSON.stringify({title: "", content: ""})
    })
    if (!res.ok) return

    const created = await res.json()
    setNotes((prev) => [created, ...prev])
    navigate(`/n/${created.id}`)
    closeSidebarOnMobile();
  }

  const shareNote = async (id, role) => {
    const res = await apiFetch(`/sharing/notes/${id}`, {
      method: "POST",
      body: JSON.stringify({role})
    })
    if (!res.ok) return

    const data = await res.json()
    const path = role === "lector" ? "view" : "join"
    setShareInfo({role, link: `${window.location.origin}/${path}/${data.token}`})
  }

  const restoreNote = useCallback((note) => {
    setNotes((prev) => [...prev, note])
  }, [])

  const confirmDelete = async () => {
    await deleteNote(noteToDelete.id)
    setNoteToDelete(null)
  }

  const leaveNote = async () => {
    const id = noteToLeave.id
    const res = await apiFetch(`/sharing/notes/${id}/leave`, {method: "DELETE"})
    setNoteToLeave(null)
    if (!res.ok) return

    setNotes((prev) => prev.filter((note) => note.id !== id))
    if (id === activeNote) navigate("/", {replace: true})
  }

  const currentNote = notes.find(note => activeNote === note.id);
  const view = currentNote ? "note" : calendarOpen ? "calendar" : "home";
  const goHome = () => handleActiveNote(undefined);
  const openSearch = () => setSearchOpen(true);
  const changeSidebar = (open) => {
    setSidebarOpen(open)
    saveSidebarPref(open)
  }
  const openSidebar = () => changeSidebar(true);

  if (!booted) return null

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-paper text-left text-ink print:block print:h-auto print:overflow-visible">
      <Sidebar open={sidebarOpen} view={view} notes={notes} activeId={activeNote} onClose={() => changeSidebar(false)} onSearch={openSearch} onSelect={handleActiveNote} onHome={goHome} onCalendar={openCalendar} onAdmin={openAdmin} onNewNote={handleNewNote} togglePinned={togglePinned} onRestore={restoreNote} onDelete={setNoteToDelete} onLeave={setNoteToLeave}/>
      <div className="relative flex min-w-0 flex-1 flex-col print:block">
        {currentNote ? (
          <NoteView currentNote={currentNote} focusEditor={focusNoteId === currentNote.id} sidebarOpen={sidebarOpen} onOpenSidebar={openSidebar} onDelete={() => setNoteToDelete(currentNote)} onLeave={setNoteToLeave} onShare={shareNote} shareInfo={shareInfo} onCloseShare={() => setShareInfo(null)} onMembersChanged={syncNotes} changeName={changeName} changeContent={changeContent} changeDescription={changeDescription} changeCover={changeCover} saveTitle={saveTitle} saveStatus={saveStatus} aiEdit={aiEdits[currentNote.id]} onUndoAiEdit={() => undoAiEdit(currentNote.id)} onDismissAiEdit={() => dismissAiEdit(currentNote.id)}/>
        ) : calendarOpen ? (
          <Calendar sidebarOpen={sidebarOpen} onOpenSidebar={openSidebar}/>
        ) : (
          <Home onComposing={setComposing} sidebarOpen={sidebarOpen} onOpenSidebar={openSidebar} notes={notes} order={order} onOrderChange={changeOrder} togglePinned={togglePinned} onDelete={setNoteToDelete} onLeave={setNoteToLeave} result={chatResult} onResult={changeChatResult} onNotesChanged={loadNotes} onOpenNote={handleActiveNote} onOpenCalendar={openCalendar}/>
        )}
        <Dock visible={!sidebarOpen && !composing} view={view} notes={notes} activeId={activeNote} onOpenSidebar={openSidebar} onHome={goHome} onCalendar={openCalendar} onAdmin={openAdmin} onSearch={openSearch} onNewNote={handleNewNote} onSelect={handleActiveNote} onRestore={restoreNote} togglePinned={togglePinned} onDelete={setNoteToDelete} onLeave={setNoteToLeave}/>
      </div>
      {searchOpen && <SearchDialog notes={notes} onSelect={(id) => handleActiveNote(id, true)} onClose={() => setSearchOpen(false)}/>}
      <ConfirmDialog
        open={noteToDelete !== null}
        title={t("¿Eliminar documento?")}
        message={t("\"{title}\" se enviará a la papelera.", {title: noteToDelete?.title || t("Sin título")})}
        confirmLabel={t("Eliminar")}
        onConfirm={confirmDelete}
        onCancel={() => setNoteToDelete(null)}
      />
      <ConfirmDialog
        open={noteToLeave !== null}
        title={t("¿Salir del documento?")}
        message={t("Dejarás de ver \"{title}\". El dueño puede volver a invitarte.", {title: noteToLeave?.title || t("Sin título")})}
        confirmLabel={t("Salir")}
        onConfirm={leaveNote}
        onCancel={() => setNoteToLeave(null)}
      />
      <ConfirmDialog
        open={requestSent}
        title={t("Solicitud enviada")}
        message={t("El dueño te quitó el acceso a este documento. Le mandamos una solicitud: cuando la acepte, el documento va a aparecer en tu lista.")}
        confirmLabel={t("Entendido")}
        cancelLabel={null}
        onConfirm={() => setRequestSent(false)}
        onCancel={() => setRequestSent(false)}
      />
    </div>
  );
}
