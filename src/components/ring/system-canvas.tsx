import { useEffect, useRef } from "react";
import {
  AGENTS,
  AGENT_BY_ID,
  TORUS_RADIUS,
  TORUS_TUBE,
  type AgentId,
} from "@/lib/ring/agents";
import { useRing, type HandoffSpec } from "@/lib/ring/store";

const R = TORUS_RADIUS;
const r = TORUS_TUBE * 1.15;

type Vec = { x: number; y: number; z: number };

function v(x: number, y: number, z: number): Vec {
  return { x, y, z };
}

function rotY(p: Vec, a: number): Vec {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return v(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
}

function rotX(p: Vec, a: number): Vec {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return v(p.x, p.y * c - p.z * s, p.y * s + p.z * c);
}

function torusPoint(u: number, vt: number): Vec {
  const cu = Math.cos(u);
  const su = Math.sin(u);
  const cv = Math.cos(vt);
  const sv = Math.sin(vt);
  return v((R + r * cv) * cu, r * sv, (R + r * cv) * su);
}

function torusNormal(u: number, vt: number): Vec {
  const cu = Math.cos(u);
  const su = Math.sin(u);
  const cv = Math.cos(vt);
  const sv = Math.sin(vt);
  return v(cv * cu, sv, cv * su);
}

function branchPoint(angle: number, t: number): Vec {
  const s = 1 + t * 1.08;
  const lift = Math.sin(t * Math.PI) * 0.42;
  return v(Math.cos(angle) * R * s, lift, Math.sin(angle) * R * s);
}

function lerpV(a: Vec, b: Vec, t: number): Vec {
  return v(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
}

function arcPoint(a0: number, a1: number, t: number): Vec {
  let d = a1 - a0;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  const a = a0 + d * t;
  return v(Math.cos(a) * R, 0, Math.sin(a) * R);
}

function handoffPoint(from: AgentId, to: AgentId, t: number): Vec {
  const a = AGENT_BY_ID[from].angle;
  const b = AGENT_BY_ID[to].angle;
  if (t < 0.38) {
    const k = 1 - t / 0.38;
    return branchPoint(a, k);
  }
  if (t < 0.62) {
    const k = (t - 0.38) / 0.24;
    return arcPoint(a, b, k);
  }
  const k = (t - 0.62) / 0.38;
  return branchPoint(b, k);
}

type Particle = HandoffSpec & { t: number; speed: number };

export function SystemCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particles = useRef<Particle[]>([]);
  const spawnAcc = useRef(1.15);
  const spin = useRef(0.35);
  const tilt = useRef(0.62);
  const dragging = useRef(false);
  const lastX = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let last = performance.now();
    let running = true;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const light = v(0.45, 0.82, 0.35);

    const project = (p: Vec, w: number, h: number, tiltAmt: number, spinAmt: number) => {
      let q = rotY(p, spinAmt);
      q = rotX(q, tiltAmt);
      const dist = 6.2;
      const z = q.z + dist;
      const f = Math.min(w, h) * 0.78 / z;
      return {
        x: w / 2 + q.x * f,
        y: h / 2 - q.y * f + h * 0.04,
        z,
        q,
      };
    };

    const loop = (now: number) => {
      if (!running) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      const state = useRing.getState();

      spin.current += (state.live ? 0.22 : 0.04) * dt;
      const targetTilt = state.view === "edge" ? 1.48 : 0.62;
      tilt.current += (targetTilt - tilt.current) * (1 - Math.exp(-3.2 * dt));

      spawnAcc.current += dt;
      if (state.live && spawnAcc.current > 1.35) {
        spawnAcc.current = 0;
        state.pulse();
      }

      let incoming = state.shiftQueue();
      while (incoming) {
        particles.current.push({
          ...incoming,
          t: 0,
          speed: 0.28 + Math.random() * 0.12,
        });
        incoming = state.shiftQueue();
      }

      const next: Particle[] = [];
      for (const p of particles.current) {
        p.t += p.speed * dt;
        if (p.t >= 1) {
          state.completeHandoff(p);
        } else {
          next.push(p);
        }
      }
      particles.current = next;

      ctx.clearRect(0, 0, w, h);
      const g = ctx.createRadialGradient(w / 2, h * 0.48, 20, w / 2, h * 0.5, Math.max(w, h) * 0.55);
      g.addColorStop(0, "#1a140c");
      g.addColorStop(0.45, "#0b0a08");
      g.addColorStop(1, "#050505");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      const U = 72;
      const V = 18;
      type Face = { pts: { x: number; y: number }[]; z: number; shade: number };
      const faces: Face[] = [];
      for (let i = 0; i < U; i++) {
        for (let j = 0; j < V; j++) {
          const u0 = (i / U) * Math.PI * 2;
          const u1 = ((i + 1) / U) * Math.PI * 2;
          const v0 = (j / V) * Math.PI * 2;
          const v1 = ((j + 1) / V) * Math.PI * 2;
          const p00 = project(torusPoint(u0, v0), w, h, tilt.current, spin.current);
          const p10 = project(torusPoint(u1, v0), w, h, tilt.current, spin.current);
          const p11 = project(torusPoint(u1, v1), w, h, tilt.current, spin.current);
          const p01 = project(torusPoint(u0, v1), w, h, tilt.current, spin.current);
          const n = torusNormal((u0 + u1) / 2, (v0 + v1) / 2);
          let nn = rotY(n, spin.current);
          nn = rotX(nn, tilt.current);
          const shade = Math.max(0, nn.x * light.x + nn.y * light.y + nn.z * light.z);
          faces.push({
            pts: [p00, p10, p11, p01],
            z: (p00.z + p10.z + p11.z + p01.z) / 4,
            shade,
          });
        }
      }
      faces.sort((a, b) => b.z - a.z);
      for (const face of faces) {
        const s = face.shade;
        const Rcol = Math.round(70 + s * 175);
        const Gcol = Math.round(48 + s * 140);
        const Bcol = Math.round(22 + s * 70);
        ctx.beginPath();
        ctx.moveTo(face.pts[0].x, face.pts[0].y);
        for (let k = 1; k < 4; k++) ctx.lineTo(face.pts[k].x, face.pts[k].y);
        ctx.closePath();
        ctx.fillStyle = `rgb(${Rcol},${Gcol},${Bcol})`;
        ctx.fill();
      }

      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (const agent of AGENTS) {
        ctx.beginPath();
        for (let i = 0; i <= 28; i++) {
          const t = i / 28;
          const p = project(branchPoint(agent.angle, t), w, h, tilt.current, spin.current);
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.strokeStyle = agent.color;
        ctx.shadowColor = agent.color;
        ctx.shadowBlur = 16;
        ctx.lineWidth = state.selected === agent.id ? 5 : 3.2;
        ctx.globalAlpha = 0.95;
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;

        const tip = project(branchPoint(agent.angle, 1), w, h, tilt.current, spin.current);
        ctx.beginPath();
        ctx.arc(tip.x, tip.y, state.selected === agent.id ? 8 : 6, 0, Math.PI * 2);
        ctx.fillStyle = agent.color;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(tip.x, tip.y, 11, 0, Math.PI * 2);
        ctx.strokeStyle = `${agent.color}55`;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.font = "600 10px 'IBM Plex Sans', sans-serif";
        ctx.fillStyle = agent.color;
        ctx.textAlign = "center";
        ctx.fillText(agent.role.toUpperCase(), tip.x, tip.y - 22);
        ctx.font = "600 13px 'IBM Plex Sans', sans-serif";
        ctx.fillStyle = "#f3efe6";
        ctx.fillText(agent.name, tip.x, tip.y - 8);
      }

      for (const p of particles.current) {
        const pos = project(handoffPoint(p.from, p.to, p.t), w, h, tilt.current, spin.current);
        const col = AGENT_BY_ID[p.from].color;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.shadowColor = col;
        ctx.shadowBlur = 18;
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onDown = (event: PointerEvent) => {
      dragging.current = true;
      lastX.current = event.clientX;
      canvas.setPointerCapture(event.pointerId);
    };
    const onMove = (event: PointerEvent) => {
      if (!dragging.current) return;
      spin.current += (event.clientX - lastX.current) * 0.008;
      lastX.current = event.clientX;
    };
    const onUp = () => {
      dragging.current = false;
    };
    const onClick = (event: PointerEvent) => {
      const rect2 = canvas.getBoundingClientRect();
      const x = event.clientX - rect2.left;
      const y = event.clientY - rect2.top;
      const w = rect2.width;
      const h = rect2.height;
      let hit: AgentId | null = null;
      for (const agent of AGENTS) {
        const tip = project(branchPoint(agent.angle, 1), w, h, tilt.current, spin.current);
        const dx = tip.x - x;
        const dy = tip.y - y;
        if (dx * dx + dy * dy < 22 * 22) hit = agent.id;
      }
      useRing.getState().select(hit);
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("click", onClick);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("click", onClick);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="h-full w-full touch-none"
      style={{ background: "#050505" }}
    />
  );
}
