import {avatarSrc} from "../utils/images.js";

const MAX_SHOWN = 3;

const bubble = "grid h-5 w-5 place-items-center overflow-hidden rounded-full bg-ink text-[10px] font-extrabold text-on-ink ring-2 ring-surface";

export default function AvatarStack({people}) {
  const overflow = people.length > MAX_SHOWN;
  const shown = overflow ? people.slice(0, MAX_SHOWN - 1) : people;
  const label = people.map((person) => person.name).join(", ");

  return (
    <span title={label} aria-label={`Compartida con ${label}`} className="pointer-events-none absolute right-2 top-1 flex -space-x-1.5">
      {shown.map((person) => (
        <span key={person.id} aria-hidden="true" className={bubble}>
          {person.avatar_id ? <img src={avatarSrc(person.avatar_id)} alt="" className="size-full object-cover"/> : person.name.charAt(0).toUpperCase()}
        </span>
      ))}
      {overflow && <span aria-hidden="true" className={`${bubble} bg-tint text-ink-soft`}>+{people.length - shown.length}</span>}
    </span>
  );
}
