import type { Icon } from "@phosphor-icons/react";
import { useState } from "react";

export type ReactionButtonProps = {
  /** Phosphor icon component to draw. */
  icon: Icon;
  /** Reaction label, shown on the button: "Spark", "Clap" or "Heart". */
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
  // same wording as the app's ReactionBar: starts with the visible word (WCAG 2.5.3)
  const ariaLabel = `${name}, ${shownCount === 0 ? "no reactions" : `${shownCount} ${shownCount === 1 ? "reaction" : "reactions"}`}`;
  // compact pills on every screen; they wrap to a second row on the narrowest phones instead of stacking icon over label
  const className = `inline-flex min-h-10 cursor-pointer items-center justify-center gap-1 rounded-full border px-3 text-center font-bold transition-[transform,background-color,border-color,color] duration-160 ease-out active:scale-97 desk:min-h-9 ${isPressed ? "border-ember-ink bg-ember-wash text-ember-ink" : "border-line-2 text-ink hover:bg-paper"}`;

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
        className="size-4.5 shrink-0"
        weight={isPressed ? "fill" : "regular"}
      />
      <span className="text-[13px] leading-4 whitespace-nowrap">
        {shownCount > 0 ? `${name} · ${shownCount}` : name}
      </span>
    </button>
  );
}
