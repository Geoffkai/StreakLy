// friend tints, each with ink text >= 5.9:1; ember is kept for "you" (Profile) and your own reaction
const TINTS = [
  "bg-indigo-wash text-[#2F3D9E]",
  "bg-sage-wash text-[#24654A]",
  "bg-[#dff0f0] text-[#0b5f5f]",
  "bg-[#f0e8f7] text-[#5f2d8c]",
  "bg-line text-ink-2",
];

// same user id → same tint on every screen, like subjectDot does for subjects
function avatarTint(userId: string) {
  let sum = 0;
  for (const char of userId) sum += char.charCodeAt(0);
  return TINTS[sum % TINTS.length];
}

type Props = { name: string; userId: string };

export default function Avatar({ name, userId }: Props) {
  const initials = name
    .split(" ")
    .filter((word) => word !== "")
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");

  return (
    <span
      aria-hidden
      className={`grid size-10.5 shrink-0 place-items-center rounded-xl text-sm font-extrabold ${avatarTint(userId)}`}
    >
      {initials}
    </span>
  );
}
