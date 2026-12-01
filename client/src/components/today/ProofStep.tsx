import { useState } from "react";
import { CameraIcon, CaretRightIcon, XIcon } from "@phosphor-icons/react";
import { ALERT, ICON_BTN, SHEET } from "../ui/classes";
import ProofButton from "../proof/ProofButton";

type Props = { sessionId: string; topicName: string; onClose: () => void };

// the optional step right after a session is saved (a session needs an id before it can hold a photo)
export default function ProofStep({ sessionId, topicName, onClose }: Props) {
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [error, setError] = useState("");

  return (
    <section aria-label="Proof photo" className="mb-4">
      <div className={`${SHEET} flex items-center gap-1 p-1.5`}>
        <ProofButton
          sessionId={sessionId}
          onUploaded={setProofUrl}
          onError={setError}
          className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-[14px] px-2.5 py-1.5 text-left text-[15px] font-bold transition hover:bg-paper"
        >
          {proofUrl ? (
            // alt="" because the text beside it already names the photo; a stale link hides instead of a broken icon
            <img
              key={proofUrl}
              src={proofUrl}
              alt=""
              loading="lazy"
              onError={(e) => {
                e.currentTarget.hidden = true;
              }}
              className="size-11 shrink-0 rounded-[10px] border border-line object-cover"
            />
          ) : (
            <CameraIcon aria-hidden className="size-5.5 shrink-0 text-ink-2" />
          )}
          <span className="min-w-0 flex-1">
            <span className="block">{proofUrl ? "Replace proof photo" : "Add proof photo"}</span>
            <span className="block text-[13px] font-[550] break-words text-ink-3">
              {proofUrl ? `Added to ${topicName}` : `${topicName} · Optional`}
            </span>
          </span>
          <CaretRightIcon aria-hidden className="size-5 shrink-0 text-ink-3" />
        </ProofButton>
        <button type="button" onClick={onClose} aria-label="Close proof photo" className={ICON_BTN}>
          <XIcon aria-hidden className="size-5" />
        </button>
      </div>
      {error && (
        <p role="alert" className={`mt-2 ${ALERT}`}>
          {error}
        </p>
      )}
    </section>
  );
}
