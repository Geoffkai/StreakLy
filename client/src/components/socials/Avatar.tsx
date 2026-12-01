// the three avatar tints from the Ember Evolved Socials screen
const TINTS = [
  "bg-indigo-wash text-[#2F3D9E]",
  "bg-[#E1EFE8] text-[#24654A]",
  "bg-line text-ink-2",
];

export default function Avatar({ name }: { name: string }) {
  const initials = name
    .split(" ")
    .filter((word) => word !== "")
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
  // same name, same tint every time
  const tint = TINTS[(name.charCodeAt(0) || 0) % TINTS.length];

  return (
    <span
      aria-hidden
      className={`grid size-10.5 shrink-0 place-items-center rounded-xl text-sm font-extrabold ${tint}`}
    >
      {initials}
    </span>
  );
}
