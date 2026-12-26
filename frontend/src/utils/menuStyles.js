export const glass = "border border-line bg-surface/70 shadow-lift backdrop-blur-xl backdrop-saturate-150";

export const menuSurface = `${glass} animate-sheet rounded-ui p-2`;

export const menuItem =
  "flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-ui px-2 py-2 text-left transition-colors duration-300 hover:bg-ink/[0.06]";

export const menuItemCompact =
  "flex h-9 w-full cursor-pointer items-center gap-2 rounded-ui px-2 text-left transition-colors duration-300 hover:bg-ink/[0.06]";

export const menuItemActive = "bg-ink/[0.08]";

export const menuIcon =
  "grid h-9 w-9 shrink-0 place-items-center rounded-ui bg-tint text-sm font-extrabold text-ink-soft";

export const tool =
  "inline-flex h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-ui px-2 text-sm font-bold transition-[transform,scale,color,background-color,box-shadow] duration-500 ease-expo active:scale-90 active:duration-100 max-sm:min-w-10";
export const toolIdle = "text-ink-soft hover:bg-ink/[0.06] hover:text-ink";
export const toolOn = "bg-ink text-on-ink";

export const menuTitle = "text-sm font-semibold text-ink";

export const badge = "rounded-ui px-3 py-1 text-xs font-bold";

export const iconButton = "grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-ui text-ink-soft transition-[transform,scale,color,background-color,box-shadow] duration-500 ease-expo hover:bg-ink/[0.06] hover:text-ink active:scale-90 active:duration-100";

export const sectionLabel =
  "text-xs font-bold uppercase tracking-[0.06em] text-ink-faint";

const centerBase = "transition-[padding] duration-800 ease-expo print:!pr-0";

export const centerNote = (open) =>
  `${centerBase} ${open ? "lg:pr-[clamp(0px,calc(100%_-_45.5rem),18rem)]" : ""}`;

export const centerHome = (open) =>
  `${centerBase} ${open ? "lg:pr-[clamp(0px,calc(100%_-_50.5rem),18rem)]" : ""}`;

export const pageTitle = "-ml-[0.05em] text-heading font-extrabold tracking-[-0.03em] text-ink sm:text-title";
export const dialogTitle = "text-2xl font-extrabold tracking-tight text-ink";

export const navItem =
  "flex h-11 cursor-pointer items-center gap-3 rounded-ui px-4 text-left text-sm font-bold text-ink-soft transition-[transform,scale,color,background-color,box-shadow] duration-500 ease-expo hover:bg-ink/[0.06] hover:text-ink active:scale-95 active:duration-100";
export const navItemActive = "bg-ink/[0.08] text-ink";

export const press = "transition-[transform,scale,color,background-color,box-shadow] duration-500 ease-expo hover:scale-[1.03] active:scale-95 active:duration-100";

const btn = `${press} inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-ui px-4 text-sm font-bold disabled:cursor-default disabled:opacity-40`;

export const btnPrimary = `${btn} bg-ink text-on-ink shadow-soft`;
export const btnSoft = `${btn} bg-tint text-ink hover:bg-line`;
export const btnDanger = `${btn} text-red-600 hover:bg-red-600/10`;

// Campo suave: mismo fondo que el código de las documentos, sin borde; al enfocar aparece un aro tenue.
export const inputBase =
  "w-full min-w-0 rounded-ui bg-tint px-4 text-base text-ink outline-none transition-shadow duration-300 placeholder:text-ink-faint focus:ring-2 focus:ring-ink/15";
export const input = `h-11 ${inputBase}`;

export const modal =
  "m-auto w-full max-w-md rounded-ui border border-line bg-surface p-0 text-ink shadow-lift backdrop:bg-ink/30 backdrop:backdrop-blur-sm open:animate-sheet max-sm:mb-0 max-sm:max-w-none max-sm:rounded-b-none";
