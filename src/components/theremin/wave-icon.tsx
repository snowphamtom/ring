import type { Waveform } from "@/lib/theremin/engine";

const PATHS: Record<Waveform, string> = {
  sine: "M1 10 C4 10 4 3 8 3 C12 3 12 17 16 17 C20 17 20 10 23 10",
  triangle: "M1 17 L8 3 L16 17 L23 3",
  sawtooth: "M1 17 L1 3 L12 17 L12 3 L23 17",
  square: "M1 17 L1 3 L8 3 L8 17 L16 17 L16 3 L23 3",
};

export function WaveIcon({
  wave,
  className,
}: {
  wave: Waveform;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 20"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d={PATHS[wave]}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
