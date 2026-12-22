import {useRef, useState} from "react";
import {apiFetch} from "../../utils/client.js";
import {IMAGE_ACCEPT, importUnsplash, thumbSrc, uploadImage} from "../../utils/images.js";
import {menuItemCompact, menuSurface, menuTitle} from "../../utils/menuStyles.js";
import Icon from "../../ui/Icon.jsx";
import UnsplashDialog from "./UnsplashDialog.jsx";
import {useI18n} from "../../i18n/useI18n.js";

const box = "relative grid shrink-0 place-items-center overflow-hidden rounded-ui transition-[width,height]";
const boxEmpty = "size-16";
const boxCover = "size-24 sm:size-40";

export default function CoverPicker({note, isOwner, onChange}) {
  const {t} = useI18n();
  const inputRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [unsplashOpen, setUnsplashOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cover = note.cover;

  if (!cover && !isOwner) return null;

  const pickFile = () => {
    setMenuOpen(false);
    inputRef.current.click();
  };

  const pickUnsplash = () => {
    setMenuOpen(false);
    setUnsplashOpen(true);
  };

  const applyCover = async (image) => {
    const res = await apiFetch(`/notes/${note.id}/cover`, {
      method: "PUT",
      body: JSON.stringify({image_id: image.id}),
    });
    if (!res.ok) throw new Error(t("No se pudo guardar la portada"));
    onChange(note.id, await res.json());
  };

  const importPhoto = async (photo) => applyCover(await importUnsplash(note.id, photo.id));

  const upload = async (file) => {
    setBusy(true);
    setError("");
    try {
      await applyCover(await uploadImage(note.id, file));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setMenuOpen(false);
    const res = await apiFetch(`/notes/${note.id}/cover`, {method: "DELETE"});
    if (res.ok) onChange(note.id, null);
  };

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) upload(file);
  };

  const handleClick = () => {
    if (isOwner) setMenuOpen(true);
  };

  return (
    <div className={`relative shrink-0 ${cover ? "" : "print:hidden"}`}>
      <input ref={inputRef} type="file" accept={IMAGE_ACCEPT} onChange={handleFile} className="hidden"/>
      <button
        type="button"
        aria-label={cover ? t("Cambiar portada") : t("Agregar portada")}
        title={error || (cover ? t("Cambiar portada") : t("Agregar portada"))}
        disabled={busy}
        onClick={handleClick}
        className={`${box} ${cover ? boxCover : boxEmpty} ${isOwner ? "cursor-pointer" : "cursor-default"} transition-all duration-500 ease-expo ${cover ? "bg-tint" : "bg-tint text-ink-faint hover:bg-line hover:text-ink"} ${isOwner ? "active:scale-95 active:duration-100" : ""} ${busy ? "animate-pulse" : ""}`}
      >
        {cover ? <img src={thumbSrc(cover.id)} alt="" className="size-full object-cover"/> : <Icon name="image"/>}
      </button>
      {error && <p className="absolute left-0 top-full z-10 mt-2 w-48 text-xs font-semibold text-ink-faint">{error}</p>}
      {menuOpen && (
        <>
          <div onClick={() => setMenuOpen(false)} aria-hidden="true" className="fixed inset-0 z-10"/>
          <div className={`${menuSurface} absolute left-0 top-full z-20 mt-2 flex w-52 flex-col`}>
            <button type="button" onClick={pickFile} className={menuItemCompact}>
              <Icon name="image" size={16}/>
              <span className={menuTitle}>{cover ? t("Cambiar") : t("Subir imagen")}</span>
            </button>
            <button type="button" onClick={pickUnsplash} className={menuItemCompact}>
              <Icon name="search" size={16}/>
              <span className={menuTitle}>{t("Buscar en Unsplash")}</span>
            </button>
            {cover && (
              <button type="button" onClick={remove} className={menuItemCompact}>
                <Icon name="trash" size={16}/>
                <span className={menuTitle}>{t("Quitar")}</span>
              </button>
            )}
          </div>
        </>
      )}
      {unsplashOpen && <UnsplashDialog onPick={importPhoto} onClose={() => setUnsplashOpen(false)}/>}
    </div>
  );
}
