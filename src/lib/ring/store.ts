import { create } from "zustand";
import { AGENTS, AGENT_BY_ID, type AgentId, type ParticleKind } from "./agents";

export type ViewMode = "orbit" | "edge";

export type HandoffSpec = {
  id: string;
  from: AgentId;
  to: AgentId;
  kind: ParticleKind;
  label: string;
};

export type Approval = {
  id: string;
  title: string;
  agent: AgentId;
};

export type LogItem = {
  id: string;
  at: number;
  text: string;
  color: string;
};

export type Memory = {
  leads: number;
  briefs: number;
  drafts: number;
  assets: number;
  alerts: number;
};

type RingState = {
  live: boolean;
  view: ViewMode;
  selected: AgentId | null;
  workload: Record<AgentId, number>;
  memory: Memory;
  memoryHistory: Memory[];
  approvals: Approval[];
  log: LogItem[];
  queue: HandoffSpec[];
  tick: number;
  setLive: (live: boolean) => void;
  setView: (view: ViewMode) => void;
  select: (id: AgentId | null) => void;
  dispatchJob: (jobId: string) => void;
  enqueue: (spec: Omit<HandoffSpec, "id">) => void;
  shiftQueue: () => HandoffSpec | undefined;
  completeHandoff: (spec: HandoffSpec) => void;
  approve: (id: string) => void;
  refuse: (id: string) => void;
  pulse: () => void;
};

const emptyWork = (): Record<AgentId, number> => ({
  klaus: 0.18,
  mara: 0.22,
  cole: 0.14,
  rina: 0.11,
  vince: 0.16,
});

let seq = 1;
const uid = () => `h-${seq++}`;

const RECIPES: Array<{ from: AgentId; to: AgentId; kind: ParticleKind; label: string; weight: number }> = [
  { from: "klaus", to: "mara", kind: "task", label: "inventory root", weight: 3 },
  { from: "klaus", to: "cole", kind: "task", label: "name the clones", weight: 2 },
  { from: "klaus", to: "rina", kind: "task", label: "check plates", weight: 1 },
  { from: "klaus", to: "vince", kind: "task", label: "raise holds", weight: 2 },
  { from: "mara", to: "klaus", kind: "artifact", label: "drive map", weight: 3 },
  { from: "mara", to: "cole", kind: "context", label: "duplicate cluster", weight: 3 },
  { from: "cole", to: "rina", kind: "context", label: "plate captions", weight: 2 },
  { from: "cole", to: "klaus", kind: "artifact", label: "propose titles", weight: 2 },
  { from: "rina", to: "vince", kind: "artifact", label: "intro-outro intact", weight: 2 },
  { from: "rina", to: "klaus", kind: "artifact", label: "plate list", weight: 1 },
  { from: "vince", to: "klaus", kind: "artifact", label: "holds board", weight: 3 },
];

function pickRecipe(): (typeof RECIPES)[number] {
  const total = RECIPES.reduce((s, r) => s + r.weight, 0);
  let n = Math.random() * total;
  for (const r of RECIPES) {
    n -= r.weight;
    if (n <= 0) return r;
  }
  return RECIPES[0];
}

function bump(value: number, delta: number) {
  return Math.max(0.04, Math.min(0.97, value + delta));
}

function pushLog(log: LogItem[], text: string, color: string): LogItem[] {
  const item: LogItem = { id: uid(), at: Date.now(), text, color };
  return [item, ...log].slice(0, 8);
}

export const useRing = create<RingState>((set, get) => ({
  live: true,
  view: "orbit",
  selected: null,
  workload: emptyWork(),
  memory: { leads: 9, briefs: 4, drafts: 3, assets: 4, alerts: 1 },
  memoryHistory: Array.from({ length: 18 }, (_, i) => ({
    leads: 9,
    briefs: Math.min(4, 1 + Math.floor(i / 5)),
    drafts: Math.min(3, Math.floor(i / 6)),
    assets: Math.min(4, 1 + Math.floor(i / 4)),
    alerts: i > 12 ? 1 : 0,
  })),
  approvals: [
    {
      id: "hold-exports",
      title: "Dated export trees → 08 archival",
      agent: "vince",
    },
    {
      id: "hold-dupes",
      title: "Duplicate folder pair. Human picks survivor.",
      agent: "cole",
    },
    {
      id: "hold-sweep",
      title: "One living sweep file. Stop hourly clones.",
      agent: "vince",
    },
  ],
  log: [
    {
      id: "boot",
      at: Date.now(),
      text: "Drive map online. Numbered shelves frozen. Holds at the gate.",
      color: "#d4b07a",
    },
  ],
  queue: [],
  tick: 0,

  setLive: (live) => set({ live }),
  setView: (view) => set({ view }),
  select: (id) => set({ selected: id }),

  enqueue: (spec) =>
    set((s) => ({
      queue: [...s.queue, { ...spec, id: uid() }],
    })),

  shiftQueue: () => {
    const [next, ...rest] = get().queue;
    if (!next) return undefined;
    set({ queue: rest });
    return next;
  },

  dispatchJob: (jobId) => {
    const routes: Record<string, Omit<HandoffSpec, "id">[]> = {
      scan: [
        { from: "klaus", to: "mara", kind: "task", label: "inventory root" },
        { from: "mara", to: "klaus", kind: "artifact", label: "drive map" },
      ],
      outreach: [
        { from: "klaus", to: "cole", kind: "task", label: "name the clones" },
        { from: "mara", to: "cole", kind: "context", label: "duplicate cluster" },
      ],
      banners: [
        { from: "klaus", to: "rina", kind: "task", label: "check plates" },
        { from: "cole", to: "rina", kind: "context", label: "plate captions" },
      ],
      ops: [
        { from: "klaus", to: "vince", kind: "task", label: "raise holds" },
        { from: "vince", to: "klaus", kind: "artifact", label: "holds board" },
      ],
    };
    const pack = routes[jobId] ?? routes.scan;
    set((s) => ({
      queue: [...s.queue, ...pack.map((p) => ({ ...p, id: uid() }))],
      log: pushLog(s.log, `Objective in. Klaus is splitting the work.`, AGENT_BY_ID.klaus.color),
      workload: { ...s.workload, klaus: bump(s.workload.klaus, 0.12) },
    }));
  },

  completeHandoff: (spec) => {
    set((s) => {
      const workload = { ...s.workload };
      workload[spec.from] = bump(workload[spec.from], -0.06);
      workload[spec.to] = bump(workload[spec.to], 0.1);
      const memory = { ...s.memory };
      if (spec.label.includes("inventory") || spec.label.includes("map") || spec.label.includes("cluster")) {
        memory.briefs += 1;
      }
      if (spec.label.includes("holds") || spec.label.includes("propose") || spec.label.includes("clone")) {
        memory.drafts += 1;
      }
      if (spec.label.includes("plate") || spec.label.includes("intro-outro")) {
        memory.assets += 1;
      }
      const approvals = [...s.approvals];
      const irreversible =
        spec.label.includes("holds") ||
        spec.label.includes("clone") ||
        (spec.to === "klaus" && spec.from === "vince" && Math.random() < 0.3);
      if (irreversible && approvals.length < 5) {
        approvals.unshift({
          id: uid(),
          title: spec.label.includes("clone")
            ? "Keep one living sweep file"
            : "File hold. Drive stays put.",
          agent: "vince",
        });
        memory.alerts += 1;
      }
      const history = [...s.memoryHistory, { ...memory }].slice(-24);
      return {
        workload,
        memory,
        memoryHistory: history,
        approvals,
        log: pushLog(
          s.log,
          `${AGENT_BY_ID[spec.from].name} → ${AGENT_BY_ID[spec.to].name} · ${spec.label}`,
          AGENT_BY_ID[spec.from].color,
        ),
        tick: s.tick + 1,
      };
    });
  },

  approve: (id) =>
    set((s) => {
      const item = s.approvals.find((a) => a.id === id);
      if (!item) return s;
      return {
        approvals: s.approvals.filter((a) => a.id !== id),
        log: pushLog(s.log, `Human gate passed · ${item.title}`, "#d4b07a"),
        queue: [
          ...s.queue,
          {
            id: uid(),
            from: item.agent,
            to: "vince",
            kind: "artifact",
            label: "released",
          },
        ],
      };
    }),

  refuse: (id) =>
    set((s) => {
      const item = s.approvals.find((a) => a.id === id);
      if (!item) return s;
      return {
        approvals: s.approvals.filter((a) => a.id !== id),
        log: pushLog(s.log, `Held at the gate · ${item.title}`, AGENT_BY_ID.vince.color),
      };
    }),

  pulse: () => {
    if (!get().live) return;
    if (get().queue.length > 6) return;
    const recipe = pickRecipe();
    get().enqueue(recipe);
    set((s) => {
      const workload = { ...s.workload };
      for (const agent of AGENTS) {
        workload[agent.id] = bump(workload[agent.id], (Math.random() - 0.45) * 0.04);
      }
      return { workload, tick: s.tick + 1 };
    });
  },
}));
