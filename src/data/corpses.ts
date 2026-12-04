import type { Corpse } from '../forensics/types';

// Self-contained HTML documents. No network requests: image src values are inline data URIs.
const PX = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// One shop, two states. The dead page and the resurrected page share these products and copy.
const SHOP = 'Mega Deals Outlet';
const TAGLINE = 'Cheap gear, shipped fast. Free returns on every order for 30 days.';
const PRODUCTS: ReadonlyArray<readonly [name: string, price: string, blurb: string]> = [
  ['Trail Runner Shoes', '$49.99', 'Light mesh shoes with a grippy sole for road and trail.'],
  ['Insulated Water Bottle', '$19.99', 'Keeps drinks cold for 24 hours or hot for 12.'],
  ['Canvas Weekender Bag', '$59.99', 'Roomy cotton canvas bag with a leather handle.'],
  ['Wireless Earbuds', '$29.99', 'Six hours of playback and a pocket charging case.'],
  ['Merino Wool Socks', '$14.99', 'Soft, warm socks that stay fresh all day.'],
  ['Compact Umbrella', '$12.99', 'Folds to the size of a phone and survives strong wind.'],
  ['Desk Lamp', '$34.99', 'Dimmable LED lamp with three color temperatures.'],
  ['Travel Mug', '$16.99', 'Leak-proof lid and a grip that fits any cup holder.'],
  ['Yoga Mat', '$24.99', 'Non-slip 6 mm mat with a carry strap.'],
  ['Laptop Sleeve', '$22.99', 'Padded sleeve that fits most 13 and 14 inch laptops.'],
  ['Bamboo Cutting Board', '$27.99', 'Sturdy board with a juice groove, easy to clean.'],
  ['Cotton Bath Towel', '$18.99', 'Thick, absorbent towel that dries quickly.'],
];
const TITLE = `${SHOP} - Everyday Gear at Honest Prices`;
const DESC = `${SHOP} sells everyday gear at honest prices: shoes, bags, bottles, home goods and more, with free returns for 30 days.`;

/** The dead shop: table layout, spacer cells, blocking scripts, unlabeled controls. */
function legacyEcommerce(): string {
  const css = range(240)
    .map((i) => `.item-${i}{color:#${(i * 2654435).toString(16).padStart(6, '0').slice(0, 6)};margin:${i % 9}px;padding:${i % 7}px;font-family:Arial,Helvetica,sans-serif}`)
    .join('\n');
  const js = range(220)
    .map((i) => `function track${i}(a,b){var x=document.getElementById('p'+${i});if(x){x.style.display=(a>b)?'block':'none';}return a+b+${i};}`)
    .join('\n');
  const rows = PRODUCTS.map(
    ([name, price, blurb], i) =>
      `<tr class="item-${i}"><td><img src="${PX}"></td><td><font size="2"><b>${name}</b><br>${blurb}</font></td><td><font size="2">${price}</font></td><td><a href="/cart">Buy now</a></td></tr>`,
  ).join('\n');
  const spacers = range(950)
    .map(() => `<tr><td><img src="${PX}"></td></tr>`)
    .join('');
  const nested = range(36).map(() => '<div>').join('') + `<font size="3">${TAGLINE}</font>` + range(36).map(() => '</div>').join('');
  return `<html lang="en">
<head>
<title>${SHOP}</title>
${range(6).map((i) => `<script src="https://cdn.example.com/vendor/lib${i}.js"></script>`).join('\n')}
<style>
${css}
</style>
<script>
${js}
</script>
</head>
<body bgcolor="#ffffcc">
<table width="100%" border="1"><tr><td>
<marquee>Welcome to ${SHOP}</marquee>
<a href="#"><img src="${PX}"></a>
</td></tr></table>
<header><h1><font size="5">${SHOP}</font></h1><nav><a href="/">Home</a> <a href="/products">All products</a> <a href="/returns">Free returns</a></nav></header>
<form action="/search"><input type="text" name="s"><button type="submit">Search</button></form>
${nested}
<table width="100%" cellpadding="2">
${rows}
</table>
<table width="100%">${spacers}</table>
<font size="1">Copyright ${SHOP}</font>
</body>
</html>`;
}

/** Same shop, defects fixed. Same products, copy and layout order. */
function resurrectedReference(): string {
  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: SHOP,
    itemListElement: PRODUCTS.map(([name], i) => ({ '@type': 'ListItem', position: i + 1, name })),
  });
  const cards = PRODUCTS.map(
    ([name, price, blurb]) => `<article>
<img src="${PX}" alt="${name}" width="120" height="120" loading="lazy">
<h3>${name}</h3>
<p>${blurb}</p>
<p>${price}</p>
<a href="/products/${slug(name)}">Buy now</a>
</article>`,
  ).join('\n');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${TITLE}</title>
<meta name="description" content="${DESC}">
<meta property="og:title" content="${TITLE}">
<meta property="og:description" content="${DESC}">
<meta property="og:image" content="https://megadeals.example.com/og.png">
<link rel="canonical" href="https://megadeals.example.com/">
<script type="application/ld+json">${ld}</script>
<script src="/shop.js" defer></script>
<style>body{font-family:system-ui;max-width:60rem;margin:0 auto;padding:1rem;line-height:1.5}article{display:inline-block;width:14rem;vertical-align:top}</style>
</head>
<body>
<header>
<nav aria-label="Primary"><a href="/">Home</a> <a href="/products">All products</a> <a href="/returns">Free returns</a></nav>
<p>Welcome to ${SHOP}</p>
<a href="/"><img src="${PX}" alt="${SHOP} logo" width="160" height="48"></a>
</header>
<main>
<h1>${SHOP}</h1>
<p>${TAGLINE}</p>
<form action="/search" role="search">
<label for="s">Search products</label><input id="s" type="search" name="s">
<button type="submit">Search</button>
</form>
<h2>Products</h2>
${cards}
</main>
<footer><p>Copyright ${SHOP}</p></footer>
</body>
</html>`;
}

function brokenSaas(): string {
  const features = ['Sync', 'Share', 'Search', 'Secure'].map(
    (t) => `<div class="card"><img src="${PX}" width="48" height="48" alt=""><h2>${t}</h2><p>${t} everything across your team with a single click and no setup required.</p></div>`,
  );
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Flowly - Team Workflows</title>
<meta name="description" content="Flowly brings tasks, docs and chat into one calm place so your team can finish projects together.">
<meta property="og:title" content="Flowly - Team Workflows">
<link rel="canonical" href="https://flowly.example.com/">
<script src="https://cdn.example.com/analytics.js"></script>
<style>body{font-family:system-ui;margin:0}.hero{padding:64px;background:#111;color:#fff}.card{padding:16px;border:1px solid #ddd}</style>
</head>
<body>
<header><nav><a href="/">Flowly</a> <a href="/pricing">Pricing</a> <a href="/docs">Docs</a></nav></header>
<main>
<section class="hero">
<h1>Ship work faster</h1>
<h1>Meet your new team space</h1>
<p>Flowly brings tasks, docs and chat into one calm place so your team stops chasing updates and starts finishing projects together.</p>
<img src="${PX}" alt="Flowly dashboard preview">
<a href="#">Learn more</a>
</section>
<section>
<h3>Everything in one place</h3>
${features.join('\n')}
</section>
<section>
<h2>Get early access</h2>
<form action="/signup">
<input type="email" name="email" placeholder="Work email">
<input type="text" name="company" placeholder="Company">
<label for="plan">Plan</label><select id="plan" name="plan"><option>Starter</option></select>
<button type="submit">Join the waitlist</button>
</form>
<p><a href="/terms">Terms of service</a> and <a href="/privacy">privacy policy</a> apply to all signups.</p>
</section>
</main>
<footer><p>Flowly Inc. All rights reserved. Built for teams that ship.</p></footer>
</body>
</html>`;
}

export const CORPSES: Corpse[] = [
  {
    id: 'legacy-ecommerce',
    label: 'DOA E-Commerce Corpse',
    tagline: 'Table layouts, blocking scripts and 3000+ elements. Time of death: 2009.',
    html: legacyEcommerce(),
  },
  {
    id: 'broken-saas',
    label: 'Critical SaaS Landing',
    tagline: 'Looks modern, hides its wounds from search engines and screen readers.',
    html: brokenSaas(),
  },
  {
    id: 'healthy-baseline',
    label: 'Resurrected Reference Site',
    tagline: 'The same shop, with every defect fixed. Compare it to the corpse.',
    html: resurrectedReference(),
  },
];

