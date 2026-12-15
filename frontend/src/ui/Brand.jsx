import {brand} from "../brand.js";

export default function Brand() {
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden="true" className="grid h-9 w-9 place-items-center rounded-[10px] bg-ink text-xl font-extrabold text-on-ink">
        {brand.mark}
      </span>
      <p className="text-base font-extrabold tracking-tight text-ink max-sm:hidden">{brand.name}</p>
    </div>
  );
}
