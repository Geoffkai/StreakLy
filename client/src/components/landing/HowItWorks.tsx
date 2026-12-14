/** Landing "How it works" steps. Anchor target for the header link #how. */
export default function HowItWorks() {
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  return (
    <section id="how" aria-labelledby="how-h" className="scroll-mt-20">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-8 lg:px-18 lg:py-28">
        <h2
          id="how-h"
          className="max-w-[14ch] font-display text-[clamp(2.25rem,5vw,3.5rem)] leading-[1.02] font-extrabold tracking-[-0.035em] text-balance"
        >
          Three steps, once a day.
        </h2>

        <div className="mt-10 grid gap-12 lg:mt-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-16">
          <ol className="flex flex-col gap-9">
            <li className="grid grid-cols-[44px_minmax(0,1fr)] gap-4 sm:gap-5">
              <span
                aria-hidden="true"
                className="mt-0.5 size-11 rounded-[24%] border-2 border-dashed border-line-2"
              />
              <div>
                <h3 className="font-display text-2xl font-bold tracking-[-0.015em]">
                  Plan your topics
                </h3>
                <p className="mt-1.5 max-w-[42ch] text-ink-2">
                  Add your subjects and give each topic an estimate.
                </p>
              </div>
            </li>
            <li className="grid grid-cols-[44px_minmax(0,1fr)] gap-4 sm:gap-5">
              <span
                aria-hidden="true"
                className="relative mt-0.5 size-11 overflow-hidden rounded-[24%] border-2 border-ember"
              >
                <span className="absolute inset-x-0 bottom-0 h-1/2 bg-ember" />
              </span>
              <div>
                <h3 className="font-display text-2xl font-bold tracking-[-0.015em]">
                  Time the session
                </h3>
                <p className="mt-1.5 max-w-[42ch] text-ink-2">
                  Run the focus timer or a Pomodoro. Forgot to start it? Log the
                  session after.
                </p>
              </div>
            </li>
            <li className="grid grid-cols-[44px_minmax(0,1fr)] gap-4 sm:gap-5">
              <span
                aria-hidden="true"
                className="mt-0.5 size-11 rounded-[24%] bg-ember"
              />
              <div>
                <h3 className="font-display text-2xl font-bold tracking-[-0.015em]">
                  Today's square fills
                </h3>
                <p className="mt-1.5 max-w-[42ch] text-ink-2">
                  Any session counts. A 20-minute day keeps your streak the same
                  as a 4-hour one.
                </p>
              </div>
            </li>
          </ol>

          <figure>
            <div className="aspect-video overflow-hidden rounded-[20px] ring-1 ring-ink/10">
              {/* Muted autoplay is allowed by browsers; reduced-motion users get the poster and press play. */}
              <video
                src="/how-it-works.mp4"
                poster="/how-it-works.jpg"
                aria-label="How StreakLy works: plan your topics, time the session, today's square fills, and a seven-day streak grows into a full year"
                className="size-full object-cover"
                autoPlay={!reducedMotion}
                muted
                playsInline
                controls
                preload="metadata"
              />
            </div>
            <figcaption className="mt-3 text-sm font-semibold text-ink-3">
              One empty square, then a full year. 44 seconds, with sound.
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
