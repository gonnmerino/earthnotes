const API_URL = import.meta.env.VITE_API_URL;

let accessToken = null
let refreshing = null
let onSessionExpired = null

export function setSessionExpiredHandler(handler) {
  onSessionExpired = handler
}

export function setAccessToken(token) {
  accessToken = token
}
function tokenExpiresSoon(token) {
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")))
    return payload.exp * 1000 - Date.now() < 60_000
  } catch {
    return true
  }
}

export async function getFreshAccessToken() {
  if (accessToken && !tokenExpiresSoon(accessToken)) return accessToken
  const session = await refreshSession()
  return session?.accessToken ?? null
}
async function requestRefresh() {
  try {
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: "POST",
      credentials: "include"
    })

    if (!res.ok) {
      accessToken = null
      return null
    }

    const data = await res.json()
    accessToken = data.accessToken
    return data
  } catch {
    accessToken = null
    return null
  } finally {
    refreshing = null
  }
}

export function refreshSession() {
  if (!refreshing) {
    refreshing = requestRefresh()
  }
  return refreshing
}

export async function apiFetch(path, options = {}) {
  const send = () =>
    fetch(`${API_URL}${path}`, {
      ...options,
      credentials: "include",
      headers: {
        ...(options.body && !(options.body instanceof FormData) ? {"Content-Type": "application/json"} : {}),
        ...options.headers,
        ...(accessToken ? {Authorization: `Bearer ${accessToken}`} : {}),
      },
    })

  let res = await send()

  if (res.status === 401 && !path.startsWith("/auth/")) {
    const session = await refreshSession()
    if (session) {
      res = await send()
    } else {
      onSessionExpired?.()
    }
  }

  return res
}
