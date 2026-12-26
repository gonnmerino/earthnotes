import {useCallback, useMemo, useState} from "react";
import {useI18n} from "../../i18n/useI18n.js";

// Secciones "Destacadas" y "Documentos" con arrastre entre ellas: soltar una nota en la otra la fija o la desfija.
export default function useSectionDrag(notes, togglePinned) {
  const {t} = useI18n();
  const [dragId, setDragId] = useState(null);
  const [overKey, setOverKey] = useState(null);

  const sections = useMemo(() => [
    {key: "pinned", title: t("Destacadas"), pinned: true, list: notes.filter((note) => note.is_pinned)},
    {key: "notes", title: t("Documentos"), pinned: false, list: notes.filter((note) => !note.is_pinned)},
  ], [notes, t]);

  const dragNote = dragId ? notes.find((note) => note.id === dragId) : null;
  // Solo se puede soltar en la sección contraria a la del documento arrastrada
  const canDrop = (section) => Boolean(dragNote) && !dragNote.shared_role && dragNote.is_pinned !== section.pinned;

  const endDrag = useCallback(() => {
    setDragId(null);
    setOverKey(null);
  }, []);

  const rowProps = (note) => ({
    draggable: !note.shared_role,
    dragging: dragId === note.id,
    onDragStart: (event) => {
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", note.id);
      setDragId(note.id);
    },
    onDragEnd: endDrag,
  });

  const sectionProps = (section) => ({
    highlight: overKey === section.key && canDrop(section),
    onDragOver: (event) => {
      if (!canDrop(section)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      if (overKey !== section.key) setOverKey(section.key);
    },
    onDragLeave: (event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOverKey(null);
    },
    onDrop: (event) => {
      event.preventDefault();
      const target = dragNote;
      endDrag();
      if (target && canDrop(section)) togglePinned(target.id, section.pinned);
    },
  });

  return {sections, dragId, sectionProps, rowProps, dropHint: t("Soltá aquí")};
}
