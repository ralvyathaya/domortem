import type { ForensicFinding, OrganAnalyzer } from './types';
import { MAX_PER_RULE, buildOrganReport, makeFinding } from './scoring';
import { snippet } from './snippet';

const NON_LABELLED = new Set(['hidden', 'submit', 'button', 'reset', 'image']);
const GENERIC = new Set(['click here', 'here', 'click']);

function hasAttrText(el: Element, ...attrs: string[]): boolean {
  return attrs.some((a) => (el.getAttribute(a) ?? '').trim() !== '');
}

function accessibleText(el: Element): string {
  let t = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
  if (!t) {
    t = Array.from(el.querySelectorAll('img[alt]'))
      .map((i) => i.getAttribute('alt') ?? '')
      .join('')
      .trim();
  }
  return t;
}

export const analyzeNervous: OrganAnalyzer = (doc) => {
  const out: ForensicFinding[] = [];
  const add = (rule: string, sev: ForensicFinding['severity'], msg: string, ev?: string, fix?: string) =>
    out.push(makeFinding('nervous', rule, sev, msg, ev, fix));

  const labelFor = new Set(
    Array.from(doc.querySelectorAll('label[for]')).map((l) => l.getAttribute('for') ?? ''),
  );
  Array.from(doc.querySelectorAll('input, select, textarea'))
    .filter((el) => {
      if (el.tagName === 'INPUT' && NON_LABELLED.has((el.getAttribute('type') ?? '').toLowerCase())) return false;
      if (hasAttrText(el, 'aria-label', 'aria-labelledby')) return false;
      const id = el.getAttribute('id');
      if (id && labelFor.has(id)) return false;
      return !el.closest('label');
    })
    .slice(0, MAX_PER_RULE)
    .forEach((el) =>
      add('input-no-label', 'critical', 'Form control has no label.', snippet(el), 'Add a <label for="id"> or an aria-label to the control.'),
    );

  Array.from(doc.querySelectorAll('a[href]'))
    .filter((a) => {
      const href = (a.getAttribute('href') ?? '').trim();
      const text = accessibleText(a).toLowerCase();
      if (href === '#') return true;
      if (hasAttrText(a, 'aria-label')) return false;
      return text === '' || GENERIC.has(text);
    })
    .slice(0, MAX_PER_RULE)
    .forEach((a) =>
      add('generic-link', 'warning', 'Link text is empty or generic.', snippet(a), 'Use descriptive link text and a real href.'),
    );

  Array.from(
    doc.querySelectorAll('button, [role="button"], input[type="button"], input[type="submit"], input[type="reset"]'),
  )
    .filter((b) => {
      if (hasAttrText(b, 'aria-label', 'aria-labelledby', 'title')) return false;
      if (b.tagName === 'INPUT') return !hasAttrText(b, 'value');
      return accessibleText(b) === '';
    })
    .slice(0, MAX_PER_RULE)
    .forEach((b) =>
      add('button-no-name', 'critical', 'Button has no accessible name.', snippet(b), 'Add visible text or an aria-label to the button.'),
    );

  const vp = Array.from(doc.querySelectorAll('meta')).find(
    (m) =>
      (m.getAttribute('name') ?? '').toLowerCase() === 'viewport' &&
      (m.getAttribute('content') ?? '').trim() !== '',
  );
  if (!vp) {
    add('missing-viewport', 'critical', 'Page has no viewport meta tag.', undefined, 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.');
  }

  return buildOrganReport('nervous', out);
};
