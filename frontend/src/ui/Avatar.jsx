import {avatarSrc} from "../utils/images.js";

export default function Avatar({name, avatarId, size = "md"}) {
  const box = size === "sm" ? "h-9 w-9 text-sm" : "h-11 w-11 text-sm"
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center overflow-hidden rounded-ui bg-ink font-extrabold text-on-ink ${box}`}>
      {avatarId ? <img src={avatarSrc(avatarId)} alt="" className="size-full object-cover"/> : name.charAt(0).toUpperCase()}
    </span>
  );
}
