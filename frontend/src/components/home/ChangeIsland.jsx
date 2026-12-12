import {useState} from "react";
import {apiFetch} from "../../utils/client.js";
import {press} from "../../utils/menuStyles.js";
import Icon from "../../ui/Icon.jsx";

const action = `${press} h-11 shrink-0 cursor-pointer rounded-ui bg-on-ink/15 px-4 text-sm font-bold hover:bg-on-ink/25 disabled:cursor-default disabled:opacity-40`;

export default function ChangeIsland({result, onResult, onOpenNote, onOpenCalendar, onUndone}) {
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState(null);

  if (!result) return null;

  if (result.changes.length === 0) {
    return <p className="text-sm text-ink-faint">No anoté nada en tus notas.</p>;
  }

  const undo = async (change) => {
    setBusyId(change.note_id);
    setError(null);
    const res = await apiFetch("/chat/undo", {
      method: "POST",
      body: JSON.stringify({type: change.type, note_id: change.note_id, batch_id: result.batch_id, created: change.created}),
    });
    setBusyId(null);

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "No se pudo deshacer");
      return;
    }
    onResult((prev) => ({
      ...prev,
      changes: prev.changes.map((item) => (item.note_id === change.note_id ? {...item, undone: true} : item)),
    }));
    onUndone();
  };

  const total = result.changes.length;

  return (
    <section aria-label="Último resultado" className="origin-top animate-island rounded-ui bg-ink p-2 text-on-ink shadow-lift">
      <header className="flex items-center gap-3 px-4 py-3">
        <span className="grid h-9 w-9 animate-pop place-items-center rounded-ui bg-on-ink text-ink">
          <Icon name="check"/>
        </span>
        <h2 className="font-bold">Listo, anoté {total} {total === 1 ? "cambio" : "cambios"}</h2>
      </header>

      <ul>
        {result.changes.map((change) => (
          <li key={change.note_id} className="flex flex-wrap items-center gap-3 rounded-ui px-4 py-3 transition-colors duration-300 hover:bg-on-ink/10">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-ui bg-on-ink/15">
              <Icon name={change.type === "calendar" ? "calendar" : "file"}/>
            </span>
            <div className="min-w-0 flex-1 basis-40">
              <p className="truncate text-sm font-bold">{change.title || "Sin título"}</p>
              <p className="truncate text-xs font-semibold text-on-ink/70">
                {change.undone ? "Cambio deshecho" : `${change.created ? "Nota nueva · " : ""}${change.lines.join(" · ")}`}
              </p>
            </div>
            {!change.undone && (
              <>
                <button type="button" onClick={() => (change.type === "calendar" ? onOpenCalendar() : onOpenNote(change.note_id))} className={action}>
                  Abrir
                </button>
                <button type="button" disabled={busyId === change.note_id} onClick={() => undo(change)} className={action}>
                  {busyId === change.note_id ? "Deshaciendo…" : "Deshacer"}
                </button>
              </>
            )}
          </li>
        ))}
      </ul>

      {error && <p role="alert" className="px-4 py-3 text-sm font-semibold">{error}</p>}
    </section>
  );
}
