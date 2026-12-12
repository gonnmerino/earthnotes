import {brandPaths} from "../utils/brandPaths.js";

export default function BrandIcon({name, size = 20}) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true" className="shrink-0">
      <path d={brandPaths[name]}/>
    </svg>
  );
}
