import {memo, useLayoutEffect, useMemo, useRef, useState} from "react";
import {htmlOf} from "../../utils/noteHtml.js";
import {useI18n} from "../../i18n/useI18n.js";

const SCALE = 0.5;

const FADE = "[mask-image:linear-gradient(to_bottom,#000_calc(100%-2rem),transparent)]";

export default memo(function NotePreview({note}) {
  const {t} = useI18n();
  const box = useRef(null);
  const [width, setWidth] = useState(0);
  const html = useMemo(() => htmlOf(note.id, note.content ?? ""), [note.id, note.content]);

  useLayoutEffect(() => {
    const element = box.current;
    const update = () => setWidth(element.clientWidth / SCALE);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={box} aria-hidden="true" className={`relative min-h-0 w-full flex-1 overflow-hidden ${FADE}`}>
      <div style={{width, transform: `scale(${SCALE})`}} className="pointer-events-none absolute left-0 top-0 origin-top-left select-none">
        <h2 className="text-title font-extrabold tracking-[-0.03em] text-ink">{note.title || t("Sin título")}</h2>
        {note.description && <p className="mt-2 text-xl text-ink-faint">{note.description}</p>}
        <div className="tiptap mt-8" dangerouslySetInnerHTML={{__html: html}}/>
      </div>
    </div>
  );
});
