import { Facebook, Google, Twitter, decodeIdToken } from 'arctic';

// Cada proveedor devuelve el mismo perfil normalizado:
// { id, name, email, emailVerified }
// Un proveedor solo está activo si tiene sus credenciales en el entorno.

const redirectUri = (provider) =>
  `${process.env.API_PUBLIC_URL}/auth/${provider}/callback`;

async function getJson(url, headers) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`Error ${res.status} al leer el perfil`);
  return res.json();
}

const definitions = {
  google: {
    label: 'Google',
    envKeys: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
    pkce: true,
    create: () =>
      new Google(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        redirectUri('google'),
      ),
    scopes: () => ['openid', 'profile', 'email'],
    async profile(tokens) {
      const claims = decodeIdToken(tokens.idToken());
      return {
        id: claims.sub,
        name: claims.name,
        email: claims.email,
        emailVerified: claims.email_verified === true,
      };
    },
  },

  x: {
    label: 'X',
    envKeys: ['X_CLIENT_ID', 'X_CLIENT_SECRET'],
    pkce: true,
    create: () =>
      new Twitter(
        process.env.X_CLIENT_ID,
        process.env.X_CLIENT_SECRET,
        redirectUri('x'),
      ),
    // El email solo llega si la app de X tiene el permiso aprobado.
    scopes: () =>
      process.env.X_REQUEST_EMAIL === 'true'
        ? ['users.read', 'tweet.read', 'users.email']
        : ['users.read', 'tweet.read'],
    async profile(tokens) {
      const fields = process.env.X_REQUEST_EMAIL === 'true'
        ? 'confirmed_email'
        : 'username';
      const { data } = await getJson(
        `https://api.twitter.com/2/users/me?user.fields=${fields}`,
        { Authorization: `Bearer ${tokens.accessToken()}` },
      );
      return {
        id: data.id,
        name: data.name || data.username,
        email: data.confirmed_email ?? null,
        emailVerified: Boolean(data.confirmed_email),
      };
    },
  },

  facebook: {
    label: 'Facebook',
    envKeys: ['FACEBOOK_APP_ID', 'FACEBOOK_APP_SECRET'],
    pkce: false,
    create: () =>
      new Facebook(
        process.env.FACEBOOK_APP_ID,
        process.env.FACEBOOK_APP_SECRET,
        redirectUri('facebook'),
      ),
    scopes: () => ['public_profile', 'email'],
    async profile(tokens) {
      const data = await getJson(
        `https://graph.facebook.com/me?fields=id,name,email&access_token=${encodeURIComponent(tokens.accessToken())}`,
      );
      return {
        id: data.id,
        name: data.name,
        email: data.email ?? null,
        // Facebook no informa si el email está verificado: no se usa para vincular cuentas.
        emailVerified: false,
      };
    },
  },
};

const clients = new Map();

export function isProviderEnabled(provider) {
  const def = definitions[provider];
  return Boolean(
    def &&
      process.env.API_PUBLIC_URL &&
      def.envKeys.every((key) => process.env[key]),
  );
}

export function listEnabledProviders() {
  return Object.entries(definitions)
    .filter(([id]) => isProviderEnabled(id))
    .map(([id, def]) => ({ id, label: def.label }));
}

export function getProvider(provider) {
  if (!isProviderEnabled(provider)) return null;
  if (!clients.has(provider)) clients.set(provider, definitions[provider].create());
  const def = definitions[provider];
  return { client: clients.get(provider), pkce: def.pkce, scopes: def.scopes(), profile: def.profile };
}
