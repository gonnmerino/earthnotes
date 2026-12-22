import {LANGUAGES} from "../../i18n/i18n.js";
import {useI18n} from "../../i18n/useI18n.js";
import {navItem, navItemActive} from "../../utils/menuStyles.js";
import Icon from "../../ui/Icon.jsx";

export default function LanguageSettings() {
  const {language, setLanguage, t} = useI18n();

  return (
    <div className="flex flex-col gap-6">
      <h3 className="text-2xl font-extrabold tracking-tight text-ink">{t("Idioma")}</h3>
      <p className="max-w-xl text-base text-ink-soft">{t("Elegí el idioma de la aplicación. Se guarda en este dispositivo.")}</p>
      <div role="radiogroup" aria-label={t("Idioma")} className="flex max-w-sm flex-col gap-1">
        {LANGUAGES.map(({code, label}) => (
          <button
            key={code}
            type="button"
            role="radio"
            aria-checked={code === language}
            onClick={() => setLanguage(code)}
            className={`${navItem} justify-between ${code === language ? navItemActive : ""}`}
          >
            {label}
            {code === language && <Icon name="check"/>}
          </button>
        ))}
      </div>
    </div>
  );
}
