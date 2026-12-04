import { describe, it, expect, vi } from 'vitest';
import fc from 'fast-check';
import { analyze } from '../engine';
import { buildDeathCertificate, buildResurrectSpec } from '../resurrectionSpec';
import { CORPSES } from '../../data/corpses';
import type { AutopsyReport, OrganId, Triage } from '../types';
import { analyzeClosing, anyHtml, nested, parser, structuredBase, tagSoup } from './arbitraries';

const ORGANS: OrganId[] = ['brain', 'skeleton', 'circulatory', 'nervous'];
const RANK = { fatal: 0, critical: 1, warning: 2, healthy: 3 } as const;
const BANDS: Record<Triage, [number, number]> = { DOA: [0, 0], CRITICAL: [120, 160], UNSTABLE: [90, 110], STABLE: [60, 75] };
const run = (h: string) => analyzeClosing(h);
const N = { numRuns: 200 };
// Heavy jsdom properties exceed the 5 s default under load.
vi.setConfig({ testTimeout: 180_000 });
const HEAVY = { numRuns: 50 };

function expectValid(r: AutopsyReport) {
  expect(r.caseNumber).toMatch(/^CRN-[0-9a-f]{6}$/);
  expect(Number.isInteger(r.vitality)).toBe(true);
  expect(r.vitality).toBeGreaterThanOrEqual(0);
  expect(r.vitality).toBeLessThanOrEqual(100);
  for (const o of ORGANS) {
    const s = r.organs[o].score;
    expect(r.organs[o].organ).toBe(o);
    expect(Number.isInteger(s)).toBe(true);
    expect(s).toBeGreaterThanOrEqual(0);
    expect(s).toBeLessThanOrEqual(100);
    expect(Array.isArray(r.organs[o].findings)).toBe(true);
  }
  const expected: Triage = r.vitality < 40 ? 'DOA' : r.vitality < 65 ? 'CRITICAL' : r.vitality < 85 ? 'UNSTABLE' : 'STABLE';
  expect(r.triage).toBe(expected);
  const [lo, hi] = BANDS[r.triage];
  expect(Number.isInteger(r.bpm)).toBe(true);
  expect(r.bpm).toBeGreaterThanOrEqual(lo);
  expect(r.bpm).toBeLessThanOrEqual(hi);
  expect(typeof r.causeOfDeath).toBe('string');
  expect(Array.isArray(r.findings)).toBe(true);
}

describe('1. crash-freedom', () => {
  it('arbitrary strings', () => {
    fc.assert(fc.property(fc.oneof(fc.string(), fc.string({ unit: "grapheme" }), fc.string({ unit: 'binary' })), (s) => expectValid(run(s))), N);
  });
  it('tag soup', () => {
    fc.assert(fc.property(tagSoup, (s) => expectValid(run(s))), HEAVY);
  });
  it('NUL characters everywhere', () => {
    fc.assert(fc.property(fc.array(fc.constantFrom('\0', '<', 'a', '>', '"', '='), { maxLength: 200 }).map((a) => a.join('')), (s) => expectValid(run(s))), N);
  });
  it('empty and whitespace only', () => {
    expectValid(run(''));
    fc.assert(fc.property(fc.array(fc.constantFrom(' ', '\n', '\t', '\r', '\u00a0', '\u2028'), { maxLength: 100 }).map((a) => a.join('')), (s) => expectValid(run(s))), N);
  });
  it('deeply nested DOMs (up to 2000)', () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 2000 }), fc.constantFrom('div', 'span', 'b', 'section'), (d, t) => expectValid(run(nested(d, t)))), { numRuns: 15 });
    expectValid(run(nested(2000)));
  });
  it('very wide DOMs', () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 6000 }), (w) => expectValid(run('<ul>' + '<li>a</li>'.repeat(w) + '</ul>'))), { numRuns: 8 });
  });
  it('2MB+ input', () => {
    expectValid(run('<p>x</p>'.repeat(300_000)));
    expectValid(run('a'.repeat(2 * 1024 * 1024 + 5000)));
    // jsdom's parser is quadratic on unclosed nesting (20k levels ~ 40s), so 450k
    // never finishes. Browsers cap tree depth (Blink: 512), so 3k is the real-world ceiling.
    expectValid(run('<div>'.repeat(3_000) + 'x'.repeat(2 * 1024 * 1024)));
  }, 120_000);
  it('non-string input does not throw', () => {
    for (const v of [undefined, null, 5, {}] as unknown[]) expectValid(analyze(v as string, parser));
  });
  it('a throwing parser still yields a valid report', () => {
    expectValid(analyze('<p>', { parse: () => { throw new Error('boom'); } }));
  });
});

describe('2. bounded scoring', () => {
  it('scores, triage, bpm, caseNumber on all input kinds', () => {
    fc.assert(fc.property(anyHtml, (s) => expectValid(run(s))), HEAVY);
  });
});

describe('3. determinism', () => {
  it('analyze is deterministic', () => {
    fc.assert(fc.property(anyHtml, (s) => {
      expect(run(s)).toEqual(run(s));
    }), HEAVY);
  });
  it('spec and certificate are deterministic strings', () => {
    fc.assert(
      fc.property(anyHtml, (s) => {
        const a = run(s);
        const b = run(s);
        const sp = buildResurrectSpec(a);
        const dc = buildDeathCertificate(a);
        expect(typeof sp).toBe('string');
        expect(typeof dc).toBe('string');
        expect(sp).toBe(buildResurrectSpec(b));
        expect(dc).toBe(buildDeathCertificate(b));
        expect(dc).toContain(a.caseNumber);
      }),
      HEAVY,
    );
  });
});

describe('4. monotonicity', () => {
  const TITLE = '<title>A reasonable page title</title>';
  const DESC = '<meta name="description" content="A description of the page that is comfortably within the ideal length range.">';
  const MAIN = '<main>content</main>';
  const bases = fc.oneof(structuredBase, tagSoup, fc.string(), fc.constant(''), fc.constant('<html'), fc.constant('<div><span>'));

  it('adding <title> never lowers brain', () => {
    fc.assert(
      fc.property(bases, (base) => {
        const before = run(base);
        fc.pre(before.organs.brain.findings.some((f) => f.id === 'brain.missing-title'));
        expect(run(TITLE + base).organs.brain.score).toBeGreaterThanOrEqual(before.organs.brain.score);
      }),
      N,
    );
  });
  it('adding meta description never lowers brain', () => {
    fc.assert(
      fc.property(bases, (base) => {
        const before = run(base);
        fc.pre(before.organs.brain.findings.some((f) => f.id === 'brain.missing-description'));
        expect(run(DESC + base).organs.brain.score).toBeGreaterThanOrEqual(before.organs.brain.score);
      }),
      N,
    );
  });
  it('adding <main> never lowers skeleton', () => {
    fc.assert(
      fc.property(bases, (base) => {
        const before = run(base);
        fc.pre(before.organs.skeleton.findings.some((f) => f.id === 'skeleton.missing-main'));
        expect(run(MAIN + base).organs.skeleton.score).toBeGreaterThanOrEqual(before.organs.skeleton.score);
      }),
      N,
    );
  });
  it('adding all three into a structured page via <head>/<body> insertion never lowers scores', () => {
    fc.assert(
      fc.property(structuredBase, (base) => {
        const before = run(base);
        const after = run(base.replace('<head>', '<head>' + TITLE + DESC).replace('<body>', '<body>' + MAIN));
        expect(after.organs.brain.score).toBeGreaterThanOrEqual(before.organs.brain.score);
        expect(after.organs.skeleton.score).toBeGreaterThanOrEqual(before.organs.skeleton.score);
      }),
      N,
    );
  });
});

describe('5. extras', () => {
  it('findings sorted worst-first', () => {
    fc.assert(
      fc.property(anyHtml, (s) => {
        const f = run(s).findings;
        for (let i = 1; i < f.length; i++) expect(RANK[f[i - 1].severity]).toBeLessThanOrEqual(RANK[f[i].severity]);
      }),
      HEAVY,
    );
  });
  it('report findings equal the union of organ findings', () => {
    fc.assert(
      fc.property(anyHtml, (s) => {
        const r = run(s);
        expect(r.findings.length).toBe(ORGANS.reduce((n, o) => n + r.organs[o].findings.length, 0));
      }),
      HEAVY,
    );
  });
  it('every non-healthy finding id appears in the resurrect spec', () => {
    fc.assert(
      fc.property(anyHtml, (s) => {
        const r = run(s);
        const spec = buildResurrectSpec(r);
        for (const f of r.findings) if (f.severity !== 'healthy') expect(spec).toContain(f.id);
      }),
      HEAVY,
    );
  });
  it('preset corpses land in the right triage', () => {
    const t = (id: string) => run(CORPSES.find((c) => c.id === id)!.html);
    expect(t('legacy-ecommerce').triage).toBe('DOA');
    expect(['CRITICAL', 'UNSTABLE']).toContain(t('broken-saas').triage);
    expect(t('healthy-baseline').triage).toBe('STABLE');
    expect(t('healthy-baseline').vitality).toBeGreaterThan(t('broken-saas').vitality);
    expect(t('broken-saas').vitality).toBeGreaterThanOrEqual(t('legacy-ecommerce').vitality);
  });
});
