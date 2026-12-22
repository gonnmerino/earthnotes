import Brand from "../../ui/Brand.jsx";
import {useI18n} from "../../i18n/useI18n.js";

export default function TopBar({sidebarOpen, onOpenSidebar, children}) {
  const {t} = useI18n();
  return (
    <header className="relative flex h-16 print:hidden shrink-0 items-center gap-3 px-6">
      <div inert={sidebarOpen} className={`transition-all duration-800 ease-expo ${sidebarOpen ? "-translate-x-4 opacity-0" : ""}`}>
        <button type="button" onClick={onOpenSidebar} aria-label={t("Abrir barra lateral")} className="cursor-pointer rounded-ui active:scale-95 lg:pointer-events-none lg:cursor-default">
          {/* Sin botones al lado (Hoy, Calendario) sobra espacio: se muestra el nombre también en móvil */}
          <Brand alwaysName={!children}/>
        </button>
      </div>
      {children}
    </header>
  );
}
