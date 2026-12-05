import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

// the service key skips every storage rule, so it stays in this file and never reaches a response or log
if (!supabaseUrl || !serviceRoleKey) {
  throw new Error(
    "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in server/.env",
  );
}

export const PROOF_BUCKET = "proofs";

export const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const proofs = () => supabaseAdmin.storage.from(PROOF_BUCKET);

/** A signed upload slot: the browser PUTs the photo straight to storage, so it never passes through this server. */
export async function createProofUpload(path: string) {
  const { data, error } = await proofs().createSignedUploadUrl(path);
  if (error) throw error;
  return { path: data.path, token: data.token };
}

export async function proofExists(path: string): Promise<boolean> {
  const { data } = await proofs().exists(path);
  return data;
}

export async function signProofUrls(
  paths: string[],
): Promise<Map<string, string>> {
  const urls = new Map<string, string>();
  if (paths.length === 0) return urls;

  const { data, error } = await proofs().createSignedUrls(paths, 3600);
  // a storage outage hides the photos instead of failing the whole list
  if (error) {
    console.error(error);
    return urls;
  }

  for (const item of data) {
    if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
  }
  return urls;
}

// swaps the private object path for a 1 h signed link, one storage call per list
export async function withProofUrls<T extends { proof_image_path: string | null }>(
  rows: T[],
) {
  const urls = await signProofUrls(
    rows.flatMap((r) => (r.proof_image_path ? [r.proof_image_path] : [])),
  );

  return rows.map(({ proof_image_path, ...row }) => ({
    ...row,
    proof_url: proof_image_path ? (urls.get(proof_image_path) ?? null) : null,
  }));
}

// best effort: a leftover file costs storage, failing the request would cost the user
export async function removeProofs(paths: string[]) {
  let leftover = 0;
  // storage removes at most 1000 objects per call
  for (let i = 0; i < paths.length; i += 1000) {
    const { error } = await proofs().remove(paths.slice(i, i + 1000));
    if (error) {
      console.error(error);
      leftover += Math.min(1000, paths.length - i);
    }
  }
  // paths start with the owner's id, enough to find the leftovers and remove them by hand
  if (leftover > 0) {
    console.error(
      `proof cleanup left ${leftover} file(s) for user ${paths[0].split("/")[0]}`,
    );
  }
}

export async function listProofs(folder: string): Promise<string[]> {
  const { data, error } = await proofs().list(folder);
  if (error) throw error;
  return data.map((o) => `${folder}/${o.name}`);
}

// sweeps abandoned uploads too; `keep` is the photo the row still points to
export async function removeProofFolder(folder: string, keep: string | null = null) {
  try {
    await removeProofs((await listProofs(folder)).filter((p) => p !== keep));
  } catch (error) {
    console.error(error);
  }
}

// storage has no recursive list: <userId>/ holds one folder per session
// shortcut: first 1000 session folders only
export async function listUserProofs(userId: string): Promise<string[]> {
  const { data, error } = await proofs().list(userId, { limit: 1000 });
  if (error) throw error;
  const files = await Promise.all(
    data.map((folder) => listProofs(`${userId}/${folder.name}`)),
  );
  return files.flat();
}
