const API_BASE = "http://localhost:8000";
const TOKEN_KEY = "vinaspend_token";

export const session = {
  get: () => sessionStorage.getItem(TOKEN_KEY),
  set: (token) => sessionStorage.setItem(TOKEN_KEY, token),
  clear: () => sessionStorage.removeItem(TOKEN_KEY),
};

export async function api(path, { method = "GET", body, authenticated = true, signal } = {}) {
  const headers = {};
  const token = authenticated ? session.get() : null;
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method, headers, signal, body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new Error("Không kết nối được với máy chủ VinaSpend.");
  }

  if (response.status === 401 && authenticated) {
    session.clear();
    location.replace("login.html");
  }
  if (response.status === 204) return;

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = data?.detail;
    const message = Array.isArray(detail) ? detail[0]?.msg : detail;
    throw new Error(message || "Yêu cầu thất bại. Vui lòng thử lại.");
  }
  return data;
}
