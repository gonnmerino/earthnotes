import {badge} from "../utils/menuStyles.js";
import {useState} from "react";
import Avatar from "../ui/Avatar.jsx";
import Header from "./Header.jsx";
import Pager from "./Pager.jsx";
import SearchField from "./SearchField.jsx";
import {shortDate} from "./format.js";
import {useAdminList} from "./useAdminList.js";

const PAGE_SIZE = 6

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`

const chip = `${badge} bg-tint text-ink-soft`

function Suspended() {
  return <span className={`${badge} bg-red-600/10 text-red-600`}>Suspendido</span>
}

function Member({member, dimmed}) {
  return (
    <li className={`flex flex-wrap items-center gap-x-4 gap-y-2 py-3 ${dimmed ? "opacity-50" : ""}`}>
      <Avatar name={member.name} avatarId={member.avatar_id} size="sm"/>
      <div className="min-w-[10rem] flex-1">
        <p className="flex items-center gap-2 truncate text-sm font-bold text-ink">
          {member.name}
          {member.banned_at && <Suspended/>}
        </p>
        <p className="truncate text-xs text-ink-faint">{member.email ?? "Sin correo asociado"}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {member.editors > 0 && <span className={chip}>{plural(member.editors, "documento como editor", "documentos como editor")}</span>}
        {member.readers > 0 && <span className={chip}>{plural(member.readers, "documento como lector", "documentos como lector")}</span>}
        <span className="w-24 text-right text-xs font-semibold text-ink-faint max-sm:w-auto">{shortDate(member.since)}</span>
      </div>
    </li>
  );
}

function Owner({owner}) {
  const blocked = owner.banned_at !== null

  return (
    <li className="rounded-ui border border-line bg-surface p-6 shadow-soft">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Avatar name={owner.name} avatarId={owner.avatar_id}/>
        <div className="min-w-[10rem] flex-1">
          <p className="flex items-center gap-2 truncate text-sm font-bold text-ink">
            {owner.name}
            {blocked && <Suspended/>}
          </p>
          <p className="truncate text-xs text-ink-faint">{owner.email ?? "Sin correo asociado"}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {blocked && <span className={`${badge} bg-red-600/10 text-red-600`}>Documentos inaccesibles</span>}
          <span className={chip}>{plural(owner.notes, "documento compartido", "documentos compartidas")}</span>
          <span className={chip}>{plural(owner.members.length, "colaborador", "colaboradores")}</span>
        </div>
      </div>

      <ul className="ml-4 mt-3 border-l-2 border-line pl-6">
        {owner.members.map((member) => (
          <Member key={member.id} member={member} dimmed={blocked}/>
        ))}
      </ul>
    </li>
  );
}

export default function Collaborations() {
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)

  const data = useAdminList("/admin/collaborations", {search, page, limit: PAGE_SIZE})

  const changeSearch = (value) => {
    setSearch(value)
    setPage(1)
  }

  return (
    <section className="flex flex-col gap-6">
      <Header eyebrow="Administración" title="Colaboraciones"/>

      <div className="flex flex-wrap items-center gap-3">
        <SearchField value={search} onChange={changeSearch} placeholder="Buscar por nombre o email"/>
      </div>

      {data && data.items.length === 0 && (
        <p className="rounded-ui border border-line bg-surface px-6 py-12 text-center text-sm font-semibold text-ink-faint shadow-soft">
          No hay colaboraciones que coincidan
        </p>
      )}

      <ul className="flex flex-col gap-4">
        {data?.items.map((owner) => (
          <Owner key={owner.id} owner={owner}/>
        ))}
      </ul>

      <Pager data={data} size={PAGE_SIZE} noun="colaboraciones" onPage={setPage}/>
    </section>
  );
}

