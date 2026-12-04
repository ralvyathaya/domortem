import { describe, it, expect, vi } from 'vitest';
import fc from 'fast-check';
import { CORPSES } from '../../data/corpses';
import type { OrganId } from '../types';
import { analyzeClosing, structuredBase } from './arbitraries';

const run = (h: string) => analyzeClosing(h);
const N = { numRuns: 50 };
// jsdom parsing makes 200 runs x 2 parses slow on a tight host.
vi.setConfig({ testTimeout: 180_000 });

/** Apply `fix` to a structured page. Skip cases where the defect is absent or the edit changed nothing. */
function neverLowers(organ: OrganId, ruleId: string | null, fix: (h: string) => string) {
  fc.assert(
    fc.property(structuredBase, (base) => {
      const after = fix(base);
      fc.pre(after !== base);
      const before = run(base);
      if (ruleId) fc.pre(before.organs[organ].findings.some((f) => f.id === ruleId));
      expect(run(after).organs[organ].score).toBeGreaterThanOrEqual(before.organs[organ].score);
    }),
    N,
  );
}

describe('4a. brain monotonicity', () => {
  it('adding <title>', () =>
    neverLowers('brain', 'brain.missing-title', (h) => h.replace('<head>', '<head><title>A reasonable page title</title>')));
  it('adding meta description', () =>
    neverLowers('brain', 'brain.missing-description', (h) =>
      h.replace('<head>', '<head><meta name="description" content="A description of the page that is comfortably within the ideal length range.">')));
  it('adding canonical', () =>
    neverLowers('brain', 'brain.missing-canonical', (h) => h.replace('<head>', '<head><link rel="canonical" href="https://example.com/">')));
  it('adding OG tags', () =>
    neverLowers('brain', 'brain.missing-og', (h) =>
      h.replace('<head>', '<head><meta property="og:title" content="t"><meta property="og:description" content="d"><meta property="og:image" content="i">')));
});

describe('4b. skeleton monotonicity', () => {
  it('adding <main>', () => neverLowers('skeleton', 'skeleton.missing-main', (h) => h.replace('<body>', '<body><main>content</main>')));
  it('adding lang on <html>', () => neverLowers('skeleton', 'skeleton.missing-lang', (h) => h.replace('<html>', '<html lang="en">')));
  it('adding alt on <img>', () =>
    neverLowers('skeleton', 'skeleton.img-missing-alt', (h) => h.replace(/<img src="a\.png">/g, '<img src="a.png" alt="a">')));
});

describe('4c. circulatory monotonicity', () => {
  it('adding defer to a head script', () =>
    neverLowers('circulatory', 'circulatory.blocking-script', (h) => h.replace('<script src="a.js">', '<script src="a.js" defer>')));
  it('adding width/height to <img>', () =>
    neverLowers('circulatory', 'circulatory.img-no-dimensions', (h) => h.replace(/<img src="a\.png"/g, '<img width="10" height="10" src="a.png"')));
  it('adding loading="lazy" to <img>', () =>
    neverLowers('circulatory', 'circulatory.img-not-lazy', (h) => h.replace(/<img src="a\.png"/g, '<img loading="lazy" src="a.png"')));
});

describe('4d. nervous monotonicity', () => {
  it('adding viewport meta', () =>
    neverLowers('nervous', 'nervous.missing-viewport', (h) =>
      h.replace('<head>', '<head><meta name="viewport" content="width=device-width, initial-scale=1">')));
  it('adding <label for> to inputs', () =>
    neverLowers('nervous', 'nervous.input-no-label', (h) => {
      let i = 0;
      const withIds = h.replace(/<input type="text">/g, () => `<input id="f${i++}" type="text">`);
      const labels = Array.from({ length: i }, (_, k) => `<label for="f${k}">Field ${k}</label>`).join('');
      return i ? withIds.replace('<body>', '<body>' + labels) : h;
    }));
  it('adding aria-label to empty buttons', () =>
    neverLowers('nervous', 'nervous.button-no-name', (h) => h.replace(/<button><\/button>/g, '<button aria-label="Go"></button>')));
});

describe('5. preset corpses', () => {
  const r = (id: string) => run(CORPSES.find((c) => c.id === id)!.html);
  it('legacy-ecommerce vitality 25-35 DOA', () => {
    const x = r('legacy-ecommerce');
    expect(x.vitality).toBeGreaterThanOrEqual(25);
    expect(x.vitality).toBeLessThanOrEqual(35);
    expect(x.triage).toBe('DOA');
  });
  it('broken-saas vitality 55-65 CRITICAL', () => {
    const x = r('broken-saas');
    expect(x.vitality).toBeGreaterThanOrEqual(55);
    expect(x.vitality).toBeLessThanOrEqual(65);
    expect(x.triage).toBe('CRITICAL');
  });
  it('healthy-baseline vitality 92-98 STABLE', () => {
    const x = r('healthy-baseline');
    expect(x.vitality).toBeGreaterThanOrEqual(92);
    expect(x.vitality).toBeLessThanOrEqual(98);
    expect(x.triage).toBe('STABLE');
  });
});
