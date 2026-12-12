import {paths} from "../utils/iconPaths.js";

export default function Icon({name, size = 20, filled = false}) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <path d={paths[name]}/>
    </svg>
  );
}
