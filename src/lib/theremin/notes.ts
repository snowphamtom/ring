export const FREQ_MIN = 130.8127826503; // C3
export const FREQ_MAX = 1046.5022612024; // C6
export const OCTAVES = 3;
export const SEMITONES = OCTAVES * 12;

export const NOTE_NAMES = [
  "C",
  "C♯",
  "D",
  "D♯",
  "E",
  "F",
  "F♯",
  "G",
  "G♯",
  "A",
  "A♯",
  "B",
] as const;

export function clamp01(n: number): number {
  return n < 0 ? 0 : n > 1 ? 1 : n;
}

export function xToFreq(x: number): number {
  return FREQ_MIN * 2 ** (clamp01(x) * OCTAVES);
}

export function yToVolume(y: number): number {
  const t = 1 - clamp01(y);
  if (t < 0.04) return 0;
  return (t - 0.04) / 0.96;
}

export type NoteReadout = {
  name: string;
  octave: number;
  cents: number;
  midi: number;
  label: string;
  hz: number;
};

export function freqToNote(freq: number): NoteReadout {
  const safe = Math.max(freq, 1);
  const midiFloat = 69 + 12 * Math.log2(safe / 440);
  const midi = Math.round(midiFloat);
  const cents = Math.round((midiFloat - midi) * 100);
  const name = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return {
    name,
    octave,
    cents,
    midi,
    label: `${name}${octave}`,
    hz: safe,
  };
}

export function isBlackKey(semitone: number): boolean {
  const pc = ((semitone % 12) + 12) % 12;
  return pc === 1 || pc === 3 || pc === 6 || pc === 8 || pc === 10;
}

export function formatHz(hz: number): string {
  if (hz >= 1000) return `${(hz / 1000).toFixed(2)} kHz`;
  if (hz >= 100) return `${hz.toFixed(1)} Hz`;
  return `${hz.toFixed(1)} Hz`;
}

export function formatCents(cents: number): string {
  if (cents === 0) return "in tune";
  return cents > 0 ? `+${cents}¢` : `${cents}¢`;
}
