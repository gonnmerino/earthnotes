import {useEffect, useState} from "react";
import {useAuth} from "../../auth/AuthContext.jsx";
import {btnPrimary, btnSoft, inputBase, pageTitle, sectionLabel} from "../../utils/menuStyles.js";
import {useI18n} from "../../i18n/useI18n.js";

const RESEND_SECONDS = 60;

export default function VerifyEmail({email, onBack}) {
  const {verifyEmail, resendCode} = useAuth();
  const {t} = useI18n();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setSubmitting(true);
    try {
      await verifyEmail(email, code);
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setError("");
    setInfo("");
    try {
      await resendCode(email);
      setCode("");
      setCooldown(RESEND_SECONDS);
      setInfo(t("Te enviamos un código nuevo."));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="flex animate-rise flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className={pageTitle}>{t("Revisá tu correo")}</h1>
        <p className="text-base text-ink-soft">
          {t("Enviamos un código de 6 dígitos a")} <span className="font-bold text-ink">{email}</span>. {t("Vence en 15 minutos.")}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <label htmlFor="code" className={sectionLabel}>{t("Código")}</label>
          <input id="code" type="text" inputMode="numeric" pattern="\d{6}" maxLength={6} required autoFocus
                 autoComplete="one-time-code" placeholder="123456" value={code}
                 onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                 className={`h-14 ${inputBase} text-center text-2xl font-bold tracking-[0.5em]`}/>
        </div>

        {error && <p role="alert" className="rounded-ui bg-red-600/10 px-4 py-3 text-sm font-semibold text-red-600">{error}</p>}
        {info && <p role="status" className="rounded-ui bg-tint px-4 py-3 text-sm font-semibold text-ink">{info}</p>}

        <button type="submit" disabled={submitting || code.length !== 6} className={`${btnPrimary} w-full`}>
          {submitting ? t("Verificando...") : t("Verificar y entrar")}
        </button>
      </form>

      <div className="flex flex-col gap-3">
        <button type="button" onClick={handleResend} disabled={cooldown > 0} className={`${btnSoft} w-full`}>
          {cooldown > 0 ? t("Reenviar código ({seconds}s)", {seconds: cooldown}) : t("Reenviar código")}
        </button>
        <button type="button" onClick={onBack} className="cursor-pointer text-sm font-bold text-ink-soft hover:text-ink">
          {t("Usar otro correo")}
        </button>
      </div>
    </div>
  );
}
