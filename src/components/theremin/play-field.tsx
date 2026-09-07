import { useEffect, useRef } from "react";
import {
  OCTAVES,
  SEMITONES,
  clamp01,
  freqToNote,
  isBlackKey,
  xToFreq,
  yToVolume,
} from "@/lib/theremin/notes";
import type { NoteReadout } from "@/lib/theremin/notes";

export type PlaySample = {
  x: number;
  y: number;
  freq: number;
  volume: number;
  inside: boolean;
  note: NoteReadout;
};

type PlayFieldProps = {
  active: boolean;
  muted: boolean;
  getWave: (out: Float32Array<ArrayBuffer>) => void;
  onSample: (sample: PlaySample) => void;
  onGesture?: () => void;
};

type TrailPoint = { x: number; y: number; v: number };

function readToken(el: Element, name: string, fallback: string): string {
  const v = getComputedStyle(el).getPropertyValue(name).trim();
  return v || fallback;
}

export function PlayField({
  active,
  muted,
  getWave,
  onSample,
  onGesture,
}: PlayFieldProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sampleRef = useRef<PlaySample>({
    x: 0.5,
    y: 0.55,
    freq: xToFreq(0.5),
    volume: yToVolume(0.55),
    inside: false,
    note: freqToNote(xToFreq(0.5)),
  });
  const trailRef = useRef<TrailPoint[]>([]);
  const waveRef = useRef(new Float32Array(new ArrayBuffer(1024 * 4)));
  const onSampleRef = useRef(onSample);
  const getWaveRef = useRef(getWave);
  onSampleRef.current = onSample;
  getWaveRef.current = getWave;

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let running = true;

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();

    const draw = () => {
      if (!running) return;
      const rect = wrap.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      if (w < 2 || h < 2) {
        raf = requestAnimationFrame(draw);
        return;
      }

      const bg = readToken(wrap, "--color-bg", "#090a0c");
      const fg = readToken(wrap, "--color-fg", "#eef0f4");
      const mutedFg = readToken(wrap, "--color-muted", "#8a909c");
      const faint = readToken(wrap, "--color-faint", "#5c6370");
      const accent = readToken(wrap, "--color-accent", "#c8d0dc");

      const s = sampleRef.current;
      const padL = 44;
      const padB = 36;
      const padT = 18;
      const padR = 16;
      const fieldW = w - padL - padR;
      const fieldH = h - padT - padB;
      const colW = fieldW / SEMITONES;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.beginPath();
      ctx.rect(padL, padT, fieldW, fieldH);
      ctx.clip();

      for (let oct = 0; oct < OCTAVES; oct++) {
        if (oct % 2 === 1) {
          ctx.fillStyle = "rgba(238,240,244,0.025)";
          ctx.fillRect(padL + oct * (fieldW / OCTAVES), padT, fieldW / OCTAVES, fieldH);
        }
      }

      const currentCol = Math.min(
        SEMITONES - 1,
        Math.max(0, Math.floor(s.x * SEMITONES)),
      );
      if (s.inside) {
        ctx.fillStyle = "rgba(200,208,220,0.08)";
        ctx.fillRect(padL + currentCol * colW, padT, colW, fieldH);
      }

      ctx.lineWidth = 1;
      for (let i = 0; i <= SEMITONES; i++) {
        const x = padL + i * colW;
        const pc = i % 12;
        ctx.strokeStyle = "rgba(238,240,244,1)";
        ctx.globalAlpha = pc === 0 ? 0.16 : pc === 7 ? 0.07 : 0.035;
        ctx.beginPath();
        ctx.moveTo(x, padT);
        ctx.lineTo(x, padT + fieldH);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      for (let g = 0; g <= 4; g++) {
        const y = padT + (g / 4) * fieldH;
        ctx.strokeStyle = "rgba(238,240,244,0.05)";
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(padL + fieldW, y);
        ctx.stroke();
      }

      const volGrad = ctx.createLinearGradient(0, padT, 0, padT + fieldH);
      volGrad.addColorStop(0, "rgba(200,208,220,0.06)");
      volGrad.addColorStop(1, "rgba(200,208,220,0)");
      ctx.fillStyle = volGrad;
      ctx.fillRect(padL, padT, fieldW, fieldH);

      if (s.inside && !muted) {
        getWaveRef.current(waveRef.current);
        const wave = waveRef.current;
        const amp = 0.16 + s.volume * 0.38;
        ctx.beginPath();
        const midY = padT + fieldH * 0.5;
        const step = Math.max(1, Math.floor(wave.length / Math.max(64, fieldW)));
        const slices = wave.length / step;
        for (let i = 0, px = 0; i < wave.length; i += step, px++) {
          const x = padL + (px / slices) * fieldW;
          const y = midY + wave[i]! * fieldH * amp;
          if (px === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = accent;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      if (s.inside) {
        const cx = padL + s.x * fieldW;
        const cy = padT + s.y * fieldH;
        const trail = trailRef.current;
        trail.push({ x: cx, y: cy, v: s.volume });
        if (trail.length > 28) trail.shift();

        for (let i = 0; i < trail.length; i++) {
          const p = trail[i]!;
          const t = i / trail.length;
          ctx.beginPath();
          ctx.fillStyle = accent;
          ctx.globalAlpha = t * 0.22;
          ctx.arc(p.x, p.y, 2 + p.v * 4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        ctx.strokeStyle = accent;
        ctx.globalAlpha = 0.22;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 5]);
        ctx.beginPath();
        ctx.moveTo(padL, cy);
        ctx.lineTo(padL + fieldW, cy);
        ctx.moveTo(cx, padT);
        ctx.lineTo(cx, padT + fieldH);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;

        const radius = 7 + s.volume * 16;
        const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 3.2);
        glow.addColorStop(0, "rgba(238,240,244,0.22)");
        glow.addColorStop(0.45, "rgba(200,208,220,0.08)");
        glow.addColorStop(1, "rgba(200,208,220,0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, radius * 3.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.fillStyle = fg;
        ctx.globalAlpha = muted ? 0.35 : 0.95;
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.strokeStyle = bg;
        ctx.lineWidth = 2;
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.font = "500 12px 'Instrument Sans', ui-sans-serif, system-ui, sans-serif";
        ctx.fillStyle = fg;
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText(s.note.label, cx, cy - radius - 8);
      } else {
        trailRef.current = [];
      }

      ctx.restore();

      ctx.fillStyle = mutedFg;
      ctx.font = "500 10px 'Instrument Sans', ui-sans-serif, system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.save();
      ctx.translate(16, padT + 10);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText("Loud", 0, 0);
      ctx.restore();
      ctx.save();
      ctx.translate(16, padT + fieldH - 4);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText("Quiet", 0, 0);
      ctx.restore();

      const meterH = fieldH * (s.inside ? s.volume : 0);
      ctx.fillStyle = accent;
      ctx.globalAlpha = s.inside ? 0.7 : 0.18;
      ctx.fillRect(28, padT + fieldH - Math.max(meterH, 2), 3, Math.max(meterH, 2));
      ctx.globalAlpha = 1;

      for (let i = 0; i <= SEMITONES; i++) {
        const x = padL + i * colW;
        const pc = i % 12;
        const tick = pc === 0 ? 8 : isBlackKey(i) ? 3 : 5;
        ctx.strokeStyle = "rgba(238,240,244,1)";
        ctx.globalAlpha = pc === 0 ? 0.55 : 0.22;
        ctx.beginPath();
        ctx.moveTo(x, padT + fieldH);
        ctx.lineTo(x, padT + fieldH + tick);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      ctx.font = "500 11px 'Instrument Sans', ui-sans-serif, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = fg;
      for (let oct = 0; oct <= OCTAVES; oct++) {
        const x = padL + (oct / OCTAVES) * fieldW;
        ctx.globalAlpha = 0.78;
        ctx.fillText(`C${3 + oct}`, x, padT + fieldH + 12);
      }
      ctx.globalAlpha = 1;

      ctx.textAlign = "left";
      ctx.fillStyle = faint;
      ctx.font = "500 10px 'Instrument Sans', ui-sans-serif, system-ui, sans-serif";
      ctx.fillText("Low", padL, 6);
      ctx.textAlign = "right";
      ctx.fillText("High", padL + fieldW, 6);

      if (s.inside) {
        const hx = padL + s.x * fieldW;
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.moveTo(hx, padT + fieldH + 2);
        ctx.lineTo(hx - 4, padT + fieldH + 8);
        ctx.lineTo(hx + 4, padT + fieldH + 8);
        ctx.closePath();
        ctx.fill();
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  useEffect(() => {
    if (active) return;
    sampleRef.current = { ...sampleRef.current, inside: false, volume: 0 };
    trailRef.current = [];
  }, [active]);

  const emitFromEvent = (event: React.PointerEvent<HTMLDivElement>, inside: boolean) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const padL = 44;
    const padB = 36;
    const padT = 18;
    const padR = 16;
    const fieldW = rect.width - padL - padR;
    const fieldH = rect.height - padT - padB;
    const px = event.clientX - rect.left - padL;
    const py = event.clientY - rect.top - padT;
    const x = clamp01(px / Math.max(fieldW, 1));
    const y = clamp01(py / Math.max(fieldH, 1));
    const freq = xToFreq(x);
    const volume = yToVolume(y);
    const note = freqToNote(freq);
    const sample: PlaySample = { x, y, freq, volume, inside, note };
    sampleRef.current = sample;
    onSampleRef.current(sample);
  };

  return (
    <div
      ref={wrapRef}
      className="relative h-full min-h-0 w-full touch-none overflow-hidden rounded-[1.25rem] bg-bg shadow-[0_0_0_1px_rgba(255,255,255,0.08)]"
      style={{ cursor: active ? "none" : "default" }}
      onPointerMove={(e) => {
        if (!active) return;
        emitFromEvent(e, true);
      }}
      onPointerEnter={(e) => {
        if (!active) return;
        emitFromEvent(e, true);
      }}
      onPointerLeave={(e) => {
        if (!active) return;
        emitFromEvent(e, false);
      }}
      onPointerDown={(e) => {
        if (!active) return;
        onGesture?.();
        if (e.pointerType !== "mouse") {
          (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
        }
        emitFromEvent(e, true);
      }}
      onPointerUp={(e) => {
        if (e.pointerType !== "mouse") emitFromEvent(e, false);
      }}
      onPointerCancel={(e) => emitFromEvent(e, false)}
      onContextMenu={(e) => e.preventDefault()}
      role="application"
      aria-label="Theremin play field. Left is low pitch, right is high. Top is loud, bottom is quiet."
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
      {!active ? (
        <div className="pointer-events-none absolute inset-0 bg-bg/40" />
      ) : null}
    </div>
  );
}
