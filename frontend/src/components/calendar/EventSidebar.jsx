import {useEffect, useMemo, useRef} from "react";
import {btnDanger, btnPrimary, btnSoft, dialogTitle, glass, input, modal, sectionLabel} from "../../utils/menuStyles.js";
import Icon from "../../ui/Icon.jsx";
import {useI18n} from "../../i18n/useI18n.js";
import {DURATION_OPTIONS, durationLabel, rangeOf} from "../../utils/eventTime.js";

const PERIODS = ["mañana", "tarde", "noche"];

const PERIOD_PHRASES = {mañana: "Por la mañana", tarde: "Por la tarde", noche: "Por la noche"};
const DAY_MS = 86400000;

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

const dayOf = (key) => new Date(`${key}T00:00:00`);

const distanceOf = (key, t) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((dayOf(key) - today) / DAY_MS);
  if (days === 0) return t("Hoy");
  if (days === 1) return t("Mañana");
  if (days === -1) return t("Ayer");
  return days > 0 ? t("En {days} días", {days}) : t("Hace {days} días", {days: -days});
};

const timeOf = (form, t) => {
  if (form.time) return t("{time} hs", {time: rangeOf(form.time, form.duration)});
  if (form.period) return t(PERIOD_PHRASES[form.period] ?? form.period);
  return t("Todo el día");
};

function Detail({icon, children}) {
  return (
    <div className="flex items-center gap-3 text-base font-semibold text-ink-soft">
      <span className="grid size-11 shrink-0 place-items-center rounded-ui bg-tint text-ink"><Icon name={icon}/></span>
      <span>{children}</span>
    </div>
  );
}

export default function EventSidebar({form, mode, onChange, onSave, onEdit, onDelete, onCancel, saving, error, asModal = false, open = false}) {
  const {t, locale} = useI18n();
  const longDate = useMemo(() => new Intl.DateTimeFormat(locale, {weekday: "long", day: "numeric", month: "long", year: "numeric"}), [locale]);
  const dialogRef = useRef(null);
  const viewing = mode === "view";
  const editing = form.id !== null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open, asModal]);

  const submit = (event) => {
    event.preventDefault();
    onSave();
  };

  const handleCancel = (e) => {
    e.preventDefault();
    onCancel();
  };

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) onCancel();
  };

  const details = (
    <>
      <p className={`${sectionLabel} mb-2`}>{distanceOf(form.date, t)}</p>
      <h2 className="mb-6 break-words text-3xl font-extrabold leading-9 tracking-tight text-ink">{form.title}</h2>

      <div className="mb-8 flex flex-col gap-3">
        <Detail icon="calendar">{capitalize(longDate.format(dayOf(form.date)))}</Detail>
        <Detail icon="clock">{timeOf(form, t)}</Detail>
      </div>

      <div className="flex flex-col gap-2">
        <button type="button" onClick={onEdit} className={btnPrimary}>{t("Editar")}</button>
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className={`${btnSoft} flex-1`}>{t("Cerrar")}</button>
          <button type="button" onClick={onDelete} className={`${btnDanger} flex-1`}>{t("Eliminar")}</button>
        </div>
      </div>
    </>
  );

  const content = viewing ? details : (
    <>
      <p className={`${sectionLabel} mb-2`}>{editing ? t("Editar") : t("Nuevo")}</p>
      <h2 className={`${dialogTitle} mb-6`}>
        {editing ? t("Evento") : t("Agregar evento")}
      </h2>

      <form key={form.id ?? "new"} onSubmit={submit} className="flex flex-col gap-6">
        <label className="flex flex-col gap-2">
          <span className={sectionLabel}>{t("Título")}</span>
          <input
            autoFocus={editing}
            value={form.title}
            maxLength={200}
            onChange={(e) => onChange({title: e.target.value})}
            placeholder={t("Ej: Mates con Ana")}
            className={input}
          />
        </label>

        <label className="flex flex-col gap-2">
          <span className={sectionLabel}>{t("Fecha")}</span>
          <input type="date" value={form.date} onChange={(e) => onChange({date: e.target.value})} className={input}/>
        </label>

        <label className="flex flex-col gap-2">
          <span className={sectionLabel}>{t("Hora")}</span>
          <input
            type="time"
            value={form.time}
            onChange={(e) => onChange({time: e.target.value, period: e.target.value ? "" : form.period})}
            className={input}
          />
        </label>

        {form.time && (
          <label className="flex flex-col gap-2">
            <span className={sectionLabel}>{t("Duración")}</span>
            <select value={form.duration} onChange={(e) => onChange({duration: e.target.value})} className={input}>
              <option value="">{t("Sin duración")}</option>
              {DURATION_OPTIONS.map((minutes) => (
                <option key={minutes} value={minutes}>{durationLabel(minutes, t)}</option>
              ))}
            </select>
          </label>
        )}

        <div className="flex flex-col gap-2">
          <span className={sectionLabel}>{t("Momento del día")}</span>
          <div className="flex gap-1 rounded-ui bg-tint p-1">
            {PERIODS.map((period) => {
              const active = form.period === period && !form.time;
              return (
                <button
                  key={period}
                  type="button"
                  disabled={Boolean(form.time)}
                  aria-pressed={active}
                  onClick={() => onChange({period: active ? "" : period})}
                  className={`h-11 flex-1 cursor-pointer rounded-ui text-sm font-bold capitalize transition-[transform,scale,color,background-color,box-shadow] duration-500 ease-expo active:scale-90 active:duration-100 disabled:cursor-default disabled:opacity-40 ${active ? "bg-surface text-ink shadow-soft" : "text-ink-soft hover:text-ink"}`}
                >
                  {t(period)}
                </button>
              );
            })}
          </div>
        </div>

        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

        <div className="flex flex-col gap-2">
          <button type="submit" disabled={saving} className={btnPrimary}>
            {saving ? t("Guardando…") : editing ? t("Guardar cambios") : t("Agregar evento")}
          </button>
          {(editing || asModal) && (
            <div className="flex gap-2">
              <button type="button" onClick={onCancel} className={`${btnSoft} flex-1`}>
                {t("Cancelar")}
              </button>
              {editing && (
                <button type="button" onClick={onDelete} className={`${btnDanger} flex-1`}>
                  {t("Eliminar")}
                </button>
              )}
            </div>
          )}
        </div>
      </form>
    </>
  );

  if (asModal) {
    return (
      <dialog
        ref={dialogRef}
        onCancel={handleCancel}
        onClick={handleBackdropClick}
        aria-label={t("Evento")}
        className={modal}
      >
        <div className="max-h-[85dvh] overflow-y-auto p-6">{content}</div>
      </dialog>
    );
  }

  return (
    <aside aria-label={t("Evento")} style={{animationDelay: "200ms"}} className={`${glass} w-full animate-sheet rounded-ui p-6 xl:w-96 xl:shrink-0`}>
      {content}
    </aside>
  );
}
