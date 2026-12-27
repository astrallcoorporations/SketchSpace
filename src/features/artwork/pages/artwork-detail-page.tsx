import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, ChevronLeft, ChevronRight, Lock, EyeOff, Brush, Pencil, Trash2, Plus, X } from 'lucide-react'
import { toast } from 'sonner'
import { PageTitle } from '@/components/shared/page-header'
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
  uploadArtworkImage,
} from '@/features/artwork/api'
import { EditArtworkDialog } from '@/features/artwork/components/edit-artwork-dialog'
import { CritiqueOverlay } from '@/features/critique/components/critique-overlay'
import { CritiqueThreadList } from '@/features/critique/components/critique-thread-list'
import { useCritique } from '@/features/critique/use-critique'
import type { Artwork, ArtworkWithOwner } from '@/features/artwork/types'
import type { Tables } from '@/types/database'
import { ART_ACCEPT, openArtFile } from '@/lib/art-files'
import { sanitizeImageUrl } from '@/lib/image-url'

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
      <div className="mx-auto w-full max-w-4xl px-6 py-10">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-6 aspect-video w-full rounded-md" />
        <div className="mt-6 flex items-center justify-between">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-8 w-32" />
        </div>
        <Skeleton className="mt-4 h-4 w-2/3" />
        <div className="mt-10 flex gap-3 border-t border-border pt-6">
          <Skeleton className="h-28 w-28 rounded-lg" />
          <Skeleton className="h-28 w-28 rounded-lg" />
          <Skeleton className="h-28 w-28 rounded-lg" />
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

  return (
    <div className="mx-auto w-full max-w-4xl px-6 py-10">
      <Link
        to="/portfolio"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Portfolio
      </Link>

      <div className="mt-6">
        <div className="relative overflow-hidden rounded-md border-2 border-border bg-muted">
          {sanitizeImageUrl(artwork.cover_image_url) && (
            <button
              type="button"
              onClick={() => {
                if (pinMode) return
                setLightboxIndex(0)
                setLightboxOpen(true)
              }}
              className={pinMode ? 'block w-full' : 'block w-full cursor-zoom-in'}
              aria-label="Open full image"
            >
              <img
                src={sanitizeImageUrl(artwork.cover_image_url)!}
                alt={artwork.title}
                crossOrigin="anonymous"
                className="w-full"
              />
            </button>
          )}
          <CritiqueOverlay
            critique={critique}
            currentUserId={user?.id}
            pinMode={pinMode}
            onPinModeChange={setPinMode}
            activeThread={activeThread}
            onActiveThreadChange={setActiveThread}
          />
        </div>

        <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <PageTitle>{artwork.title}</PageTitle>
              {visibility && (
                <Badge variant="secondary" className="gap-1">
                  <visibility.icon className="size-3" /> {visibility.label}
                </Badge>
              )}
            </div>
            {artwork.profiles && (
              <Link
                to={`/u/${artwork.profiles.username}`}
                className="mt-1 inline-block text-sm text-muted-foreground hover:text-foreground"
              >
                by {artwork.profiles.display_name || artwork.profiles.username}
              </Link>
            )}
          </div>

          {isOwner && (
            <div className="flex gap-2">
              <Button asChild variant="outline" size="sm">
                <Link to={`/draw?artwork=${artwork.id}`}>
                  <Brush aria-hidden="true" /> Draw over
                </Link>
              </Button>
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setEditOpen(true)}>
                <Pencil className="size-3.5" /> Edit
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-destructive hover:text-destructive"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 className="size-3.5" /> Delete
              </Button>
            </div>
          )}
        </div>

        {artwork.description && (
          <p className="mt-4 max-w-2xl text-muted-foreground">{artwork.description}</p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {artwork.medium && <Badge variant="outline">{artwork.medium}</Badge>}
          {artwork.tags.map((tag) => (
            <Badge key={tag} variant="secondary">
              {tag}
            </Badge>
          ))}
        </div>

        <div className="mt-10 border-t border-border pt-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-muted-foreground">
              Version history ({versions.length})
            </h2>
            {isOwner && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ART_ACCEPT}
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) void handleAddVersion(file)
                    e.target.value = ''
                  }}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-1.5"
                  disabled={addingVersion}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Plus className="size-3.5" /> {addingVersion ? 'Uploading…' : 'Add version'}
                </Button>
              </>
            )}
          </div>

          <div className="mt-4 flex gap-3 overflow-x-auto pb-2">
            {versions.map((version, i) => (
              <button
                key={version.id}
                type="button"
                className="w-28 shrink-0 cursor-zoom-in text-left"
                onClick={() => {
                  setLightboxIndex(i)
                  setLightboxOpen(true)
                }}
                aria-label={`Open version ${version.version_number}`}
              >
                <img
                  src={sanitizeImageUrl(version.image_url) ?? ''}
                  alt={`Version ${version.version_number}`}
                  crossOrigin="anonymous"
                  className="aspect-square w-full rounded-lg border border-border object-cover"
                />
                <p className="mt-1 text-center text-xs text-muted-foreground">
                  v{version.version_number}
                  {version.note ? ` · ${version.note}` : ''}
                </p>
              </button>
            ))}
          </div>
        </div>

        <CritiqueThreadList
          critique={critique}
          currentUserId={user?.id}
          pinMode={pinMode}
          onPinModeChange={setPinMode}
          activeThread={activeThread}
        />
      </div>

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
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-6"
            onClick={() => setLightboxOpen(false)}
          >
            <button
              type="button"
              aria-label="Close"
              className="absolute top-6 right-6 text-white/70 hover:text-white"
              onClick={() => setLightboxOpen(false)}
            >
              <X className="size-6" />
            </button>

            {lightboxIndex < versions.length - 1 && (
              <button
                type="button"
                aria-label="Older version"
                className="absolute left-4 flex size-10 items-center justify-center rounded-full bg-black/40 text-white/80 hover:text-white sm:left-8"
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
                className="absolute right-4 flex size-10 items-center justify-center rounded-full bg-black/40 text-white/80 hover:text-white sm:right-8"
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
              className="max-h-full max-w-full rounded-lg object-contain"
              onClick={(e) => e.stopPropagation()}
            />

            {versions.length > 1 && (
              <p className="absolute bottom-6 left-1/2 -translate-x-1/2 text-sm text-white/70">
                v{versions[lightboxIndex].version_number} · {lightboxIndex + 1} of {versions.length}
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
