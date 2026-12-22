import en from "./en.js";
import it from "./it.js";
import ja from "./ja.js";

// Las claves son los textos originales en español: si falta una traducción se muestra el original.
export const LANGUAGES = [
  {code: "es", label: "Español", locale: "es-AR"},
  {code: "en", label: "English", locale: "en-US"},
  {code: "it", label: "Italiano", locale: "it-IT"},
  {code: "ja", label: "日本語", locale: "ja-JP"},
];

const DICTIONARIES = {en, it, ja};
const STORAGE_KEY = "language";
const DEFAULT_LANGUAGE = "es";

export const isSupported = (code) => LANGUAGES.some((language) => language.code === code);

const detectLanguage = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isSupported(saved)) return saved;
  } catch {
    // Sin almacenamiento: se usa el idioma del navegador
  }
  const browser = (navigator.language ?? "").slice(0, 2).toLowerCase();
  return isSupported(browser) ? browser : DEFAULT_LANGUAGE;
};

let current = detectLanguage();
document.documentElement.lang = current;

export const getLanguage = () => current;

export function applyLanguage(code) {
  current = code;
  document.documentElement.lang = code;
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch {
    // La preferencia solo dura la sesión
  }
}

const fill = (text, params) =>
  params ? text.replace(/\{(\w+)\}/g, (match, key) => (key in params ? String(params[key]) : match)) : text;

// Tambien se usa fuera de los componentes (errores lanzados desde utilidades): toma el idioma activo en ese momento
export const translate = (text, params) => fill(DICTIONARIES[current]?.[text] ?? text, params);

export const localeOf = (code = current) => LANGUAGES.find((language) => language.code === code).locale;
