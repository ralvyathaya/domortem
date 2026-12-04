// Procedural ECG audio. No audio files. Never imports forensics: callers pass plain numbers.

export type SynthTriage = 'DOA' | 'CRITICAL' | 'UNSTABLE' | 'STABLE';

export interface Rhythm {
  bpm: number;
  triage: SynthTriage;
}

export interface EcgSynth {
  /** Creates the AudioContext. Call from a user gesture. */
  enable(): Promise<void>;
  setRhythm(r: Rhythm): void;
  /** Instant: gain drops to 0 immediately. */
  setMuted(m: boolean): void;
  /** Clears timers, disconnects nodes, closes the context. */
  stop(): void;
}

export const MASTER_MAX = 0.4;
const MASTER_LEVEL = 0.3;
const LOOKAHEAD_S = 0.12;
const TICK_MS = 25;

/** Clamp any requested gain into [0, MASTER_MAX]. NaN and -Infinity give 0. */
export function clampGain(x: number): number {
  if (typeof x !== 'number' || Number.isNaN(x)) return 0;
  return Math.min(MASTER_MAX, Math.max(0, x));
}

export function isAudioSupported(): boolean {
  return typeof window !== 'undefined' && 'AudioContext' in window;
}

export type ContextFactory = () => AudioContext;

const defaultFactory: ContextFactory = () => new AudioContext();

export function createEcgSynth(factory: ContextFactory = defaultFactory): EcgSynth {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let flatline: { osc: OscillatorNode; gain: GainNode } | null = null;
  let rhythm: Rhythm = { bpm: 60, triage: 'STABLE' };
  let muted = true;
  let nextBeat = 0;
  let beatIndex = 0;

  const applyMaster = () => {
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(muted ? 0 : clampGain(MASTER_LEVEL), now);
  };

  const blip = (when: number, freq: number, peak: number, decay: number) => {
    if (!ctx || !master) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, when);
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(peak, when + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.005 + decay);
    osc.connect(g);
    g.connect(master);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
    osc.start(when);
    osc.stop(when + decay + 0.05);
  };

  const stopFlatline = () => {
    if (!flatline) return;
    try {
      flatline.osc.stop();
    } catch {
      /* already stopped */
    }
    flatline.osc.disconnect();
    flatline.gain.disconnect();
    flatline = null;
  };

  const startFlatline = () => {
    if (!ctx || !master || flatline) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 1000;
    gain.gain.value = 0.25; // relative to master, which is already clamped
    osc.connect(gain);
    gain.connect(master);
    osc.start();
    flatline = { osc, gain };
  };

  const tick = () => {
    if (!ctx || rhythm.triage === 'DOA') return;
    const bpm = Number.isFinite(rhythm.bpm) ? Math.min(220, Math.max(30, rhythm.bpm)) : 60;
    const interval = 60 / bpm;
    if (nextBeat < ctx.currentTime) nextBeat = ctx.currentTime + 0.05;
    while (nextBeat < ctx.currentTime + LOOKAHEAD_S) {
      blip(nextBeat, 880, 0.9, 0.08);
      if (rhythm.triage === 'CRITICAL') {
        // Deterministic irregularity: every 3rd beat gets an early high blip, offset varies.
        if (beatIndex % 3 === 1) {
          const offset = interval * (0.3 + 0.15 * ((beatIndex * 7) % 4));
          blip(nextBeat + offset, 1320, 0.5, 0.05);
        }
      }
      beatIndex++;
      nextBeat += interval;
    }
  };

  const applyRhythm = () => {
    if (!ctx) return;
    if (rhythm.triage === 'DOA') {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
      startFlatline();
      return;
    }
    stopFlatline();
    nextBeat = ctx.currentTime + 0.05;
    beatIndex = 0;
    if (!timer) timer = setInterval(tick, TICK_MS);
    tick();
  };

  return {
    async enable() {
      if (ctx) {
        if (ctx.state === 'suspended') await ctx.resume();
        return;
      }
      ctx = factory();
      master = ctx.createGain();
      master.gain.value = 0; // starts muted
      master.connect(ctx.destination);
      if (ctx.state === 'suspended') await ctx.resume();
      applyMaster();
      applyRhythm();
    },
    setRhythm(r) {
      rhythm = { bpm: r.bpm, triage: r.triage };
      applyRhythm();
    },
    setMuted(m) {
      muted = m;
      applyMaster();
    },
    stop() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
      stopFlatline();
      if (master) {
        master.disconnect();
        master = null;
      }
      if (ctx) {
        void ctx.close().catch(() => undefined);
        ctx = null;
      }
      muted = true;
    },
  };
}
