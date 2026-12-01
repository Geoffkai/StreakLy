import { ALERT, BTN_QUIET } from "../ui/classes";

// a failed load shows the reason and a way to re-run it, never a misleading empty state
export default function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="mt-3 flex flex-col items-start gap-2">
      <p role="alert" className={`${ALERT} w-full`}>
        {message}
      </p>
      <button type="button" onClick={onRetry} className={`${BTN_QUIET} text-sm`}>
        Try again
      </button>
    </div>
  );
}
