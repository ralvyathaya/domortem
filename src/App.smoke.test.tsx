// @vitest-environment jsdom
import { it, expect, beforeAll, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';

beforeAll(() => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  window.matchMedia ??= ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  // No 2D canvas and no WebGL: the hologram must fall back to its SVG schematic.
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never;
});

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

it('boots, auto-runs the DOA preset, and switches presets', async () => {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => root.render(<App />));
  expect(host.textContent).toContain('DISSECTING DOM');

  await act(async () => { await wait(500); });

  expect(host.textContent).toContain('FLATLINE DETECTED');
  expect(host.textContent).toMatch(/CASE #DM-2026-[0-9A-F]{6}/);
  expect(host.textContent).toContain('DOA');
  expect(host.textContent).toContain('Cause of death');
  expect(host.textContent).toContain('Remediation protocol');
  expect(host.querySelectorAll('pre').length).toBeGreaterThan(0);
  expect(host.querySelector('svg[aria-label*="WebGL unavailable"]')).toBeTruthy();

  const pill = [...host.querySelectorAll('button')].find((b) => /\[3\]/.test(b.textContent ?? ''));
  expect(pill).toBeTruthy();
  await act(async () => pill!.click());
  expect(host.textContent).toContain('VITALS STABLE');

  // Every button has an accessible name.
  for (const b of host.querySelectorAll('button')) {
    expect((b.getAttribute('aria-label') ?? b.textContent ?? '').trim()).not.toBe('');
  }

  await act(async () => root.unmount());
});
