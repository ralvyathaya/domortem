import type { ForensicFinding, OrganAnalyzer } from './types';
import { buildOrganReport, makeFinding } from './scoring';
import { snippet } from './snippet';

const OG_TAGS = ['og:title', 'og:description', 'og:image'];

function metaContent(doc: Document, attr: 'name' | 'property', value: string): string {
  for (const m of Array.from(doc.querySelectorAll('meta'))) {
    if ((m.getAttribute(attr) ?? '').trim().toLowerCase() === value) {
      return (m.getAttribute('content') ?? '').trim();
    }
  }
  return '';
}

export const analyzeBrain: OrganAnalyzer = (doc, rawHtml) => {
  const out: ForensicFinding[] = [];
  const add = (rule: string, sev: ForensicFinding['severity'], msg: string, ev?: string, fix?: string) =>
    out.push(makeFinding('brain', rule, sev, msg, ev, fix));

  const titleEl = doc.querySelector('title');
  const title = (titleEl?.textContent ?? '').trim();
  if (!title) {
    add('missing-title', 'critical', 'Page has no <title>.', snippet(doc.head), 'Add a <title> of 10-60 characters inside <head>.');
  } else if (title.length < 10 || title.length > 60) {
    add('title-length', 'warning', `Title is ${title.length} characters (ideal 10-60).`, snippet(titleEl), 'Rewrite the <title> to 10-60 characters.');
  }

  const desc = metaContent(doc, 'name', 'description');
  if (!desc) {
    add('missing-description', 'critical', 'Page has no meta description.', undefined, 'Add <meta name="description" content="..."> of 50-160 characters.');
  } else if (desc.length < 50 || desc.length > 160) {
    add('description-length', 'warning', `Meta description is ${desc.length} characters (ideal 50-160).`, undefined, 'Rewrite the meta description to 50-160 characters.');
  }

  for (const tag of OG_TAGS) {
    if (!metaContent(doc, 'property', tag)) {
      add('missing-og', 'warning', `Missing OpenGraph tag ${tag}.`, undefined, `Add <meta property="${tag}" content="...">.`);
    }
  }

  const canonical = Array.from(doc.querySelectorAll('link')).some(
    (l) =>
      (l.getAttribute('rel') ?? '').toLowerCase().split(/\s+/).includes('canonical') &&
      (l.getAttribute('href') ?? '').trim() !== '',
  );
  if (!canonical) {
    add('missing-canonical', 'warning', 'Page has no canonical link.', undefined, 'Add <link rel="canonical" href="https://..."> to <head>.');
  }

  const ld = Array.from(doc.querySelectorAll('script')).filter(
    (s) => (s.getAttribute('type') ?? '').trim().toLowerCase() === 'application/ld+json',
  );
  if (ld.length === 0) {
    add('missing-jsonld', 'warning', 'Page has no JSON-LD structured data.', undefined, 'Add a <script type="application/ld+json"> block with valid JSON.');
  } else {
    const bad = ld.find((s) => {
      try {
        JSON.parse(s.textContent ?? '');
        return false;
      } catch {
        return true;
      }
    });
    if (bad) {
      add('invalid-jsonld', 'critical', 'JSON-LD block is not valid JSON.', snippet(bad), 'Fix the JSON syntax inside the application/ld+json script.');
    }
  }

  // Body text excludes script/style content so inline bloat reads as low density.
  const bodyClone = doc.body;
  let textLen = 0;
  if (bodyClone) {
    const walker = doc.createTreeWalker(bodyClone, 4 /* SHOW_TEXT */);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const p = n.parentElement?.tagName;
      if (p === 'SCRIPT' || p === 'STYLE') continue;
      textLen += (n.textContent ?? '').replace(/\s+/g, ' ').trim().length;
    }
  }
  if (textLen / Math.max(rawHtml.length, 1) < 0.1) {
    add('low-content-density', 'warning', 'Text makes up under 10% of the markup.', undefined, 'Cut redundant markup, inline CSS and scripts, or add real content.');
  }

  return buildOrganReport('brain', out);
};
