import fc from 'fast-check';
import { JSDOM } from 'jsdom';
import type { HtmlParser } from '../types';
import { analyze } from '../engine';

export const parser: HtmlParser = { parse: (h) => new JSDOM(h).window.document };

/** Analyze with a JSDOM window that is closed afterwards, so property runs do not leak memory. */
export function analyzeClosing(h: string) {
  const dom = new JSDOM(h);
  try {
    return analyze(h, { parse: () => dom.window.document });
  } finally {
    dom.window.close();
  }
}

const TAGS = ['div', 'span', 'p', 'a', 'img', 'h1', 'h2', 'h3', 'h4', 'ul', 'li', 'button', 'input', 'form', 'label', 'select', 'script', 'style', 'nav', 'header', 'main', 'section', 'table', 'td', 'textarea', 'title', 'meta', 'link', 'svg', 'b', 'i'];
const ATTRS = ['href', 'src', 'alt', 'width', 'height', 'loading', 'id', 'for', 'class', 'type', 'name', 'content', 'role', 'aria-label', 'rel', 'lang', 'async', 'defer', 'value'];

const text = fc.oneof(fc.string({ maxLength: 40 }), fc.string({ unit: "binary", maxLength: 20 }), fc.constantFrom('\0', 'click here', 'here', '<', '&amp;', '&#0;', ']]>', '<!--'));

const attr = fc.tuple(fc.constantFrom(...ATTRS), fc.oneof(fc.string({ maxLength: 20 }), fc.string({ minLength: 1000, maxLength: 3000 }))).map(([k, v]) => ` ${k}="${v.replace(/"/g, '&quot;')}"`);

const tagPiece = fc.oneof(
  fc.tuple(fc.constantFrom(...TAGS), fc.array(attr, { maxLength: 3 })).map(([t, a]) => `<${t}${a.join('')}>`),
  fc.constantFrom(...TAGS).map((t) => `</${t}>`),
  fc.constantFrom(...TAGS).map((t) => `<${t}`),
  text,
);

/** Tag soup: unclosed tags, stray closers, NULs, huge attributes. */
export const tagSoup = fc.array(tagPiece, { maxLength: 60 }).map((a) => a.join(''));

/** Structured, well-formed page with every optional part toggled. NO title, description or main. */
export const structuredBase = fc
  .record({
    lang: fc.boolean(),
    viewport: fc.boolean(),
    canonical: fc.boolean(),
    og: fc.boolean(),
    h1: fc.integer({ min: 0, max: 2 }),
    nav: fc.boolean(),
    header: fc.boolean(),
    imgs: fc.integer({ min: 0, max: 8 }),
    alt: fc.boolean(),
    links: fc.array(fc.constantFrom('click here', 'About us', 'here', ''), { maxLength: 6 }),
    inputs: fc.integer({ min: 0, max: 4 }),
    buttons: fc.array(fc.constantFrom('Go', ''), { maxLength: 3 }),
    para: fc.string({ maxLength: 300 }).map((s) => s.replace(/[<>&\0]/g, '')),
    blockingScript: fc.boolean(),
    ld: fc.constantFrom('none', 'good', 'bad'),
    divs: fc.integer({ min: 0, max: 40 }),
  })
  .map((c) => {
    const head = [
      c.viewport ? '<meta name="viewport" content="width=device-width, initial-scale=1">' : '',
      c.canonical ? '<link rel="canonical" href="https://example.com/">' : '',
      c.og ? '<meta property="og:title" content="t"><meta property="og:description" content="d"><meta property="og:image" content="i">' : '',
      c.blockingScript ? '<script src="a.js"></script>' : '',
      c.ld === 'good' ? '<script type="application/ld+json">{"a":1}</script>' : c.ld === 'bad' ? '<script type="application/ld+json">{oops</script>' : '',
    ].join('');
    const body = [
      c.header ? '<header>h</header>' : '',
      c.nav ? '<nav><a href="/x">Home page</a></nav>' : '',
      '<h1>x</h1>'.repeat(c.h1),
      '<div>'.repeat(c.divs) + c.para + '</div>'.repeat(c.divs),
      Array.from({ length: c.imgs }, () => (c.alt ? '<img src="a.png" alt="a">' : '<img src="a.png">')).join(''),
      c.links.map((l) => `<a href="/p">${l}</a>`).join(''),
      Array.from({ length: c.inputs }, () => '<input type="text">').join(''),
      c.buttons.map((b) => `<button>${b}</button>`).join(''),
    ].join('');
    return `<!doctype html><html${c.lang ? ' lang="en"' : ''}><head>${head}</head><body>${body}</body></html>`;
  });

export const anyHtml = fc.oneof(fc.string(), fc.string({ unit: "binary" }), tagSoup, structuredBase);

export const nested = (depth: number, tag = 'div') => `<${tag}>`.repeat(depth) + 'x' + `</${tag}>`.repeat(depth);
