import Icon from "../ui/Icon.jsx";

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
        className="h-11 w-full rounded-ui bg-tint pl-12 pr-4 text-base text-ink outline-none transition-shadow duration-300 placeholder:text-ink-faint focus:ring-2 focus:ring-ink/20"
      />
    </div>
  );
}
