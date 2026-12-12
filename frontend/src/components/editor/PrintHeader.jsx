import {useAuth} from "../../auth/AuthContext.jsx";
import {pageTitle} from "../../utils/menuStyles.js";

const dateFormat = new Intl.DateTimeFormat("es", {day: "numeric", month: "long", year: "numeric"});

export default function PrintHeader({title, description, content, options}) {
  const {user} = useAuth();
  const words = (content ?? "").trim().split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.ceil(words / 200));
  const details = [
    options.name && user.name,
    options.email && user.email,
    options.date && dateFormat.format(new Date()),
    options.readingTime && `${minutes} min de lectura`,
  ].filter(Boolean);

  return (
    <div className="mb-12 hidden flex-col gap-2 print:flex">
      <p className={pageTitle}>{title || "Sin título"}</p>
      {description && <p className="text-base font-semibold text-ink-faint">{description}</p>}
      {details.length > 0 && <p className="mt-2 text-sm text-ink-faint">{details.join("  ·  ")}</p>}
    </div>
  );
}
