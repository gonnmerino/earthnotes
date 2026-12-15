import {Navigate, NavLink, Route, Routes, useNavigate} from "react-router";
import {useAuth} from "../auth/AuthContext.jsx";
import Brand from "../ui/Brand.jsx";
import Icon from "../ui/Icon.jsx";
import {badge, iconButton, navItem, navItemActive} from "../utils/menuStyles.js";
import Avatar from "../ui/Avatar.jsx";
import Collaborations from "./Collaborations.jsx";
import Overview from "./Overview.jsx";
import Users from "./Users.jsx";

const SECTIONS = [
  {to: "/admin", label: "Resumen", icon: "chart", end: true},
  {to: "/admin/users", label: "Usuarios", icon: "users"},
  {to: "/admin/collaborations", label: "Colaboraciones", icon: "share"},
]

export default function AdminApp() {
  const {user} = useAuth()
  const navigate = useNavigate()

  if (user.role !== "admin") return <Navigate to="/" replace/>

  const backToApp = () => navigate("/")

  return (
    <div className="flex h-dvh w-full bg-paper text-left text-ink max-lg:flex-col">
      <aside className="shrink-0 p-3 lg:w-72 lg:pr-0">
        <div className="flex flex-col gap-2 rounded-ui border border-line bg-surface/80 p-2 shadow-soft lg:h-full">
          <header className="flex items-center justify-between gap-3 py-2 pl-2">
            <div className="flex items-center gap-3">
              <Brand/>
              <span className={`${badge} bg-ink text-on-ink`}>Admin</span>
            </div>
            <button type="button" onClick={backToApp} aria-label="Volver a la app" className={`${iconButton} lg:hidden`}>
              <Icon name="arrowLeft"/>
            </button>
          </header>

          <nav aria-label="Administración" className="flex gap-1 lg:mt-4 lg:flex-1 lg:flex-col">
            {SECTIONS.map(({to, label, icon, end}) => (
              <NavLink key={to} to={to} end={end} className={({isActive}) => `${navItem} max-lg:h-16 max-lg:flex-1 max-lg:flex-col max-lg:justify-center max-lg:gap-1 max-lg:px-2 max-lg:text-xs ${isActive ? navItemActive : ""}`}>
                <Icon name={icon}/>
                {label}
              </NavLink>
            ))}
          </nav>

          <footer className="flex flex-col gap-1 border-t border-line pt-2 max-lg:hidden">
            <button type="button" onClick={backToApp} className={navItem}>
              <Icon name="arrowLeft"/>
              Volver a la app
            </button>
            <div className="flex h-11 items-center gap-3 px-2">
              <Avatar name={user.name} avatarId={user.avatar_id} size="sm"/>
              <p className="min-w-0 flex-1 truncate text-sm font-bold text-ink">{user.name}</p>
            </div>
          </footer>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-5xl px-6 pb-16 pt-6 lg:pt-12">
          <Routes>
            <Route index element={<Overview/>}/>
            <Route path="users" element={<Users/>}/>
            <Route path="collaborations" element={<Collaborations/>}/>
            <Route path="*" element={<Navigate to="/admin" replace/>}/>
          </Routes>
        </div>
      </main>
    </div>
  );
}
