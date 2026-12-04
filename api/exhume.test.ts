import { describe, it, expect, vi } from 'vitest';
import fc from 'fast-check';
import handler, { validateExhumeUrl, isBlockedIp, exhume, extractUrl, MAX_BYTES } from './exhume.ts';

const publicDns = async () => ['93.184.216.34'];
const htmlRes = (body: string, init: ResponseInit = {}) =>
  new Response(body, { status: 200, headers: { 'content-type': 'text/html' }, ...init });

function call(method: string, body?: unknown) {
  const out = { statusCode: 0, headers: {} as Record<string, string>, body: '' };
  const res = {
    get statusCode() { return out.statusCode; },
    set statusCode(v: number) { out.statusCode = v; },
    setHeader: (k: string, v: string) => { out.headers[k] = v; },
    end: (b: string) => { out.body = b; },
  };
  return handler({ method, body }, res).then(() => ({ status: out.statusCode, json: JSON.parse(out.body) }));
}

describe('exhume handler', () => {
  it('rejects every method except POST with 405', async () => {
    for (const m of ['GET', 'PUT', 'DELETE', 'PATCH']) {
      const r = await call(m, { url: 'https://example.com' });
      expect(r.status).toBe(405);
      expect(r.json.error.code).toBe('METHOD_NOT_ALLOWED');
    }
  });

  it('validates the body', async () => {
    for (const b of [undefined, null, 5, '{bad', {}, { url: 7 }, [1]]) {
      const r = await call('POST', b);
      expect(r.status).toBe(400);
      expect(r.json.error.code).toBe('INVALID_BODY');
    }
    expect(extractUrl('{"url":"https://a.com"}')).toBe('https://a.com');
  });

  it('answers 400 for a blocked host', async () => {
    const r = await call('POST', { url: 'http://127.0.0.1/' });
    expect(r.status).toBe(400);
    expect(r.json.error.code).toBe('BLOCKED_HOST');
  });
});

describe('exhume fetch', () => {
  it('returns the success shape', async () => {
    const f = vi.fn(async () => htmlRes('<html>ok</html>'));
    const r = await exhume('https://example.com/a', f as unknown as typeof fetch, publicDns);
    expect(r).toMatchObject({ html: '<html>ok</html>', finalUrl: 'https://example.com/a', status: 200 });
    expect((r as { fetchTimeMs: number }).fetchTimeMs).toBeGreaterThanOrEqual(0);
  });

  it('blocks a host that resolves to a private address', async () => {
    const f = vi.fn();
    const r = await exhume('https://evil.example.com/', f as unknown as typeof fetch, async () => ['10.0.0.5']);
    expect(r).toMatchObject({ error: { code: 'BLOCKED_HOST' } });
    expect(f).not.toHaveBeenCalled();
  });

  it('blocks a redirect hop to a private address', async () => {
    const f = vi.fn(async () => new Response(null, { status: 302, headers: { location: 'http://169.254.169.254/' } }));
    const r = await exhume('https://example.com/', f as unknown as typeof fetch, publicDns);
    expect(r).toMatchObject({ error: { code: 'BLOCKED_HOST' } });
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('follows a safe redirect and reports the final url', async () => {
    let n = 0;
    const f = vi.fn(async () =>
      n++ === 0 ? new Response(null, { status: 301, headers: { location: '/next' } }) : htmlRes('<p>x</p>'),
    );
    const r = await exhume('https://example.com/', f as unknown as typeof fetch, publicDns);
    expect(r).toMatchObject({ finalUrl: 'https://example.com/next' });
  });

  it('stops reading and answers TOO_LARGE past the cap', async () => {
    const chunk = new Uint8Array(512 * 1024);
    let pulled = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(c) {
        pulled++;
        c.enqueue(chunk);
      },
    });
    const f = vi.fn(async () => new Response(stream, { status: 200, headers: { 'content-type': 'text/html' } }));
    const r = await exhume('https://example.com/', f as unknown as typeof fetch, publicDns);
    expect(r).toMatchObject({ error: { code: 'TOO_LARGE' } });
    expect(pulled * chunk.length).toBeLessThan(MAX_BYTES + 4 * chunk.length);
  });

  it('answers TIMEOUT when the fetch hangs past 5 seconds', async () => {
    vi.useFakeTimers();
    try {
      const f = vi.fn(
        (_u: unknown, init: RequestInit) =>
          new Promise((_res, rej) => {
            init.signal?.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError')));
          }),
      );
      const p = exhume('https://example.com/', f as unknown as typeof fetch, publicDns);
      await vi.advanceTimersByTimeAsync(5001);
      expect(await p).toMatchObject({ error: { code: 'TIMEOUT' } });
    } finally {
      vi.useRealTimers();
    }
  });

  it('answers UPSTREAM_ERROR when the site fails', async () => {
    const f = vi.fn(async () => new Response('no', { status: 500, headers: { 'content-type': 'text/html' } }));
    const r = await exhume('https://example.com/', f as unknown as typeof fetch, publicDns);
    expect(r).toMatchObject({ error: { code: 'UPSTREAM_ERROR' } });
  });
});

const ipv4 = (a: number, b: number, c: number, d: number) => `${a}.${b}.${c}.${d}`;
const octet = fc.integer({ min: 0, max: 255 });

const blockedV4 = fc.oneof(
  fc.tuple(octet, octet, octet).map(([b, c, d]) => ipv4(127, b, c, d)),
  fc.tuple(octet, octet, octet).map(([b, c, d]) => ipv4(10, b, c, d)),
  fc.tuple(fc.integer({ min: 16, max: 31 }), octet, octet).map(([b, c, d]) => ipv4(172, b, c, d)),
  fc.tuple(octet, octet).map(([c, d]) => ipv4(192, 168, c, d)),
  fc.tuple(octet, octet).map(([c, d]) => ipv4(169, 254, c, d)),
  fc.tuple(octet, octet, octet).map(([b, c, d]) => ipv4(0, b, c, d)),
);

describe('exhume URL guard', () => {
  it('[PBT] private, loopback and link-local IPv4 hosts are always rejected', () => {
    fc.assert(
      fc.property(blockedV4, fc.constantFrom('http', 'https'), (ip, scheme) => {
        expect(isBlockedIp(ip)).toBe(true);
        const r = validateExhumeUrl(`${scheme}://${ip}/`);
        expect(r.ok).toBe(false);
      }),
      { numRuns: 100 },
    );
  });

  it('[PBT] non-http(s) schemes are always rejected', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('file', 'ftp', 'gopher', 'data', 'javascript', 'ws', 'chrome', 'blob'),
        fc.webSegment(),
        (scheme, path) => {
          expect(validateExhumeUrl(`${scheme}://example.com/${path}`).ok).toBe(false);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('[PBT] never throws on arbitrary input', () => {
    fc.assert(fc.property(fc.string(), (s) => { validateExhumeUrl(s); }), { numRuns: 100 });
  });

  it('blocks local names and IPv6 loopback, allows a normal public URL', () => {
    for (const u of ['http://localhost/', 'http://a.localhost/', 'http://[::1]/', 'http://[fe80::1]/', 'http://[::ffff:127.0.0.1]/', 'http://user:pw@example.com/', 'http://intranet/']) {
      expect(validateExhumeUrl(u).ok).toBe(false);
    }
    expect(validateExhumeUrl('https://example.com/page').ok).toBe(true);
  });
});

