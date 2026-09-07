import { Button } from "@/components/ui/button";

type StartGateProps = {
  onStart: () => void;
  error: string | null;
};

export function StartGate({ onStart, error }: StartGateProps) {
  return (
    <div
      className="absolute inset-0 z-20 flex items-center justify-center bg-bg p-6"
      onPointerDown={onStart}
    >
      <div className="flex max-w-md flex-col items-center text-center">
        <p className="stagger-in text-xs font-medium tracking-[0.22em] text-muted uppercase">
          Pointer theremin
        </p>
        <h1 className="stagger-in mt-3 font-display text-5xl leading-none text-fg sm:text-6xl">
          Clara
        </h1>
        <p className="stagger-in mt-5 max-w-sm text-pretty text-base leading-relaxed text-muted">
          You should hear a chime on tap. Then hold in the field. Turn the
          ringer on and turn the volume up.
        </p>
        <div className="stagger-in mt-8">
          <Button type="button" size="lg" onPointerDown={onStart} onClick={onStart}>
            Tap to play
          </Button>
        </div>
        {error ? (
          <p className="stagger-in mt-4 text-sm text-muted" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
