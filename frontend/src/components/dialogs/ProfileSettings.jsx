import {useRef, useState} from "react";
import {useAuth} from "../../auth/AuthContext.jsx";
import {IMAGE_ACCEPT, removeAvatar, uploadAvatar} from "../../utils/images.js";
import {btnDanger, btnPrimary} from "../../utils/menuStyles.js";
import Avatar from "../../ui/Avatar.jsx";
import {useI18n} from "../../i18n/useI18n.js";

export default function ProfileSettings() {
  const {user, setAvatar} = useAuth();
  const {t} = useI18n();
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async (action) => {
    setBusy(true);
    setError("");
    try {
      setAvatar(await action());
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) run(() => uploadAvatar(file));
  };

  const handleRemove = () => run(async () => {
    await removeAvatar();
    return null;
  });

  return (
    <div className="flex flex-col gap-6">
      <h3 className="text-2xl font-extrabold tracking-tight text-ink">{t("Perfil")}</h3>
      <div className="flex items-center gap-6">
        <div className={`size-24 [&>span]:size-full [&>span]:rounded-ui [&>span]:text-2xl ${busy ? "animate-pulse" : ""}`}>
          <Avatar name={user.name} avatarId={user.avatar_id}/>
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <p className="truncate text-xl font-extrabold text-ink">{user.name}</p>
          <p className="truncate text-sm font-semibold text-ink-faint">{user.email ?? t("Sin correo asociado")}</p>
        </div>
      </div>
      <input ref={inputRef} type="file" accept={IMAGE_ACCEPT} onChange={handleFile} className="hidden"/>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => inputRef.current.click()} className={btnPrimary}>
          {user.avatar_id ? t("Cambiar foto") : t("Subir foto")}
        </button>
        {user.avatar_id && (
          <button type="button" disabled={busy} onClick={handleRemove} className={btnDanger}>
            {t("Quitar foto")}
          </button>
        )}
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-red-600">{error}</p>}
    </div>
  );
}
