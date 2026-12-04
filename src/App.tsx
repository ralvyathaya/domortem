import { useEffect, useState } from 'react'
import DomHologram3D from './components/DomHologram3D.tsx'
import EcgMonitor from './components/EcgMonitor.tsx'
import FindingsDossier from './components/FindingsDossier.tsx'
import OrganMatrix from './components/OrganMatrix.tsx'
import ResurrectionModal from './components/ResurrectionModal.tsx'
import ToeTagBar from './components/ToeTagBar.tsx'
import { CORPSES } from './data/corpses.ts'
import { analyze } from './forensics/engine.ts'
import type { AutopsyReport, OrganId, Severity } from './forensics/types.ts'
import { browserParser } from './lib/browserParser.ts'
import { useAudioVitals } from './lib/useAudioVitals.ts'

const BOOT_MS = 400

export default function App() {
  const [report, setReport] = useState<AutopsyReport | null>(null)
  const [booting, setBooting] = useState(true)
  const [organ, setOrgan] = useState<OrganId | null>(null)
  const [severity, setSeverity] = useState<Severity | null>(null)
  const [exportOpen, setExportOpen] = useState(false)
  const audio = useAudioVitals(report)

  const runAutopsy = (html: string) => {
    setReport(analyze(html, browserParser))
    setBooting(false)
    setOrgan(null)
    setSeverity(null)
  }

  // First load: crisp boot sequence, then preset 1 (DOA Store) without a click.
  useEffect(() => {
    const id = setTimeout(() => {
      setReport((r) => r ?? analyze(CORPSES[0].html, browserParser))
      setBooting(false)
    }, BOOT_MS)
    return () => clearTimeout(id)
  }, [])

  return (
    <div className="flex min-h-screen flex-col text-bone lg:h-screen lg:overflow-hidden">
      <ToeTagBar
        report={report}
        booting={booting && !report}
        onSubmitHtml={runAutopsy}
        onExport={() => setExportOpen(true)}
        audio={audio}
      />
      <main className="min-h-0 flex-1 p-3">
        {report ? (
          <div className="grid gap-3 lg:h-full lg:grid-cols-[38fr_62fr]">
            <div className="flex min-h-0 flex-col gap-3 lg:overflow-y-auto">
              <EcgMonitor report={report} />
              <div
                className="shrink-0 rounded-sm border border-hairline bg-steel shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]"
                style={{ height: 'clamp(150px, 24vh, 220px)' }}
              >
                <DomHologram3D report={report} selectedOrgan={organ} onSelectOrgan={setOrgan} />
              </div>
              <OrganMatrix report={report} selected={organ} onSelect={setOrgan} />
            </div>
            <FindingsDossier
              report={report}
              organ={organ}
              severity={severity}
              onOrgan={setOrgan}
              onSeverity={setSeverity}
            />
          </div>
        ) : (
          <div
            role="status"
            className="flex h-64 flex-col items-center justify-center gap-3 rounded-sm border border-hairline bg-steel lg:h-full"
          >
            <p className="font-mono text-sm tracking-[0.25em] text-bone">DISSECTING DOM...</p>
            <div className="h-px w-48 bg-hairline">
              <div className="boot-fill h-px bg-phosphor" />
            </div>
          </div>
        )}
      </main>
      {report && exportOpen && <ResurrectionModal report={report} onClose={() => setExportOpen(false)} />}
    </div>
  )
}
