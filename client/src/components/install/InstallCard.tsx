import { useEffect, useRef, useState } from "react";
import { XIcon } from "@phosphor-icons/react";
import { useInstallMode } from "../../lib/install";
import InstallButton from "./InstallButton";
import { ICON_BTN, SHEET } from "../ui/classes";

const HIDDEN_KEY = "streakly.installTip";

function readHidden() {
  try {
    return localStorage.getItem(HIDDEN_KEY) === "hidden";
  } catch {
    return false; // storage blocked: the tip just shows again next visit
  }
}

/** Today's one-time tip on phones; once closed it stays closed (Profile keeps a permanent Install row). */
export default function InstallCard({
  className = "",
}: {
  className?: string;
}) {
  const mode = useInstallMode();
  const [hidden, setHidden] = useState(readHidden);
  const [justHidden, setJustHidden] = useState(false);
  const noteRef = useRef<HTMLParagraphElement>(null);

  // the X disappears with the card, so focus moves to the note that takes its place
  useEffect(() => {
    if (justHidden) noteRef.current?.focus();
  }, [justHidden]);

  function hide() {
    try {
      localStorage.setItem(HIDDEN_KEY, "hidden");
    } catch {
      // storage blocked: hidden for this visit only
    }
    setHidden(true);
    setJustHidden(true);
  }

  if (justHidden) {
    return (
      <p
        ref={noteRef}
        tabIndex={-1}
        className={`text-[13px] font-medium text-ink-3 desk:hidden ${className}`}
      >
        Tip hidden. You can install StreakLy from Profile any time.
      </p>
    );
  }
  if (!mode || hidden) return null;

  return (
    // desk is mouse-and-keyboard screens: the tip is for phones and tablets
    <section
      aria-labelledby="install-h"
      className={`relative grid grid-cols-[2.75rem_minmax(0,1fr)] items-start gap-3 p-3.5 ${SHEET} desk:hidden ${className}`}
    >
      <img
        src="/apple-touch-icon.png"
        alt=""
        className="size-11 rounded-[24%] border border-line"
      />
      <div className="flex min-w-0 flex-col items-start">
        {/* pr-9 keeps the title clear of the X in the corner */}
        <h2
          id="install-h"
          className="pt-0.5 pr-9 text-[15px] leading-snug font-bold break-words"
        >
          Put StreakLy on your home screen
        </h2>
        <p className="text-[13px] font-medium text-ink-3">
          It opens like an app, straight to Today.
        </p>
        <InstallButton
          mode={mode}
          className="-ml-1 min-h-11 cursor-pointer rounded-lg px-1 text-sm font-bold text-ember-ink hover:underline"
        >
          {/* on iPhone the button shows steps rather than installing */}
          {mode === "ios" ? "Show me how" : "Install"}
        </InstallButton>
      </div>
      <button
        type="button"
        aria-label="Hide the install tip"
        onClick={hide}
        className={`absolute top-1.5 right-1.5 ${ICON_BTN}`}
      >
        <XIcon aria-hidden className="size-5" />
      </button>
    </section>
  );
}
