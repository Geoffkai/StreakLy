import { CaretRightIcon, DeviceMobileIcon } from "@phosphor-icons/react";
import { useInstallMode } from "../../lib/install";
import InstallButton from "../install/InstallButton";
import { HEADING, SHEET } from "../ui/classes";

/** Profile's lasting place to install, for anyone who closed the tip on Today. Hidden once installed. */
export default function InstallRow() {
  const mode = useInstallMode();
  if (!mode) return null;

  return (
    <section aria-labelledby="app-h" className="mt-7">
      <h2 id="app-h" className={`${HEADING} text-[18px]`}>
        App
      </h2>
      <div className={`mt-3 overflow-clip ${SHEET}`}>
        <InstallButton
          mode={mode}
          stepsClassName="mx-4 mb-4 text-ink-2"
          // same row look as the Account list below
          className="group flex min-h-12 w-full cursor-pointer items-center gap-3 px-4 py-3 text-left font-[650] transition hover:bg-paper focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ember-ink"
        >
          <DeviceMobileIcon aria-hidden className="size-5 shrink-0" />
          <span className="min-w-0 flex-1 break-words">Install the app</span>
          <CaretRightIcon
            aria-hidden
            className="size-5 shrink-0 text-ink-3 transition group-aria-expanded:rotate-90 motion-reduce:transition-none"
          />
        </InstallButton>
      </div>
    </section>
  );
}
