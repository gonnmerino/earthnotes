import {useEffect, useRef, useState} from "react";
import {apiFetch} from "../../utils/client.js";
import {press} from "../../utils/menuStyles.js";
import {isMobileNow} from "../../utils/mobile.js";
import {useSpeech} from "../../utils/useSpeech.js";
import {getLanguage} from "../../i18n/i18n.js";
import Icon from "../../ui/Icon.jsx";
import {useI18n} from "../../i18n/useI18n.js";

const EXAMPLES = [
  "Mañana turno con el dentista",
  "Gasté $8.000 en el súper",
  "Cena con Ana el viernes",
  "Renovar el pasaporte",
  "Idea para el viaje",
  "Terminé el informe",
  "El jueves cumple mamá",
];

const pick = () => [...EXAMPLES].sort(() => Math.random() - 0.5).slice(0, 2);

export default function Composer({onResult, onNotesChanged, onFocusChange}) {
  const {t} = useI18n();
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const inputRef = useRef(null);
  const [examples] = useState(pick);
  const speech = useSpeech(setText);

  useEffect(() => {
    if (!isMobileNow()) inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const input = inputRef.current;
    input.style.height = "auto";
    input.style.height = `${input.scrollHeight}px`;
    // Solo aparece la barra de scroll cuando el texto ya no entra en el alto máximo
    input.style.overflowY = input.scrollHeight > input.clientHeight + 1 ? "auto" : "hidden";
  }, [text]);

  const send = async () => {
    const message = text.trim();
    if (!message || pending) return;

    speech.stop();

    setPending(true);
    setError(null);
    onResult(null);
    try {
      const res = await apiFetch("/chat", {method: "POST", body: JSON.stringify({message, language: getLanguage()})});
      if (res.ok) {
        const data = await res.json();
        setText("");
        onResult({batch_id: data.batch_id, changes: data.changes});
        onNotesChanged();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? t("No se pudo enviar el mensaje"));
      }
    } catch {
      setError(t("No se pudo conectar con el servidor"));
    }
    setPending(false);
    if (isMobileNow()) inputRef.current?.blur();
    else inputRef.current?.focus();
  };

  const onKeyDown = (event) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    send();
  };

  const toggleDictation = () => {
    if (speech.listening || speech.preparing) speech.stop();
    else speech.start(text);
  };

  const suggest = (example) => {
    setText(t(example));
    inputRef.current?.focus();
  };

  return (
    <>
      {/* Escritorio: campo relleno sin borde ni sombra, con el mismo foco que el resto de los inputs de la app.
          Mobile: flota sobre el contenido, así que usa el mismo vidrio que la barra inferior */}
      <section className={`relative flex flex-col gap-1 rounded-ui p-3 transition-[background-color,box-shadow] duration-500 ease-expo ${text ? "bg-surface shadow-soft" : "bg-tint"} focus-within:ring-2 focus-within:ring-ink/15 max-lg:flex-row max-lg:items-center max-lg:gap-2 max-lg:border max-lg:border-line max-lg:bg-surface/70 max-lg:p-2 max-lg:shadow-lift max-lg:backdrop-blur-xl max-lg:backdrop-saturate-150 max-lg:focus-within:ring-0`}>
        <textarea
          ref={inputRef}
          rows={1}
          value={text}
          readOnly={pending}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          onFocus={() => onFocusChange?.(true)}
          onBlur={() => onFocusChange?.(false)}
          aria-label={t("Contale a tus documentos lo que pasó o lo que se viene")}
          placeholder={t("¿Qué querés anotar?")}
          className="block max-h-48 min-h-10 w-full resize-none border-none bg-transparent px-3 py-2 text-base leading-6 text-ink outline-none placeholder:text-ink-faint max-lg:text-[15px] max-lg:max-h-32 max-lg:min-h-11 max-lg:min-w-0 max-lg:flex-1 max-lg:px-3 max-lg:py-2.5"
        />
        <div className="flex items-center justify-between gap-3 max-lg:contents">
          <p className="pl-3 text-xs font-semibold text-ink-faint max-lg:hidden">{t("Enter para enviar · Shift + Enter para otra línea")}</p>
          <div className="flex items-center gap-2 max-lg:contents">
          <button
            type="button"
            onClick={toggleDictation}
            onMouseDown={(event) => event.preventDefault()}
            disabled={pending}
            aria-label={speech.listening || speech.preparing ? t("Dejar de dictar") : t("Dictar por voz")}
            aria-pressed={speech.listening || speech.preparing}
            className={`${press} grid size-11 shrink-0 cursor-pointer place-items-center rounded-ui disabled:cursor-default disabled:opacity-30 ${speech.listening || speech.preparing ? "animate-pulse bg-ink text-on-ink ring-4 ring-ink/20" : "bg-ink/[0.06] text-ink-soft hover:bg-ink/10 hover:text-ink"}`}
          >
            <Icon name="mic"/>
          </button>
          <button
            type="button"
            onClick={send}
            onMouseDown={(event) => event.preventDefault()}
            disabled={!text.trim() || pending}
            aria-label={pending ? t("Anotando") : t("Anotar")}
            className={`${press} grid size-11 shrink-0 cursor-pointer place-items-center rounded-ui bg-ink text-on-ink disabled:cursor-default disabled:opacity-30 ${pending ? "animate-pulse" : ""}`}
          >
            <Icon name="arrowUp"/>
          </button>
          </div>
        </div>
      </section>
      {!text && !pending && (
        <div className="flex flex-wrap justify-center gap-2 max-lg:hidden">
          {examples.map((example) => (
            <button key={example} type="button" onClick={() => suggest(example)} className={`${press} h-9 max-w-full cursor-pointer truncate rounded-ui bg-tint px-4 text-sm font-semibold text-ink-soft hover:bg-line`}>
              {t(example)}
            </button>
          ))}
        </div>
      )}
      {speech.preparing && <p role="status" className="text-center text-sm text-ink-faint">{t("Preparando el dictado… la primera vez tarda unos segundos")}</p>}
      {(error ?? speech.error) && <p role="alert" className="text-center text-sm text-red-600">{error ?? t(speech.error)}</p>}
    </>
  );
}
