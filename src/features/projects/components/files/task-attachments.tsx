import { useEffect, useState } from 'react'
import { ExternalLink, HardDrive, Loader2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { TaskAttachment } from '@/features/projects/attachments-api'
import {
  DRIVE_KIND_LABEL,
  driveKind,
  isPickerConfigured,
  parseDriveLink,
  pickFromDrive,
  preloadPicker,
  type DriveFile,
} from '@/features/projects/drive'
import { DriveIcon } from './drive-icon'

type Props = {
  attachments: TaskAttachment[]
  onAttach: (files: DriveFile[]) => Promise<void>
  onDetach: (attachment: TaskAttachment) => void
}

/** Files save the moment they are attached, separately from the task's own Save button. */
export function TaskAttachments({ attachments, onAttach, onDetach }: Props) {
  const [link, setLink] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (isPickerConfigured) preloadPicker().catch(() => undefined)
  }, [])

  const parsed = link.trim() ? parseDriveLink(link) : null

  async function run(job: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await job()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not attach that file. Try again.')
    } finally {
      setBusy(false)
    }
  }

  function attachLink() {
    if (!parsed) {
      setError('That is not a Google Drive link. In Drive, use Share, then Copy link.')
      return
    }
    void run(async () => {
      await onAttach([{ ...parsed, name: name.trim() || DRIVE_KIND_LABEL[driveKind(parsed.mime_type)] }])
      setLink('')
      setName('')
    })
  }

  // Enter here attaches the file; it must not submit the task form around it.
  const onEnter = (e: React.KeyboardEvent) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    if (link.trim() && !busy) attachLink()
  }

  return (
    <section aria-labelledby="attachments-title" className="min-w-0 space-y-3 border-t-2 border-border pt-4">
      <div className="flex items-center justify-between gap-3">
        <h3 id="attachments-title" className="text-sm font-medium">
          Drive files
          {attachments.length > 0 && (
            <span className="ml-2 font-code text-xs font-normal text-muted-foreground">{attachments.length}</span>
          )}
        </h3>
        {isPickerConfigured && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                const files = await pickFromDrive()
                if (files.length > 0) await onAttach(files)
              })
            }
          >
            <HardDrive aria-hidden="true" /> Browse Drive
          </Button>
        )}
      </div>

      {attachments.length > 0 && (
        <ul className="divide-y-2 divide-border overflow-hidden rounded-md border-2 border-border">
          {attachments.map((a) => (
            <li key={a.id} className="flex items-center gap-1 bg-pass-v3 pr-1.5">
              <a
                href={a.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex min-w-0 flex-1 items-center gap-3 p-2 -outline-offset-2"
              >
                <DriveIcon mime={a.mime_type} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium group-hover:underline">{a.name}</span>
                  <span className="block text-xs text-muted-foreground">{DRIVE_KIND_LABEL[driveKind(a.mime_type)]}</span>
                </span>
                <ExternalLink className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="sr-only">Opens in a new tab</span>
              </a>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove ${a.name} from this task`}
                onClick={() => onDetach(a)}
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <div className="space-y-2">
        <Label htmlFor="drive-link" className="text-muted-foreground">
          Paste a Google Drive file or folder link
        </Label>
        <div className="flex gap-2">
          <Input
            id="drive-link"
            type="url"
            inputMode="url"
            value={link}
            placeholder="https://drive.google.com/…"
            aria-invalid={error !== null}
            aria-describedby={error ? 'drive-error' : undefined}
            onChange={(e) => {
              setLink(e.target.value)
              setError(null)
            }}
            onKeyDown={onEnter}
          />
          <Button type="button" variant="secondary" disabled={busy || !link.trim()} onClick={attachLink}>
            {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
            Attach
          </Button>
        </div>
        {parsed && (
          <Input
            value={name}
            maxLength={300}
            aria-label="File name"
            placeholder={`Name this ${DRIVE_KIND_LABEL[driveKind(parsed.mime_type)]}`}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={onEnter}
          />
        )}
        {error && (
          <p id="drive-error" role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </section>
  )
}
