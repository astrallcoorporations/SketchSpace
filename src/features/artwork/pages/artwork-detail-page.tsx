import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, ChevronLeft, ChevronRight, Lock, EyeOff, Brush, Pencil, Trash2, Plus, X, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { SectionTitle } from '@/components/shared/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/hooks/use-auth'
import {
  addArtworkVersion,
  deleteArtwork,
  getArtwork,
  getArtworkVersions,
  listArtworks,
  uploadArtworkImage,
} from '@/features/artwork/api'
import { ArtWall } from '@/features/artwork/components/art-wall'
import { ArtworkCard } from '@/features/artwork/components/artwork-card'
import { EditArtworkDialog } from '@/features/artwork/components/edit-artwork-dialog'
import { CritiqueOverlay } from '@/features/critique/components/critique-overlay'
import { CritiqueThreadList } from '@/features/critique/components/critique-thread-list'
import { useCritique } from '@/features/critique/use-critique'
import type { Artwork, ArtworkWithOwner } from '@/features/artwork/types'
import type { Tables } from '@/types/database'
import { ART_ACCEPT, openArtFile } from '@/lib/art-files'
import { sanitizeImageUrl } from '@/lib/image-url'
import { cn } from '@/lib/utils'

const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
const longDate = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' })

const visibilityMeta = {
  public: null,
  unlisted: { icon: EyeOff, label: 'Unlisted' },
  private: { icon: Lock, label: 'Private' },
} as const

export function ArtworkDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [artwork, setArtwork] = useState<ArtworkWithOwner | null>(null)
  const [versions, setVersions] = useState<Tables<'artwork_versions'>[]>([])
  const [more, setMore] = useState<ArtworkWithOwner[]>([])
  /** Which version is on the sheet; 0 is the newest. */
  const [shownIndex, setShownIndex] = useState(0)
  const [loading, setLoading] = useState(true)
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState(0)
  const [addingVersion, setAddingVersion] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [pinMode, setPinMode] = useState(false)
  const [activeThread, setActiveThread] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const critique = useCritique(id ?? '')

  const load = useCallback(async () => {
    if (!id) return
    setLoading(true)
    setShownIndex(0)
    setPinMode(false)
    try {
      const [artworkData, versionData] = await Promise.all([getArtwork(id), getArtworkVersions(id)])
      setArtwork(artworkData)
      setVersions(versionData)
    } catch {
      toast.error('Could not load this artwork.')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    void load()
  }, [load])

  const ownerId = artwork?.owner_id
  const viewerId = user?.id
  useEffect(() => {
    if (!ownerId) return
    let cancelled = false
    // Extra, not essential: the page stands without it.
    listArtworks({ ownerId, visibility: viewerId === ownerId ? undefined : 'public', page: 0 })
      .then(({ items }) => {
        if (!cancelled) setMore(items.filter((a) => a.id !== id).slice(0, 4))
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [ownerId, viewerId, id])

  useEffect(() => {
    if (!lightboxOpen) return
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setLightboxOpen(false)
      else if (e.key === 'ArrowRight') setLightboxIndex((i) => Math.min(i + 1, versions.length - 1))
      else if (e.key === 'ArrowLeft') setLightboxIndex((i) => Math.max(i - 1, 0))
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [lightboxOpen, versions.length])

  if (loading) {
    return (
      <div aria-busy="true" aria-label="Loading artwork" className="mx-auto grid w-full max-w-[88rem] gap-10 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_25rem]">
        <Skeleton className="h-[70svh] rounded-[4px]" />
        <div className="space-y-4">
          <Skeleton className="h-24 rounded-md" />
          <Skeleton className="h-10 rounded-full" />
          <Skeleton className="h-48 rounded-md" />
        </div>
      </div>
    )
  }
  if (!artwork) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-24 text-center">
        <p className="text-muted-foreground">This artwork doesn't exist or isn't visible to you.</p>
        <Button variant="outline" className="mt-4" onClick={() => navigate('/portfolio')}>
          Back to portfolio
        </Button>
      </div>
    )
  }

  const isOwner = user?.id === artwork.owner_id
  const visibility = visibilityMeta[artwork.visibility as keyof typeof visibilityMeta]

  async function handleDelete() {
    if (!user || !artwork) return
    setDeleting(true)
    try {
      await deleteArtwork(artwork.id, user.id)
      toast('Artwork deleted.')
      navigate('/portfolio')
    } catch {
      toast.error('Could not delete this artwork. Try again.')
      setDeleting(false)
    }
  }

  async function handleAddVersion(file: File) {
    if (!user || !artwork) return
    setAddingVersion(true)
    try {
      const { file: picture, note } = await openArtFile(file)
      if (note) toast.info(note, { duration: 10_000 })
      const upload = uploadArtworkImage(user.id, picture, () => {})
      const { publicUrl } = await upload.done
      await addArtworkVersion(artwork.id, publicUrl)
      toast.success('New version added.')
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not add that version.')
    } finally {
      setAddingVersion(false)
    }
  }

  const artist = artwork.profiles?.display_name || artwork.profiles?.username
  const shown = versions[shownIndex]
  const isLatest = shownIndex === 0
  const mainSrc = sanitizeImageUrl(isLatest ? artwork.cover_image_url : shown?.image_url)

  return (
    <div className="mx-auto w-full max-w-[88rem] px-4 py-6 sm:px-6 sm:py-8">
      <Link
        to={isOwner ? '/portfolio' : '/homepage'}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> {isOwner ? 'Portfolio' : 'Community'}
      </Link>

      <div className="mt-5 grid items-start gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_25rem]">
        {/* The piece stays in view while the critique beside it scrolls. */}
        <div className="min-w-0 lg:sticky lg:top-24">
          <div className="sheet mx-auto w-fit max-w-full p-2.5 sm:p-4">
            <div className="relative overflow-hidden bg-paper-rule">
              {mainSrc ? (
                <button
                  type="button"
                  onClick={() => {
                    if (pinMode || versions.length === 0) return
                    setLightboxIndex(shownIndex)
                    setLightboxOpen(true)
                  }}
                  className={cn('block', !pinMode && 'cursor-zoom-in')}
                  aria-label="Open full image"
                >
                  <img
                    src={mainSrc}
                    alt={isLatest ? artwork.title : `${artwork.title}, version ${shown.version_number}`}
                    crossOrigin="anonymous"
                    className="block h-auto max-h-[calc(100svh-17rem)] min-h-40 w-auto max-w-full object-contain"
                  />
                </button>
              ) : (
                <div className="aspect-[4/3] w-[36rem] max-w-full" />
              )}
              {isLatest && (
                <CritiqueOverlay
                  critique={critique}
                  currentUserId={user?.id}
                  pinMode={pinMode}
                  onPinModeChange={setPinMode}
                  activeThread={activeThread}
                  onActiveThreadChange={setActiveThread}
                />
              )}
            </div>
          </div>

          {(versions.length > 1 || isOwner) && (
            <div role="group" aria-label="Versions" className="mt-5 flex justify-start gap-3 overflow-x-auto p-1 sm:justify-center">
              {versions.map((version, i) => (
                <button
                  key={version.id}
                  type="button"
                  aria-pressed={i === shownIndex}
                  aria-label={`Show version ${version.version_number}`}
                  title={version.note ?? undefined}
                  onClick={() => {
                    setShownIndex(i)
                    setPinMode(false)
                  }}
                  className={cn(
                    'w-20 shrink-0 rounded-[4px] bg-paper p-1 pb-1.5 text-paper-ink',
                    i === shownIndex ? 'ring-2 ring-ink-magenta-light' : 'opacity-75 transition-opacity hover:opacity-100',
                  )}
                >
                  <img
                    src={sanitizeImageUrl(version.image_url) ?? undefined}
                    alt=""
                    crossOrigin="anonymous"
                    className="aspect-square w-full bg-paper-rule object-cover"
                  />
                  <span className="mt-1.5 flex justify-between px-0.5 font-code text-[0.6rem] leading-none">
                    <span>v{version.version_number}</span>
                    <span>{shortDate.format(new Date(version.created_at))}</span>
                  </span>
                </button>
              ))}
              {isOwner && (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={ART_ACCEPT}
                    tabIndex={-1}
                    aria-label="New version file"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) void handleAddVersion(file)
                      e.target.value = ''
                    }}
                  />
                  <button
                    type="button"
                    disabled={addingVersion}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex min-h-24 w-20 shrink-0 flex-col items-center justify-center gap-1 rounded-[4px] border-2 border-dashed border-input text-xs text-muted-foreground transition-colors hover:border-ink-violet-light hover:text-foreground disabled:opacity-60"
                  >
                    {addingVersion ? (
                      <Loader2 className="size-5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Plus className="size-5" strokeWidth={1.5} aria-hidden="true" />
                    )}
                    {addingVersion ? 'Uploading' : 'New version'}
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        <div className="min-w-0">
          <h1 className="font-display text-5xl leading-[0.9] break-words uppercase sm:text-6xl">{artwork.title}</h1>
          <p className="mt-3 text-muted-foreground">
            {artwork.profiles && (
              <>
                by{' '}
                <Link
                  to={`/u/${artwork.profiles.username}`}
                  className="font-medium text-foreground underline decoration-input hover:decoration-foreground"
                >
                  {artist}
                </Link>
                ,{' '}
              </>
            )}
            {longDate.format(new Date(artwork.created_at))}
          </p>

          {artwork.description && <p className="mt-5 leading-relaxed whitespace-pre-line">{artwork.description}</p>}

          {(visibility || artwork.medium || artwork.tags.length > 0) && (
            <div className="mt-5 flex flex-wrap items-center gap-2">
              {visibility && (
                <Badge variant="secondary">
                  <visibility.icon aria-hidden="true" /> {visibility.label}
                </Badge>
              )}
              {artwork.medium && <Badge variant="outline">{artwork.medium}</Badge>}
              {artwork.tags.map((tag) => (
                <Badge key={tag} variant="secondary">
                  {tag}
                </Badge>
              ))}
            </div>
          )}

          {isOwner && (
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <Button asChild variant="brand">
                <Link to={`/draw?artwork=${artwork.id}`}>
                  <Brush aria-hidden="true" /> Draw over
                </Link>
              </Button>
              <Button variant="outline" onClick={() => setEditOpen(true)}>
                <Pencil aria-hidden="true" /> Edit
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Delete artwork"
                title="Delete artwork"
                className="text-muted-foreground hover:text-destructive"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </div>
          )}

          <CritiqueThreadList
            critique={critique}
            currentUserId={user?.id}
            pinMode={pinMode}
            onPinModeChange={(on) => {
              // Pins belong to the newest version, so bring it back before placing one.
              if (on) setShownIndex(0)
              setPinMode(on)
            }}
            activeThread={activeThread}
          />
        </div>
      </div>

      {more.length > 0 && (
        <section className="mt-20">
          <SectionTitle>{isOwner ? 'More of your work' : `More by ${artist ?? 'this artist'}`}</SectionTitle>
          <div className="mt-5">
            <ArtWall>
              {more.map((piece) => (
                <ArtworkCard key={piece.id} artwork={piece} />
              ))}
            </ArtWall>
          </div>
        </section>
      )}

      <EditArtworkDialog
        artwork={artwork}
        open={editOpen}
        onOpenChange={setEditOpen}
        onSaved={(updated: Artwork) => setArtwork((prev) => (prev ? { ...prev, ...updated } : prev))}
      />

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this artwork?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes "{artwork.title}" and all its versions. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleting}
              onClick={(e) => {
                e.preventDefault()
                void handleDelete()
              }}
            >
              {deleting ? 'Deleting…' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AnimatePresence>
        {lightboxOpen && versions.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="dialog"
            aria-modal="true"
            aria-label={`${artwork.title}, full size`}
            className="fixed inset-0 z-50 flex items-center justify-center bg-pass-v6/97 p-4 sm:p-8"
            onClick={() => setLightboxOpen(false)}
          >
            <button
              type="button"
              aria-label="Close"
              autoFocus
              className="absolute top-4 right-4 z-10 flex size-11 items-center justify-center rounded-full border-2 border-input bg-pass-v4 text-foreground hover:border-ink-violet-light"
              onClick={() => setLightboxOpen(false)}
            >
              <X className="size-6" />
            </button>

            {lightboxIndex < versions.length - 1 && (
              <button
                type="button"
                aria-label="Older version"
                className="absolute left-3 z-10 flex size-11 items-center justify-center rounded-full border-2 border-input bg-pass-v4 text-foreground hover:border-ink-violet-light sm:left-8"
                onClick={(e) => {
                  e.stopPropagation()
                  setLightboxIndex((i) => Math.min(i + 1, versions.length - 1))
                }}
              >
                <ChevronLeft className="size-6" />
              </button>
            )}
            {lightboxIndex > 0 && (
              <button
                type="button"
                aria-label="Newer version"
                className="absolute right-3 z-10 flex size-11 items-center justify-center rounded-full border-2 border-input bg-pass-v4 text-foreground hover:border-ink-violet-light sm:right-8"
                onClick={(e) => {
                  e.stopPropagation()
                  setLightboxIndex((i) => Math.max(i - 1, 0))
                }}
              >
                <ChevronRight className="size-6" />
              </button>
            )}

            <motion.img
              key={versions[lightboxIndex].id}
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.15 }}
              src={sanitizeImageUrl(versions[lightboxIndex].image_url) ?? ''}
              alt={`${artwork.title} — version ${versions[lightboxIndex].version_number}`}
              crossOrigin="anonymous"
              className="max-h-full max-w-full object-contain"
              onClick={(e) => e.stopPropagation()}
            />

            {versions.length > 1 && (
              <p className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-pass-v4 px-3 py-1.5 font-code text-xs text-foreground">
                v{versions[lightboxIndex].version_number} of {versions.length}
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
