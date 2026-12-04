import { useEffect, useRef } from 'react'
import type { AutopsyReport, Triage } from '../forensics/types.ts'
import { SEVERITY_STYLE, TRIAGE_STYLE } from './severityStyle.ts'

const gauss = (x: number, c: number, w: number) => Math.exp(-(((x - c) / w) ** 2))

/**
 * Pure ECG waveform. Returns a finite value in [-1, 1].
 * Flat (0) for DOA. Amplitude scales with vitality; CRITICAL adds ectopic spikes.
 */
export function ecgSample(t: number, bpm: number, triage: Triage, vitality: number): number {
  if (triage === 'DOA') return 0
  const time = Number.isFinite(t) ? t : 0
  const rate = Number.isFinite(bpm) ? Math.min(220, Math.max(30, bpm)) : 60
  const vit = Number.isFinite(vitality) ? Math.min(100, Math.max(0, vitality)) : 0
  const beats = (time * rate) / 60
  const n = Math.floor(beats)
  const p = beats - n
  let y =
    0.12 * gauss(p, 0.15, 0.03) -
    0.1 * gauss(p, 0.27, 0.012) +
    1.0 * gauss(p, 0.3, 0.014) -
    0.22 * gauss(p, 0.335, 0.014) +
    0.25 * gauss(p, 0.55, 0.05)
  if (triage === 'CRITICAL' && Math.abs(n) % 3 === 1) {
    y -= 0.55 * gauss(p, 0.72, 0.05) // ectopic beat
  }
  const amplitude = 0.3 + 0.7 * (vit / 100)
  const out = y * amplitude
  return Number.isFinite(out) ? Math.min(1, Math.max(-1, out)) : 0
}

interface Props {
  report: AutopsyReport
}

export default function EcgMonitor({ report }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { bpm, triage, vitality } = report
  const tone = TRIAGE_STYLE[triage]
  const stamp = SEVERITY_STYLE[tone.severity]

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const g = canvas.getContext('2d')
    if (!g) return
    const css = getComputedStyle(document.documentElement)
    const color = (name: string) => css.getPropertyValue(name).trim() || '#888'
    const trace = color(tone.token)
    const panel = color('--color-obsidian')
    const minor = color('--color-hairline')
    const major = color('--color-faint')
    const bone = color('--color-bone')
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let raf = 0
    let last = performance.now()
    let clock = 0

    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      clock += dt * (reduced.matches ? 0.2 : 1)
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr)
        canvas.height = Math.round(h * dpr)
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.fillStyle = panel
      g.fillRect(0, 0, w, h)
      // Millimeter grid: 6px minor, 30px major.
      for (const [step, c] of [[6, minor], [30, major]] as const) {
        g.strokeStyle = c
        g.globalAlpha = step === 6 ? 0.9 : 0.55
        g.lineWidth = 1
        g.beginPath()
        for (let x = 0; x <= w; x += step) {
          g.moveTo(x + 0.5, 0)
          g.lineTo(x + 0.5, h)
        }
        for (let y = 0; y <= h; y += step) {
          g.moveTo(0, y + 0.5)
          g.lineTo(w, y + 0.5)
        }
        g.stroke()
      }
      g.globalAlpha = 1
      // Sweep speed scales with vitality: weak patients draw slower.
      const pxPerSec = 50 + vitality * 1.5
      const mid = h / 2
      const amp = h * 0.4
      const path = new Path2D()
      let endY = mid
      for (let x = 0; x <= w; x += 2) {
        const t = clock - (w - x) / pxPerSec
        const y = mid - ecgSample(t, bpm, triage, vitality) * amp
        if (x === 0) path.moveTo(x, y)
        else path.lineTo(x, y)
        endY = y
      }
      // Phosphor persistence: old samples fade into the panel color.
      const fade = g.createLinearGradient(0, 0, w, 0)
      fade.addColorStop(0, panel)
      fade.addColorStop(0.45, panel)
      fade.addColorStop(1, trace)
      g.lineJoin = 'round'
      g.strokeStyle = fade
      g.globalAlpha = 0.25
      g.lineWidth = 6
      g.stroke(path)
      g.globalAlpha = 1
      g.lineWidth = 1.75
      g.stroke(path)
      g.fillStyle = bone
      g.shadowColor = trace
      g.shadowBlur = 10
      g.beginPath()
      g.arc(w - 3, endY, 3, 0, Math.PI * 2)
      g.fill()
      g.shadowBlur = 0
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [bpm, triage, vitality, tone.token])

  const summary =
    triage === 'DOA'
      ? `Flatline. No heartbeat detected. Vitality ${vitality} of 100.`
      : `${triage} rhythm at ${bpm} beats per minute. Vitality ${vitality} of 100.`

  return (
    <section
      aria-label="ECG vitals monitor"
      className="rounded-sm border border-hairline bg-steel p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]"
    >
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-mono text-[11px] uppercase tracking-[0.18em] text-meta">ECG · Lead II</h2>
        <p className="font-mono text-[11px] text-meta">25 mm/s</p>
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-3">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={summary}
          className="block h-36 w-full rounded-sm border border-hairline bg-obsidian"
        />
        <div className="flex w-28 flex-col justify-between text-right">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-meta">BPM</p>
            <p className={`font-mono text-5xl font-bold leading-none ${tone.text}`}>{bpm}</p>
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-meta">Vitality</p>
            <p className="font-mono text-2xl font-bold leading-none text-bone">
              {vitality}
              <span className="text-xs font-normal text-meta">/100</span>
            </p>
          </div>
        </div>
      </div>
      <p
        className={`mt-2 inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 font-mono text-[11px] font-bold tracking-[0.2em] ${tone.border} ${tone.text}`}
      >
        <stamp.Icon size={12} aria-hidden="true" />
        {triage}
      </p>
      <p className="sr-only" aria-live="polite">
        {summary}
      </p>
    </section>
  )
}
