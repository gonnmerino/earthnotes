import {useEffect, useMemo, useState, useSyncExternalStore} from "react";
import {apiFetch} from "../../utils/client.js";
import {btnSoft, pageTitle, sectionLabel} from "../../utils/menuStyles.js";
import ConfirmDialog from "../dialogs/ConfirmDialog.jsx";
import EventSidebar from "./EventSidebar.jsx";
import Icon from "../../ui/Icon.jsx";
import TopBar from "../shell/TopBar.jsx";
import {rangeOf} from "../../utils/eventTime.js";
import {useI18n} from "../../i18n/useI18n.js";

const MAX_VISIBLE = 3;
const PERIOD_ORDER = {mañana: "09:00", tarde: "15:00", noche: "21:00"};

const navButton = "grid h-11 cursor-pointer place-items-center rounded-ui px-4 text-sm font-bold text-ink-soft transition-[transform,scale,color,background-color,box-shadow] duration-500 ease-expo hover:bg-surface hover:text-ink active:scale-90 active:duration-100";

const pad = (value) => String(value).padStart(2, "0");
const toKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const firstOfMonth = (date) => new Date(date.getFullYear(), date.getMonth(), 1);
const whenOf = (event) => event.time ?? event.period;
const whenText = (event, t) => (event.time ? rangeOf(event.time, event.duration) : t(event.period));
const sortKey = (event) => event.time ?? PERIOD_ORDER[event.period] ?? "99:99";
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const emptyForm = (date) => ({id: null, title: "", date, time: "", period: "", duration: ""});


const MOBILE_QUERY = "(max-width: 767px)";
const subscribeMobile = (callback) => {
  const query = window.matchMedia(MOBILE_QUERY);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
};
const isMobileNow = () => window.matchMedia(MOBILE_QUERY).matches;

const buildDays = (monthStart) => {
  const year = monthStart.getFullYear();
  const month = monthStart.getMonth();
  const offset = (monthStart.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const total = Math.ceil((offset + daysInMonth) / 7) * 7;
  return Array.from({length: total}, (_, index) => new Date(year, month, 1 - offset + index));
};

export default function Calendar({sidebarOpen, onOpenSidebar}) {
  const {t, locale} = useI18n();
  const {monthName, shortMonth, dayLabel, weekdays} = useMemo(() => ({
    monthName: new Intl.DateTimeFormat(locale, {month: "long"}),
    shortMonth: new Intl.DateTimeFormat(locale, {month: "short"}),
    dayLabel: new Intl.DateTimeFormat(locale, {weekday: "long", day: "numeric", month: "long"}),
    // La semana arranca en lunes (el 1 de enero de 2024 fue lunes)
    weekdays: Array.from({length: 7}, (_, index) => new Intl.DateTimeFormat(locale, {weekday: "short"}).format(new Date(2024, 0, 1 + index))),
  }), [locale]);
  const [monthStart, setMonthStart] = useState(() => firstOfMonth(new Date()));
  const [events, setEvents] = useState([]);
  const [expanded, setExpanded] = useState(() => new Set());
  const [reloadKey, setReloadKey] = useState(0);
  const [toDelete, setToDelete] = useState(null);
  const [form, setForm] = useState(() => emptyForm(toKey(new Date())));
  const [mode, setMode] = useState("new");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const isMobile = useSyncExternalStore(subscribeMobile, isMobileNow);

  const days = useMemo(() => buildDays(monthStart), [monthStart]);
  const from = toKey(days[0]);
  const to = toKey(days[days.length - 1]);
  const todayKey = toKey(new Date());

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const res = await apiFetch(`/events?from=${from}&to=${to}`);
      if (res.ok && !cancelled) setEvents(await res.json());
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [from, to, reloadKey]);

  // Google Calendar puede cambiar eventos desde Configuración: se vuelve a cargar el mes
  useEffect(() => {
    const reload = () => setReloadKey((key) => key + 1);
    window.addEventListener("calendar:changed", reload);
    return () => window.removeEventListener("calendar:changed", reload);
  }, []);

  const eventsByDay = useMemo(() => {
    const map = new Map();
    for (const event of [...events].sort((a, b) => sortKey(a).localeCompare(sortKey(b)))) {
      map.set(event.date, [...(map.get(event.date) ?? []), event]);
    }
    return map;
  }, [events]);

  const dayEvents = eventsByDay.get(form.date) ?? [];

  const goToMonth = (delta) =>
    setMonthStart(new Date(monthStart.getFullYear(), monthStart.getMonth() + delta, 1));

  const toggleExpanded = (key) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const changeForm = (changes) => setForm((prev) => ({...prev, ...changes}));

  const formOf = (event) => ({id: event.id, title: event.title, date: event.date, time: event.time ?? "", period: event.period ?? "", duration: event.duration ? String(event.duration) : ""});

  const viewEvent = (event) => {
    setError(null);
    setForm(formOf(event));
    setMode("view");
  };

  const startEdit = () => setMode("edit");

  const startNew = (date) => {
    setError(null);
    setForm(emptyForm(date));
    setMode("new");
  };

  const closeEvent = () => {
    startNew(form.date);
    setSheetOpen(false);
  };

  const cancelEdit = () => {
    const saved = events.find((event) => event.id === form.id);
    if (!saved) return closeEvent();
    viewEvent(saved);
  };

  const viewOnMobile = (event) => {
    viewEvent(event);
    setSheetOpen(true);
  };

  const addOnMobile = () => {
    startNew(form.date);
    setSheetOpen(true);
  };

  const pickDay = (key) => {
    if (mode === "edit") return;
    if (mode === "view") startNew(key);
    else changeForm({date: key});
  };

  const save = async () => {
    if (!form.title.trim()) return setError(t("Escribí un título"));
    if (!form.date) return setError(t("Elegí una fecha"));

    setSaving(true);
    setError(null);
    const body = {
      title: form.title.trim(),
      date: form.date,
      time: form.time || null,
      duration: form.time && form.duration ? Number(form.duration) : null,
      period: form.time ? null : form.period || null,
    };
    const res = await apiFetch(form.id ? `/events/${form.id}` : "/events", {
      method: form.id ? "PATCH" : "POST",
      body: JSON.stringify(body),
    });
    setSaving(false);

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return setError(data.error ?? t("No se pudo guardar el evento"));
    }

    if (form.date < from || form.date > to) {
      const [year, month] = form.date.split("-").map(Number);
      setMonthStart(new Date(year, month - 1, 1));
    }
    setReloadKey((key) => key + 1);
    if (mode === "edit") return setMode("view");
    startNew(form.date);
    setSheetOpen(false);
  };

  const removeEvent = async () => {
    const res = await apiFetch(`/events/${toDelete.id}`, {method: "DELETE"});
    if (res.ok) {
      setEvents((prev) => prev.filter((event) => event.id !== toDelete.id));
      if (form.id === toDelete.id) closeEvent();
    }
    setToDelete(null);
  };

  return (
    <>
      <TopBar sidebarOpen={sidebarOpen} onOpenSidebar={onOpenSidebar}/>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-6 overflow-y-auto px-10 pb-32 pt-8 xl:flex-row">
        <section className="flex w-full min-w-0 flex-1 animate-rise flex-col gap-4">
          <header className="flex flex-wrap items-center gap-4">
            <h1 className={pageTitle}>
              {capitalize(monthName.format(monthStart))} <span className="text-ink-faint">{monthStart.getFullYear()}</span>
            </h1>
            <div className="ml-auto flex gap-1 rounded-ui bg-tint p-1">
              <button type="button" aria-label={t("Mes anterior")} onClick={() => goToMonth(-1)} className={navButton}><Icon name="chevronLeft"/></button>
              <button type="button" onClick={() => setMonthStart(firstOfMonth(new Date()))} className={navButton}>{t("Hoy")}</button>
              <button type="button" aria-label={t("Mes siguiente")} onClick={() => goToMonth(1)} className={navButton}><Icon name="chevronRight"/></button>
            </div>
          </header>

          <div className="overflow-hidden rounded-ui border border-line bg-surface shadow-soft">
            <div className="grid grid-cols-7 border-b border-line">
              {weekdays.map((name) => (
                <p key={name} className={`${sectionLabel} py-3 text-center md:pl-2 md:pr-3 md:text-right`}>{name}</p>
              ))}
            </div>

            <div className="grid auto-rows-[4rem] grid-cols-7 gap-px bg-line md:auto-rows-[minmax(7.5rem,1fr)]">
              {days.map((day) => {
                const key = toKey(day);
                const inMonth = day.getMonth() === monthStart.getMonth();
                const list = eventsByDay.get(key) ?? [];
                const isExpanded = expanded.has(key);
                const visible = isExpanded ? list : list.slice(0, MAX_VISIBLE);
                const hidden = list.length - visible.length;
                const isToday = key === todayKey;
                const isPicked = key === form.date;

                let numberStyle = "font-semibold text-ink-faint";
                if (isToday) numberStyle = "bg-ink font-bold text-on-ink";
                else if (inMonth) numberStyle = "font-bold text-ink";

                return (
                  <div
                    key={key}
                    onClick={() => pickDay(key)}
                    className={`flex min-w-0 cursor-pointer flex-col gap-1 p-1 transition-colors duration-300 hover:bg-paper md:p-2 ${isPicked ? "bg-tint" : inMonth ? "bg-surface" : "bg-paper"}`}
                  >
                    <span className={`mx-auto grid h-8 min-w-8 place-items-center rounded-ui px-2 text-sm md:ml-auto md:mr-0 ${numberStyle}`}>
                      {day.getDate() === 1 ? `1 ${shortMonth.format(day).replace(".", "")}` : day.getDate()}
                    </span>

                    <div className="flex justify-center gap-1 md:hidden">
                      {list.slice(0, MAX_VISIBLE).map((event) => (
                        <span key={event.id} className="h-1.5 w-1.5 rounded-full bg-ink"/>
                      ))}
                    </div>

                    <div className="hidden flex-col gap-1 md:flex">
                      {visible.map((event) => {
                        const selected = event.id === form.id;
                        return (
                          <button
                            key={event.id}
                            type="button"
                            title={event.title}
                            onClick={(e) => {
                              e.stopPropagation();
                              viewEvent(event);
                            }}
                            className={`flex h-7 w-full min-w-0 cursor-pointer items-center gap-1 rounded-ui px-3 text-left text-xs font-bold transition-[transform,scale,color,background-color,box-shadow] duration-500 ease-expo hover:scale-105 active:scale-95 active:duration-100 ${selected ? "bg-ink text-on-ink" : "bg-tint text-ink"}`}
                          >
                            {whenOf(event) && <span className={`shrink-0 font-semibold ${selected ? "text-on-ink/70" : "text-ink-soft"}`}>{whenText(event, t)}</span>}
                            <span className="truncate">{event.title}</span>
                          </button>
                        );
                      })}
                      {(hidden > 0 || (isExpanded && list.length > MAX_VISIBLE)) && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleExpanded(key);
                          }}
                          className="cursor-pointer px-2 text-left text-xs font-bold text-ink-faint transition-colors duration-300 hover:text-ink"
                        >
                          {isExpanded ? t("Ver menos") : t("+{count} más", {count: hidden})}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-3 md:hidden">
            <div className="flex items-center justify-between gap-3">
              <h2 className={sectionLabel}>{form.date && capitalize(dayLabel.format(new Date(`${form.date}T00:00:00`)))}</h2>
              <button type="button" onClick={addOnMobile} className={btnSoft}>
                <Icon name="plus"/>
                {t("Agregar")}
              </button>
            </div>
            {dayEvents.length === 0 && <p className="text-sm text-ink-faint">{t("Sin eventos este día")}</p>}
            <ul aria-label={t("Eventos del día")} className="flex flex-col gap-2">
              {dayEvents.map((event) => (
                <li key={event.id}>
                  <button
                    type="button"
                    onClick={() => viewOnMobile(event)}
                    className="flex h-11 w-full cursor-pointer items-center gap-3 rounded-ui bg-tint px-4 text-left text-sm font-bold text-ink transition-[transform,scale,color,background-color,box-shadow] duration-500 ease-expo active:scale-95 active:duration-100"
                  >
                    {whenOf(event) && <span className="shrink-0 font-semibold text-ink-soft">{whenText(event, t)}</span>}
                    <span className="truncate">{event.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <EventSidebar
          form={form}
          mode={mode}
          onChange={changeForm}
          onSave={save}
          onEdit={startEdit}
          onDelete={() => setToDelete({id: form.id, title: form.title, time: form.time || null, period: form.period || null})}
          onCancel={mode === "edit" ? cancelEdit : closeEvent}
          saving={saving}
          error={error}
          asModal={isMobile}
          open={sheetOpen}
        />

        <ConfirmDialog
          open={toDelete !== null}
          title={t("¿Eliminar evento?")}
          message={toDelete ? t("\"{title}\"{when} se va a quitar del calendario.", {title: toDelete.title, when: whenOf(toDelete) ? ` (${whenText(toDelete, t)})` : ""}) : ""}
          confirmLabel={t("Eliminar")}
          danger
          onConfirm={removeEvent}
          onCancel={() => setToDelete(null)}
        />
      </div>
    </>
  );
}
