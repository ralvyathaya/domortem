# DOMortem Design System

## Aesthetic

Clinical Gothic Forensic Autopsy Table. Think surgical monitors and archival morgue dossiers. Not generic purple/orange Halloween clichés: no pumpkins, ghosts, cobwebs, or neon purple.

## Color tokens

| Token | Hex | Use |
|---|---|---|
| Obsidian | `#07080A` | App background |
| Steel | `#0D0F14` | Surfaces, panels |
| Hairline | `#1E232D` | Borders, dividers |
| Bone | `#ECE8E0` | Primary text |
| Ash | `#848C9B` | Secondary text |
| Meta | `#767E8F` | Metadata text. AA text variant (4.5:1 on Steel) |
| Faint | `#4B5260` | Decorative only (grid lines, dividers). Never text |
| Ice | `#9DB4CC` | Hologram and info accent |
| Arterial Crimson | `#E52E3D` | Fatal / critical fills and borders |
| Crimson Hi | `#F2525F` | Small critical text on Steel (AA text variant) |
| Phosphor Green | `#2EE59D` | Vital / healthy |
| Amber | `#F5A623` | Warning |

The source of truth is the `@theme` block in `src/index.css` (`--color-obsidian`, `--color-steel`, and so on). Use the theme variables or Tailwind classes. Do not hardcode hex values in components.

## Typography

- UI headings and body: clean geometric sans (Inter or Switzer).
- Monospace (JetBrains Mono or IBM Plex Mono): case numbers, timestamps, BPM vitals, DOM snippets, forensic logs.

## Rules

1. Every spooky visual must carry real diagnostic data.
   - ECG waveform speed and amplitude map directly to the overall vitality score.
   - Organ SVG highlights map directly to each organ's health score and severity color.
   - Decoration with no data meaning is not allowed.
2. Severity color is never the only signal. Pair it with a label or icon (lucide-react).
3. Meet WCAG AA contrast (4.5:1 body text, 3:1 large text and UI components) on Obsidian and Steel.
4. Full keyboard navigation: visible focus ring, logical tab order, no keyboard traps, Enter/Space on all controls.
5. Provide text alternatives for the ECG and organ graphics (`aria-label`, or a visually hidden summary of score and severity).
6. Respect `prefers-reduced-motion`: slow or freeze animation, keep the data readable.
7. Audio is opt-in. Never autoplay. Show a clear mute/unmute control.
