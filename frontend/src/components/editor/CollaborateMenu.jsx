import Popover from "../../ui/Popover.jsx";
import {useEffect, useState} from "react";
import {apiFetch} from "../../utils/client.js";
import {btnPrimary, btnSoft, sectionLabel} from "../../utils/menuStyles.js";
import Avatar from "../../ui/Avatar.jsx";
import {useI18n} from "../../i18n/useI18n.js";

const ROLE_LABELS = {editor: "Editor", lector: "Lector"};

export default function CollaborateMenu({noteId, link, onMembersChanged, onClose}) {
  const {t} = useI18n();
  const [copied, setCopied] = useState(false);
  const [members, setMembers] = useState([]);
  const [requests, setRequests] = useState([]);

  useEffect(() => {
    const load = async () => {
      const [membersRes, requestsRes] = await Promise.all([
        apiFetch(`/sharing/notes/${noteId}/members`),
        apiFetch(`/sharing/notes/${noteId}/requests`),
      ]);
      if (membersRes.ok) setMembers(await membersRes.json());
      if (requestsRes.ok) setRequests(await requestsRes.json());
    };
    load();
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
    if (!res.ok) return;
    setMembers((prev) => prev.filter((member) => member.user_id !== userId));
    onMembersChanged();
  };

  const acceptRequest = async (request) => {
    const res = await apiFetch(`/sharing/notes/${noteId}/requests/${request.user_id}`, {method: "POST"});
    if (!res.ok) return;
    setRequests((prev) => prev.filter((item) => item.user_id !== request.user_id));
    setMembers((prev) => [...prev, request]);
    onMembersChanged();
  };

  const rejectRequest = async (userId) => {
    const res = await apiFetch(`/sharing/notes/${noteId}/requests/${userId}`, {method: "DELETE"});
    if (res.ok) setRequests((prev) => prev.filter((item) => item.user_id !== userId));
  };

  return (
    <Popover onClose={onClose}>
      <p className={`${sectionLabel} mb-2`}>{t("Colaborar")}</p>
      <p className="mb-3 text-sm text-ink-soft">{t("Quien tenga el enlace y una cuenta puede editar el documento.")}</p>
      <button type="button" onClick={copy} disabled={!link} className={`${btnPrimary} w-full`}>
        {!link ? t("Generando enlace…") : copied ? t("Enlace copiado") : t("Copiar enlace")}
      </button>

      {requests.length > 0 && (
        <div className="mt-6 border-t border-line pt-6">
          <p className={`${sectionLabel} mb-2`}>{t("Solicitudes")}</p>
          <ul className="-mx-2 flex max-h-56 flex-col overflow-y-auto">
            {requests.map((request) => (
              <li key={request.user_id} className="flex items-center gap-3 rounded-ui px-2 py-2">
                <Avatar name={request.name} avatarId={request.avatar_id} size="sm"/>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-ink">{request.name}</p>
                  <p className="text-xs font-semibold text-ink-faint">{t("Quiere volver a entrar")}</p>
                </div>
                <button
                  type="button"
                  onClick={() => rejectRequest(request.user_id)}
                  className="h-9 cursor-pointer rounded-ui px-3 text-xs font-bold text-ink-faint transition-colors duration-300 hover:bg-red-600/10 hover:text-red-600"
                >
                  {t("Rechazar")}
                </button>
                <button
                  type="button"
                  onClick={() => acceptRequest(request)}
                  className="h-9 cursor-pointer rounded-ui bg-ink px-3 text-xs font-bold text-on-ink transition-opacity duration-300 hover:opacity-80"
                >
                  {t("Aceptar")}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-6 border-t border-line pt-6">
        <p className={`${sectionLabel} mb-2`}>{t("Personas con acceso")}</p>
        {members.length === 0 ? (
          <p className="py-3 text-sm text-ink-faint">{t("Nadie tiene acceso todavía.")}</p>
        ) : (
          <ul className="-mx-2 flex max-h-56 flex-col overflow-y-auto">
            {members.map((member) => (
              <li key={member.user_id} className="flex items-center gap-3 rounded-ui px-2 py-2">
                <Avatar name={member.name} avatarId={member.avatar_id} size="sm"/>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-ink">{member.name}</p>
                  <p className="text-xs font-semibold text-ink-faint">{t(ROLE_LABELS[member.role] ?? member.role)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => removeMember(member.user_id)}
                  className="h-9 cursor-pointer rounded-ui px-3 text-xs font-bold text-ink-faint transition-colors duration-300 hover:bg-red-600/10 hover:text-red-600"
                >
                  {t("Quitar")}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-6 flex justify-end">
        <button type="button" onClick={onClose} className={btnSoft}>
          {t("Cerrar")}
        </button>
      </div>
    </Popover>
  );
}
