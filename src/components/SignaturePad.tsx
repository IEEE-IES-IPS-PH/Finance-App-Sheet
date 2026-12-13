// Draw a signature with mouse, pen or finger. Saves a trimmed transparent PNG.

import { useEffect, useRef, useState } from 'react'
import { trimToPng } from '../lib/signatureImage'
import { Button } from './ui'

export function SignaturePad({ onSave, busy }: { onSave: (dataUrl: string) => void; busy?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const last = useRef<{ x: number; y: number } | null>(null)
  const [empty, setEmpty] = useState(true)

  useEffect(() => {
    const c = canvas.current!
    const ratio = window.devicePixelRatio || 1
    c.width = c.offsetWidth * ratio
    c.height = c.offsetHeight * ratio
    const ctx = c.getContext('2d')!
    ctx.scale(ratio, ratio)
    ctx.lineWidth = 2.4
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#132137'
  }, [])

  const pos = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const down = (e: React.PointerEvent) => {
    canvas.current!.setPointerCapture(e.pointerId)
    drawing.current = true
    last.current = pos(e)
  }
  const move = (e: React.PointerEvent) => {
    if (!drawing.current || !last.current) return
    const ctx = canvas.current!.getContext('2d')!
    const p = pos(e)
    ctx.beginPath()
    ctx.moveTo(last.current.x, last.current.y)
    ctx.lineTo(p.x, p.y)
    ctx.stroke()
    last.current = p
    setEmpty(false)
  }
  const up = () => { drawing.current = false; last.current = null }
  const clear = () => {
    const c = canvas.current!
    c.getContext('2d')!.clearRect(0, 0, c.width, c.height)
    setEmpty(true)
  }

  /** Crop to the ink so the PDF image isn't mostly blank. */
  const exportTrimmed = () => onSave(trimToPng(canvas.current!, 600))

  return (
    <div>
      <div className="relative rounded-md border-2 border-dashed border-mist bg-white">
        <canvas ref={canvas} className="block h-44 w-full touch-none cursor-crosshair" aria-label="Signature drawing area"
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} />
        <div className="pointer-events-none absolute inset-x-8 bottom-10 border-b border-fog" aria-hidden />
        {empty && <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-xs text-fog">Sign above the line</p>}
      </div>
      <div className="mt-3 flex gap-2">
        <Button variant="ghost" size="sm" onClick={clear} disabled={empty}>Clear</Button>
        <Button size="sm" onClick={exportTrimmed} disabled={empty} busy={busy}>Save signature</Button>
      </div>
    </div>
  )
}
