const API_BASE = typeof window !== "undefined" ? "" : process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

function getStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  return localStorage;
}

export function getAccessToken(): string | null {
  return getStorage()?.getItem("accessToken") ?? null;
}

export function getRefreshToken(): string | null {
  return getStorage()?.getItem("refreshToken") ?? null;
}

export function setTokens(accessToken: string, refreshToken: string) {
  getStorage()?.setItem("accessToken", accessToken);
  getStorage()?.setItem("refreshToken", refreshToken);
}

export function clearTokens() {
  getStorage()?.removeItem("accessToken");
  getStorage()?.removeItem("refreshToken");
}

export async function api<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean } = {}
): Promise<T> {
  const { skipAuth, ...init } = options;
  const headers: HeadersInit = {
    "Content-Type": "application/json",
    ...(init.headers as Record<string, string>),
  };
  if (!skipAuth) {
    const token = getAccessToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (res.status === 401 && !skipAuth) {
    const refresh = getRefreshToken();
    if (refresh) {
      const refreshRes = await fetch(`${API_BASE}/api/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: refresh }),
      });
      if (refreshRes.ok) {
        const data = await refreshRes.json();
        setTokens(data.accessToken, data.refreshToken);
        headers["Authorization"] = `Bearer ${data.accessToken}`;
        const retry = await fetch(`${API_BASE}${path}`, { ...init, headers });
        if (!retry.ok) {
          const err = await retry.json().catch(() => ({}));
          throw new Error(err.error || "Request failed");
        }
        return retry.json();
      }
    }
    clearTokens();
    if (typeof window !== "undefined") window.location.href = "/login";
    throw new Error("Session expired");
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Request failed: ${res.status}`);
  }
  return res.json();
}
