import {useEffect, useState} from "react";
import {btnDanger, btnPrimary, inputBase, sectionLabel} from "../../utils/menuStyles.js";
import {brandPaths} from "../../utils/brandPaths.js";
import {apiFetch} from "../../utils/client.js";
import BrandIcon from "../../ui/BrandIcon.jsx";
import ConfirmDialog from "../dialogs/ConfirmDialog.jsx";
import Icon from "../../ui/Icon.jsx";
import {useI18n} from "../../i18n/useI18n.js";

const MCP_URL = `${import.meta.env.VITE_API_URL}/mcp`;

const nameInput = `h-11 flex-1 ${inputBase}`;

const linkWithToken = (token) => `${MCP_URL}?token=${token}`;

const APPS = [
  {
    id: "chatgpt",
    label: "ChatGPT",
    steps: (token) => [
      {text: "En ChatGPT andá a Configuración → Aplicaciones y creá una nueva."},
      {text: "Pegá este link como URL del servidor:", value: linkWithToken(token)},
      {text: "En autenticación elegí «Sin autenticación»."},
    ],
  },
  {
    id: "claude",
    label: "Claude",
    steps: (token) => [
      {text: "En Claude andá a Configuración → Conectores y tocá «Agregar conector personalizado»."},
      {text: "Pegá esta dirección en «URL»:", value: MCP_URL},
      {text: "En «Encabezados de solicitud» elegí Authorization y pegá este valor:", value: `Bearer ${token}`},
    ],
  },
  {
    id: "gemini",
    label: "Gemini",
    steps: (token) => [
      {text: "En Gemini andá a Configuración → Apps conectadas y agregá una app personalizada."},
      {text: "Pegá este link como URL del servidor:", value: linkWithToken(token)},
    ],
  },
  {
    id: "other",
    label: "Otros",
    steps: (token) => [
      {text: "Usá estos datos en la app que quieras. Si te pide un solo link, usá el primero."},
      {label: "Link completo", value: linkWithToken(token)},
      {label: "URL del servidor", value: MCP_URL},
      {label: "Token", value: token},
      {label: "Encabezado de autenticación", value: `Authorization: Bearer ${token}`},
    ],
  },
];

function Step({number, title}) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink text-xs font-extrabold text-on-ink">{number}</span>
      <h4 className="text-xl font-extrabold tracking-tight text-ink">{title}</h4>
    </div>
  );
}

function CopyBlock({label, value}) {
  const {t} = useI18n();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div>
      {label && <p className={`${sectionLabel} mb-2 px-1`}>{t(label)}</p>}
      <div className="flex items-center gap-4 rounded-ui bg-tint py-2 pl-4 pr-2">
        <code className="min-w-0 flex-1 select-all break-all font-mono text-sm font-semibold text-ink">{value}</code>
        <button
          type="button"
          onClick={copy}
          aria-label={copied ? t("Copiado") : t("Copiar")}
          className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-ui bg-surface text-ink-soft shadow-soft transition-[transform,scale,color,background-color,box-shadow] duration-500 ease-expo hover:text-ink active:scale-90 active:duration-100"
        >
          <Icon name={copied ? "check" : "copy"}/>
        </button>
      </div>
    </div>
  );
}

export default function McpSettings() {
  const {t, locale} = useI18n();
  const [tokens, setTokens] = useState([]);
  const [app, setApp] = useState(null);
  const [name, setName] = useState("");
  const [newToken, setNewToken] = useState(null);
  const [tokenToRevoke, setTokenToRevoke] = useState(null);

  useEffect(() => {
    const loadTokens = async () => {
      const res = await apiFetch("/api-tokens");
      if (!res.ok) return;
      setTokens(await res.json());
    };
    loadTokens();
  }, []);

  const pickApp = (item) => {
    setApp(item);
    setName("");
    setNewToken(null);
  };

  const connect = async (e) => {
    e.preventDefault();
    const res = await apiFetch("/api-tokens", {method: "POST", body: JSON.stringify({name: name.trim() || t(app.label)})});
    if (!res.ok) return;

    const created = await res.json();
    setNewToken(created.token);
    setTokens((prev) => [{id: created.id, name: created.name, last_used_at: null}, ...prev]);
  };

  const revokeToken = async () => {
    const id = tokenToRevoke.id;
    setTokenToRevoke(null);
    const res = await apiFetch(`/api-tokens/${id}`, {method: "DELETE"});
    if (!res.ok) return;

    setTokens((prev) => prev.filter((token) => token.id !== id));
  };

  return (
    <div className="flex flex-col gap-12">
      <header>
        <h3 className="mb-3 text-2xl font-extrabold tracking-tight text-ink">{t("Conectar una app")}</h3>
        <p className="max-w-xl text-base text-ink-soft">
          {t("Usá tus documentos desde tu app de inteligencia artificial favorita.")}
        </p>
      </header>

      <section>
        <Step number="1" title={t("Elegí la app")}/>
        <div className="flex flex-wrap gap-3">
          {APPS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => pickApp(item)}
              aria-pressed={item.id === app?.id}
              className={`inline-flex h-11 cursor-pointer items-center gap-2 rounded-ui px-4 text-sm font-bold transition-colors duration-300 ${item.id === app?.id ? "bg-ink text-on-ink" : "bg-tint text-ink hover:bg-line"}`}
            >
              {brandPaths[item.id] ? <BrandIcon name={item.id}/> : <Icon name="link"/>}
              {t(item.label)}
            </button>
          ))}
        </div>
      </section>

      {app && (
        <section>
          <Step number="2" title={t("Conectá {app}", {app: t(app.label)})}/>
          {newToken ? (
            <>
              <ol className="flex flex-col gap-6">
                {app.steps(newToken).map((step) => (
                  <li key={step.text ?? step.label} className="flex flex-col gap-2">
                    {step.text && <p className="px-1 text-sm text-ink-soft">{t(step.text)}</p>}
                    {step.value && <CopyBlock label={step.label} value={step.value}/>}
                  </li>
                ))}
              </ol>
              <p className="mt-4 px-1 text-sm font-semibold text-ink">{t("Copialo ahora: no se vuelve a mostrar. No lo compartas.")}</p>
            </>
          ) : (
            <form onSubmit={connect} className="flex items-center gap-3">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
                placeholder={t("Nombre (opcional)")}
                aria-label={t("Nombre de la conexión")}
                className={nameInput}
              />
              <button type="submit" className={btnPrimary}>
                {t("Conectar")}
              </button>
            </form>
          )}
        </section>
      )}

      {tokens.length > 0 && (
        <section>
          <h4 className={`${sectionLabel} mb-3 px-1`}>{t("Apps conectadas")}</h4>
          <ul className="flex flex-col gap-2">
            {tokens.map((token) => (<li key={token.id} className="flex items-center gap-4 rounded-ui bg-tint py-3 pl-4 pr-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-ink">{token.name}</p>
                  <p className="mt-1 text-xs text-ink-faint">
                    {token.last_used_at ? t("Último uso el {date}", {date: new Date(token.last_used_at).toLocaleDateString(locale)}) : t("Todavía sin usar")}
                  </p>
                </div>
                <button type="button" onClick={() => setTokenToRevoke(token)} className={btnDanger}>
                  {t("Desconectar")}
                </button>
              </li>))}
          </ul>
        </section>
      )}

      <ConfirmDialog
        open={tokenToRevoke !== null}
        title={t("¿Desconectar app?")}
        message={t("\"{name}\" dejará de tener acceso a tus documentos.", {name: tokenToRevoke?.name})}
        confirmLabel={t("Desconectar")}
        danger
        onConfirm={revokeToken}
        onCancel={() => setTokenToRevoke(null)}
      />
    </div>
  );
}
