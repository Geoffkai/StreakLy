import { useId, useState, type ReactNode } from "react";
import { ExportIcon, PlusSquareIcon } from "@phosphor-icons/react";
import { promptInstall, type InstallMode } from "../../lib/install";

type Props = {
  mode: Exclude<InstallMode, null>;
  className: string;
  stepsClassName?: string; // muted text colour for the iPhone steps (differs on the night footer)
  children: ReactNode;
};

/** Opens the browser's install dialog, or on iPhone/iPad shows the two steps, since Safari has no install API. */
export default function InstallButton({
  mode,
  className,
  stepsClassName = "text-ink-2",
  children,
}: Props) {
  const [showSteps, setShowSteps] = useState(false);
  const stepsId = useId();

  if (mode === "prompt") {
    return (
      <button type="button" onClick={promptInstall} className={className}>
        {children}
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        aria-expanded={showSteps}
        aria-controls={stepsId}
        onClick={() => setShowSteps(!showSteps)}
        className={className}
      >
        {children}
      </button>
      <div id={stepsId}>
        {showSteps && (
          <ol
            className={`mt-3 flex flex-col gap-2.5 text-sm font-medium ${stepsClassName}`}
          >
            <li className="flex items-start gap-2">
              <ExportIcon aria-hidden className="mt-px size-4.5 shrink-0" />
              {/* apps like Instagram open links in their own browser, which can't add to the home screen */}
              <span>
                In Safari, tap <b className="font-bold">Share</b>. On newer
                iPhones it's inside the{" "}
                <b className="font-bold">
                  <span aria-hidden>⋯</span>
                  <span className="sr-only">More</span>
                </b>{" "}
                menu.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <PlusSquareIcon aria-hidden className="mt-px size-4.5 shrink-0" />
              <span>
                Scroll down, tap <b className="font-bold">Add to Home Screen</b>
                , then <b className="font-bold">Add</b>.
              </span>
            </li>
          </ol>
        )}
      </div>
    </>
  );
}
