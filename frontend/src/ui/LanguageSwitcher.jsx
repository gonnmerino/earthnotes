import {LANGUAGES} from "../i18n/i18n.js";
import {useI18n} from "../i18n/useI18n.js";
import Icon from "./Icon.jsx";

// Selector compacto de idioma para pantallas sin sesión
export default function LanguageSwitcher() {
  const {language, setLanguage, t} = useI18n();

  return (
    <label className="relative ml-auto flex h-11 cursor-pointer items-center gap-2 rounded-ui px-3 text-sm font-bold text-ink-soft transition-colors duration-300 hover:bg-ink/[0.06] hover:text-ink">
      <Icon name="globe"/>
      <span className="sr-only">{t("Idioma")}</span>
      <select value={language} onChange={(e) => setLanguage(e.target.value)} className="cursor-pointer appearance-none bg-transparent pr-1 outline-none">
        {LANGUAGES.map(({code, label}) => <option key={code} value={code}>{label}</option>)}
      </select>
    </label>
  );
}
