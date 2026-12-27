import { PAPER, type Font, type Measure, type PdfPage, type PdfSettings, type TextBox } from './layout'

export const FONT_CSS: Record<Font, (size: number) => string> = {
  display: (size) => `860 extra-condensed ${size}px 'Anybody Variable', sans-serif`,
  body: (size) => `400 ${size}px 'Geist Variable', sans-serif`,
}

let ruler: CanvasRenderingContext2D | null = null
export const measureText: Measure = (text, size, font) => {
  ruler ??= document.createElement('canvas').getContext('2d')
  if (!ruler) return text.length * size * 0.5
  ruler.font = FONT_CSS[font](size)
  return ruler.measureText(text).width
}

export function loadPdfFonts() {
  return Promise.all([document.fonts.load(FONT_CSS.display(40)), document.fonts.load(FONT_CSS.body(12))])
}

export function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Could not load one of the pictures. Check your connection.'))
    image.src = src
  })
}

const MAX_PIXELS = 4000

async function toBytes(canvas: HTMLCanvasElement, type: string, quality?: number) {
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality))
  if (!blob) throw new Error('This device ran out of memory. Try fewer pictures.')
  return blob.arrayBuffer()
}

async function pictureBytes(src: string, ground: string) {
  const image = await loadImage(src)
  const scale = Math.min(1, MAX_PIXELS / Math.max(image.naturalWidth, image.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
  const ctx = canvas.getContext('2d')!
  // JPEG has no transparency, so see-through areas take the paper colour.
  ctx.fillStyle = ground
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  return toBytes(canvas, 'image/jpeg', 0.93)
}

/** Text goes in as a sharp picture, so any language and our own typeface work. */
async function textBytes(box: TextBox, ink: string) {
  const scale = box.size > 40 ? 3 : 6
  const width = Math.ceil(measureText(box.text, box.size, box.font)) + 4
  const height = Math.ceil(box.size * 1.5)
  const canvas = document.createElement('canvas')
  canvas.width = width * scale
  canvas.height = height * scale
  const ctx = canvas.getContext('2d')!
  ctx.scale(scale, scale)
  ctx.font = FONT_CSS[box.font](box.size)
  ctx.fillStyle = ink
  ctx.fillText(box.text, 0, box.size * 1.1)
  return { bytes: await toBytes(canvas, 'image/png'), width, height }
}

export async function buildPdf(settings: PdfSettings, pages: PdfPage[], onProgress: (done: number) => void) {
  const { PDFDocument, rgb } = await import('pdf-lib')
  await loadPdfFonts()
  const doc = await PDFDocument.create()
  doc.setTitle(settings.title.trim() || 'Untitled')
  doc.setCreator('SketchSpace')
  const { ground, ink } = PAPER[settings.paper]
  const channel = (at: number) => parseInt(ground.slice(at, at + 2), 16) / 255
  const pictures = new Map<string, Awaited<ReturnType<typeof doc.embedJpg>>>()

  for (const [i, page] of pages.entries()) {
    const sheet = doc.addPage([page.width, page.height])
    sheet.drawRectangle({ x: 0, y: 0, width: page.width, height: page.height, color: rgb(channel(1), channel(3), channel(5)) })
    for (const box of page.boxes) {
      if (box.kind === 'image') {
        let picture = pictures.get(box.piece.id)
        if (!picture) {
          picture = await doc.embedJpg(await pictureBytes(box.piece.src, ground))
          pictures.set(box.piece.id, picture)
        }
        sheet.drawImage(picture, { x: box.x, y: page.height - box.y - box.height, width: box.width, height: box.height })
      } else {
        const text = await textBytes(box, ink)
        sheet.drawImage(await doc.embedPng(text.bytes), {
          x: box.x,
          y: page.height - box.y - (text.height - box.size * 1.1),
          width: text.width,
          height: text.height,
        })
      }
    }
    onProgress(i + 1)
  }
  return new Blob([(await doc.save()) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' })
}
