import { useEffect, useState } from "react";
import * as ToggleGroup from "@radix-ui/react-toggle-group";
import { WaveIcon } from "@/components/theremin/wave-icon";
import { Slider } from "@/components/ui/slider";
import type { Waveform } from "@/lib/theremin/engine";
import { cn } from "@/lib/utils";

const WAVES: { id: Waveform; label: string }[] = [
  { id: "sine", label: "Sine" },
  { id: "triangle", label: "Triangle" },
  { id: "sawtooth", label: "Saw" },
  { id: "square", label: "Square" },
];

type ControlBarProps = {
  waveform: Waveform;
  reverb: number;
  onWaveform: (wave: Waveform) => void;
  onReverb: (value: number) => void;
};

function ReverbSlider({
  reverb,
  onReverb,
}: {
  reverb: number;
  onReverb: (value: number) => void;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return (
      <div className="relative flex min-h-11 w-full items-center" aria-hidden="true">
        <div className="h-1.5 w-full rounded-full bg-elevated" />
      </div>
    );
  }

  return (
    <Slider
      id="reverb"
      min={0}
      max={1}
      step={0.01}
      value={[reverb]}
      onValueChange={(v) => onReverb(v[0] ?? 0)}
      aria-label="Reverb"
      className="min-h-11"
    />
  );
}

export function ControlBar({
  waveform,
  reverb,
  onWaveform,
  onReverb,
}: ControlBarProps) {
  return (
    <div className="flex flex-col gap-4 rounded-[1.5rem] bg-surface p-3 shadow-[0_0_0_1px_rgba(255,255,255,0.08)] sm:flex-row sm:items-center sm:gap-6 sm:p-4">
      <ToggleGroup.Root
        type="single"
        value={waveform}
        onValueChange={(value) => {
          if (value) onWaveform(value as Waveform);
        }}
        className="grid grid-cols-4 gap-1 rounded-xl bg-bg p-1"
        aria-label="Waveform"
      >
        {WAVES.map((wave) => (
          <ToggleGroup.Item
            key={wave.id}
            value={wave.id}
            className={cn(
              "flex h-11 min-w-0 items-center justify-center gap-2 rounded-lg px-2 text-sm font-medium",
              "text-muted outline-none",
              "transition-[background-color,color,scale] duration-[var(--motion-quick)] ease-[var(--ease-out)]",
              "hover:text-fg",
              "focus-visible:ring-2 focus-visible:ring-accent/50",
              "data-[state=on]:bg-elevated data-[state=on]:text-fg",
              "active:scale-[0.96]",
            )}
            aria-label={wave.label}
          >
            <WaveIcon wave={wave.id} className="size-5" />
            <span className="hidden md:inline">{wave.label}</span>
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>

      <div className="flex min-w-0 flex-1 items-center gap-3 px-1">
        <label
          htmlFor="reverb"
          className="shrink-0 text-xs font-medium tracking-wide text-muted uppercase"
        >
          Reverb
        </label>
        <ReverbSlider reverb={reverb} onReverb={onReverb} />
        <span className="w-10 shrink-0 text-right font-medium text-sm text-fg tabular-nums">
          {Math.round(reverb * 100)}
        </span>
      </div>
    </div>
  );
}
