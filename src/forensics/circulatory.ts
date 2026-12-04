import type { ForensicFinding, OrganAnalyzer } from './types';
import { MAX_PER_RULE, buildOrganReport, makeFinding } from './scoring';
import { snippet } from './snippet';

/** Max element depth (root = 1), iterative so deep input cannot overflow the stack. */
function maxDepth(root: Element): number {
  let el: Element = root;
  let depth = 1;
  let max = 1;
  for (;;) {
    if (depth > max) max = depth;
    const child = el.firstElementChild;
    if (child) {
      el = child;
      depth++;
      continue;
    }
    while (el !== root && !el.nextElementSibling) {
      el = el.parentElement as Element;
      depth--;
    }
    if (el === root) return max;
    el = el.nextElementSibling as Element;
  }
}

export const analyzeCirculatory: OrganAnalyzer = (doc) => {
  const out: ForensicFinding[] = [];
  const add = (rule: string, sev: ForensicFinding['severity'], msg: string, ev?: string, fix?: string) =>
    out.push(makeFinding('circulatory', rule, sev, msg, ev, fix));

  const nodes = doc.querySelectorAll('*').length;
  if (nodes > 3000) {
    add('dom-too-large', 'fatal', `DOM has ${nodes} elements (limit 3000).`, undefined, 'Paginate or virtualize content and remove wrapper elements.');
  } else if (nodes > 1500) {
    add('dom-too-large', 'warning', `DOM has ${nodes} elements (recommended under 1500).`, undefined, 'Reduce the element count by removing wrapper elements.');
  }

  const depth = doc.documentElement ? maxDepth(doc.documentElement) : 0;
  if (depth > 32) {
    add('deep-nesting', 'critical', `DOM nests ${depth} levels deep (limit 32).`, undefined, 'Flatten wrapper elements to under 20 levels.');
  } else if (depth > 20) {
    add('deep-nesting', 'warning', `DOM nests ${depth} levels deep (recommended under 20).`, undefined, 'Flatten wrapper elements to under 20 levels.');
  }

  Array.from(doc.querySelectorAll('head script[src]'))
    .filter(
      (s) =>
        !s.hasAttribute('async') &&
        !s.hasAttribute('defer') &&
        (s.getAttribute('type') ?? '').toLowerCase() !== 'module',
    )
    .slice(0, MAX_PER_RULE)
    .forEach((s) =>
      add('blocking-script', 'critical', 'Render-blocking <script> in <head>.', snippet(s), 'Add defer (or async) to the script, or move it to the end of <body>.'),
    );

  let inline = 0;
  for (const el of Array.from(doc.querySelectorAll('style, script:not([src])'))) {
    inline += (el.textContent ?? '').length;
  }
  if (inline > 50 * 1024) {
    add('inline-bloat', 'warning', `Inline <style>/<script> totals ${Math.round(inline / 1024)} KB (limit 50 KB).`, undefined, 'Move inline CSS and JS into cacheable external files.');
  }

  const imgs = Array.from(doc.querySelectorAll('img'));
  imgs
    .filter((i) => !i.hasAttribute('width') || !i.hasAttribute('height'))
    .slice(0, MAX_PER_RULE)
    .forEach((i) =>
      add('img-no-dimensions', 'warning', 'Image lacks width/height attributes.', snippet(i), 'Add width and height to reserve layout space.'),
    );
  imgs
    .filter((i) => (i.getAttribute('loading') ?? '').toLowerCase() !== 'lazy')
    .slice(0, MAX_PER_RULE)
    .forEach((i) =>
      add('img-not-lazy', 'warning', 'Image is not lazy-loaded.', snippet(i), 'Add loading="lazy" to below-the-fold images.'),
    );

  return buildOrganReport('circulatory', out);
};
