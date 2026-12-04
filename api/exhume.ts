// DOMortem exhume: Vercel serverless fetch proxy. POST /api/exhume with JSON {url}.
// 200 { html, finalUrl, status, fetchTimeMs } or { error: { code, message } }.
import { lookup } from 'node:dns/promises';

export type ExhumeCode =
  | 'METHOD_NOT_ALLOWED'
  | 'INVALID_BODY'
  | 'INVALID_URL'
  | 'BLOCKED_HOST'
  | 'TIMEOUT'
  | 'TOO_LARGE'
  | 'UPSTREAM_ERROR';

export interface ExhumeSuccess {
  html: string;
  finalUrl: string;
  status: number;
  fetchTimeMs: number;
}
export interface ExhumeFailure {
  error: { code: ExhumeCode; message: string };
}
export type ExhumeResult = ExhumeSuccess | ExhumeFailure;

export type UrlValidation =
  | { ok: true; url: URL }
  | { ok: false; code: 'INVALID_URL' | 'BLOCKED_HOST'; message: string };

export const MAX_BYTES = 1.5 * 1024 * 1024;
export const TIMEOUT_MS = 5000;
export const MAX_REDIRECTS = 3;
const MAX_URL_LENGTH = 2048;
const MAX_BODY_CHARS = 8192;

export const STATUS: Record<ExhumeCode, number> = {
  METHOD_NOT_ALLOWED: 405,
  INVALID_BODY: 400,
  INVALID_URL: 400,
  BLOCKED_HOST: 400,
  TOO_LARGE: 413,
  TIMEOUT: 504,
  UPSTREAM_ERROR: 502,
};
function isBlockedIPv4(ip: string): boolean {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  if (!m) return true; // unparseable: fail closed
  const [a, b, c, d] = m.slice(1).map(Number);
  if ([a, b, c, d].some((n) => n > 255)) return true;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && c === 0) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

/** True for loopback, private, link-local, multicast and reserved IPs (v4 or v6). */
export function isBlockedIp(raw: string): boolean {
  const ip = raw.replace(/^\[|\]$/g, '').toLowerCase();
  if (!ip.includes(':')) return isBlockedIPv4(ip);
  const mapped = /^::ffff:(.+)$/.exec(ip);
  if (mapped) {
    const rest = mapped[1];
    if (rest.includes('.')) return isBlockedIPv4(rest);
    const h = rest.split(':').map((x) => parseInt(x, 16));
    if (h.length !== 2 || h.some((n) => Number.isNaN(n))) return true;
    return isBlockedIPv4(`${h[0] >> 8}.${h[0] & 255}.${h[1] >> 8}.${h[1] & 255}`);
  }
  if (ip.startsWith('::')) return true; // unspecified, loopback, v4-compatible
  const first = parseInt(ip.split(':')[0] || '0', 16);
  if (Number.isNaN(first)) return true;
  return (
    (first & 0xfe00) === 0xfc00 || // unique local fc00::/7
    (first & 0xffc0) === 0xfe80 || // link-local fe80::/10
    (first & 0xff00) === 0xff00 || // multicast
    first === 0x64 // 64:ff9b NAT64
  );
}

/** Pure URL check: scheme, credentials, and host name / IP literal. No DNS. */
export function validateExhumeUrl(raw: string): UrlValidation {
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > MAX_URL_LENGTH) {
    return { ok: false, code: 'INVALID_URL', message: 'Enter a valid http(s) URL.' };
  }
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return { ok: false, code: 'INVALID_URL', message: 'Enter a valid http(s) URL.' };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, code: 'INVALID_URL', message: 'Only http and https URLs are allowed.' };
  }
  if (url.username || url.password) {
    return { ok: false, code: 'INVALID_URL', message: 'URLs with credentials are not allowed.' };
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  const isIpLiteral = host.includes(':') || /^\d+(\.\d+){3}$/.test(host);
  const blockedName =
    host === '' ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localdomain') ||
    (!isIpLiteral && !host.includes('.'));
  if (blockedName || (isIpLiteral && isBlockedIp(host))) {
    return { ok: false, code: 'BLOCKED_HOST', message: 'That host is not allowed.' };
  }
  return { ok: true, url };
}

export type Resolver = (hostname: string) => Promise<string[]>;

const defaultResolver: Resolver = async (hostname) =>
  (await lookup(hostname, { all: true })).map((r) => r.address);

function fail(code: ExhumeCode, message: string): ExhumeFailure {
  return { error: { code, message } };
}

async function readCapped(res: Response): Promise<string | 'TOO_LARGE'> {
  const declared = Number(res.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > MAX_BYTES) return 'TOO_LARGE';
  if (!res.body) return '';
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await reader.cancel();
      return 'TOO_LARGE';
    }
    chunks.push(value);
  }
  const buf = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    buf.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder('utf-8').decode(buf);
}

/**
 * Fetch a public page as HTML. Re-validates every redirect hop (max 3).
 * shortcut: DNS is resolved here and again by fetch, so a rebinding host could
 * slip through; pin the resolved IP with a custom agent if this goes public-scale.
 */
export async function exhume(
  rawUrl: string,
  fetchImpl: typeof fetch = fetch,
  resolve: Resolver = defaultResolver,
): Promise<ExhumeResult> {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    let current = rawUrl;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const v = validateExhumeUrl(current);
      if (!v.ok) return fail(v.code, v.message);
      const host = v.url.hostname.replace(/^\[|\]$/g, '');
      if (!host.includes(':') && !/^\d+(\.\d+){3}$/.test(host)) {
        let addrs: string[];
        try {
          addrs = await resolve(host);
        } catch {
          return fail('UPSTREAM_ERROR', 'Could not resolve that host.');
        }
        if (addrs.length === 0 || addrs.some(isBlockedIp)) {
          return fail('BLOCKED_HOST', 'That host is not allowed.');
        }
      }
      const res = await fetchImpl(v.url, {
        redirect: 'manual',
        signal: controller.signal,
        headers: { accept: 'text/html', 'user-agent': 'DOMortem-exhume/1.0' },
      });
      if ([301, 302, 303, 307, 308].includes(res.status)) {
        const loc = res.headers.get('location');
        await res.body?.cancel();
        if (!loc) return fail('UPSTREAM_ERROR', 'Redirect without a location.');
        try {
          current = new URL(loc, v.url).toString();
        } catch {
          return fail('UPSTREAM_ERROR', 'Bad redirect location.');
        }
        continue;
      }
      if (!res.ok) {
        await res.body?.cancel();
        return fail('UPSTREAM_ERROR', `The site answered with status ${res.status}.`);
      }
      const type = (res.headers.get('content-type') ?? '').toLowerCase();
      if (type && !/text\/html|application\/xhtml/.test(type)) {
        await res.body?.cancel();
        return fail('UPSTREAM_ERROR', 'The URL did not return an HTML page.');
      }
      const body = await readCapped(res);
      if (body === 'TOO_LARGE') return fail('TOO_LARGE', 'The page is larger than 1.5 MB.');
      return { html: body, finalUrl: v.url.toString(), status: res.status, fetchTimeMs: Date.now() - started };
    }
    return fail('UPSTREAM_ERROR', 'Too many redirects.');
  } catch (err) {
    if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
      return fail('TIMEOUT', 'The site took longer than 5 seconds to answer.');
    }
    return fail('UPSTREAM_ERROR', 'Could not reach that site.');
  } finally {
    clearTimeout(timer);
  }
}

interface Req {
  method?: string;
  body?: unknown;
}
interface Res {
  statusCode: number;
  setHeader(name: string, value: string): void;
  end(body: string): void;
}

/** Vercel parses JSON bodies into req.body; the dev middleware does the same. */
export function extractUrl(body: unknown): string | null {
  let b = body;
  if (typeof b === 'string') {
    if (b.length > MAX_BODY_CHARS) return null;
    try {
      b = JSON.parse(b);
    } catch {
      return null;
    }
  }
  if (typeof b !== 'object' || b === null) return null;
  const u = (b as { url?: unknown }).url;
  return typeof u === 'string' ? u : null;
}

export default async function handler(req: Req, res: Res): Promise<void> {
  const send = (status: number, body: ExhumeResult) => {
    res.statusCode = status;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.setHeader('cache-control', 'no-store');
    res.end(JSON.stringify(body));
  };
  if (req.method !== 'POST') {
    res.setHeader('allow', 'POST');
    send(405, fail('METHOD_NOT_ALLOWED', 'Use POST with a JSON body {"url": "https://..."}.'));
    return;
  }
  const url = extractUrl(req.body);
  if (url === null) {
    send(400, fail('INVALID_BODY', 'Send JSON like {"url": "https://example.com"}.'));
    return;
  }
  const result = await exhume(url);
  send('error' in result ? STATUS[result.error.code] : 200, result);
}
