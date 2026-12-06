'use client'

import { useEffect, useState } from 'react'

// Preset % dropdown with a "Custom…" option that reveals a number input.
// `value` null means "use the default" (the first option, labelled by
// `defaultLabel`).

interface Props {
  value: number | null | undefined
  onChange: (v: number | null) => void
  /** Label for the null option, e.g. "Same as revenue (62%)" */
  defaultLabel: string
  presets?: number[]
  className?: string
}

const DEFAULT_PRESETS = [0, 25, 50, 75, 100]

export default function PercentPicker({ value, onChange, defaultLabel, presets = DEFAULT_PRESETS, className }: Props) {
  const isPreset = value == null || presets.includes(Number(value))
  const [custom, setCustom] = useState(!isPreset)
  const [text, setText] = useState(value == null ? '' : String(value))

  // Re-sync when the form is reset to another record.
  useEffect(() => {
    if (value == null) setCustom(false)
    else if (!presets.includes(Number(value))) setCustom(true)
    // Only overwrite the text when it no longer matches (keeps "5." while typing).
    setText((t) => (value == null ? '' : Number(t) === Number(value) && t !== '' ? t : String(Number(value))))
  }, [value, presets])

  const selectValue = custom ? 'custom' : value == null ? 'default' : String(Number(value))

  return (
    <div className="flex gap-2">
      <select
        value={selectValue}
        onChange={(e) => {
          const v = e.target.value
          if (v === 'default') { setCustom(false); onChange(null) }
          else if (v === 'custom') { setCustom(true); setText(value == null ? '' : String(Number(value))) }
          else { setCustom(false); onChange(Number(v)) }
        }}
        className={`${className ?? ''} ${custom ? 'flex-1' : 'w-full'}`}
      >
        <option value="default" className="bg-[#0d0d0d]">{defaultLabel}</option>
        {presets.map((p) => (
          <option key={p} value={String(p)} className="bg-[#0d0d0d]">{p}%</option>
        ))}
        <option value="custom" className="bg-[#0d0d0d]">Custom…</option>
      </select>
      {custom && (
        <input
          type="number" min="0" max="100" step="0.01" aria-label="Custom percentage"
          placeholder="%"
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            const n = Number(e.target.value)
            if (e.target.value !== '' && Number.isFinite(n)) onChange(Math.min(100, Math.max(0, n)))
          }}
          className={`${className ?? ''} w-24`}
        />
      )}
    </div>
  )
}
