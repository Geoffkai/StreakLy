import type { ReactNode } from "react";

type Props = {
  id: string;
  icon: ReactNode;
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  night?: boolean;
};

// a whole row is the tap target; the switch itself is a styled checkbox with role="switch"
// the name is the label only; the hint is read as its description
export default function ToggleRow({ id, icon, label, hint, checked, onChange, night }: Props) {
  return (
    <label
      htmlFor={id}
      className={`flex min-h-15 cursor-pointer items-center gap-3 px-4 py-3 ${night ? "text-moon" : "text-ink"}`}
    >
      <span aria-hidden className={`shrink-0 text-[21px] ${night ? "text-dusk" : "text-ink-2"}`}>
        {icon}
      </span>
      {/* min-w-0: a long label wraps beside the switch instead of pushing it off screen */}
      <span className="min-w-0 flex-1 text-[15px] font-semibold break-words">
        <span id={`${id}-label`}>{label}</span>
        <small
          id={`${id}-hint`}
          className={`block text-[12.5px] font-medium ${night ? "text-dusk" : "text-ink-3"}`}
        >
          {hint}
        </small>
      </span>
      <input
        id={id}
        type="checkbox"
        role="switch"
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-hint`}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className={`relative h-8 w-13 shrink-0 cursor-pointer appearance-none rounded-[10px] border-[1.5px] transition before:absolute before:top-[4.5px] before:left-[5px] before:size-5 before:rounded-[5px] before:transition before:content-[''] checked:before:translate-x-[19px] focus-visible:outline-2 focus-visible:outline-offset-2 ${
          night
            ? "border-dusk bg-night before:bg-dusk checked:border-moon checked:bg-moon checked:before:bg-night focus-visible:outline-ember-night"
            : "border-ink-3 bg-sheet before:bg-ink-3 checked:border-ink checked:bg-ink checked:before:bg-sheet focus-visible:outline-ember-deep"
        }`}
      />
    </label>
  );
}
