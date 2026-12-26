import {useState} from "react";
import {useAuth} from "../auth/AuthContext.jsx";
import {apiFetch} from "../utils/client.js";
import {badge, btnDanger, btnSoft} from "../utils/menuStyles.js";
import ConfirmDialog from "../components/dialogs/ConfirmDialog.jsx";
import Avatar from "../ui/Avatar.jsx";
import Header from "./Header.jsx";
import Pager from "./Pager.jsx";
import SearchField from "./SearchField.jsx";
import {useAdminList} from "./useAdminList.js";

const PAGE_SIZE = 10

const FILTERS = [
  {value: "", label: "Todos"},
  {value: "active", label: "Activos"},
  {value: "banned", label: "Suspendidos"},
]

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`

export default function Users() {
  const {user: me} = useAuth()
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("")
  const [page, setPage] = useState(1)
  const [version, setVersion] = useState(0)
  const [target, setTarget] = useState(null)
  const [error, setError] = useState("")

  const query = {search, page, limit: PAGE_SIZE, ...(status ? {status} : {})}
  const data = useAdminList("/admin/users", query, version)

  const changeSearch = (value) => {
    setSearch(value)
    setPage(1)
  }

  const changeStatus = (value) => {
    setStatus(value)
    setPage(1)
  }

  const confirm = async () => {
    const res = await apiFetch(`/admin/users/${target.id}/ban`, {method: target.banned_at ? "DELETE" : "POST"})
    setTarget(null)
    if (res.ok) {
      setError("")
      setVersion((current) => current + 1)
    } else {
      setError((await res.json()).error)
    }
  }

  const banning = target && !target.banned_at

  return (
    <section className="flex flex-col gap-6">
      <Header eyebrow="Administración" title="Usuarios"/>

      <div className="flex flex-wrap items-center gap-3">
        <SearchField value={search} onChange={changeSearch} placeholder="Buscar por nombre o email"/>
        <div role="tablist" aria-label="Filtrar por estado" className="flex gap-1 rounded-ui bg-tint p-1">
          {FILTERS.map(({value, label}) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={status === value}
              onClick={() => changeStatus(value)}
              className={`h-9 cursor-pointer rounded-ui px-4 text-sm font-bold transition-colors duration-300 ${status === value ? "bg-surface text-ink shadow-soft" : "text-ink-soft hover:text-ink"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="px-1 text-sm font-semibold text-red-600">{error}</p>}

      <div className="overflow-hidden rounded-ui border border-line bg-surface shadow-soft">
        {data && data.items.length === 0 && (
          <p className="px-6 py-12 text-center text-sm font-semibold text-ink-faint">No hay usuarios que coincidan</p>
        )}
        <ul>
          {data?.items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-line px-6 py-4 last:border-b-0">
              <Avatar name={item.name} avatarId={item.avatar_id}/>
              <div className="min-w-[10rem] flex-1">
                <p className="truncate text-sm font-bold text-ink">
                  {item.name}
                  {item.id === me.id && <span className="ml-2 text-xs font-semibold text-ink-faint">Vos</span>}
                </p>
                <p className="truncate text-xs text-ink-faint">{item.email ?? "Sin correo asociado"}</p>
              </div>
              <p className="text-xs font-semibold text-ink-faint">
                {plural(item.notes, "documento", "documentos")} · {plural(item.collaborators, "colaborador", "colaboradores")}
              </p>
              {item.role === "admin" && <span className={`${badge} bg-ink text-on-ink`}>Admin</span>}
              {item.banned_at && <span className={`${badge} bg-red-600/10 text-red-600`}>Suspendido</span>}
              {item.role !== "admin" && (
                <button type="button" onClick={() => setTarget(item)} className={`${item.banned_at ? btnSoft : btnDanger} h-9 px-4`}>
                  {item.banned_at ? "Reactivar" : "Suspender"}
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>

      <Pager data={data} size={PAGE_SIZE} noun="usuarios" onPage={setPage}/>

      <ConfirmDialog
        open={target !== null}
        danger={banning}
        title={banning ? `¿Suspender a ${target.name}?` : `¿Reactivar a ${target?.name}?`}
        message={banning
          ? "No podrá iniciar sesión ni usar la app, ni sus conexiones externas, hasta que lo reactives. Sus documentos se conservan."
          : "Podrá volver a iniciar sesión y usar la app con normalidad."}
        confirmLabel={banning ? "Suspender" : "Reactivar"}
        onConfirm={confirm}
        onCancel={() => setTarget(null)}
      />
    </section>
  );
}
