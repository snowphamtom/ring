export type AgentId = "klaus" | "mara" | "cole" | "rina" | "vince";
export type ParticleKind = "task" | "context" | "artifact";

export type Agent = {
  id: AgentId;
  name: string;
  role: string;
  color: string;
  angle: number;
  scope: string;
  boundary: string;
};

export const AGENTS: Agent[] = [
  {
    id: "klaus",
    name: "Klaus",
    role: "Chief of Staff",
    color: "#e59a3a",
    angle: -Math.PI / 2,
    scope: "Splits Drive work. Reads shared state. Writes the digest. Does not own the center and does not move files.",
    boundary: "May plan and delegate. May not trash, share, or move 00–08 shelves.",
  },
  {
    id: "mara",
    name: "Mara",
    role: "Lead Scout",
    color: "#3ec8ff",
    angle: -Math.PI / 2 + (Math.PI * 2) / 5,
    scope: "Inventories Google Drive. Writes drive_map.md. Scores each object as new, duplicate, or already filed.",
    boundary: "Full authority to scan and save maps. Never moves, renames, or trashes Drive files.",
  },
  {
    id: "cole",
    name: "Cole",
    role: "Copywriter",
    color: "#ff4f9a",
    angle: -Math.PI / 2 + ((Math.PI * 2) / 5) * 2,
    scope: "Turns Mara’s map into proposed titles and 00–08 shelf assignments.",
    boundary: "May draft PROPOSE lines in index.md. Never renames a Drive file.",
  },
  {
    id: "rina",
    name: "Rina",
    role: "Visual Designer",
    color: "#3ee87a",
    angle: -Math.PI / 2 + ((Math.PI * 2) / 5) * 3,
    scope: "Owns intro-outro plates and image orphans. Leaves the drop folder intact.",
    boundary: "May list plates. Never flattens intro-outro. Never publishes.",
  },
  {
    id: "vince",
    name: "Vince",
    role: "Ops Tracker",
    color: "#e6e1d6",
    angle: -Math.PI / 2 + ((Math.PI * 2) / 5) * 4,
    scope: "Holds board. Executes only a hold id the human names.",
    boundary: "May raise gates. Never trash, share, or move until approve [id].",
  },
];

export const AGENT_BY_ID: Record<AgentId, Agent> = Object.fromEntries(
  AGENTS.map((agent) => [agent.id, agent]),
) as Record<AgentId, Agent>;

export const TORUS_RADIUS = 1.72;
export const TORUS_TUBE = 0.2;

export type JobPreset = {
  id: string;
  label: string;
  detail: string;
};

export const JOBS: JobPreset[] = [
  { id: "scan", label: "Inventory root", detail: "Mara maps Drive into shared state." },
  { id: "outreach", label: "Name the clones", detail: "Cole marks PROPOSE. Titles stay on Drive." },
  { id: "banners", label: "Plates", detail: "Rina checks intro-outro. The drop stays." },
  { id: "ops", label: "Raise holds", detail: "Vince files motions. Human names the id." },
];
