/** Page layout for the PDF maker, in points. The preview and the file are both drawn from this. */

export type Piece = { id: string; src: string; title: string; detail: string; width: number; height: number }

export type PdfSettings = {
  title: string
  byline: string
  size: 'a4' | 'letter' | 'square' | 'art'
  landscape: boolean
  perPage: 1 | 2 | 4 | 6
  paper: 'white' | 'black'
  cover: boolean
  captions: boolean
}

export type Font = 'display' | 'body'
export type ImageBox = { kind: 'image'; piece: Piece; x: number; y: number; width: number; height: number }
/** `y` is the baseline. */
export type TextBox = { kind: 'text'; text: string; x: number; y: number; size: number; font: Font }
export type PdfPage = { width: number; height: number; boxes: (ImageBox | TextBox)[] }
export type Measure = (text: string, size: number, font: Font) => number

export const PAPER = { white: { ground: '#ffffff', ink: '#16101c' }, black: { ground: '#120d18', ink: '#f6f1fb' } }

const SIZES = { a4: [595.28, 841.89], letter: [612, 792], square: [680, 680] } as const
const MARGIN = 42
const GAP = 22
const CAPTION = 22

function clip(text: string, max: number, size: number, font: Font, measure: Measure) {
  if (measure(text, size, font) <= max) return text
  const letters = [...text]
  while (letters.length > 1 && measure(`${letters.join('').trimEnd()}…`, size, font) > max) letters.pop()
  return `${letters.join('').trimEnd()}…`
}

function wrap(words: string[], max: number, size: number, measure: Measure) {
  const lines: string[] = []
  for (const word of words) {
    const joined = lines.length > 0 ? `${lines[lines.length - 1]} ${word}` : word
    if (lines.length > 0 && measure(joined, size, 'display') <= max) lines[lines.length - 1] = joined
    else lines.push(word)
  }
  return lines
}

function fit(piece: Piece, x: number, y: number, width: number, height: number): ImageBox {
  const scale = Math.min(width / piece.width, height / piece.height)
  const w = piece.width * scale
  const h = piece.height * scale
  return { kind: 'image', piece, x: x + (width - w) / 2, y: y + (height - h) / 2, width: w, height: h }
}

function coverPage(settings: PdfSettings, pieces: Piece[], width: number, height: number, measure: Measure): PdfPage {
  const max = width - MARGIN * 2
  const words = (settings.title.trim() || 'Untitled').toUpperCase().split(/\s+/)
  let size = 120
  let lines = wrap(words, max, size, measure)
  while (size > 24 && (lines.length > 3 || lines.some((l) => measure(l, size, 'display') > max))) {
    size -= 4
    lines = wrap(words, max, size, measure)
  }
  lines = lines.slice(0, 4).map((l) => clip(l, max, size, 'display', measure))
  const boxes: PdfPage['boxes'] = lines.map((text, i) => ({
    kind: 'text',
    text,
    x: MARGIN,
    y: MARGIN + size * 0.8 + i * size * 0.9,
    size,
    font: 'display',
  }))
  const top = MARGIN + lines.length * size * 0.9 + 18
  const bottom = height - MARGIN - 34
  if (pieces[0] && bottom - top > 80) {
    const box = fit(pieces[0], MARGIN, top, max, bottom - top)
    boxes.push({ ...box, x: MARGIN })
  }
  if (settings.byline.trim()) {
    const text = clip(settings.byline.trim(), max, 13, 'body', measure)
    boxes.push({ kind: 'text', text, x: MARGIN, y: height - MARGIN, size: 13, font: 'body' })
  }
  return { width, height, boxes }
}

export function layoutPdf(settings: PdfSettings, pieces: Piece[], measure: Measure): PdfPage[] {
  if (pieces.length === 0) return []

  const [short, long] = settings.size === 'art' ? SIZES.a4 : SIZES[settings.size]
  const width = settings.landscape ? long : short
  const height = settings.landscape ? short : long
  const pages: PdfPage[] = settings.cover ? [coverPage(settings, pieces, width, height, measure)] : []

  if (settings.size === 'art') {
    for (const piece of pieces) {
      const scale = 842 / Math.max(piece.width, piece.height)
      const w = piece.width * scale
      const h = piece.height * scale
      pages.push({ width: w, height: h, boxes: [{ kind: 'image', piece, x: 0, y: 0, width: w, height: h }] })
    }
    return pages
  }

  const small = settings.perPage === 6 ? 2 : settings.perPage === 4 ? 2 : 1
  const large = settings.perPage / small
  const cols = settings.landscape ? large : small
  const rows = settings.landscape ? small : large
  const cellW = (width - MARGIN * 2 - GAP * (cols - 1)) / cols
  const cellH = (height - MARGIN * 2 - GAP * (rows - 1)) / rows
  const caption = settings.captions ? CAPTION : 0

  for (let start = 0; start < pieces.length; start += settings.perPage) {
    const boxes: PdfPage['boxes'] = []
    pieces.slice(start, start + settings.perPage).forEach((piece, i) => {
      const x = MARGIN + (i % cols) * (cellW + GAP)
      const y = MARGIN + Math.floor(i / cols) * (cellH + GAP)
      const image = fit(piece, x, y, cellW, cellH - caption)
      boxes.push(image)
      if (!settings.captions) return
      const size = settings.perPage === 1 ? 11 : 9
      const text = piece.detail ? `${piece.title}, ${piece.detail}` : piece.title
      boxes.push({
        kind: 'text',
        text: clip(text, x + cellW - image.x, size, 'body', measure),
        x: image.x,
        y: image.y + image.height + size + 5,
        size,
        font: 'body',
      })
    })
    pages.push({ width, height, boxes })
  }
  return pages
}
