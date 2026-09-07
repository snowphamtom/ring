import { AGENTS, JOBS } from "@/lib/ring/agents";
import { useRing } from "@/lib/ring/store";
import { SystemCanvas } from "@/components/ring/system-canvas";
import { AgentCard, Telemetry } from "@/components/ring/telemetry";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function RingApp() {
  const live = useRing((s) => s.live);
  const view = useRing((s) => s.view);
  const setLive = useRing((s) => s.setLive);
  const setView = useRing((s) => s.setView);
  const dispatchJob = useRing((s) => s.dispatchJob);

  return (
    <main className="flex min-h-dvh flex-col bg-bg text-fg">
      <header className="flex shrink-0 flex-col gap-4 px-4 pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-3 pl-[max(1rem,env(safe-area-inset-left))] sm:flex-row sm:items-end sm:justify-between sm:px-6">
        <div>
          <p className="text-[11px] font-medium tracking-[0.28em] text-accent uppercase">Ring</p>
          <h1 className="font-display mt-1 text-[clamp(2.6rem,8vw,4.5rem)] leading-[0.82] text-fg">
            SYSTEM MAP
          </h1>
          <p className="mt-2 max-w-xl text-sm text-muted">
            Five agents. One persistent workspace. Work that keeps moving.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={view === "edge" ? "default" : "outline"}
            onClick={() => setView(view === "edge" ? "orbit" : "edge")}
          >
            {view === "edge" ? "Open ring" : "Edge-on"}
          </Button>
          <Button size="sm" variant={live ? "default" : "outline"} onClick={() => setLive(!live)}>
            {live ? "Live" : "Paused"}
          </Button>
        </div>
      </header>

      <section className="relative h-[min(56dvh,640px)] min-h-[360px]">
        <div className="absolute inset-0">
          <SystemCanvas />
        </div>
        <AgentCard />
        <p className="pointer-events-none absolute bottom-3 left-4 text-[10px] tracking-[0.18em] text-faint uppercase sm:left-6">
          Shared state · 00–08 shelves frozen · no agent owns the center
        </p>
        <div className="absolute bottom-8 left-1/2 z-10 flex -translate-x-1/2 flex-wrap justify-center gap-2 px-3">
          {AGENTS.map((agent) => (
            <button
              key={agent.id}
              type="button"
              onClick={() => useRing.getState().select(agent.id)}
              className="rounded-full border border-border bg-surface/90 px-3 py-1.5 text-[10px] tracking-[0.16em] text-fg uppercase"
              style={{ boxShadow: `inset 0 0 0 1px ${agent.color}55` }}
            >
              {agent.name}
            </button>
          ))}
        </div>
      </section>

      <section className="shrink-0 px-4 py-3 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] sm:px-6">
        <p className="mb-2 text-[10px] tracking-[0.2em] text-muted uppercase">Give the fleet a Drive job</p>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {JOBS.map((job) => (
            <Button
              key={job.id}
              size="sm"
              variant="outline"
              className="shrink-0"
              onClick={() => dispatchJob(job.id)}
            >
              {job.label}
            </Button>
          ))}
        </div>
      </section>

      <section className="shrink-0 px-4 pb-4 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] sm:px-6">
        <Telemetry />
      </section>

      <footer className="shrink-0 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-center text-[10px] tracking-[0.2em] text-faint uppercase sm:px-6">
        Fail closed · numbered shelves stay · work survives the session
      </footer>
    </main>
  );
}

export function RingShell({ className }: { className?: string }) {
  return (
    <div className={cn("min-h-dvh bg-bg", className)}>
      <RingApp />
    </div>
  );
}
