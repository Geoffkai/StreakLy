import { useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { TrashIcon } from "@phosphor-icons/react";
import { NIGHT_QUIET } from "./shared";

type Props = { label: string; question: string; onConfirm: () => void };

// inline confirm instead of window.confirm: the button swaps to "Confirm · Keep"
export default function ConfirmDiscard({ label, question, onConfirm }: Props) {
  const [asking, setAsking] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const questionId = useId();

  function keep() {
    // update the screen now so the trigger exists again before it gets focus
    flushSync(() => setAsking(false));
    triggerRef.current?.focus();
  }

  if (asking) {
    return (
      <div role="group" aria-labelledby={questionId} className="mt-3.5 flex flex-col items-center gap-2.5">
        <p id={questionId} className="text-center text-sm font-semibold text-dusk">
          {question}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" autoFocus onClick={onConfirm} className={NIGHT_QUIET}>
            Confirm
          </button>
          <button type="button" onClick={keep} className={NIGHT_QUIET}>
            Keep
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      ref={triggerRef}
      type="button"
      onClick={() => setAsking(true)}
      className="mx-auto mt-3.5 flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold text-dusk transition hover:text-moon"
    >
      <TrashIcon aria-hidden className="size-5" />
      {label}
    </button>
  );
}
