import {
  HandsClappingIcon,
  HeartIcon,
  LightningIcon,
  type Icon,
} from "@phosphor-icons/react";
import type { Post, ReactionType } from "./types";

// the flame is reserved for the streak counter, so "fire" is a Spark with a lightning bolt
const REACTIONS: { type: ReactionType; label: string; Icon: Icon }[] = [
  { type: "fire", label: "Spark", Icon: LightningIcon },
  { type: "clap", label: "Clap", Icon: HandsClappingIcon },
  { type: "heart", label: "Heart", Icon: HeartIcon },
];

type Props = {
  post: Post;
  pending: boolean;
  onReact: (post: Post, type: ReactionType) => void;
};

// "Spark, 3 reactions" reads better than "Spark · 3"; it starts with the visible word (WCAG 2.5.3)
function reactionName(label: string, count: number) {
  if (count === 0) return `${label}, no reactions`;
  return `${label}, ${count} ${count === 1 ? "reaction" : "reactions"}`;
}

export default function ReactionBar({ post, pending, onReact }: Props) {
  return (
    // three equal columns: flex-wrap left Heart alone on a second line at 360px
    <div className="grid grid-cols-3 gap-2 desk:flex desk:flex-wrap">
      {REACTIONS.map(({ type, label, Icon }) => {
        const count = post.reactions[type];
        const pressed = post.my_reaction === type;
        return (
          <button
            key={type}
            type="button"
            aria-pressed={pressed}
            aria-disabled={pending || undefined}
            aria-label={reactionName(label, count)}
            onClick={() => onReact(post, type)}
            // phones stack the icon over the label: a 320px column has ~65px for "Spark · 99" (62px), not icon + label side by side
            className={`inline-flex min-h-11 min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl border px-1 py-1.5 text-center font-bold transition sm:flex-row sm:gap-1 sm:px-1.5 sm:py-0 desk:min-h-9 desk:flex-row desk:rounded-full desk:px-3 ${
              pressed
                ? "border-ember-ink bg-ember-wash text-ember-ink"
                : "border-line-2 text-ink hover:bg-paper"
            }`}
          >
            <Icon aria-hidden className="size-4.5 shrink-0" />
            <span className="text-[13px] leading-4 whitespace-nowrap">
              {count > 0 ? `${label} · ${count}` : label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
