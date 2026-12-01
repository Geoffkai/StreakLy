import type { ReactNode } from "react";
import { HEADING } from "./classes";

type EmptyStateProps = { title: string; children?: ReactNode; action?: ReactNode };

// three unlit squares: the streak grid before the first day counts
export default function EmptyState({ title, children, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center rounded-[20px] border-[1.5px] border-dashed border-line-2 px-6 py-10 text-center">
      <div aria-hidden className="flex gap-1.5">
        <span className="size-5 rounded-[25%] bg-line" />
        <span className="size-5 rounded-[25%] bg-line" />
        <span className="size-5 rounded-[25%] border-2 border-dashed border-ink-3" />
      </div>
      <p className={`mt-4 text-xl ${HEADING}`}>{title}</p>
      {children && (
        <p className="mt-1.5 max-w-[32ch] text-[15px] text-ink-2">{children}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
