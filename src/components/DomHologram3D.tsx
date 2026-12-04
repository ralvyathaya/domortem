import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import type { AutopsyReport, OrganId } from '../forensics/types.ts'

interface Props {
  report: AutopsyReport
  selectedOrgan: OrganId | null
  onSelectOrgan: (organ: OrganId | null) => void
}

const ORGANS: OrganId[] = ['brain', 'skeleton', 'circulatory', 'nervous']
const band = (v: number) => (v >= 75 ? '--color-phosphor' : v >= 40 ? '--color-amber' : '--color-crimson')

function hasWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2') ?? document.createElement('canvas').getContext('webgl')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  } catch {
    return false
  }
}

/** Minimal SVG schematic used when WebGL is unavailable. */
function Schematic({ report, selectedOrgan, onSelectOrgan }: Props) {
  return (
    <svg viewBox="0 0 200 120" className="h-full w-full" role="img" aria-label="DOM schematic, WebGL unavailable">
      <polygon points="100,38 126,52 126,80 100,94 74,80 74,52" fill="none" stroke={`var(${band(report.vitality)})`} strokeWidth={1.5} />
      {ORGANS.map((id, i) => {
        const x = 30 + i * 47
        const score = report.organs[id].score
        return (
          <g key={id} role="button" tabIndex={0} aria-pressed={selectedOrgan === id} aria-label={`${id} ${score}`}
            onClick={() => onSelectOrgan(selectedOrgan === id ? null : id)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelectOrgan(selectedOrgan === id ? null : id)}>
            <line x1={x} y1={20} x2={100} y2={66} stroke="var(--color-faint)" />
            <circle cx={x} cy={20} r={selectedOrgan === id ? 8 : 5} fill={`var(${band(score)})`} />
          </g>
        )
      })}
    </svg>
  )
}

export default function DomHologram3D(props: Props) {
  const { report, selectedOrgan, onSelectOrgan } = props
  const host = useRef<HTMLDivElement>(null)
  const live = useRef({ report, sel: selectedOrgan, pick: onSelectOrgan })
  const [gl] = useState(hasWebGL)
  useEffect(() => {
    live.current = { report, sel: selectedOrgan, pick: onSelectOrgan }
  })

  useEffect(() => {
    const el = host.current
    if (!gl || !el) return
    const canvas = document.createElement('canvas')
    canvas.className = 'block h-full w-full'
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
    } catch {
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    el.appendChild(canvas)
    const css = getComputedStyle(document.documentElement)
    const tone = (token: string) => new THREE.Color(css.getPropertyValue(token).trim() || '#888')
    const palette = { '--color-phosphor': tone('--color-phosphor'), '--color-amber': tone('--color-amber'), '--color-crimson': tone('--color-crimson') }
    const pick = (v: number) => palette[band(v) as keyof typeof palette]
    const basic = (opacity: number, extra: THREE.MeshBasicMaterialParameters = {}) =>
      new THREE.MeshBasicMaterial({ transparent: true, opacity, ...extra })

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50)
    camera.position.set(0, 0.5, 7.5)
    const coreGeo = new THREE.IcosahedronGeometry(1, 1)
    const coreMat = basic(0.9, { wireframe: true })
    const pos = coreGeo.attributes.position as THREE.BufferAttribute
    const base = Float32Array.from(pos.array)
    scene.add(new THREE.Mesh(coreGeo, coreMat))
    const core = scene.children[0]
    const scanMat = basic(0.07, { side: THREE.DoubleSide })
    const scan = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), scanMat)
    scan.rotation.x = -Math.PI / 2
    scene.add(scan)
    const rings = ORGANS.map((id, i) => {
      const r = 1.5 + i * 0.32
      const ringMat = basic(0.4)
      const nodeMat = basic(1)
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 6, 72), ringMat)
      const node = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), nodeMat)
      node.position.x = r
      node.userData.organ = id
      ring.add(node)
      scene.add(ring)
      return { id, ring, node, ringMat, nodeMat, tilt: 1.1 + i * 0.35 }
    })

    const resize = () => {
      const w = el.clientWidth || 1
      const h = el.clientHeight || 1
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    resize()

    const ray = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    const onDown = (e: PointerEvent) => {
      const b = canvas.getBoundingClientRect()
      ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1)
      ray.setFromCamera(ndc, camera)
      const hit = ray.intersectObjects(rings.map((o) => o.node), false)[0]
      if (!hit) return
      const id = hit.object.userData.organ as OrganId
      live.current.pick(live.current.sel === id ? null : id)
    }
    canvas.addEventListener('pointerdown', onDown)

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const clock = new THREE.Clock()
    const v = new THREE.Vector3()
    let raf = 0
    let t = 0
    let n = 0
    let jittered = false
    const frame = () => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(clock.getDelta(), 0.1) * (reduced ? 0.2 : 1)
      t += dt
      n++
      const { report: r, sel } = live.current
      const vit = r.vitality
      core.rotation.y += dt * (vit >= 85 ? 0.35 : 0.55)
      core.rotation.x += dt * 0.12
      coreMat.color.copy(pick(vit))
      scanMat.color.copy(pick(vit))
      scan.position.y = Math.sin(t * 0.9) * 1.5
      if (vit < 40 && n % 3 === 0) {
        for (let i = 0; i < base.length; i++) (pos.array as Float32Array)[i] = base[i] + (Math.random() - 0.5) * 0.08
        pos.needsUpdate = jittered = true
      } else if (vit >= 40 && jittered) {
        ;(pos.array as Float32Array).set(base)
        pos.needsUpdate = true
        jittered = false
      }
      rings.forEach((o, i) => {
        const score = r.organs[o.id].score
        const on = sel === o.id
        o.ring.rotation.z += dt * (0.4 + i * 0.15)
        o.ring.rotation.x = o.tilt + (score < 40 ? Math.sin(t * 9 + i) * 0.07 : 0)
        o.ringMat.color.copy(pick(score))
        o.nodeMat.color.copy(pick(score))
        o.ringMat.opacity = on ? 0.95 : 0.4
        o.node.scale.setScalar(o.node.scale.x + ((on ? 1.9 : 1) - o.node.scale.x) * 0.15)
      })
      const focus = rings.find((o) => o.id === sel)
      if (focus) focus.node.getWorldPosition(v).multiplyScalar(0.25)
      else v.set(0, 0, 0)
      camera.position.x += (v.x - camera.position.x) * 0.05
      camera.position.y += (0.5 + v.y - camera.position.y) * 0.05
      camera.lookAt(0, 0, 0)
      renderer.render(scene, camera)
    }
    frame()

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      canvas.removeEventListener('pointerdown', onDown)
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose()
          ;(o.material as THREE.Material).dispose()
        }
      })
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    }
  }, [gl])

  const summary = `DOM MRI scanner. Overall vitality ${report.vitality}. ${ORGANS.map((o) => `${o} ${report.organs[o].score}`).join(', ')}.`
  return (
    <div ref={host} role="group" aria-label={summary} className="h-full w-full">
      {!gl && <Schematic {...props} />}
    </div>
  )
}
