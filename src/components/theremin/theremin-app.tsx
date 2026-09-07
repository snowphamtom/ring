import { useCallback, useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { ControlBar } from "@/components/theremin/control-bar";
import { PlayField, type PlaySample } from "@/components/theremin/play-field";
import { StartGate } from "@/components/theremin/start-gate";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ThereminEngine, playMediaTag, type Waveform } from "@/lib/theremin/engine";
import { formatCents, formatHz, freqToNote, xToFreq } from "@/lib/theremin/notes";
import { cn } from "@/lib/utils";

const WAVES: Waveform[] = ["sine", "triangle", "sawtooth", "square"];

export function ThereminApp() {
  const engineRef = useRef<ThereminEngine | null>(null);
  const chimeRef = useRef<HTMLAudioElement>(null);
  const [started, setStarted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [waveform, setWaveform] = useState<Waveform>("sine");
  const [reverb, setReverb] = useState(0.38);
  const [muted, setMuted] = useState(false);
  const [inside, setInside] = useState(false);
  const [readout, setReadout] = useState(() => freqToNote(xToFreq(0.5)));

  const [blocked, setBlocked] = useState(false);

  const applyWaveform = useCallback((wave: Waveform) => {
    setWaveform(wave);
    engineRef.current?.setWaveform(wave);
  }, []);

  const applyReverb = useCallback((value: number) => {
    setReverb(value);
    engineRef.current?.setReverb(value);
  }, []);

  const applyMuted = useCallback((value: boolean) => {
    setMuted(value);
    engineRef.current?.setMuted(value);
  }, []);

  const start = useCallback(() => {
    try {
      playMediaTag(chimeRef.current, true);
      if (!engineRef.current) {
        const engine = ThereminEngine.unlock();
        engine.setWaveform(waveform);
        engine.setReverb(reverb);
        engine.setMuted(muted);
        engineRef.current = engine;
        engine.onState((state) => setBlocked(state !== "running"));
      } else {
        engineRef.current.resume();
      }
      setStarted(true);
      setError(null);
    } catch {
      setError("This browser blocked audio. Tap again.");
    }
  }, [muted, reverb, waveform]);

  useEffect(() => {
    const resume = () => engineRef.current?.resume();
    const onVisible = () => {
      if (document.visibilityState === "visible") resume();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    window.addEventListener("pointerdown", resume, { capture: true });
    window.addEventListener("touchstart", resume, { capture: true });
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      window.removeEventListener("pointerdown", resume, { capture: true });
      window.removeEventListener("touchstart", resume, { capture: true });
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return;
      }
      if (event.key === "m" || event.key === "M") {
        event.preventDefault();
        applyMuted(!muted);
      }
      if (event.key >= "1" && event.key <= "4") {
        const wave = WAVES[Number(event.key) - 1];
        if (wave) applyWaveform(wave);
      }
      if (event.key === " " && !started) {
        event.preventDefault();
        start();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [applyMuted, applyWaveform, muted, start, started]);

  const onSample = useCallback((sample: PlaySample) => {
    const engine = engineRef.current;
    if (engine) {
      engine.setPitch(sample.freq);
      engine.setVolume(sample.volume);
      engine.gate(sample.inside);
    }
    setInside(sample.inside);
    setReadout((prev) => {
      if (
        prev.label === sample.note.label &&
        prev.cents === sample.note.cents &&
        Math.abs(prev.hz - sample.note.hz) < 0.4
      ) {
        return prev;
      }
      return sample.note;
    });
  }, []);

  const getWave = useCallback((out: Float32Array<ArrayBuffer>) => {
    const engine = engineRef.current;
    if (engine) engine.getTimeDomain(out);
    else out.fill(0);
  }, []);

  return (
    <TooltipProvider>
      <main className="flex h-dvh flex-col bg-bg text-fg select-none">
        <audio
          ref={chimeRef}
          src="/chime.mp3"
          preload="auto"
          playsInline
          className="pointer-events-none absolute h-px w-px overflow-hidden opacity-0"
        />
        <header className="flex shrink-0 items-center justify-between gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-3 pl-[max(1rem,env(safe-area-inset-left))] sm:px-6">
          <div className="min-w-0">
            <p className="font-display text-2xl leading-none text-fg">Clara</p>
            <p className="mt-1 hidden text-xs text-muted sm:block">
              Pitch on X · volume on Y
            </p>
          </div>

          <div
            className="flex min-w-0 items-baseline gap-3"
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            <span
              className={cn(
                "font-display text-3xl leading-none tabular-nums sm:text-4xl",
                inside && started ? "text-fg" : "text-muted",
              )}
            >
              {readout.label}
            </span>
            <div className="hidden flex-col sm:flex">
              <span className="text-sm text-fg tabular-nums">
                {formatHz(readout.hz)}
              </span>
              <span className="text-xs text-muted tabular-nums">
                {inside && started
                  ? formatCents(readout.cents)
                  : started
                    ? "hold to play"
                    : "tap to enable"}
              </span>
            </div>
            <span className="text-xs text-muted tabular-nums sm:hidden">
              {formatHz(readout.hz)}
            </span>
          </div>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                aria-label={muted ? "Unmute" : "Mute"}
                aria-pressed={muted}
                onClick={() => applyMuted(!muted)}
              >
                <span className="relative inline-flex size-5 items-center justify-center">
                  <VolumeX
                    className={cn(
                      "absolute size-5 transition-[opacity,filter,scale] duration-[var(--motion-fast)] ease-[var(--ease-in-out)]",
                      muted
                        ? "scale-100 opacity-100 blur-none"
                        : "scale-[0.25] opacity-0 blur-[4px]",
                    )}
                  />
                  <Volume2
                    className={cn(
                      "size-5 transition-[opacity,filter,scale] duration-[var(--motion-fast)] ease-[var(--ease-in-out)]",
                      muted
                        ? "scale-[0.25] opacity-0 blur-[4px]"
                        : "scale-100 opacity-100 blur-none",
                    )}
                  />
                </span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>{muted ? "Unmute (M)" : "Mute (M)"}</TooltipContent>
          </Tooltip>
        </header>

        <section className="relative min-h-0 flex-1 px-3 sm:px-6">
          <PlayField
            active={started}
            muted={muted}
            getWave={getWave}
            onSample={onSample}
            onGesture={start}
          />
          {!started ? <StartGate onStart={start} error={error} /> : null}
          {started && blocked ? (
            <button
              type="button"
              onPointerDown={start}
              className="absolute inset-x-3 bottom-3 z-10 rounded-xl bg-elevated px-4 py-3 text-center text-sm text-fg shadow-[0_0_0_1px_rgba(255,255,255,0.1)] sm:inset-x-6"
            >
              Tap here to enable sound
            </button>
          ) : null}
        </section>

        <footer className="shrink-0 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
          <ControlBar
            waveform={waveform}
            reverb={reverb}
            onWaveform={applyWaveform}
            onReverb={applyReverb}
          />
        </footer>
      </main>
    </TooltipProvider>
  );
}
