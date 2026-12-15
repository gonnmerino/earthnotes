import {thumbSrc} from "../../utils/images.js";
import Icon from "../../ui/Icon.jsx";

export default function NoteThumb({note, size = "size-6"}) {
  return (
    <span className={`grid ${size} shrink-0 place-items-center overflow-hidden rounded-sm text-ink-faint`}>
      {note.cover ? <img src={thumbSrc(note.cover.id)} alt="" loading="lazy" className="size-full object-cover"/> : <Icon name="file" size={18}/>}
    </span>
  );
}
