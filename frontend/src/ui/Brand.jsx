import {brand} from "../brand.js";

export default function Brand({alwaysName = false}) {
  return (
    <div className="flex items-center gap-2.5">
      <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-ink text-on-ink">
        <svg viewBox="0 0 100 100" fill="currentColor" aria-hidden="true" className="size-[18px]">
          <path d={brand.markPath}/>
        </svg>
      </span>
      {/* El nombre es más liviano que el logo (semibold, tamaño de texto de la interfaz) para que no compitan */}
      <p className={`min-w-0 truncate text-[1.0625rem] font-bold leading-none tracking-tight text-ink ${alwaysName ? "" : "max-sm:hidden"}`}>{brand.name}</p>
    </div>
  );
}
