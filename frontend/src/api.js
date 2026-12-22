// All server calls in one place
export async function api(path, options = {}) {
  let res;
  try {
    res = await fetch("/api" + path, options);
  } catch {
    throw new Error("Cannot reach the server. Check that it is running.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // session expired: reload, which shows the sign-in page
    if (res.status === 401 && !path.startsWith("/auth/")) window.location.reload();
    const err = new Error(data.error || "Something went wrong.");
    err.transcript = data.transcript;
    throw err;
  }
  return data;
}

export const sendJson = (path, method, body) =>
  api(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });