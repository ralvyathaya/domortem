import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { ecgSample } from './EcgMonitor';

const triage = fc.constantFrom('DOA', 'CRITICAL', 'UNSTABLE', 'STABLE' as const);

describe('ecgSample', () => {
  it('[PBT] is finite and within [-1, 1] for any inputs', () => {
    fc.assert(
      fc.property(fc.double(), fc.double(), triage, fc.double(), (t, bpm, tr, vit) => {
        const y = ecgSample(t, bpm, tr, vit);
        expect(Number.isFinite(y)).toBe(true);
        expect(y).toBeGreaterThanOrEqual(-1);
        expect(y).toBeLessThanOrEqual(1);
      }),
      { numRuns: 1000 },
    );
  });

  it('[PBT] DOA is a flatline', () => {
    fc.assert(fc.property(fc.double(), fc.double(), fc.double(), (t, bpm, vit) => {
      expect(ecgSample(t, bpm, 'DOA', vit)).toBe(0);
    }));
  });

  it('[PBT] higher vitality never shrinks the R-peak amplitude', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100 }), fc.integer({ min: 0, max: 100 }), (a, b) => {
        const [lo, hi] = a <= b ? [a, b] : [b, a];
        // t = 0.3 beats at 60 bpm lands on the R peak.
        expect(Math.abs(ecgSample(0.3, 60, 'STABLE', hi))).toBeGreaterThanOrEqual(Math.abs(ecgSample(0.3, 60, 'STABLE', lo)));
      }),
    );
  });
});
