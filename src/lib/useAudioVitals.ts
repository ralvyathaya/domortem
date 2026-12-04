import { useCallback, useEffect, useRef, useState } from 'react'
import { createEcgSynth, isAudioSupported, type EcgSynth } from '../audio/ecgSynth.ts'
import type { AutopsyReport } from '../forensics/types.ts'

/** Opt-in audio vitals. Never starts without a click. */
export function useAudioVitals(report: AutopsyReport | null) {
  const synth = useRef<EcgSynth | null>(null)
  const [on, setOn] = useState(false)
  const [muted, setMuted] = useState(true)
  const [failed, setFailed] = useState(false)
  const bpm = report?.bpm
  const triage = report?.triage

  useEffect(() => {
    if (bpm !== undefined && triage) synth.current?.setRhythm({ bpm, triage })
  }, [bpm, triage])

  useEffect(
    () => () => {
      synth.current?.stop()
      synth.current = null
    },
    [],
  )

  const toggle = useCallback(async () => {
    if (!on) {
      try {
        const s = synth.current ?? createEcgSynth()
        synth.current = s
        if (bpm !== undefined && triage) s.setRhythm({ bpm, triage })
        await s.enable()
        s.setMuted(false)
        setOn(true)
        setMuted(false)
      } catch {
        setFailed(true)
      }
      return
    }
    synth.current?.setMuted(!muted)
    setMuted(!muted)
  }, [on, muted, bpm, triage])

  return { supported: isAudioSupported() && !failed, active: on && !muted, toggle }
}
