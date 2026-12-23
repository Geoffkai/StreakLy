import { ArrowSquareOutIcon } from "@phosphor-icons/react";
import { toStudyUrl } from "../../lib/studyUrl";

type Props = {
  url: string | null | undefined; // undefined while the api is older
  topicName: string;
  className?: string; // colours differ between the light pages and the night focus screen
};

/** "Open notes" for a topic's study link; nothing when it has none. A real link, so popup blockers leave it alone. */
export default function NotesLink({ url, topicName, className = "" }: Props) {
  const href = toStudyUrl(url);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-bold underline-offset-2 hover:underline ${className}`}
    >
      <ArrowSquareOutIcon aria-hidden className="size-5 shrink-0" />
      <span>
        Open notes<span className="sr-only"> for {topicName}</span> (new tab)
      </span>
    </a>
  );
}
