import {useEffect, useRef, useState} from "react";
import {apiFetch} from "../utils/client.js";
import {sectionLabel} from "../utils/menuStyles.js";
import Icon from "../ui/Icon.jsx";
import Avatar from "../ui/Avatar.jsx";
import Header from "./Header.jsx";
import {ago, dayLabel} from "./format.js";

const card = "rounded-ui border border-line bg-surface p-6 shadow-soft"

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`

function Tile({label, icon, value, detail, featured = false}) {
  return (
    <div className={`flex flex-col gap-6 rounded-ui p-6 shadow-soft ${featured ? "bg-ink text-on-ink" : "border border-line bg-surface text-ink"}`}>
      <div className="flex items-center justify-between">
        <p className={`${sectionLabel} ${featured ? "text-on-ink/60" : ""}`}>{label}</p>
        <span className={`grid h-9 w-9 place-items-center rounded-ui ${featured ? "bg-on-ink/15" : "bg-tint text-ink-soft"}`}>
          <Icon name={icon}/>
        </span>
      </div>
      <div>
        <p className="text-title font-extrabold tracking-tight">{value}</p>
        <p className={`mt-2 text-sm font-semibold ${featured ? "text-on-ink/60" : "text-ink-faint"}`}>{detail}</p>
      </div>
    </div>
  );
}

function NotesChart({days}) {
  const max = Math.max(...days.map(({total}) => total), 1)
  const total = days.reduce((sum, {total: count}) => sum + count, 0)

  return (
    <section className={`${card} lg:col-span-2`}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className={sectionLabel}>Documentos creadas</p>
          <p className="mt-1 text-sm font-semibold text-ink-faint">Últimos 14 días</p>
        </div>
        <p className="text-2xl font-extrabold tracking-tight text-ink">{total}</p>
      </div>

      <div className="group/chart relative mt-8 flex h-44 items-end gap-2 border-b border-line">
        <span aria-hidden="true" className="absolute inset-x-0 top-0 border-t border-dashed border-line"/>
        <span aria-hidden="true" className="absolute inset-x-0 top-1/2 border-t border-dashed border-line"/>
        {days.map(({day, total: count}) => (
          <div
            key={day}
            tabIndex={0}
            aria-label={`${dayLabel(day)}: ${plural(count, "documento", "documentos")}`}
            className="group/bar relative flex h-full flex-1 items-end outline-none"
          >
            <div
              style={{height: `${Math.max((count / max) * 100, 1.5)}%`}}
              className={`w-full rounded-t-sm transition-opacity duration-300 group-hover/chart:opacity-25 group-hover/bar:opacity-100 group-focus/bar:opacity-100 ${count === 0 ? "bg-line" : "bg-ink"}`}
            />
            <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 whitespace-nowrap rounded-ui border border-line bg-surface px-3 py-2 text-xs shadow-lift group-hover/bar:block group-focus/bar:block">
              <p className="font-bold text-ink">{plural(count, "documento", "documentos")}</p>
              <p className="font-semibold text-ink-faint">{dayLabel(day)}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 flex justify-between text-xs font-semibold text-ink-faint">
        <span>{dayLabel(days[0].day)}</span>
        <span>{dayLabel(days[days.length - 1].day)}</span>
      </div>
    </section>
  );
}

function TopUsers({users}) {
  const max = Math.max(...users.map(({notes}) => notes), 1)

  return (
    <section className={card}>
      <p className={sectionLabel}>Más activos</p>
      <ul className="mt-6 flex flex-col gap-6">
        {users.map((user) => (
          <li key={user.id} className="flex items-center gap-3">
            <Avatar name={user.name} avatarId={user.avatar_id} size="sm"/>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <p className="truncate text-sm font-bold text-ink">{user.name}</p>
                <p className="shrink-0 text-xs font-semibold text-ink-faint">{plural(user.notes, "documento", "documentos")}</p>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-tint">
                <div style={{width: `${(user.notes / max) * 100}%`}} className="h-full rounded-full bg-ink"/>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

const ACTIVITY = {
  note_created: {icon: "notebook", text: () => "creó un documento"},
  note_trashed: {icon: "trash", text: () => "envió un documento a la papelera"},
  note_shared: {icon: "share", text: (item) => `compartió un documento como ${item.detail === "editor" ? "editor" : "lector"}`},
  collaboration: {icon: "userPlus", text: (item) => `empezó a colaborar con ${item.detail}`},
  event_created: {icon: "calendar", text: () => "creó un evento"},
  app_connected: {icon: "link", text: () => "conectó una app"},
  assistant_edit: {icon: "task", text: () => "usó el asistente en un documento"},
  user_banned: {icon: "close", text: () => "fue suspendido"},
}

const activityKey = ({type, at, actor}) => `${type}-${at}-${actor}`

function Activity({items, fresh}) {
  return (
    <section className={`${card} lg:col-span-3`}>
      <p className={sectionLabel}>Últimas actividades</p>
      <p className="mt-1 text-sm font-semibold text-ink-faint">Lo último que pasó en la app</p>
      {items.length === 0 && <p className="mt-8 text-sm font-semibold text-ink-faint">Todavía no pasó nada.</p>}
      <ul className="mt-6 gap-x-12 lg:columns-2">
        {items.map((item) => {
          const {icon, text} = ACTIVITY[item.type]
          const key = activityKey(item)
          return (
            <li key={key} className={`flex break-inside-avoid items-center gap-4 py-3 ${fresh.has(key) ? "animate-rise" : ""}`}>
              <div className="relative shrink-0">
                <Avatar name={item.actor} avatarId={item.actor_avatar_id}/>
                <span className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full border-2 border-surface bg-tint text-ink-soft">
                  <Icon name={icon} size={11}/>
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-sm text-ink-soft">
                  <span className="font-bold text-ink">{item.actor}</span> {text(item)}
                </p>
                <p className="mt-1 text-xs font-semibold text-ink-faint">{ago(item.at)}</p>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  );
}

export default function Overview() {
  const [data, setData] = useState(null)
  const [fresh, setFresh] = useState(new Set())
  const knownKeys = useRef(null)

  useEffect(() => {
    const load = async () => {
      const res = await apiFetch("/admin/overview")
      if (!res.ok) return
      const next = await res.json()
      const keys = next.activity.map(activityKey)
      setFresh(new Set(knownKeys.current ? keys.filter((key) => !knownKeys.current.includes(key)) : []))
      knownKeys.current = keys
      setData(next)
    }
    load()
    const timer = setInterval(() => {
      if (!document.hidden) load()
    }, 20000)
    return () => clearInterval(timer)
  }, [])

  const today = new Intl.DateTimeFormat("es", {weekday: "long", day: "numeric", month: "long"}).format(new Date())

  return (
    <section className="flex flex-col gap-8">
      <Header eyebrow={today} title="Resumen"/>

      {data && (
        <div className="grid animate-rise gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Tile featured label="Usuarios" icon="users" value={data.users} detail={`${plural(data.admins, "administrador", "administradores")} · ${plural(data.banned, "suspendido", "suspendidos")}`}/>
          <Tile label="Documentos" icon="notebook" value={data.notes} detail={`${data.trashed_notes} en la papelera`}/>
          <Tile label="Colaboraciones" icon="share" value={data.collaborations} detail={`${plural(data.shared_notes, "documento compartido", "documentos compartidas")}`}/>
          <NotesChart days={data.notesByDay}/>
          <TopUsers users={data.topUsers}/>
          <Activity items={data.activity} fresh={fresh}/>
        </div>
      )}
    </section>
  );
}
