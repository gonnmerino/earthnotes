import {useMemo, useState} from "react";
import {I18nContext} from "./context.js";
import {applyLanguage, getLanguage, isSupported, localeOf, translate} from "./i18n.js";

export default function I18nProvider({children}) {
  const [language, setLanguageState] = useState(getLanguage);

  const value = useMemo(() => {
    const setLanguage = (code) => {
      if (!isSupported(code)) return;
      applyLanguage(code);
      setLanguageState(code);
    };
    return {language, setLanguage, locale: localeOf(language), t: (text, params) => translate(text, params)};
  }, [language]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
