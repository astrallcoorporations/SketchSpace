import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, FolderOpen, X } from 'lucide-react'
import { toast } from 'sonner'
import { LoadError } from '@/components/shared/load-error'
import { PageHeader, SectionTitle } from '@/components/shared/page-header'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { getArtworksByIds } from '@/features/artwork/api'
import { useInfiniteArtworks } from '@/features/artwork/hooks/use-infinite-artworks'
import type { ArtworkWithOwner } from '@/features/artwork/types'
import { useAuth } from '@/hooks/use-auth'
import { ART_ACCEPT, openArtFile } from '@/lib/art-files'
import { downloadBlob, safeFileName } from '@/lib/download'
import { sanitizeImageUrl } from '@/lib/image-url'
import { cn } from '@/lib/utils'
import { buildPdf, FONT_CSS, loadImage, loadPdfFonts, measureText } from './build-pdf'
import { layoutPdf, PAPER, type PdfPage, type PdfSettings, type Piece } from './layout'

const START: PdfSettings = {
  title: 'Portfolio',
  byline: '',
  size: 'a4',
  landscape: false,
  perPage: 1,
  paper: 'white',
  cover: true,
  captions: true,
}

async function toPiece(id: string, src: string, title: string, detail: string): Promise<Piece> {
  const image = await loadImage(src)
  return { id, src, title, detail, width: image.naturalWidth || 1000, height: image.naturalHeight || 1000 }
}

function PagePreview({ page, number, paper }: { page: PdfPage; number: number; paper: PdfSettings['paper'] }) {
  return (
    <svg
      viewBox={`0 0 ${page.width} ${page.height}`}
      role="img"
      aria-label={`Page ${number}`}
      className="block w-full"
      style={{ background: PAPER[paper].ground }}
    >
      {page.boxes.map((box, i) =>
        box.kind === 'image' ? (
          <image
            key={i}
            href={box.piece.src}
            crossOrigin="anonymous"
            x={box.x}
            y={box.y}
            width={box.width}
            height={box.height}
          />
        ) : (
          <text key={i} x={box.x} y={box.y} fill={PAPER[paper].ink} style={{ font: FONT_CSS[box.font](box.size) }}>
            {box.text}
          </text>
        ),
      )}
    </svg>
  )
}

function Choice({
  id,
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  id: string
  label: string
  value: string
  options: [string, string][]
  disabled?: boolean
  onChange: (value: string) => void
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} disabled={disabled} onValueChange={onChange}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map(([key, text]) => (
            <SelectItem key={key} value={key}>
              {text}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

export function PdfMakerPage() {
  const { user } = useAuth()
  const [params] = useSearchParams()
  const requested = useRef(params.get('ids')?.split(',').filter(Boolean).slice(0, 100) ?? [])
  const { items, hasMore, loading, failed, loadMore, refresh } = useInfiniteArtworks({ ownerId: user?.id })
  const [pieces, setPieces] = useState<Piece[]>([])
  const [settings, setSettings] = useState(START)
  const [progress, setProgress] = useState<number | null>(null)
  const [fontsReady, setFontsReady] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const localUrls = useRef<string[]>([])
  const set = (changes: Partial<PdfSettings>) => setSettings((s) => ({ ...s, ...changes }))

  useEffect(() => {
    void loadPdfFonts().finally(() => setFontsReady(true))
    const urls = localUrls.current
    return () => urls.forEach((url) => URL.revokeObjectURL(url))
  }, [])

  const name = user?.user_metadata?.display_name || user?.user_metadata?.full_name
  useEffect(() => {
    if (typeof name === 'string') setSettings((s) => (s.byline ? s : { ...s, byline: name }))
  }, [name])

  const addArtworks = useCallback(async (artworks: ArtworkWithOwner[]) => {
    const loaded = await Promise.allSettled(
      artworks.flatMap((a) => {
        const src = sanitizeImageUrl(a.cover_image_url)
        return src ? [toPiece(a.id, src, a.title, a.medium ?? '')] : []
      }),
    )
    const ready = loaded.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
    if (ready.length < artworks.length) toast.error('Some pictures could not be loaded.')
    setPieces((prev) => [...prev, ...ready.filter((p) => !prev.some((q) => q.id === p.id))])
  }, [])

  useEffect(() => {
    const ids = requested.current
    if (ids.length === 0) return
    let cancelled = false
    getArtworksByIds(ids)
      .then((found) => {
        if (cancelled) return
        return addArtworks(ids.flatMap((id) => found.filter((a) => a.id === id)))
      })
      .catch(() => toast.error('Could not load the artwork you picked.'))
    return () => {
      cancelled = true
    }
  }, [addArtworks])

  async function addFiles(files: File[]) {
    for (const file of files) {
      try {
        const { file: picture, note } = await openArtFile(file)
        if (note) toast.info(note, { duration: 10_000 })
        const url = URL.createObjectURL(picture)
        localUrls.current.push(url)
        const piece = await toPiece(crypto.randomUUID(), url, file.name.replace(/\.[^.]+$/, ''), '')
        setPieces((prev) => [...prev, piece])
      } catch (e) {
        toast.error(`${file.name}: ${e instanceof Error ? e.message : 'could not be opened.'}`)
      }
    }
  }

  function shift(index: number, by: number) {
    setPieces((prev) => {
      const next = prev.slice()
      const [piece] = next.splice(index, 1)
      next.splice(index + by, 0, piece)
      return next
    })
  }

  // Measurements are wrong until the fonts are in, so wait for them.
  const pages = useMemo(
    () => (fontsReady ? layoutPdf(settings, pieces, measureText) : []),
    [settings, pieces, fontsReady],
  )

  async function download() {
    setProgress(0)
    try {
      const pdf = await buildPdf(settings, pages, setProgress)
      downloadBlob(pdf, `${safeFileName(settings.title)}.pdf`)
      toast.success(`PDF ready: ${pages.length} page${pages.length === 1 ? '' : 's'}, ${(pdf.size / 1048576).toFixed(1)} MB.`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not make the PDF. Try again.')
    } finally {
      setProgress(null)
    }
  }

  const fitsArt = settings.size === 'art'

  return (
    <div className="mx-auto w-full max-w-7xl px-6 py-10">
      <PageHeader
        title="PDF maker"
        lead="Turn your art into a portfolio, zine or contact sheet."
        actions={
          <Button variant="secondary" onClick={() => fileInput.current?.click()}>
            <FolderOpen aria-hidden="true" /> Add art files
          </Button>
        }
      />
      <input
        ref={fileInput}
        type="file"
        multiple
        accept={ART_ACCEPT}
        aria-label="Add art files to the PDF"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          e.target.value = ''
          void addFiles(files)
        }}
      />

      <div className="mt-10 grid items-start gap-10 lg:grid-cols-[19rem_minmax(0,1fr)]">
        <form
          className="space-y-5 rounded-md border-2 border-border bg-pass-v4 p-5 lg:sticky lg:top-24"
          onSubmit={(e) => {
            e.preventDefault()
            void download()
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="pdf-title">Title</Label>
            <Input id="pdf-title" value={settings.title} maxLength={80} onChange={(e) => set({ title: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="pdf-byline">Name on the cover</Label>
            <Input id="pdf-byline" value={settings.byline} maxLength={80} disabled={!settings.cover} onChange={(e) => set({ byline: e.target.value })} />
          </div>
          <Choice
            id="pdf-size"
            label="Page size"
            value={settings.size}
            options={[['a4', 'A4'], ['letter', 'US Letter'], ['square', 'Square'], ['art', 'Same shape as the art']]}
            onChange={(v) => set({ size: v as PdfSettings['size'] })}
          />
          <Choice
            id="pdf-direction"
            label="Direction"
            value={settings.landscape ? 'landscape' : 'portrait'}
            disabled={fitsArt || settings.size === 'square'}
            options={[['portrait', 'Portrait'], ['landscape', 'Landscape']]}
            onChange={(v) => set({ landscape: v === 'landscape' })}
          />
          <Choice
            id="pdf-per-page"
            label="Pictures on each page"
            value={String(settings.perPage)}
            disabled={fitsArt}
            options={[['1', 'One'], ['2', 'Two'], ['4', 'Four'], ['6', 'Six']]}
            onChange={(v) => set({ perPage: Number(v) as PdfSettings['perPage'] })}
          />
          <Choice
            id="pdf-paper"
            label="Paper"
            value={settings.paper}
            options={[['white', 'White'], ['black', 'Black']]}
            onChange={(v) => set({ paper: v as PdfSettings['paper'] })}
          />
          <div className="space-y-3">
            <Label className="flex items-center gap-2.5">
              <Checkbox checked={settings.cover} onCheckedChange={(v) => set({ cover: v === true })} /> Cover page
            </Label>
            <Label className="flex items-center gap-2.5">
              <Checkbox checked={settings.captions} disabled={fitsArt} onCheckedChange={(v) => set({ captions: v === true })} />
              Titles under the art
            </Label>
          </div>
          <Button type="submit" variant="brand" size="lg" className="w-full" disabled={pages.length === 0 || progress !== null}>
            {progress === null ? 'Download PDF' : `Page ${progress} of ${pages.length}`}
          </Button>
        </form>

        <div className="min-w-0">
          <section aria-labelledby="pdf-pages">
            <SectionTitle>
              <span id="pdf-pages">{pages.length > 0 ? `${pages.length} page${pages.length === 1 ? '' : 's'}` : 'Your pages'}</span>
            </SectionTitle>
            {pages.length === 0 ? (
              <p className="mt-5 rounded-md border-2 border-dashed border-border px-6 py-14 text-center text-muted-foreground">
                Pick pieces below and the pages appear here.
              </p>
            ) : (
              <ol className="mt-5 grid grid-cols-2 items-start gap-5 sm:grid-cols-3 xl:grid-cols-4">
                {pages.map((page, i) => (
                  <li key={i}>
                    <div className="overflow-hidden rounded-[4px] ring-2 ring-border">
                      <PagePreview page={page} number={i + 1} paper={settings.paper} />
                    </div>
                    <p className="mt-2 text-center font-code text-xs text-muted-foreground">{i + 1}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>

          {pieces.length > 0 && (
            <section aria-label="Order" className="mt-10">
              <h2 className="text-lg font-semibold">Order</h2>
              <ol className="mt-3 divide-y-2 divide-border rounded-md border-2 border-border bg-pass-v4">
                {pieces.map((piece, i) => (
                  <li key={piece.id} className="flex items-center gap-3 px-3 py-2">
                    <span className="w-6 shrink-0 text-right font-code text-xs text-muted-foreground">{i + 1}</span>
                    <img src={piece.src} alt="" crossOrigin="anonymous" className="size-10 shrink-0 rounded-[2px] bg-paper object-cover" />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{piece.title}</span>
                    <Button variant="ghost" size="icon-sm" disabled={i === 0} aria-label={`Move ${piece.title} earlier`} onClick={() => shift(i, -1)}>
                      <ArrowLeft className="rotate-90" />
                    </Button>
                    <Button variant="ghost" size="icon-sm" disabled={i === pieces.length - 1} aria-label={`Move ${piece.title} later`} onClick={() => shift(i, 1)}>
                      <ArrowRight className="rotate-90" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Take ${piece.title} out`}
                      onClick={() => setPieces((prev) => prev.filter((p) => p.id !== piece.id))}
                    >
                      <X />
                    </Button>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section className="mt-12">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <SectionTitle>Your art</SectionTitle>
              {items.length > 0 && (
                <Button variant="outline" size="sm" onClick={() => void addArtworks(items)}>
                  Add all {items.length}
                </Button>
              )}
            </div>
            {failed && items.length === 0 ? (
              <div className="mt-5">
                <LoadError what="your art" onRetry={() => void refresh()} />
              </div>
            ) : items.length === 0 && !loading ? (
              <p className="mt-5 text-muted-foreground">
                Nothing in your portfolio yet. Use Add art files to make a PDF straight from this device.
              </p>
            ) : (
              <ul className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-4 xl:grid-cols-6">
                {items.map((artwork) => {
                  const src = sanitizeImageUrl(artwork.cover_image_url)
                  if (!src) return null
                  const at = pieces.findIndex((p) => p.id === artwork.id)
                  return (
                    <li key={artwork.id}>
                      <button
                        type="button"
                        aria-pressed={at >= 0}
                        aria-label={artwork.title}
                        onClick={() =>
                          at >= 0 ? setPieces((prev) => prev.filter((p) => p.id !== artwork.id)) : void addArtworks([artwork])
                        }
                        className={cn(
                          'relative block w-full rounded-[4px] bg-paper p-1 outline-offset-2',
                          at >= 0 && 'outline-3 outline-ink-magenta-light',
                        )}
                      >
                        <img src={src} alt="" crossOrigin="anonymous" loading="lazy" className="aspect-square w-full object-cover" />
                        {at >= 0 && (
                          <span className="absolute top-2 left-2 grid min-w-6 place-items-center rounded-full bg-paper-ink px-1.5 py-1 font-code text-xs leading-none text-paper">
                            {at + 1}
                          </span>
                        )}
                      </button>
                    </li>
                  )
                })}
                {loading && Array.from({ length: 6 }, (_, i) => <li key={`s${i}`}><Skeleton className="aspect-square rounded-[4px]" /></li>)}
              </ul>
            )}
            {hasMore && !loading && !failed && items.length > 0 && (
              <Button variant="outline" className="mt-5" onClick={() => void loadMore()}>
                Show more
              </Button>
            )}
          </section>
        </div>
      </div>
      {progress !== null && (
        <p role="status" className="sr-only">
          Making your PDF
        </p>
      )}
    </div>
  )
}
