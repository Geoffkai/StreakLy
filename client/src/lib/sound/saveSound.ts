import { FOCUS_MS } from "../../components/today/shared";
import { LATE_MS } from "./chimeSchedule";

export type SaveSource = "focus" | "manual";

type SaveArgs = {
  source: SaveSource;
  startedAt: string;
  endedAt: string;
  localDate: string;
  today: string;
  studiedTodayBefore: boolean;
  now: number;
};

// an auto-saved full pomodoro block already rang its own chime, so it stays quiet unless it lights the day,
// and then waits for the chime to finish; anything else gets its own sound right away
export function saveSoundFor(a: SaveArgs): { sound: "logged" | "dayCounted" | null; delayMs: number } {
  const ended = Date.parse(a.endedAt);
  const auto = a.source === "focus" && ended - Date.parse(a.startedAt) === FOCUS_MS;
  const lights = a.localDate === a.today && !a.studiedTodayBefore;
  if (auto) return lights && a.now - ended <= LATE_MS ? { sound: "dayCounted", delayMs: 1500 } : { sound: null, delayMs: 0 };
  return { sound: lights ? "dayCounted" : "logged", delayMs: 0 };
}
