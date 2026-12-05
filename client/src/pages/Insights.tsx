import { useState, type KeyboardEvent } from "react";
import { PAGE_TITLE } from "../components/ui/classes";
import ThisWeek from "../components/insights/ThisWeek";
import WeeklyReport from "../components/insights/WeeklyReport";
import EstimateList from "../components/insights/EstimateList";
import EstimationTrend from "../components/insights/EstimationTrend";
import SessionHistory from "../components/insights/SessionHistory";

const TABS = ["Analytics", "History", "Reports"] as const;
type Tab = (typeof TABS)[number];
const REPORTS = ["Weekly summary", "Estimation trend"] as const;

/** Insights page at /insights: Analytics, History and Reports tabs. */
export default function Insights() {
  const [tab, setTab] = useState<Tab>("Analytics");
  const [report, setReport] = useState<(typeof REPORTS)[number]>("Weekly summary");
  // bumped after a delete so the totals in the other tabs reload and match the history
  const [refreshKey, setRefreshKey] = useState(0);

  // tablist keyboard pattern: arrows move between tabs, Home/End jump to the ends
  function handleKeyDown(e: KeyboardEvent) {
    const i = TABS.indexOf(tab);
    let next: number;
    if (e.key === "ArrowRight") next = (i + 1) % TABS.length;
    else if (e.key === "ArrowLeft") next = (i - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = TABS.length - 1;
    else return;
    e.preventDefault();
    setTab(TABS[next]);
    document.getElementById(`tab-${TABS[next]}`)?.focus();
  }

  return (
    <main className="mx-auto max-w-xl px-4 pt-6 pb-28 sm:px-6 desk:max-w-[80rem] desk:px-10 desk:pt-10 desk:pb-16 desk:w-full">
      <title>Insights · StreakLy</title>
      <h1 className={PAGE_TITLE}>Insights</h1>

      <div
        role="tablist"
        aria-label="Insights views"
        onKeyDown={handleKeyDown}
        className="mt-4 grid grid-cols-3 gap-1 rounded-2xl bg-line p-1 desk:w-[28rem]"
      >
        {TABS.map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            id={`tab-${name}`}
            aria-selected={tab === name}
            aria-controls={`panel-${name}`}
            // only the selected tab is in the Tab order; arrows reach the others
            tabIndex={tab === name ? 0 : -1}
            onClick={() => setTab(name)}
            className={`min-h-11 min-w-0 cursor-pointer rounded-xl px-1 text-[15px] leading-tight font-bold transition ${
              tab === name
                ? "bg-sheet text-ink shadow-sm"
                : "text-ink-2 hover:text-ink"
            }`}
          >
            {name}
          </button>
        ))}
      </div>

      {/* all panels stay mounted so History keeps its filters when you switch tabs; tabIndex 0 lets Tab reach a panel that starts with text (APG) */}
      <div
        role="tabpanel"
        tabIndex={0}
        id="panel-Analytics"
        aria-labelledby="tab-Analytics"
        hidden={tab !== "Analytics"}
        // the hidden attribute's display:none is !important in preflight, so desk:grid never shows an inactive panel
        // desk: Estimated vs actual is the core idea, so it gets the wider right side
        className="mt-6 desk:grid desk:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] desk:gap-6 desk:items-start"
      >
        <ThisWeek refreshKey={refreshKey} />
        <EstimateList refreshKey={refreshKey} />
      </div>
      <div
        role="tabpanel"
        tabIndex={0}
        id="panel-History"
        aria-labelledby="tab-History"
        hidden={tab !== "History"}
        className="mt-6 desk:max-w-[56rem]"
      >
        <SessionHistory onDelete={() => setRefreshKey((k) => k + 1)} />
      </div>
      <div
        role="tabpanel"
        tabIndex={0}
        id="panel-Reports"
        aria-labelledby="tab-Reports"
        hidden={tab !== "Reports"}
        className="mt-6"
      >
        {/* two equal halves so the pair never wraps onto a second row at 320px */}
        {/* desk shows both reports side by side, so the switch has nothing to do there */}
        <div role="group" aria-label="Report" className="grid grid-cols-2 gap-2 desk:hidden">
          {REPORTS.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={report === name}
              onClick={() => setReport(name)}
              className="min-h-11 min-w-0 cursor-pointer rounded-2xl border border-line-2 bg-sheet px-2 text-sm leading-tight font-bold text-ink-2 transition not-aria-pressed:hover:border-ink-2 not-aria-pressed:hover:text-ink aria-pressed:border-ember-ink aria-pressed:bg-ember-wash aria-pressed:text-ember-ink"
            >
              {name}
            </button>
          ))}
        </div>
        {/* both stay mounted so the chosen week and subject survive switching */}
        {/* the hidden class, not the attribute: the attribute's !important display:none would beat desk:block */}
        <div className="contents desk:grid desk:grid-cols-2 desk:gap-6 desk:items-start">
          <div className={`mt-6 desk:mt-0 ${report !== "Weekly summary" ? "hidden desk:block" : ""}`}>
            <WeeklyReport refreshKey={refreshKey} />
          </div>
          <div className={`mt-6 desk:mt-0 ${report !== "Estimation trend" ? "hidden desk:block" : ""}`}>
            <EstimationTrend refreshKey={refreshKey} />
          </div>
        </div>
      </div>
    </main>
  );
}
