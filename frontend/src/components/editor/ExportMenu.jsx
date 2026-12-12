import Popover from "../../ui/Popover.jsx";
import {btnPrimary, btnSoft, sectionLabel} from "../../utils/menuStyles.js";
import {EXPORT_FIELDS} from "../../utils/exportOptions.js";

function Row({label, checked, onToggle}) {
  return (
    <li>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onToggle}
        className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-4 rounded-ui px-3 text-left text-sm font-semibold text-ink transition-colors duration-300 hover:bg-ink/[0.06]"
      >
        {label}
        <span className={`relative h-6 w-10 shrink-0 rounded-full transition-colors duration-500 ease-expo ${checked ? "bg-ink" : "bg-line"}`}>
          <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-surface shadow-sm transition-transform duration-500 ease-spring ${checked ? "translate-x-4" : ""}`}/>
        </span>
      </button>
    </li>
  );
}

export default function ExportMenu({options, onChange, onDownload, onClose}) {
  return (
    <Popover onClose={onClose}>
      <p className={`${sectionLabel} mb-2`}>Exportar a PDF</p>
      <p className="mb-3 text-sm text-ink-soft">Elegí qué datos aparecen arriba del documento.</p>
      <ul className="-mx-3 mb-4 flex flex-col">
        {EXPORT_FIELDS.map(({key, label}) => (
          <Row key={key} label={label} checked={options[key]} onToggle={() => onChange({...options, [key]: !options[key]})}/>
        ))}
      </ul>
      <div className="flex items-center justify-end gap-2">
        <button type="button" onClick={onClose} className={btnSoft}>
          Cerrar
        </button>
        <button type="button" onClick={onDownload} className={btnPrimary}>
          Descargar
        </button>
      </div>
    </Popover>
  );
}
