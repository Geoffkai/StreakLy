import { INPUT } from "../ui/classes";

type Props = {
  idPrefix: string; // keeps ids unique when the add and edit forms are both on the page
  hours: string;
  minutes: string;
  onHoursChange: (value: string) => void;
  onMinutesChange: (value: string) => void;
};

export default function EstimateFields({
  idPrefix,
  hours,
  minutes,
  onHoursChange,
  onMinutesChange,
}: Props) {
  return (
    <fieldset aria-describedby={`${idPrefix}-hint`}>
      <legend className="text-sm font-bold">Estimated time</legend>
      <div className="mt-1.5 grid grid-cols-2 gap-2">
        <div>
          <label
            htmlFor={`${idPrefix}-hours`}
            className="text-xs font-semibold text-ink-2"
          >
            Hours
          </label>
          <input
            type="number"
            id={`${idPrefix}-hours`}
            inputMode="numeric"
            min={0}
            max={999}
            step={1}
            placeholder="0"
            value={hours}
            onChange={(e) => onHoursChange(e.target.value)}
            className={`mt-1 ${INPUT}`}
          />
        </div>
        <div>
          <label
            htmlFor={`${idPrefix}-minutes`}
            className="text-xs font-semibold text-ink-2"
          >
            Minutes
          </label>
          <input
            type="number"
            id={`${idPrefix}-minutes`}
            inputMode="numeric"
            min={0}
            max={59}
            step={1}
            placeholder="0"
            value={minutes}
            onChange={(e) => onMinutesChange(e.target.value)}
            className={`mt-1 ${INPUT}`}
          />
        </div>
      </div>
      <p id={`${idPrefix}-hint`} className="mt-1.5 text-[13px] text-ink-3">
        Whole numbers only (e.g., 1h 30m)
      </p>
    </fieldset>
  );
}
