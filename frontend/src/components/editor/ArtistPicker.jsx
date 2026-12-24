import {useEffect, useState} from "react";
import {apiFetch} from "../../utils/client.js";
import {btnSoft} from "../../utils/menuStyles.js";
import {useI18n} from "../../i18n/useI18n.js";

// Elige el artista de la nota: busca en iTunes y guarda { name } en la nota
export default function ArtistPicker({note, onChange}) {
  const {t} = useI18n();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);

  useEffect(() => {
    if (!open || query.trim().length < 2) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const res = await apiFetch(`/music/artists?q=${encodeURIComponent(query.trim())}`, {signal: controller.signal}).catch(() => null);
      if (res?.ok) setResults(await res.json());
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, open]);

  const save = async (artist) => {
    setOpen(false);
    setQuery("");
    onChange(note.id, artist);
    await apiFetch(`/notes/${note.id}`, {
      method: "PATCH",
      body: JSON.stringify({artist}),
    });
  };

  if (!open) {
    return (
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => setOpen(true)} className={`${btnSoft} h-9 text-xs`}>
          {note.artist ? `♪ ${note.artist.name}` : `♪ ${t("Agregar artista")}`}
        </button>
        {note.artist && (
          <button type="button" onClick={() => save(null)} className="text-xs font-semibold text-ink-faint hover:text-ink">
            {t("Quitar")}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        autoFocus
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        placeholder={t("Buscá un artista")}
        className="h-9 w-64 max-w-full rounded-ui border border-line bg-surface px-3 text-sm outline-none focus:border-ink"
      />
      {open && query.trim().length >= 2 && results.length > 0 && (
        <ul className="flex w-64 max-w-full flex-col rounded-ui border border-line bg-surface p-1 shadow-soft">
          {results.map((artist) => (
            <li key={artist.id}>
              <button type="button" onClick={() => save(artist)} className="w-full cursor-pointer rounded-ui px-3 py-2 text-left text-sm hover:bg-ink/[0.06]">
                {artist.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={() => setOpen(false)} className="self-start text-xs font-semibold text-ink-faint hover:text-ink">
        {t("Cancelar")}
      </button>
    </div>
  );
}
