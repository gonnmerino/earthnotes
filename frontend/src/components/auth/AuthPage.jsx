import {useEffect, useState} from "react";
import {useAuth} from "../../auth/AuthContext.jsx";
import {btnPrimary, btnSoft, input, pageTitle, sectionLabel} from "../../utils/menuStyles.js";
import Brand from "../../ui/Brand.jsx";
import VerifyEmail from "./VerifyEmail.jsx";
import LanguageSwitcher from "../../ui/LanguageSwitcher.jsx";
import {useI18n} from "../../i18n/useI18n.js";

const API_URL = import.meta.env.VITE_API_URL;

const OAUTH_ERRORS = {
  denied: "Cancelaste el acceso con ese proveedor.",
  state: "La sesión de acceso expiró. Intentá de nuevo.",
  banned: "Tu cuenta está suspendida.",
  provider: "Ese proveedor no está disponible.",
  failed: "No pudimos iniciar sesión con ese proveedor. Intentá de nuevo.",
};

export default function AuthPage() {
  const {login, register} = useAuth();
  const {t} = useI18n();
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [providers, setProviders] = useState([]);
  const [pendingEmail, setPendingEmail] = useState(null);

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("auth_error");
    if (code) {
      setError(OAUTH_ERRORS[code] ?? OAUTH_ERRORS.failed);
      window.history.replaceState(null, "", window.location.pathname);
    }

    fetch(`${API_URL}/auth/providers`)
      .then((res) => (res.ok ? res.json() : []))
      .then(setProviders)
      .catch(() => setProviders([]));
  }, []);

  const isLogin = mode === "login";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (isLogin) {
        await login(email, password);
      } else {
        await register(name, email, password);
        setPassword("");
        setPendingEmail(email);
        setSubmitting(false);
      }
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  };

  const selectMode = (next) => {
    setMode(next);
    setError("");
  };

  return (
    <main className="flex min-h-dvh flex-col bg-paper">
      <header className="flex h-16 shrink-0 animate-rise items-center px-6">
        <Brand/>
        <LanguageSwitcher/>
      </header>

      <div className="grid flex-1 place-items-center px-6 pb-16">
        <section className="w-full max-w-md animate-rise rounded-ui border border-line bg-surface p-6 shadow-soft sm:p-8">
          {pendingEmail ? (
            <VerifyEmail email={pendingEmail} onBack={() => setPendingEmail(null)}/>
          ) : (<>
          <div role="tablist" aria-label={t("Acceso")} style={{animationDelay: "80ms"}} className="mb-8 flex animate-rise gap-1 rounded-ui bg-tint p-1">
            {[["login", "Iniciar sesión"], ["register", "Crear cuenta"]].map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={mode === value}
                onClick={() => selectMode(value)}
                className={`h-11 flex-1 cursor-pointer rounded-ui text-sm font-bold transition-[transform,scale,color,background-color,box-shadow] duration-500 ease-expo active:scale-95 active:duration-100 ${mode === value ? "bg-surface text-ink shadow-soft" : "text-ink-soft hover:text-ink"}`}
              >
                {t(label)}
              </button>
            ))}
          </div>

          <div style={{animationDelay: "160ms"}} className="mb-8 animate-rise">
            <div key={mode} className="flex animate-rise flex-col gap-2">
              <h1 className={pageTitle}>
                {isLogin ? t("Bienvenido") : t("Empecemos")}
              </h1>
              <p className="text-base text-ink-soft">
                {isLogin ? t("Entrá para seguir con tus documentos y tu calendario.") : t("Creá tu cuenta para guardar tus documentos.")}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} style={{animationDelay: "240ms"}} className="animate-rise">
            <div key={mode} className="flex animate-rise flex-col gap-6">
              {!isLogin && (
                <div className="flex flex-col gap-2">
                  <label htmlFor="name" className={sectionLabel}>{t("Nombre")}</label>
                  <input id="name" type="text" required autoComplete="name" placeholder={t("Tu nombre")} value={name}
                         onChange={(e) => setName(e.target.value)} className={input}/>
                </div>
              )}

              <div className="flex flex-col gap-2">
                <label htmlFor="email" className={sectionLabel}>{t("Email")}</label>
                <input id="email" type="email" required autoComplete="email" placeholder="nombre@email.com" value={email}
                       onChange={(e) => setEmail(e.target.value)} className={input}/>
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="password" className={sectionLabel}>{t("Contraseña")}</label>
              <input id="password" type="password" required minLength={8} autoComplete={isLogin ? "current-password" : "new-password"} placeholder={t("Mínimo 8 caracteres")} value={password}
                     onChange={(e) => setPassword(e.target.value)} className={input}/>
            </div>

            {error && <p role="alert" className="rounded-ui bg-red-600/10 px-4 py-3 text-sm font-semibold text-red-600">{t(error)}</p>}

            <button type="submit" disabled={submitting} className={`${btnPrimary} w-full`}>
              {submitting ? t("Un momento...") : isLogin ? t("Entrar") : t("Crear cuenta")}
            </button>
            </div>
          </form>

          {providers.length > 0 && (
            <div style={{animationDelay: "320ms"}} className="mt-8 flex animate-rise flex-col gap-3">
              <p className={`${sectionLabel} text-center`}>{t("o continuá con")}</p>
              {providers.map(({id, label}) => (
                <a key={id} href={`${API_URL}/auth/${id}`} className={`${btnSoft} w-full`}>
                  {label}
                </a>
              ))}
            </div>
          )}
          </>)}
        </section>
      </div>
    </main>
  );
}
