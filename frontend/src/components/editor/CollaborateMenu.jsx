import Popover from "../../ui/Popover.jsx";
import {useEffect, useState} from "react";
import {apiFetch} from "../../utils/client.js";
import {btnPrimary, btnSoft, input, menuIcon, sectionLabel} from "../../utils/menuStyles.js";

const ROLE_LABELS = {editor: "Editor", lector: "Lector"};

export default function CollaborateMenu({noteId, link, onClose}) {
  const [copied, setCopied] = useState(false);
  const [members, setMembers] = useState([]);

  useEffect(() => {
    const loadMembers = async () => {
      const res = await apiFetch(`/sharing/notes/${noteId}/members`);
      if (res.ok) setMembers(await res.json());
    };
    loadMembers();
  }, [noteId]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const removeMember = async (userId) => {
    const res = await apiFetch(`/sharing/notes/${noteId}/members/${userId}`, {method: "DELETE"});
    if (res.ok) setMembers((prev) => prev.filter((member) => member.user_id !== userId));
  };

  return (
    <Popover onClose={onClose}>
      <p className={`${sectionLabel} mb-2`}>Colaborar</p>
      <p className="mb-3 text-sm text-ink-soft">Quien tenga el enlace y una cuenta puede editar la nota.</p>
      <div className="flex gap-2">
        <input
          readOnly
          value={link ?? "Generando enlace…"}
          onFocus={(e) => e.target.select()}
          className={`${input} min-w-0 bg-paper`}
        />
        <button type="button" onClick={copy} disabled={!link} className={btnPrimary}>
          {copied ? "Copiado" : "Copiar"}
        </button>
      </div>

      <div className="mt-6 border-t border-line pt-6">
        <p className={`${sectionLabel} mb-2`}>Personas con acceso</p>
        {members.length === 0 ? (
          <p className="py-3 text-sm text-ink-faint">Nadie tiene acceso todavía.</p>
        ) : (
          <ul className="-mx-2 flex max-h-56 flex-col overflow-y-auto">
            {members.map((member) => (
              <li key={member.user_id} className="flex items-center gap-3 rounded-ui px-2 py-2">
                <span aria-hidden="true" className={menuIcon}>{member.name.charAt(0).toUpperCase()}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-ink">{member.name}</p>
                  <p className="text-xs font-semibold text-ink-faint">{ROLE_LABELS[member.role] ?? member.role}</p>
                </div>
                <button
                  type="button"
                  onClick={() => removeMember(member.user_id)}
                  className="h-9 cursor-pointer rounded-ui px-3 text-xs font-bold text-ink-faint transition-colors duration-300 hover:bg-red-600/10 hover:text-red-600"
                >
                  Quitar
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-6 flex justify-end">
        <button type="button" onClick={onClose} className={btnSoft}>
          Cerrar
        </button>
      </div>
    </Popover>
  );
}
