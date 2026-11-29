import { supabase } from "./supabase";

const API_URL = import.meta.env.VITE_API_URL;

//RequestInit = the options object fetch() takes (method, body, header...)
export async function apiFetch(path: string, options: RequestInit = {}) {
  //Ask Supabase for the session on each call: it refreshes expired tokens
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });

  if (res.status === 204) return null;

  const body = await res.json();
  if (!res.ok) throw new Error(body.message ?? "Request failed");
  return body;
}
