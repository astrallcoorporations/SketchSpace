import { useEffect, useRef, useState } from 'react'
import { useBlocker } from 'react-router-dom'
import { Download, Loader2, X } from 'lucide-react'
import { toast } from 'sonner'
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
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { addArtworkVersion, createArtwork, uploadArtworkImage } from '@/features/artwork/api'
import { downloadBlob, safeFileName } from '@/lib/download'
import { connectPhotopea, PHOTOPEA_SRC, type Editor as Connection } from './photopea'

export type Canvas = {
  title: string
  load: () => Promise<ArrayBuffer>
  /** Set when this is your own published piece, so it can be saved as a new version. */
  artworkId: string | null
}

export function Editor({ canvas, userId, onClose }: { canvas: Canvas; userId: string; onClose: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const connection = useRef<Connection | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [busy, setBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [closing, setClosing] = useState(false)
  const [title, setTitle] = useState(canvas.title)
  // After the first save this is a piece of its own, so the next save can be a version of it.
  const [artworkId, setArtworkId] = useState(canvas.artworkId)
  const blocker = useBlocker(true)

  useEffect(() => {
    let cancelled = false
    const editor = connectPhotopea(frame.current!, () => setSaving(true))
    connection.current = editor
    const slow = window.setTimeout(() => setState((s) => (s === 'loading' ? 'failed' : s)), 45_000)
    Promise.all([canvas.load(), editor.ready])
      .then(([data]) => editor.open(data))
      .then(() => {
        if (!cancelled) setState('ready')
      })
      .catch(() => {
        if (!cancelled) setState('failed')
      })
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => {
      cancelled = true
      window.clearTimeout(slow)
      window.removeEventListener('beforeunload', warn)
      editor.disconnect()
    }
  }, [canvas])

  async function run(job: (editor: Connection) => Promise<void>) {
    if (!connection.current || busy) return
    setBusy(true)
    try {
      await job(connection.current)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'That did not work. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const save = (asVersion: boolean) =>
    run(async (editor) => {
      const png = await editor.export('png')
      const name = title.trim() || 'Untitled'
      const file = new File([png], `${safeFileName(name)}.png`, { type: 'image/png' })
      const { publicUrl } = await uploadArtworkImage(userId, file, () => undefined).done
      if (asVersion && artworkId) await addArtworkVersion(artworkId, publicUrl, 'Drawn here')
      else {
        const piece = await createArtwork({
          ownerId: userId,
          title: name,
          description: null,
          medium: 'Digital',
          tags: [],
          visibility: 'private',
          imagePublicUrl: publicUrl,
        })
        setArtworkId(piece.id)
      }
      setSaving(false)
      toast.success(asVersion ? 'Saved as a new version.' : 'Saved to your portfolio. Only you can see it for now.')
    })

  const leaving = closing || blocker.state === 'blocked'

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-background">
      <header className="flex items-center gap-2 border-b-2 border-border px-3 py-2">
        <Button variant="ghost" size="icon" aria-label="Close the editor" onClick={() => setClosing(true)}>
          <X />
        </Button>
        <h1 className="min-w-0 flex-1 truncate font-display text-2xl leading-none uppercase">{title || 'Untitled'}</h1>
        <Button
          variant="secondary"
          disabled={state !== 'ready' || busy}
          onClick={() =>
            void run(async (editor) => {
              const psd = await editor.export('psd')
              downloadBlob(new Blob([psd]), `${safeFileName(title)}.psd`)
            })
          }
        >
          <Download aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">PSD with layers</span>
        </Button>
        <Button variant="brand" disabled={state !== 'ready' || busy} onClick={() => setSaving(true)}>
          Save
        </Button>
      </header>

      <div className="relative min-h-0 flex-1">
        <iframe ref={frame} src={PHOTOPEA_SRC} title="Photopea drawing editor" className="size-full border-0" />
        {state !== 'ready' && (
          <div className="absolute inset-0 grid place-items-center bg-background p-6 text-center" role="status">
            {state === 'loading' ? (
              <p className="flex items-center gap-3 text-muted-foreground">
                <Loader2 className="size-5 animate-spin" aria-hidden="true" /> Opening the editor
              </p>
            ) : (
              <div>
                <p className="font-display text-3xl leading-none uppercase">The editor did not open</p>
                <p className="mt-3 max-w-sm text-muted-foreground">
                  Check your connection and any ad blocker, then try again. Nothing was changed.
                </p>
                <Button variant="outline" className="mt-5" onClick={onClose}>
                  Go back
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      <Dialog open={saving} onOpenChange={(open) => !busy && setSaving(open)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Save to your portfolio</DialogTitle>
            <DialogDescription>
              We save a flat picture, up to 2400 pixels. Download the PSD as well to keep your layers.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="draw-title">Title</Label>
            <Input id="draw-title" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            {artworkId && (
              <Button variant="outline" disabled={busy} onClick={() => void save(false)}>
                Save as a new piece
              </Button>
            )}
            <Button variant="brand" disabled={busy} onClick={() => void save(Boolean(artworkId))}>
              {busy ? 'Saving' : artworkId ? 'Save new version' : 'Save piece'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={leaving}
        onOpenChange={(open) => {
          if (open) return
          setClosing(false)
          if (blocker.state === 'blocked') blocker.reset()
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Close the editor?</AlertDialogTitle>
            <AlertDialogDescription>Anything you drew since your last save will be lost.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep drawing</AlertDialogCancel>
            <AlertDialogAction onClick={() => (blocker.state === 'blocked' ? blocker.proceed() : onClose())}>
              Close editor
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
