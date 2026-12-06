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
    <div className="flex flex-wrap gap-2">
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
            // compact pills on every screen; they wrap to a second row on the narrowest phones instead of stacking icon over label
            className={`inline-flex min-h-10 cursor-pointer items-center justify-center gap-1 rounded-full border px-3 text-center font-bold transition-[transform,background-color,border-color,color] duration-160 ease-out active:scale-97 aria-disabled:active:scale-100 desk:min-h-9 ${
              pressed
                ? "border-ember-ink bg-ember-wash text-ember-ink"
                : "border-line-2 text-ink hover:bg-paper"
            }`}
          >
            {/* a filled icon shows "pressed" without relying on colour (WCAG 1.4.1) */}
            <Icon aria-hidden weight={pressed ? "fill" : "regular"} className="size-4.5 shrink-0" />
            <span className="text-[13px] leading-4 whitespace-nowrap">
              {count > 0 ? `${label} · ${count}` : label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
