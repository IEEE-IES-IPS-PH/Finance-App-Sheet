/**
 * @fileoverview Converts signatures to trimmed, transparent PNG data URLs.
 * The PDF library only embeds raster images, so SVG uploads are rendered at
 * high resolution first to stay sharp. PNGs are re-encoded, which also strips
 * metadata.
 */

const MAX_BYTES = 2 * 1024 * 1024
const SVG_RENDER_WIDTH = 1600
/** The API accepts signatures up to 250,000 characters. */
const MAX_STORED_LENGTH = 240_000

/** An error whose message can be shown to the person uploading. */
export class SignatureError extends Error {}

const isSvg = (f: File) => f.type === 'image/svg+xml' || /\.svg$/i.test(f.name)
const isPng = (f: File) => f.type === 'image/png' || /\.png$/i.test(f.name)

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new SignatureError('That file couldn’t be read as an image.'))
    img.src = src
  })
}

/** Sets an explicit size on the SVG so every browser renders it large and crisp. */
async function svgAsSizedUrl(file: File): Promise<{ url: string; width: number; height: number }> {
  const text = await file.text()
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml')
  const svg = doc.documentElement
  if (svg.nodeName.toLowerCase() !== 'svg' || doc.getElementsByTagName('parsererror').length) {
    throw new SignatureError('That SVG file isn’t valid.')
  }
  const vb = (svg.getAttribute('viewBox') ?? '').split(/[\s,]+/).map(Number)
  let w = vb.length === 4 && vb[2] > 0 ? vb[2] : Number.parseFloat(svg.getAttribute('width') ?? '') || 600
  let h = vb.length === 4 && vb[3] > 0 ? vb[3] : Number.parseFloat(svg.getAttribute('height') ?? '') || 200
  if (!svg.getAttribute('viewBox')) svg.setAttribute('viewBox', `0 0 ${w} ${h}`)
  const scale = SVG_RENDER_WIDTH / w
  w = Math.round(w * scale)
  h = Math.round(h * scale)
  svg.setAttribute('width', String(w))
  svg.setAttribute('height', String(h))
  const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' })
  return { url: URL.createObjectURL(blob), width: w, height: h }
}

/** Makes near-white pixels transparent so scans don't show as white boxes on the PDF. */
function clearWhite(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const img = ctx.getImageData(0, 0, w, h)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    if (d[i] > 235 && d[i + 1] > 235 && d[i + 2] > 235) d[i + 3] = 0
  }
  ctx.putImageData(img, 0, 0)
}

/**
 * Crops a canvas to its ink and scales it to at most `maxWidth` pixels wide,
 * shrinking further if needed to fit the API's size limit.
 * @return A PNG data URL.
 */
export function trimToPng(source: HTMLCanvasElement, maxWidth = 900): string {
  const ctx = source.getContext('2d')!
  const { width, height } = source
  const px = ctx.getImageData(0, 0, width, height).data
  let minX = width, minY = height, maxX = -1, maxY = -1
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (px[(y * width + x) * 4 + 3] > 8) { if (x < minX) minX = x; if (y < minY) minY = y; if (x > maxX) maxX = x; if (y > maxY) maxY = y }
  }
  if (maxX < 0) throw new SignatureError('The image looks empty. Use a dark signature on a white or transparent background.')
  const pad = Math.round(Math.max(maxX - minX, maxY - minY) * 0.03) + 4
  const sx = Math.max(0, minX - pad), sy = Math.max(0, minY - pad)
  const w = Math.min(width - sx, maxX - minX + pad * 2), h = Math.min(height - sy, maxY - minY + pad * 2)
  let target = maxWidth
  for (;;) {
    const scale = Math.min(1, target / w)
    const out = document.createElement('canvas')
    out.width = Math.max(1, Math.round(w * scale))
    out.height = Math.max(1, Math.round(h * scale))
    const octx = out.getContext('2d')!
    octx.imageSmoothingQuality = 'high'
    octx.drawImage(source, sx, sy, w, h, 0, 0, out.width, out.height)
    const url = out.toDataURL('image/png')
    if (url.length <= MAX_STORED_LENGTH || target < 200) return url
    target = Math.round(target * 0.75)
  }
}

/** Reads an uploaded SVG or PNG and returns it as a trimmed, transparent PNG data URL. */
export async function signatureFromFile(file: File): Promise<string> {
  if (!isSvg(file) && !isPng(file)) throw new SignatureError('Choose an SVG or PNG file.')
  if (file.size > MAX_BYTES) throw new SignatureError('That file is over 2 MB. Export a smaller one.')
  let url: string
  let width: number
  let height: number
  if (isSvg(file)) {
    ;({ url, width, height } = await svgAsSizedUrl(file))
  } else {
    url = URL.createObjectURL(file)
    width = 0
    height = 0
  }
  try {
    const img = await loadImage(url)
    const canvas = document.createElement('canvas')
    canvas.width = width || img.naturalWidth
    canvas.height = height || img.naturalHeight
    if (!canvas.width || !canvas.height) throw new SignatureError('That image has no size.')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    clearWhite(ctx, canvas.width, canvas.height)
    return trimToPng(canvas)
  } finally {
    URL.revokeObjectURL(url)
  }
}
