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
  onReact: (post: Post, type: ReactionType) => void;
};

export default function ReactionBar({ post, onReact }: Props) {
  return (
    <div className="flex flex-wrap gap-2">
      {REACTIONS.map(({ type, label, Icon }) => {
        const count = post.reactions[type];
        const pressed = post.my_reaction === type;
        return (
          // no aria-label: the visible "Spark · 3" is the button's name
          <button
            key={type}
            type="button"
            aria-pressed={pressed}
            onClick={() => onReact(post, type)}
            className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 text-sm font-bold transition ${
              pressed
                ? "border-ember-ink bg-ember-wash text-ember-ink"
                : "border-line-2 text-ink hover:bg-paper"
            }`}
          >
            <Icon aria-hidden className="size-5" />
            {count > 0 ? `${label} · ${count}` : label}
          </button>
        );
      })}
    </div>
  );
}
