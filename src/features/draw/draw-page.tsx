import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { FolderOpen } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader, SectionTitle } from '@/components/shared/page-header'
import { Button } from '@/components/ui/button'
import { getArtwork, listArtworks } from '@/features/artwork/api'
import type { ArtworkWithOwner } from '@/features/artwork/types'
import { useAuth } from '@/hooks/use-auth'
import { openArtFile } from '@/lib/art-files'
import { sanitizeImageUrl } from '@/lib/image-url'
import { Editor, type Canvas } from './editor'

const SHEETS = [
  { name: 'Square', width: 2400, height: 2400, className: 'w-[72%]' },
  { name: 'Portrait', width: 1800, height: 2400, className: 'w-[58%]' },
  { name: 'Landscape', width: 2400, height: 1600, className: 'w-full' },
]

/** Formats the editor opens itself, with layers. Everything else goes through our own opener. */
const LAYERED = /\.(psd|psb|kra)$/i

async function blankSheet(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, width, height)
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'))
  if (!blob) throw new Error('Could not make a canvas.')
  return blob.arrayBuffer()
}

function fromArtwork(artwork: ArtworkWithOwner, userId: string): Canvas | null {
  const src = sanitizeImageUrl(artwork.cover_image_url)
  if (!src) return null
  return {
    title: artwork.title,
    artworkId: artwork.owner_id === userId ? artwork.id : null,
    load: async () => {
      const response = await fetch(src)
      if (!response.ok) throw new Error('Could not load that artwork.')
      return response.arrayBuffer()
    },
  }
}

export function DrawPage() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const requested = params.get('artwork')
  const [canvas, setCanvas] = useState<Canvas | null>(null)
  const [recent, setRecent] = useState<ArtworkWithOwner[]>([])
  const fileInput = useRef<HTMLInputElement>(null)
  const userId = user?.id

  const loadRecent = useCallback(() => {
    if (!userId) return
    // A shortcut only: the page works without it.
    listArtworks({ ownerId: userId, page: 0 })
      .then(({ items }) => setRecent(items.slice(0, 6)))
      .catch(() => undefined)
  }, [userId])

  useEffect(loadRecent, [loadRecent])

  useEffect(() => {
    if (!requested || !userId) return
    let cancelled = false
    getArtwork(requested)
      .then((artwork) => {
        if (!cancelled && artwork.owner_id === userId) setCanvas(fromArtwork(artwork, userId))
      })
      .catch(() => {
        if (!cancelled) toast.error('Could not open that artwork.')
      })
    return () => {
      cancelled = true
    }
  }, [requested, userId])

  async function openFile(file: File) {
    const title = file.name.replace(/\.[^.]+$/, '')
    try {
      if (LAYERED.test(file.name)) {
        setCanvas({ title, artworkId: null, load: () => file.arrayBuffer() })
        return
      }
      const { file: picture, note } = await openArtFile(file)
      if (note) toast.info(note, { duration: 10_000 })
      setCanvas({ title, artworkId: null, load: () => picture.arrayBuffer() })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not open that file.')
    }
  }

  if (canvas && userId) {
    return (
      <Editor
        canvas={canvas}
        userId={userId}
        onClose={() => {
          setCanvas(null)
          setParams({}, { replace: true })
          loadRecent()
        }}
      />
    )
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-10">
      <PageHeader
        title="Draw"
        lead="Brushes, layers and masks, right here. Pick a sheet and start."
        actions={
          <Button variant="secondary" onClick={() => fileInput.current?.click()}>
            <FolderOpen aria-hidden="true" /> Open a file
          </Button>
        }
      />
      <input
        ref={fileInput}
        type="file"
        aria-label="Open an art file"
        accept="image/png,image/jpeg,image/webp,.psd,.psb,.kra,.ora,.procreate"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void openFile(file)
        }}
      />

      <ul className="mt-10 grid items-end gap-x-8 gap-y-10 sm:grid-cols-3">
        {SHEETS.map((sheet) => (
          <li key={sheet.name}>
            <button
              type="button"
              className="group flex w-full flex-col items-center"
              onClick={() =>
                setCanvas({ title: 'Untitled', artworkId: null, load: () => blankSheet(sheet.width, sheet.height) })
              }
            >
              <span
                className={`sheet block transition-transform duration-300 ease-out group-hover:-translate-y-2 ${sheet.className}`}
                style={{ aspectRatio: `${sheet.width} / ${sheet.height}` }}
              />
              <span className="mt-5 font-display text-4xl leading-none uppercase group-hover:text-ink-violet-light">
                {sheet.name}
              </span>
              <span className="mt-2 font-code text-xs text-muted-foreground">
                {sheet.width} x {sheet.height}
              </span>
            </button>
          </li>
        ))}
      </ul>

      {recent.length > 0 && userId && (
        <section className="mt-16">
          <SectionTitle>Draw over a piece</SectionTitle>
          <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {recent.map((artwork) => {
              const src = sanitizeImageUrl(artwork.cover_image_url)
              return (
                <li key={artwork.id}>
                  <button
                    type="button"
                    className="sheet block w-full p-1.5 text-left"
                    aria-label={`Draw over ${artwork.title}`}
                    onClick={() => setCanvas(fromArtwork(artwork, userId))}
                  >
                    {src && (
                      <img src={src} alt="" crossOrigin="anonymous" loading="lazy" className="aspect-square w-full object-cover" />
                    )}
                    <span className="mt-1.5 block truncate text-xs font-medium">{artwork.title}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <p className="mt-14 max-w-2xl text-sm text-muted-foreground">
        The editor is Photopea, a separate free app that shows its own ads. It opens Photoshop and Krita files with their
        layers. Procreate has no way for websites to connect to it, so bring that work over as PSD: Share, then PSD.
      </p>
    </div>
  )
}
