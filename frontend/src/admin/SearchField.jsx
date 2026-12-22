import Icon from "../ui/Icon.jsx";
import {inputBase} from "../utils/menuStyles.js";

export default function SearchField({value, onChange, placeholder}) {
  return (
    <div className="relative min-w-[14rem] flex-1">
      <span className="pointer-events-none absolute inset-y-0 left-4 grid place-items-center text-ink-faint">
        <Icon name="search"/>
      </span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={100}
        placeholder={placeholder}
        aria-label={placeholder}
        className={`h-11 ${inputBase} pl-12`}
      />
    </div>
  );
}
