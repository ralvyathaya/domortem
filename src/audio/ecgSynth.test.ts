import { describe, it, expect, vi } from 'vitest';
import fc from 'fast-check';
import { clampGain, createEcgSynth, MASTER_MAX } from './ecgSynth';

/** Minimal fake AudioContext that records gain values and lifecycle calls. */
function fakeContext() {
  // Values set on the first gain node created, which is the master gain.
  const gainValues: number[] = [];
  const disconnected: string[] = [];
  let gains = 0;
  const param = (record = false) => ({
    value: 0,
    setValueAtTime(v: number) { if (record) gainValues.push(v); },
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
    cancelScheduledValues() {},
  });
  const node = (kind: string) => ({
    connect() {},
    disconnect() { disconnected.push(kind); },
  });
  const ctx = {
    state: 'running',
    currentTime: 0,
    destination: {},
    createGain() {
      const g = { ...node('gain'), gain: param(gains++ === 0) };
      return g;
    },
    createOscillator() {
      return { ...node('osc'), type: 'sine', frequency: param(), start() {}, stop() {}, onended: null };
    },
    resume: vi.fn(async () => {}),
    close: vi.fn(async () => {}),
  };
  return { ctx, gainValues, disconnected };
}

describe('ecgSynth', () => {
  it('[PBT] clampGain never exceeds 0.4 and never goes below 0', () => {
    fc.assert(
      fc.property(fc.oneof(fc.double(), fc.constant(Number.NaN), fc.constant(Infinity), fc.constant(-Infinity)), (x) => {
        const g = clampGain(x);
        expect(Number.isFinite(g)).toBe(true);
        expect(g).toBeGreaterThanOrEqual(0);
        expect(g).toBeLessThanOrEqual(MASTER_MAX);
      }),
      { numRuns: 500 },
    );
    expect(MASTER_MAX).toBeLessThanOrEqual(0.4);
  });

  it('[PBT] master gain set on the context never exceeds 0.4 for any rhythm and mute sequence', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(
          fc.record({
            bpm: fc.oneof(fc.double(), fc.integer({ min: -500, max: 500 })),
            triage: fc.constantFrom('DOA', 'CRITICAL', 'UNSTABLE', 'STABLE' as const),
            muted: fc.boolean(),
          }),
          { maxLength: 8 },
        ),
        async (steps) => {
          const { ctx, gainValues } = fakeContext();
          const synth = createEcgSynth(() => ctx as unknown as AudioContext);
          await synth.enable();
          for (const s of steps) {
            synth.setRhythm({ bpm: s.bpm, triage: s.triage });
            synth.setMuted(s.muted);
          }
          synth.stop();
          for (const v of gainValues) {
            expect(v).toBeGreaterThanOrEqual(0);
            expect(v).toBeLessThanOrEqual(0.4);
          }
          // Muted after the last step means the master is at 0.
          if (steps.length && steps[steps.length - 1].muted) expect(gainValues[gainValues.length - 1]).toBe(0);
          return true;
        },
      ),
      { numRuns: 100 },
    );
  });

  it('starts muted, and stop() disconnects and closes the context', async () => {
    const { ctx, gainValues, disconnected } = fakeContext();
    const synth = createEcgSynth(() => ctx as unknown as AudioContext);
    await synth.enable();
    expect(gainValues[0]).toBe(0);
    synth.setRhythm({ bpm: 0, triage: 'DOA' });
    synth.stop();
    expect(disconnected).toContain('gain');
    expect(ctx.close).toHaveBeenCalledTimes(1);
  });
});
