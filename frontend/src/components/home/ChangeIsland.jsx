import {useEffect, useState} from "react";
import {apiFetch} from "../../utils/client.js";
import {press} from "../../utils/menuStyles.js";
import Icon from "../../ui/Icon.jsx";
import {useI18n} from "../../i18n/useI18n.js";

const VISIBLE_MS = 9000;
const EMPTY_VISIBLE_MS = 4000;

const REMOVED = "Quitó: ";

const action = `${press} h-8 shrink-0 cursor-pointer rounded-ui bg-tint px-3 text-xs font-bold text-ink-soft hover:bg-line hover:text-ink disabled:cursor-default disabled:opacity-40`;

export default function ChangeIsland({result, onResult, onOpenNote, onOpenCalendar, onUndone}) {
  const {t} = useI18n();
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState(null);
  const [paused, setPaused] = useState(false);

  const empty = result?.changes.length === 0;

  useEffect(() => {
    if (!result || paused || busyId) return;
    const timer = setTimeout(() => onResult(null), empty ? EMPTY_VISIBLE_MS : VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [result, paused, busyId, empty, onResult]);

  if (!result) return null;

  if (empty) {
    return <p role="status" className="mx-auto w-fit animate-island rounded-ui bg-surface px-4 py-2 text-sm font-semibold text-ink-faint shadow-soft ring-1 ring-line">{t("No anoté nada en tus documentos.")}</p>;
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
      setError(data.error ?? t("No se pudo deshacer"));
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
    <section
      role="status"
      aria-label={t("Último resultado")}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="mx-auto w-full max-w-sm origin-top animate-island rounded-ui bg-surface p-1.5 text-ink shadow-lift ring-1 ring-line"
    >
      <header className="flex items-center gap-2 py-1 pl-3 pr-1">
        <Icon name="check" size={16}/>
        <h2 className="min-w-0 flex-1 truncate text-sm font-bold">{total === 1 ? t("Anoté 1 cambio") : t("Anoté {total} cambios", {total})}</h2>
        <button type="button" onClick={() => onResult(null)} aria-label={t("Cerrar")} className={`${press} grid size-8 shrink-0 cursor-pointer place-items-center rounded-ui text-ink-faint hover:bg-ink/[0.06] hover:text-ink`}>
          <Icon name="close" size={16}/>
        </button>
      </header>

      <ul>
        {result.changes.map((change) => (
          <li key={change.note_id} className="flex flex-wrap items-center gap-2 rounded-ui py-1.5 pl-3 pr-1.5">
            <Icon name={change.type === "calendar" ? "calendar" : "file"} size={16}/>
            <div className="min-w-0 flex-1 basis-32">
              <p className="truncate text-sm font-bold">{change.type === "calendar" ? t("Calendario") : change.title || t("Sin título")}</p>
              <p className="truncate text-xs font-semibold text-ink-faint">
                {change.undone ? t("Cambio deshecho") : `${change.created ? `${t("Documento nuevo")} · ` : ""}${change.lines.map((line) => line.startsWith(REMOVED) ? `${t("Quitó:")} ${line.slice(REMOVED.length)}` : line).join(" · ")}`}
              </p>
            </div>
            {!change.undone && (
              <>
                <button type="button" onClick={() => (change.type === "calendar" ? onOpenCalendar() : onOpenNote(change.note_id))} className={action}>
                  {t("Abrir")}
                </button>
                <button type="button" disabled={busyId === change.note_id} onClick={() => undo(change)} className={action}>
                  {busyId === change.note_id ? t("Deshaciendo…") : t("Deshacer")}
                </button>
              </>
            )}
          </li>
        ))}
      </ul>

      {error && <p role="alert" className="px-3 py-2 text-xs font-semibold text-red-600">{error}</p>}
    </section>
  );
}
