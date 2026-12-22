import { useRef, useState, type ReactNode } from "react";
import { apiFetch } from "../../lib/api";
import type { Json, ProofUploadResponse, SessionResponse } from "../../../../server/src/contract/api";
import { supabase } from "../../lib/supabase";

// phone photos are often over the bucket's 5 MB limit, so shrink to a 1600px JPEG first
async function toJpeg(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("Could not read that photo. Try a JPEG or PNG.");
  }
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not read that photo. Try a JPEG or PNG."))),
      "image/jpeg",
      0.8,
    ),
  );
}

// the server hands out a one-time upload link, then checks the file landed before saving it
async function uploadProof(sessionId: string, file: File): Promise<string | null> {
  const blob = await toJpeg(file);
  const { upload } = await apiFetch<Json<ProofUploadResponse>>(`/sessions/${sessionId}/proof-upload`, {
    method: "POST",
    body: JSON.stringify({ content_type: "image/jpeg" }),
  });
  const { error } = await supabase.storage
    .from("proofs")
    .uploadToSignedUrl(upload.path, upload.token, blob, { contentType: "image/jpeg" });
  if (error) throw new Error("Could not upload the photo. Try again.");
  const data = await apiFetch<Json<SessionResponse>>(`/sessions/${sessionId}/proof`, {
    method: "PUT",
    body: JSON.stringify({ path: upload.path }),
  });
  return data.session.proof_url;
}

type Props = {
  sessionId: string;
  id?: string;
  className: string;
  label?: string; // accessible name when the visible text alone doesn't say which session
  children: ReactNode;
  onUploaded: (proofUrl: string | null) => void;
  onError: (message: string) => void;
};

// a button that opens the photo picker (phones offer the camera) and uploads the pick
export default function ProofButton({ sessionId, id, className, label, children, onUploaded, onError }: Props) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // so picking the same photo again still fires onChange
    if (!file) return;
    onError("");
    setBusy(true);
    setStatus("Uploading photo…");
    try {
      onUploaded(await uploadProof(sessionId, file));
      setStatus("Photo added.");
    } catch (error) {
      setStatus("");
      onError(error instanceof Error ? error.message : "Could not upload the photo. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        id={id}
        aria-label={busy ? undefined : label}
        aria-disabled={busy}
        onClick={() => !busy && inputRef.current?.click()}
        className={className}
      >
        {busy ? "Uploading photo…" : children}
      </button>
      <input ref={inputRef} type="file" accept="image/*" onChange={handleFile} className="hidden" />
      <span role="status" className="sr-only">
        {status}
      </span>
    </>
  );
}
