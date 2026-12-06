import ReactionButton, { type ReactionButtonProps } from "./ReactionButton";

/** Data for one feed post. */
export type Post = {
  /** Tailwind classes for the avatar's background and text color. */
  avatarTint: string;
  initials: string;
  name: string;
  /** Hours since the post, shown as "2h ago". */
  recentActiveInHours: number;
  streakDays: number;
  topic: string;
  subject: string;
  duration: string;
  /** Shows the sample proof photo (an SVG drawing) when true. */
  hasPhoto: boolean;
  reactions: ReactionButtonProps[];
};

/** One post in the landing page friends feed. */
export default function FeedPost({ post, clipped = false }: { post: Post; clipped?: boolean }) {
  return (
    // clipped: a cut-off peek at "more below", so it is inert (no focus, not read out)
    <li
      inert={clipped}
      className={`p-4 scroll-reveal ${clipped ? "h-28 overflow-hidden [mask-image:linear-gradient(to_bottom,black_25%,transparent)]" : ""}`}
    >
      <div className="mb-3 flex items-center gap-3">
        <span
          aria-hidden="true"
          className={`grid size-10.5 shrink-0 place-items-center rounded-xl text-sm font-extrabold ${post.avatarTint}`}
        >
          {post.initials}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <b className="min-w-0 text-[15px] wrap-break-word">{post.name}</b>
            {/* the app shows this on a friend's newest post only, and each sample post is a different friend's newest */}
            {post.streakDays > 0 && (
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ember-wash px-2 py-0.5 text-[12px] font-bold text-ember-ink">
                <i aria-hidden className="size-2 rounded-[25%] bg-ember" />
                {post.streakDays}-day streak
              </span>
            )}
          </div>
          <span className="text-[13px] font-[550] text-ink-3">
            {post.recentActiveInHours}h ago
          </span>
        </div>
      </div>
      <p className="mb-3 text-[15px] wrap-break-word text-ink-2">
        Studied <b className="text-ink">{post.topic}</b> in {post.subject} for{" "}
        <b className="whitespace-nowrap text-ink">{post.duration}</b>
      </p>

      {/* sample proof photo, drawn as an svg because the landing uses no photos */}
      {post.hasPhoto && (
        <div className="mb-3 overflow-hidden rounded-[14px] border border-line">
          <svg
            viewBox="0 0 320 132"
            width="100%"
            role="img"
            aria-label="Sample proof photo: a grid notebook page with eigenvalue working"
            className="block"
          >
            <defs>
              <pattern id="proof-grid" width="12" height="12" patternUnits="userSpaceOnUse">
                <path d="M12 0H0V12" fill="none" strokeWidth="1" className="stroke-line" />
              </pattern>
            </defs>
            <rect width="320" height="132" className="fill-sheet" />
            <rect width="320" height="132" fill="url(#proof-grid)" />
            <path
              d="M40 30 h-8 v52 h8 M96 30 h8 v52 h-8"
              fill="none"
              strokeWidth="2.2"
              strokeLinecap="round"
              className="stroke-ink"
            />
            <g fontSize="17" fontWeight="600" className="fill-ink font-ui">
              <text x="48" y="52">2</text>
              <text x="76" y="52">1</text>
              <text x="48" y="76">1</text>
              <text x="76" y="76">2</text>
            </g>
            <text x="124" y="64" fontSize="20" fontWeight="700" className="fill-ink font-display">
              λ = 1, 3
            </text>
            <path
              d="M120 74 q50 8 104 -2"
              fill="none"
              strokeWidth="2"
              strokeLinecap="round"
              className="stroke-indigo"
            />
            <text x="34" y="112" fontSize="13" fontWeight="600" className="fill-ink-2 font-ui">
              det(A - λI) = 0
            </text>
            <rect x="244" y="22" width="16" height="16" rx="4" className="fill-ember" />
            <rect x="264" y="22" width="16" height="16" rx="4" className="fill-ember" />
            <rect
              x="284"
              y="22"
              width="16"
              height="16"
              rx="4"
              fill="none"
              strokeDasharray="3 2"
              className="stroke-line-2"
            />
          </svg>
        </div>
      )}

      {/* reaction buttons */}
      {/* three equal columns on phones, so Heart never wraps alone */}
      <div className="flex flex-wrap gap-2">
        {post.reactions.map((r) => (
          <ReactionButton
            key={r.name}
            icon={r.icon}
            name={r.name}
            count={r.count}
            pressed={r.pressed}
          />
        ))}
      </div>
    </li>
  );
}
