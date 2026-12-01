import { supabase } from "./supabase";

const API_URL = import.meta.env.VITE_API_URL;

//RequestInit = the options object fetch() takes (method, body, header...)
export async function apiFetch(path: string, options: RequestInit = {}) {
  //Ask Supabase for the session on each call: it refreshes expired tokens
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;

  // a dropped connection or a non-JSON reply would otherwise show "Failed to fetch" to the user
  const offline = "Can't reach StreakLy. Check your connection and try again.";

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...options.headers,
      },
    });
  } catch {
    throw new Error(offline);
  }

  if (res.status === 204) return null;

  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.message ?? "Something went wrong. Try again.");
  if (body === null) throw new Error(offline);
  return body;
}
