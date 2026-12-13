// Upload a signature as SVG (sharpest) or PNG. Shows the cleaned-up result before saving.

import { useId, useRef, useState } from 'react'
import { signatureFromFile, SignatureError } from '../lib/signatureImage'
import { Button, ErrorNote } from './ui'

export function SignatureUpload({ onSave, busy }: { onSave: (dataUrl: string) => void; busy?: boolean }) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)

  async function pick(file: File | undefined) {
    if (!file) return
    setError('')
    setPreview(null)
    setReading(true)
    setFileName(file.name)
    try {
      setPreview(await signatureFromFile(file))
    } catch (e) {
      setError(e instanceof SignatureError ? e.message : 'That file couldn’t be used. Try exporting it again.')
    } finally {
      setReading(false)
      if (input.current) input.current.value = ''
    }
  }

  return (
    <div>
      <label htmlFor={id}
        className="flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-md border-2 border-dashed border-mist bg-white px-4 py-5 text-center hover:border-navy-600 focus-within:border-navy-600"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); void pick(e.dataTransfer.files[0]) }}>
        <span className="font-display text-sm font-semibold text-navy">Choose a file or drop it here</span>
        <span className="mt-1 text-xs text-slate">SVG is recommended because it stays sharp on the PDF. PNG works too. Up to 2 MB.</span>
        <input ref={input} id={id} type="file" accept=".svg,image/svg+xml,.png,image/png" className="sr-only"
          aria-label="Upload signature (SVG or PNG)" onChange={(e) => void pick(e.target.files?.[0])} />
      </label>
      {reading && <p className="mt-3 text-sm text-slate" role="status">Reading {fileName}…</p>}
      <div className="mt-3"><ErrorNote>{error}</ErrorNote></div>
      {preview && (
        <div className="mt-3 rounded-md border border-mist p-4">
          <p className="mb-2 text-sm text-steel">This is how it will look. White backgrounds are removed and the edges are trimmed.</p>
          <div className="rounded bg-[repeating-conic-gradient(#f3f6f9_0%_25%,#ffffff_0%_50%)] bg-[length:16px_16px] p-3">
            <img src={preview} alt="Preview of the uploaded signature" className="mx-auto h-16 w-auto max-w-full object-contain" />
          </div>
          <div className="mt-3 flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => setPreview(null)}>Cancel</Button>
            <Button size="sm" busy={busy} onClick={() => { onSave(preview); setPreview(null) }}>Save signature</Button>
          </div>
        </div>
      )}
    </div>
  )
}
