import type { Icon } from "@phosphor-icons/react";
import { useState } from "react";

export type ReactionButtonProps = {
  /** Phosphor icon component to draw. */
  icon: Icon;
  /** Reaction name, read aloud by screen readers. */
  name: string;
  /** Count before the user clicks, including the user's own reaction. */
  count: number;
  /** Whether the user had already reacted. */
  pressed: boolean;
};

/**
 * Reaction toggle with a live count.
 *
 * @remarks Demo only: the state lives in this component and is never saved.
 */
export default function ReactionButton({
  icon: ReactionIcon,
  name,
  count,
  pressed,
}: ReactionButtonProps) {
  const [isPressed, setIsPressed] = useState(pressed);
  // `count` already includes the starting press. Add or remove 1 only when
  // the user changed it: pressed to unpressed = -1, unpressed to pressed = +1.
  const shownCount = count + (pressed === isPressed ? 0 : pressed ? -1 : 1);
  const ariaLabel = `${name}, ${shownCount === 0 ? "no reactions yet" : shownCount > 1 ? `${shownCount} reactions` : "1 reaction"}`;
  const className = `inline-flex min-h-11 items-center gap-1.5 rounded-xl border text-sm font-bold px-3 ${isPressed ? "border-transparent bg-line" : "border-line-2 hover:bg-paper"}`;

  return (
    <button
      aria-label={ariaLabel}
      className={className}
      type="button"
      aria-pressed={isPressed}
      onClick={() => setIsPressed((p) => !p)}
    >
      <ReactionIcon
        aria-hidden
        className={`size-4.5 ${isPressed ? "text-ember-deep" : ""}`}
        weight={isPressed ? "fill" : undefined}
      />
      {shownCount === 0 ? "" : shownCount}
    </button>
  );
}
