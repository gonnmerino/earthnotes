import {useEffect, useState} from "react";
import {btnSoft, sectionLabel} from "../../utils/menuStyles.js";
import {apiFetch} from "../../utils/client.js";
import {useI18n} from "../../i18n/useI18n.js";

// Motivo por el que falló la conexión, cuando Google vuelve con error (lo deja App.jsx)
const NOTICE_KEY = "calendar-notice";
const NOTICES = {
  denied: "Cancelaste la conexión con Google.",
  state: "La conexión venció o no es válida. Probá de nuevo.",
  no_refresh: "Google no dio permiso para mantener la conexión. Probá de nuevo y aceptá los permisos.",
  failed: "No se pudo conectar con Google Calendar. Probá de nuevo más tarde.",
};

const readNotice = () => {
  try {
    const code = sessionStorage.getItem(NOTICE_KEY);
    sessionStorage.removeItem(NOTICE_KEY);
    return code ? NOTICES[code] ?? NOTICES.failed : null;
  } catch {
    return null;
  }
};

function Switch({checked, disabled, onChange, label}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-300 disabled:cursor-wait disabled:opacity-60 ${checked ? "bg-ink" : "bg-line"}`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full bg-surface shadow-soft transition-transform duration-300 ${checked ? "translate-x-6" : "translate-x-1"}`}
      />
    </button>
  );
}

export default function GoogleCalendarSettings() {
  const {t, locale} = useI18n();
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(() => readNotice());

  useEffect(() => {
    const load = async () => {
      const res = await apiFetch("/calendar/google/status");
      if (res.ok) setStatus(await res.json());
    };
    load();
  }, []);

  const lastSync = status?.last_synced_at
    ? new Intl.DateTimeFormat(locale, {dateStyle: "short", timeStyle: "short"}).format(new Date(status.last_synced_at))
    : null;

  const connect = async () => {
    setBusy(true);
    setError(null);
    const res = await apiFetch("/calendar/google/connect", {method: "POST"});
    if (!res.ok) {
      setBusy(false);
      setError(t("No se pudo iniciar la conexión con Google."));
      return;
    }
    // Va a Google para dar permiso y vuelve a la app
    const {url} = await res.json();
    window.location.href = url;
  };

  const disconnect = async () => {
    setBusy(true);
    setError(null);
    const res = await apiFetch("/calendar/google", {method: "DELETE"});
    setBusy(false);
    if (!res.ok) {
      setError(t("No se pudo desconectar el calendario."));
      return;
    }
    setStatus((prev) => ({...prev, connected: false, last_synced_at: null, last_error: null}));
    window.dispatchEvent(new Event("calendar:changed"));
  };

  const syncNow = async () => {
    setBusy(true);
    setError(null);
    const res = await apiFetch("/calendar/google/sync", {method: "POST"});
    setBusy(false);
    if (!res.ok) {
      setError(t("No se pudo sincronizar ahora."));
      return;
    }
    setStatus(await res.json());
    window.dispatchEvent(new Event("calendar:changed"));
  };

  if (!status) return <p className="text-base text-ink-soft">{t("Cargando...")}</p>;

  if (!status.available) {
    return (
      <header>
        <h3 className="mb-3 text-2xl font-extrabold tracking-tight text-ink">{t("Google Calendar")}</h3>
        <p className="max-w-xl text-base text-ink-soft">
          {t("La sincronización con Google Calendar no está disponible en este servidor.")}
        </p>
      </header>
    );
  }

  return (
    <div className="flex flex-col gap-10">
      <header>
        <h3 className="mb-3 text-2xl font-extrabold tracking-tight text-ink">{t("Google Calendar")}</h3>
        <p className="max-w-xl text-base text-ink-soft">
          {t("Sincronizá tu calendario de Google con Earthnotes. Los eventos que crees acá se guardan también en Google, y los de Google aparecen acá.")}
        </p>
      </header>

      <section className="flex items-center justify-between gap-6">
        <div className="min-w-0">
          <p className="text-base font-bold text-ink">{t("Sincronizar con Google Calendar")}</p>
          <p className="text-sm text-ink-soft">
            {status.connected ? t("Activada") : t("Desactivada")}
          </p>
        </div>
        <Switch
          checked={status.connected}
          disabled={busy}
          label={t("Sincronizar con Google Calendar")}
          onChange={(on) => (on ? connect() : disconnect())}
        />
      </section>

      {status.connected && (
        <section className="flex flex-col gap-4">
          <p className={sectionLabel}>{t("Estado")}</p>
          <p className="text-sm text-ink-soft">
            {lastSync ? `${t("Última sincronización")}: ${lastSync}` : t("Todavía no se sincronizó")}
          </p>
          {status.last_error && (
            <p role="alert" className="text-sm font-semibold text-ink">
              {t(status.last_error)}
            </p>
          )}
          <div>
            <button type="button" onClick={syncNow} disabled={busy} className={`${btnSoft} disabled:cursor-wait disabled:opacity-60`}>
              {t("Sincronizar ahora")}
            </button>
          </div>
        </section>
      )}

      {error && (
        <p role="alert" className="text-sm font-semibold text-ink">
          {error}
        </p>
      )}
    </div>
  );
}
