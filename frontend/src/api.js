const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:5000/api";

export const ROOMS = ["401", "115", "501", "502", "410", "413"];
export const MIN_DAYS_AHEAD = 2;

export async function api(path, { method = "GET", body, auth = true } = {}) {
  const headers = { "Content-Type": "application/json" };
  const token = localStorage.getItem("bmr_token");
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${API}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error("Cannot connect to the server. Make sure the Flask backend is running.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Request failed (${res.status})`);
  return data;
}

/* ---------- date helpers (Bangladesh time) ---------- */
export function todayStr(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return d.toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" }); // YYYY-MM-DD
}
export const fmtDate = (v) =>
  v ? new Date(v + "T00:00:00").toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "-";
export function fmtTime(v) {
  if (!v) return "-";
  let [h, m] = String(v).split(":");
  h = parseInt(h, 10);
  const ap = h >= 12 ? "PM" : "AM";
  return `${String(h % 12 || 12).padStart(2, "0")}:${m} ${ap}`;
}
export const fmtRange = (s, e) => `${fmtTime(s)} – ${fmtTime(e)}`;
export const overlaps = (aS, aE, bS, bE) => aS.slice(0, 5) < bE.slice(0, 5) && aE.slice(0, 5) > bS.slice(0, 5);
