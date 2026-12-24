import {brand} from "../brand.js";

export default function Brand({alwaysName = false}) {
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden="true" className="grid h-9 w-9 place-items-center rounded-[10px] bg-ink text-on-ink">
        <svg viewBox="0 0 100 100" fill="currentColor" aria-hidden="true" className="size-5">
          <path d={brand.markPath}/>
        </svg>
      </span>
      {/* El nombre tiene el mismo tamaño que el logo (36 px, como la caja h-9) */}
      <p className={`flex h-9 items-center text-[2.75rem] font-extrabold leading-none tracking-tight text-ink ${alwaysName ? "" : "max-sm:hidden"}`}>{brand.name}</p>
    </div>
  );
}
