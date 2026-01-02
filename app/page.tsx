import Image from "next/image";
import Link from "next/link";

const highlights = [
  {
    title: "Crystal-clear capture",
    description: "Guided checklists ensure every label is sharp, aligned, and ready for automation.",
    icon: "📸"
  },
  {
    title: "Structured by AI",
    description: "Multimodal parsing normalizes units, pack sizes, and variants with confidence scoring.",
    icon: "✨"
  },
  {
    title: "Diff for action",
    description: "Spot lows, outs, and new additions instantly—restock plans land in the right hands fast.",
    icon: "⚡"
  }
];

const flow = [
  {
    title: "Capture shelves",
    detail:
      "Snap 3–10 bright, front-facing photos per section. Kalo stitches and de-duplicates items automatically."
  },
  {
    title: "Confirm inventory",
    detail:
      "Review AI’s structured snapshot, tweak pack sizes or quantities, and save ready-to-run baselines."
  },
  {
    title: "Generate the diff",
    detail:
      "Compare any two runs to surface what is stocked, low, missing, or brand new with confident deltas."
  }
];

export default function HomePage() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-white via-slate-50/60 to-white">
      <div className="absolute inset-x-0 top-[-35%] h-[520px] -z-10 bg-[radial-gradient(ellipse_at_top,_rgba(56,189,248,0.45),transparent_65%)]" />
      <div className="container relative flex flex-col gap-20 py-16 md:gap-28 md:py-24 lg:py-28">
        <div className="grid items-center gap-14 lg:grid-cols-[minmax(0,1.15fr),minmax(0,0.85fr)]">
          <div className="mx-auto w-full max-w-3xl text-center lg:mx-0 lg:text-left">
            <span className="inline-flex items-center gap-2 rounded-full border border-sky-200/60 bg-white/70 px-4 py-1.5 text-sm font-medium text-sky-700 shadow-sm backdrop-blur">
              <Image
                src="/kalo-logo.png"
                alt="Kalo glyph"
                width={20}
                height={20}
                className="h-5 w-5 rounded-lg object-contain"
              />
              Kalo for modern pantry ops
            </span>
            <h1 className="mt-6 text-4xl font-semibold leading-tight text-slate-900 md:text-5xl lg:text-[3.2rem]">
              Turn shelf photos into confident restock decisions, without the notepad list.
            </h1>
            <p className="mt-6 text-lg text-slate-600 md:text-xl">
              Kalo captures every label, normalizes inventory, and highlights exactly what needs
              attention. Your teams stay in flow, your shelves stay ready.
            </p>
            <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start">
              <Link
                href="/capture"
                className="group relative inline-flex items-center justify-center overflow-hidden rounded-full bg-slate-900 px-8 py-3 text-base font-semibold text-white shadow-lg shadow-slate-900/25 transition duration-300 hover:-translate-y-0.5"
              >
                <span className="relative z-10">Start a new capture</span>
                <span className="pointer-events-none absolute inset-0 bg-gradient-to-r from-sky-500/70 via-emerald-400/60 to-sky-500/70 opacity-0 transition duration-500 group-hover:opacity-100" />
              </Link>
              <Link
                href="#how-it-works"
                className="inline-flex items-center justify-center rounded-full border border-slate-200 bg-white/90 px-8 py-3 text-base font-semibold text-slate-700 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-accent hover:text-accent"
              >
                See how Kalo works
              </Link>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-md">
            <div className="absolute -left-20 top-8 hidden h-52 w-52 rounded-full bg-sky-100/30 blur-[90px] md:block" aria-hidden="true" />
            <div className="absolute -right-16 bottom-8 hidden h-48 w-48 rounded-full bg-emerald-100/30 blur-[90px] md:block" aria-hidden="true" />
            <div className="relative overflow-hidden rounded-3xl border border-slate-200/70 bg-white/90 shadow-xl shadow-slate-900/10 backdrop-blur">
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-sky-400 via-emerald-400 to-accent" aria-hidden="true" />
              <header className="flex items-center justify-between border-b border-slate-200/60 px-6 py-4">
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-500">
                    MY PANTRY
                  </p>
                  <h2 className="mt-1 text-lg font-semibold text-slate-900">Latest diff snapshot</h2>
                </div>
                <span className="rounded-full bg-slate-900 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-white">
                  Session #312
                </span>
              </header>
              <div className="space-y-6 px-6 py-6">
                <div className="grid gap-4 rounded-2xl border border-slate-100 bg-slate-50/70 p-5 text-sm text-slate-600">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">Status</span>
                    <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
                      Healthy
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-3 text-center text-xs text-slate-500">
                    <div className="rounded-xl bg-white/90 p-3 shadow-sm">
                      <p className="text-slate-500">Present</p>
                      <p className="mt-1 text-lg font-semibold text-slate-900">108</p>
                    </div>
                    <div className="rounded-xl bg-white/90 p-3 shadow-sm">
                      <p className="text-slate-500">Low</p>
                      <p className="mt-1 text-lg font-semibold text-amber-600">9</p>
                    </div>
                    <div className="rounded-xl bg-white/90 p-3 shadow-sm">
                      <p className="text-slate-500">Missing</p>
                      <p className="mt-1 text-lg font-semibold text-rose-600">4</p>
                    </div>
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs uppercase tracking-wide text-slate-500">
                    <span>Focus watchlist</span>
                    <span className="rounded-full bg-slate-900/90 px-3 py-1 text-[11px] font-semibold text-white">
                      Auto curated
                    </span>
                  </div>
                  <ul className="space-y-3 text-sm text-slate-600">
                    <li className="flex items-start justify-between rounded-2xl border border-slate-100 bg-white/95 px-4 py-3 shadow-sm">
                      <div>
                        <p className="font-semibold text-slate-900">Sparkling water</p>
                        <p className="text-xs text-slate-500">4 cases on hand · reorder at 6</p>
                      </div>
                      <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">
                        Running low
                      </span>
                    </li>
                    <li className="flex items-start justify-between rounded-2xl border border-slate-100 bg-white/95 px-4 py-3 shadow-sm">
                      <div>
                        <p className="font-semibold text-slate-900">Cold brew concentrate</p>
                        <p className="text-xs text-slate-500">Missed in last capture</p>
                      </div>
                      <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700">
                        Missing
                      </span>
                    </li>
                    <li className="flex items-start justify-between rounded-2xl border border-slate-100 bg-white/95 px-4 py-3 shadow-sm">
                      <div>
                        <p className="font-semibold text-slate-900">Protein bars</p>
                        <p className="text-xs text-slate-500">3 boxes on hand · target 8</p>
                      </div>
                      <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">
                        Running low
                      </span>
                    </li>
                  </ul>
                </div>
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-4 text-sm text-slate-600">
                  Next diff ready <span className="font-semibold text-slate-900">in 18 minutes</span>.
                  Restock pushes are scheduled automatically.
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {highlights.map((item) => (
            <div
              key={item.title}
              className="flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-white/90 p-6 shadow-sm shadow-slate-900/5 transition duration-300 hover:-translate-y-1 hover:border-accent/40 hover:shadow-lg"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-2xl text-white">
                {item.icon}
              </div>
              <div className="mt-6 space-y-3">
                <h2 className="text-xl font-semibold text-slate-900">{item.title}</h2>
                <p className="text-sm text-slate-600">{item.description}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="grid gap-10 rounded-3xl border border-slate-200 bg-white/90 p-10 shadow-xl shadow-slate-200/60 md:grid-cols-[minmax(0,1.4fr),minmax(0,1fr)] lg:gap-14">
          <div>
            <h3 id="how-it-works" className="text-2xl font-semibold text-slate-900 md:text-3xl">
              One continuous inventory loop
            </h3>
            <p className="mt-4 text-base text-slate-600">
              Each pass through Kalo keeps the details crisp while the big picture stays obvious.
              Capture, verify, and act with a single source of truth across the team.
            </p>
            <ol className="mt-10 space-y-5">
              {flow.map((stage, index) => (
                <li
                  key={stage.title}
                  className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white/95 p-5 shadow-sm shadow-slate-900/5 transition duration-300 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-lg"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent/10 text-sm font-semibold text-accent">
                    {index + 1}
                  </span>
                  <div>
                    <h4 className="text-lg font-semibold text-slate-900">{stage.title}</h4>
                    <p className="mt-2 text-sm text-slate-600">{stage.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className="flex h-full flex-col justify-between gap-6 rounded-2xl border border-slate-100 bg-slate-50/90 p-8">
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-500">Ops-ready metrics</p>
              <h4 className="mt-3 text-xl font-semibold text-slate-900">Why teams switch to Kalo</h4>
            </div>
            <div className="space-y-4 text-sm text-slate-600">
              <div className="rounded-2xl border border-slate-100 bg-white/95 p-4">
                <p className="text-xs uppercase tracking-wide text-slate-500">Time to diff</p>
                <p className="mt-2 text-lg font-semibold text-slate-900">Under five minutes per run</p>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-white/95 p-4">
                <p className="text-xs uppercase tracking-wide text-slate-500">Restock pushes</p>
                <p className="mt-2 text-lg font-semibold text-slate-900">
                  Auto-routed with low + missing detail
                </p>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-white/95 p-4">
                <p className="text-xs uppercase tracking-wide text-slate-500">Confidence tracking</p>
                <p className="mt-2 text-lg font-semibold text-slate-900">AI certainty per item, per run</p>
              </div>
            </div>
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white/75 px-4 py-5 text-sm text-slate-600">
              “The capture prompts mean every run is consistent. We’ve removed the scramble from
              weekly food service prep.”
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white/90 p-10 text-center shadow-xl shadow-slate-200/60">
          <h3 className="text-2xl font-semibold text-slate-900 md:text-3xl">
            Ready to keep shelves sharp every run?
          </h3>
          <p className="mt-4 text-base text-slate-600 md:mx-auto md:max-w-2xl">
            Capture a fresh snapshot or revisit your latest diff—either way, Kalo has the next step
            queued.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/capture"
              className="group inline-flex items-center justify-center rounded-full bg-accent px-7 py-3 text-sm font-semibold text-accent-foreground shadow-lg shadow-accent/30 transition hover:-translate-y-0.5"
            >
              Start capture
              <span className="ml-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/80 text-xs font-semibold text-accent">
                →
              </span>
            </Link>
            <Link
              href="/review"
              className="inline-flex items-center justify-center rounded-full border border-slate-200 bg-white px-7 py-3 text-sm font-semibold text-slate-700 transition hover:-translate-y-0.5 hover:border-accent hover:text-accent"
            >
              Review latest diff
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
