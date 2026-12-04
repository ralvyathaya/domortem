import type { ForensicFinding, OrganAnalyzer } from './types';
import { MAX_PER_RULE, buildOrganReport, makeFinding } from './scoring';
import { snippet } from './snippet';

export const analyzeSkeleton: OrganAnalyzer = (doc) => {
  const out: ForensicFinding[] = [];
  const add = (rule: string, sev: ForensicFinding['severity'], msg: string, ev?: string, fix?: string) =>
    out.push(makeFinding('skeleton', rule, sev, msg, ev, fix));

  if (!(doc.documentElement?.getAttribute('lang') ?? '').trim()) {
    add('missing-lang', 'critical', '<html> has no lang attribute.', undefined, 'Add lang="en" (or the page language) to <html>.');
  }

  const h1s = doc.querySelectorAll('h1');
  if (h1s.length === 0) {
    add('missing-h1', 'critical', 'Page has no <h1>.', undefined, 'Add exactly one <h1> describing the page.');
  } else if (h1s.length > 1) {
    add('multiple-h1', 'warning', `Page has ${h1s.length} <h1> elements.`, snippet(h1s[1]), 'Keep one <h1>; demote the others to <h2>.');
  }

  let prev = 0;
  let skips = 0;
  for (const h of Array.from(doc.querySelectorAll('h1,h2,h3,h4,h5,h6'))) {
    const level = Number(h.tagName.charAt(1));
    if (prev && level > prev + 1 && skips < MAX_PER_RULE) {
      skips++;
      add('heading-skip', 'warning', `Heading jumps from h${prev} to h${level}.`, snippet(h), `Use <h${prev + 1}> here instead of <h${level}>.`);
    }
    prev = level;
  }

  if (!doc.querySelector('main, [role="main"]')) {
    add('missing-main', 'critical', 'Page has no <main> landmark.', undefined, 'Wrap the primary content in <main>.');
  }
  if (!doc.querySelector('nav, [role="navigation"]')) {
    add('missing-nav', 'warning', 'Page has no <nav> landmark.', undefined, 'Wrap site navigation links in <nav>.');
  }
  if (!doc.querySelector('header, [role="banner"]')) {
    add('missing-header', 'warning', 'Page has no <header> landmark.', undefined, 'Add a <header> for the site banner.');
  }

  Array.from(doc.querySelectorAll('img'))
    .filter((i) => !i.hasAttribute('alt'))
    .slice(0, MAX_PER_RULE)
    .forEach((i) =>
      add('img-missing-alt', 'warning', 'Image has no alt attribute.', snippet(i), 'Add a descriptive alt (or alt="" if decorative).'),
    );

  return buildOrganReport('skeleton', out);
};
