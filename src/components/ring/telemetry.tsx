import type { ReactNode } from "react";
import { AGENTS, AGENT_BY_ID } from "@/lib/ring/agents";
import { useRing } from "@/lib/ring/store";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function Workload() {
  const workload = useRing((s) => s.workload);
  return (
    <Panel title="Workload">
      <div className="flex flex-col gap-2">
        {AGENTS.map((agent) => (
          <div key={agent.id} className="flex items-center gap-2">
            <span className="w-14 shrink-0 text-[10px] tracking-[0.14em] text-muted uppercase">
              {agent.name}
            </span>
            <div className="h-[3px] flex-1 bg-elevated">
              <div
                className="h-full transition-[width] duration-[var(--motion-fast)] ease-[var(--ease-smooth-out)]"
                style={{
                  width: `${Math.round(workload[agent.id] * 100)}%`,
                  background: agent.color,
                }}
              />
            </div>
            <span className="w-8 text-right font-mono text-[10px] text-faint tabular-nums">
              {Math.round(workload[agent.id] * 100)}
            </span>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function Coordination() {
  const tick = useRing((s) => s.tick);
  const log = useRing((s) => s.log[0]);
  const n = AGENTS.length;
  const w = 220;
  const h = 108;
  const cx = w / 2;
  const cy = h / 2 + 4;
  const rad = 34;
  const pts = AGENTS.map((agent, i) => {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
    return { x: cx + Math.cos(a) * rad, y: cy + Math.sin(a) * rad, agent };
  });
  return (
    <Panel title="Coordination">
      <svg viewBox={`0 0 ${w} ${h}`} className="h-[108px] w-full">
        {pts.map((p, i) =>
          pts.map((q, j) =>
            i < j ? (
              <line
                key={`${i}-${j}`}
                x1={p.x}
                y1={p.y}
                x2={q.x}
                y2={q.y}
                stroke="rgba(243,239,230,0.12)"
                strokeWidth="1"
              />
            ) : null,
          ),
        )}
        {pts.map((p, i) => {
          const q = pts[(i + 2 + (tick % 3)) % n];
          return (
            <line
              key={`live-${p.agent.id}`}
              x1={p.x}
              y1={p.y}
              x2={q.x}
              y2={q.y}
              stroke={p.agent.color}
              strokeWidth="1.4"
              opacity="0.85"
            />
          );
        })}
        {pts.map((p) => (
          <circle key={p.agent.id} cx={p.x} cy={p.y} r="4.5" fill={p.agent.color} />
        ))}
      </svg>
      <p className="mt-1 truncate text-[11px] text-muted">{log?.text}</p>
    </Panel>
  );
}

function Memory() {
  const history = useRing((s) => s.memoryHistory);
  const memory = useRing((s) => s.memory);
  const w = 220;
  const h = 78;
  const keys = ["leads", "briefs", "drafts", "assets"] as const;
  const colors = ["#3ec8ff", "#e59a3a", "#ff4f9a", "#3ee87a"];
  const max = Math.max(8, ...history.map((m) => m.leads + m.briefs + m.drafts + m.assets));
  const colW = w / Math.max(1, history.length - 1);
  function area(key: (typeof keys)[number], below: (typeof keys)[number][]) {
    const pts = history.map((m, i) => {
      const y0 = below.reduce((s, k) => s + m[k], 0);
      const y1 = y0 + m[key];
      return { x: i * colW, y0: h - (y0 / max) * h, y1: h - (y1 / max) * h };
    });
    const top = pts.map((p) => `${p.x},${p.y1}`).join(" ");
    const bot = [...pts].reverse().map((p) => `${p.x},${p.y0}`).join(" ");
    return `M${pts[0]?.x ?? 0},${h} ${top} ${bot} Z`;
  }
  return (
    <Panel title="Memory">
      <svg viewBox={`0 0 ${w} ${h}`} className="h-[78px] w-full">
        {keys.map((key, i) => (
          <path key={key} d={area(key, keys.slice(0, i))} fill={colors[i]} opacity={0.85} />
        ))}
      </svg>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] tracking-[0.12em] text-muted uppercase">
        <span>shelves {memory.leads}</span>
        <span>layers {memory.briefs}</span>
        <span>holds {memory.drafts}</span>
        <span>plates {memory.assets}</span>
      </div>
    </Panel>
  );
}

function Approval() {
  const approvals = useRing((s) => s.approvals);
  const approve = useRing((s) => s.approve);
  const refuse = useRing((s) => s.refuse);
  const pending = approvals.length;
  return (
    <Panel title="Approval">
      <div className="mb-3 flex h-1.5 overflow-hidden bg-elevated">
        <div className="h-full bg-accent/80" style={{ width: "72%" }} />
        <div className="h-full bg-fg/80" style={{ width: "28%" }} />
      </div>
      <div className="mb-3 flex justify-between text-[10px] tracking-[0.16em] text-muted uppercase">
        <span>Autonomous</span>
        <span>Human gate</span>
      </div>
      {pending === 0 ? (
        <p className="text-sm text-muted">No irreversible action waiting.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {approvals.slice(0, 2).map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm text-fg">{item.title}</p>
                <p className="text-[10px] tracking-[0.14em] text-muted uppercase">
                  {AGENT_BY_ID[item.agent].name}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button size="sm" variant="outline" onClick={() => refuse(item.id)}>
                  Hold
                </Button>
                <Button size="sm" onClick={() => approve(item.id)}>
                  Approve
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-surface p-4">
      <h2 className="mb-3 text-[11px] font-medium tracking-[0.22em] text-muted uppercase">{title}</h2>
      {children}
    </section>
  );
}

export function Telemetry() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Workload />
      <Coordination />
      <Memory />
      <Approval />
    </div>
  );
}

export function AgentCard() {
  const selected = useRing((s) => s.selected);
  const select = useRing((s) => s.select);
  if (!selected) return null;
  const agent = AGENT_BY_ID[selected];
  return (
    <aside
      className={cn(
        "absolute top-4 right-4 z-10 w-[min(100%-2rem,20rem)] rounded-xl border border-border bg-surface/95 p-4",
      )}
    >
      <p className="text-[10px] tracking-[0.22em] uppercase" style={{ color: agent.color }}>
        {agent.role}
      </p>
      <h3 className="font-display mt-1 text-3xl leading-none text-fg">{agent.name}</h3>
      <p className="mt-3 text-sm leading-relaxed text-muted">{agent.scope}</p>
      <p className="mt-3 border-t border-border pt-3 text-xs leading-relaxed text-faint">
        {agent.boundary}
      </p>
      <Button size="sm" variant="ghost" className="mt-3" onClick={() => select(null)}>
        Close
      </Button>
    </aside>
  );
}
