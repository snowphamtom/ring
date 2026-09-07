export type Waveform = "sine" | "triangle" | "sawtooth" | "square";

const WAVE_FILTER: Record<Waveform, { base: number; span: number; q: number }> = {
  sine: { base: 1400, span: 8200, q: 0.7 },
  triangle: { base: 900, span: 5000, q: 0.85 },
  sawtooth: { base: 620, span: 3200, q: 0.95 },
  square: { base: 500, span: 2600, q: 1.05 },
};

const HARMONIC_GAIN: Record<Waveform, number> = {
  sine: 0.16,
  triangle: 0.07,
  sawtooth: 0,
  square: 0,
};

const CHORUS_GAIN: Record<Waveform, number> = {
  sine: 0.14,
  triangle: 0.09,
  sawtooth: 0.05,
  square: 0.04,
};

function createAudioContext(): AudioContext {
  const AC =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  try {
    return new AC({ latencyHint: "interactive" });
  } catch {
    return new AC();
  }
}

/** Must run inside the same call stack as the user gesture (iOS). */
function primeContext(ctx: AudioContext): void {
  const buffer = ctx.createBuffer(1, 1, ctx.sampleRate || 44100);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  try {
    source.start(0);
  } catch {
    // already started
  }
  if (ctx.state === "suspended") {
    void ctx.resume();
  }
}

function makeImpulse(ctx: AudioContext, seconds = 1.15, decay = 2.4): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const impulse = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const env = (1 - i / length) ** decay;
      data[i] = (Math.random() * 2 - 1) * env;
    }
  }
  return impulse;
}

export function playMediaTag(el: HTMLAudioElement | null, reset = false): void {
  if (!el) return;
  el.muted = false;
  el.volume = 1;
  if (reset) {
    try {
      el.currentTime = 0;
    } catch {
      // some iOS builds throw if metadata is not ready
    }
  }
  const play = el.play();
  if (play && typeof play.catch === "function") {
    play.catch(() => {});
  }
}

let shared: ThereminEngine | null = null;

export class ThereminEngine {
  readonly ctx: AudioContext;
  private readonly osc: OscillatorNode;
  private readonly osc2: OscillatorNode;
  private readonly harmonic: OscillatorNode;
  private readonly chorusGain: GainNode;
  private readonly harmonicGain: GainNode;
  private readonly filter: BiquadFilterNode;
  private readonly dry: GainNode;
  private readonly wet: GainNode;
  private readonly voice: GainNode;
  private readonly muteGain: GainNode;
  private readonly lfo: OscillatorNode;
  private readonly lfoGain: GainNode;
  private readonly panner: StereoPannerNode;
  readonly analyser: AnalyserNode;

  private waveform: Waveform = "sine";
  private muted = false;
  private gated = false;
  private volume = 0;
  private freq = 440;
  private disposed = false;
  private voicesStarted = false;
  private streamEl: HTMLAudioElement | null = null;

  private constructor(ctx: AudioContext) {
    this.ctx = ctx;

    this.osc = ctx.createOscillator();
    this.osc2 = ctx.createOscillator();
    this.harmonic = ctx.createOscillator();
    this.osc.type = "sine";
    this.osc2.type = "sine";
    this.harmonic.type = "sine";
    this.osc.frequency.value = 440;
    this.osc2.frequency.value = 440;
    this.osc2.detune.value = 7;
    this.harmonic.frequency.value = 880;

    this.chorusGain = ctx.createGain();
    this.harmonicGain = ctx.createGain();
    this.chorusGain.gain.value = CHORUS_GAIN.sine;
    this.harmonicGain.gain.value = HARMONIC_GAIN.sine;

    const mix = ctx.createGain();
    mix.gain.value = 0.95;

    this.filter = ctx.createBiquadFilter();
    this.filter.type = "lowpass";
    this.filter.frequency.value = 2400;
    this.filter.Q.value = 0.7;

    this.voice = ctx.createGain();
    this.voice.gain.value = 0;

    this.panner = ctx.createStereoPanner();
    this.panner.pan.value = 0;

    this.dry = ctx.createGain();
    this.wet = ctx.createGain();
    this.dry.gain.value = 0.78;
    this.wet.gain.value = 0.22;

    const convolver = ctx.createConvolver();
    convolver.buffer = makeImpulse(ctx);
    convolver.normalize = true;

    this.muteGain = ctx.createGain();
    this.muteGain.gain.value = 1;

    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.65;

    this.lfo = ctx.createOscillator();
    this.lfo.type = "sine";
    this.lfo.frequency.value = 5.1;
    this.lfoGain = ctx.createGain();
    this.lfoGain.gain.value = 0;

    this.osc.connect(mix);
    this.osc2.connect(this.chorusGain).connect(mix);
    this.harmonic.connect(this.harmonicGain).connect(mix);
    mix.connect(this.filter);
    this.filter.connect(this.voice);
    this.voice.connect(this.panner);
    this.panner.connect(this.dry);
    this.panner.connect(convolver);
    convolver.connect(this.wet);
    this.dry.connect(this.muteGain);
    this.wet.connect(this.muteGain);
    this.muteGain.connect(this.analyser);
    this.analyser.connect(ctx.destination);
    this.tapMediaRoute();

    this.lfo.connect(this.lfoGain);
    this.lfoGain.connect(this.osc.frequency);
    this.lfoGain.connect(this.osc2.frequency);
  }

  static unlock(): ThereminEngine {
    if (shared && !shared.disposed) {
      shared.resume();
      return shared;
    }
    const ctx = createAudioContext();
    primeContext(ctx);
    const engine = new ThereminEngine(ctx);
    engine.armVoices();
    shared = engine;
    return engine;
  }

  get state(): AudioContextState {
    return this.ctx.state;
  }

  onState(cb: (state: AudioContextState) => void): () => void {
    const handler = () => cb(this.ctx.state);
    this.ctx.addEventListener("statechange", handler);
    cb(this.ctx.state);
    return () => this.ctx.removeEventListener("statechange", handler);
  }

  resume(): void {
    if (this.disposed) return;
    primeContext(this.ctx);
    this.armVoices();
    if (this.streamEl) playMediaTag(this.streamEl);
  }

  setWaveform(wave: Waveform): void {
    this.waveform = wave;
    this.osc.type = wave;
    this.osc2.type = wave;
    const now = this.ctx.currentTime;
    this.chorusGain.gain.setTargetAtTime(CHORUS_GAIN[wave], now, 0.04);
    this.harmonicGain.gain.setTargetAtTime(HARMONIC_GAIN[wave], now, 0.04);
    this.applyFilter(now);
  }

  setReverb(amount: number): void {
    const wet = Math.min(1, Math.max(0, amount)) * 0.72;
    const dry = 1 - wet * 0.55;
    const now = this.ctx.currentTime;
    this.wet.gain.setTargetAtTime(wet, now, 0.05);
    this.dry.gain.setTargetAtTime(dry, now, 0.05);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    const now = this.ctx.currentTime;
    this.muteGain.gain.cancelScheduledValues(now);
    this.muteGain.gain.setTargetAtTime(muted ? 0 : 1, now, 0.02);
  }

  gate(on: boolean): void {
    this.gated = on;
    this.applyVoice(this.ctx.currentTime);
  }

  setPitch(hz: number): void {
    this.freq = Math.max(20, hz);
    const now = this.ctx.currentTime;
    const tau = 0.045;
    this.osc.frequency.setTargetAtTime(this.freq, now, tau);
    this.osc2.frequency.setTargetAtTime(this.freq, now, tau);
    this.harmonic.frequency.setTargetAtTime(this.freq * 2, now, tau);
    this.applyFilter(now);
    this.applyVibrato(now);
    const pan = ((Math.log2(this.freq / FREQ_REF) / 3) * 2 - 1) * 0.35;
    this.panner.pan.setTargetAtTime(Math.max(-0.45, Math.min(0.45, pan)), now, 0.06);
  }

  setVolume(v: number): void {
    this.volume = Math.min(1, Math.max(0, v));
    const now = this.ctx.currentTime;
    this.applyVoice(now);
    this.applyFilter(now);
    this.applyVibrato(now);
  }

  getTimeDomain(out: Float32Array<ArrayBuffer>): void {
    this.analyser.getFloatTimeDomainData(out);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    try {
      if (this.voicesStarted) {
        this.osc.stop();
        this.osc2.stop();
        this.harmonic.stop();
        this.lfo.stop();
      }
    } catch {
      // already stopped
    }
    void this.ctx.close();
  }

  private armVoices(): void {
    if (this.voicesStarted || this.disposed) return;
    this.voicesStarted = true;
    this.osc.start();
    this.osc2.start();
    this.harmonic.start();
    this.lfo.start();
  }

  private tapMediaRoute(): void {
    try {
      const dest = this.ctx.createMediaStreamDestination();
      this.muteGain.connect(dest);
      const el = document.createElement("audio");
      el.setAttribute("playsinline", "true");
      el.setAttribute("webkit-playsinline", "true");
      el.autoplay = true;
      el.srcObject = dest.stream;
      el.volume = 1;
      el.muted = false;
      document.body.appendChild(el);
      playMediaTag(el);
      this.streamEl = el;
    } catch {
      // older WebKit without srcObject
    }
  }

  private applyVoice(now: number): void {
    const amp =
      this.gated && !this.muted ? 0.82 * this.volume ** 1.2 : 0;
    this.voice.gain.cancelScheduledValues(now);
    this.voice.gain.setTargetAtTime(amp, now, this.gated ? 0.02 : 0.06);
  }

  private applyFilter(now: number): void {
    const spec = WAVE_FILTER[this.waveform];
    const cutoff = spec.base + this.volume * spec.span;
    this.filter.frequency.setTargetAtTime(cutoff, now, 0.05);
    this.filter.Q.setTargetAtTime(spec.q, now, 0.05);
  }

  private applyVibrato(now: number): void {
    const cents = 2.2 + this.volume * 6.4;
    const depthHz = this.freq * (2 ** (cents / 1200) - 1);
    this.lfoGain.gain.setTargetAtTime(this.gated ? depthHz : 0, now, 0.08);
  }
}

const FREQ_REF = 130.8127826503;
