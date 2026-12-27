import { useState } from 'react'
import { HardDrive, Loader2, PanelLeft, X } from 'lucide-react'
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
  type DriveFile,
} from '@/features/projects/drive'
import type { ProjectFile } from '@/features/projects/project-files-api'
import type { Task } from '@/features/projects/types'
import { cn } from '@/lib/utils'
import { DriveFrame } from './drive-frame'
import { TreeRow, type TreeProps } from './folder-tree'

type Props = Pick<TreeProps, 'peers' | 'members'> & {
  files: ProjectFile[]
  attachments: TaskAttachment[]
  tasks: Task[]
  open: DriveFile | null
  onOpen: (file: DriveFile | null) => void
  onAdd: (files: DriveFile[]) => Promise<void>
  onRemove: (file: ProjectFile) => void
  canRemove: (file: ProjectFile) => boolean
  onUseSheet: (url: string) => void
}

function AddFromDrive({ onAdd }: { onAdd: Props['onAdd'] }) {
  const [link, setLink] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const parsed = link.trim() ? parseDriveLink(link) : null

  async function run(job: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await job()
      setLink('')
      setName('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add that. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className="space-y-2 border-b-2 border-border p-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!parsed) return setError('That is not a Google Drive link. In Drive, use Share, then Copy link.')
        void run(() => onAdd([{ ...parsed, name: name.trim() || DRIVE_KIND_LABEL[driveKind(parsed.mime_type)] }]))
      }}
    >
      <Label htmlFor="project-drive-link">Add a Drive folder or file</Label>
      <Input
        id="project-drive-link"
        type="url"
        value={link}
        placeholder="Paste its link"
        aria-invalid={error !== null}
        aria-describedby={error ? 'project-drive-error' : undefined}
        onChange={(e) => {
          setLink(e.target.value)
          setError(null)
        }}
      />
      {parsed && (
        <Input
          value={name}
          maxLength={300}
          aria-label="Name"
          placeholder={`Name this ${DRIVE_KIND_LABEL[driveKind(parsed.mime_type)]}`}
          onChange={(e) => setName(e.target.value)}
        />
      )}
      {error && (
        <p id="project-drive-error" role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="secondary" size="sm" disabled={busy || !link.trim()}>
          {busy && <Loader2 className="animate-spin" aria-hidden="true" />} Add
        </Button>
        {isPickerConfigured && (
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                const picked = await pickFromDrive()
                if (picked.length > 0) await onAdd(picked)
              })
            }
          >
            <HardDrive aria-hidden="true" /> Browse Drive
          </Button>
        )}
      </div>
    </form>
  )
}

/** The project's Google files on the left, the open one beside them. */
export function ProjectFiles({ files, attachments, tasks, open, onOpen, onAdd, onRemove, canRemove, onUseSheet, peers, members }: Props) {
  const [wide, setWide] = useState(false)
  const taskById = new Map(tasks.map((t) => [t.id, t]))
  const own = new Set(files.map((f) => f.file_id))
  const fromTasks = attachments.filter((a, i) => !own.has(a.file_id) && attachments.findIndex((b) => b.file_id === a.file_id) === i)
  const tree = { openId: open?.file_id ?? null, onOpen, peers, members }
  const asDriveFile = ({ file_id, name, url, mime_type }: ProjectFile | TaskAttachment): DriveFile => ({
    file_id,
    name,
    url,
    mime_type,
    icon_url: null,
  })

  return (
    <div
      className={cn(
        'overflow-hidden rounded-md border-2 border-border bg-pass-v4 lg:grid lg:h-[calc(100svh-6.5rem)] lg:min-h-[32rem]',
        wide ? 'lg:grid-cols-1' : 'lg:grid-cols-[20rem_minmax(0,1fr)]',
      )}
    >
      <aside aria-label="Project files" className={cn('min-h-0 overflow-y-auto lg:border-r-2 lg:border-border', wide && 'lg:hidden')}>
        <AddFromDrive onAdd={onAdd} />
        {files.length > 0 && (
          <ul className="p-1.5">
            {files.map((file) => (
              <li key={file.id}>
                <TreeRow
                  file={asDriveFile(file)}
                  {...tree}
                  action={
                    canRemove(file) && (
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        aria-label={`Remove ${file.name} from this project`}
                        className="lg:opacity-0 lg:group-hover/row:opacity-100 lg:focus-visible:opacity-100"
                        onClick={() => onRemove(file)}
                      >
                        <X />
                      </Button>
                    )
                  }
                />
              </li>
            ))}
          </ul>
        )}
        {fromTasks.length > 0 && (
          <section aria-labelledby="files-from-tasks" className="border-t-2 border-border p-1.5 first-of-type:border-t-0">
            <h2 id="files-from-tasks" className="px-2 pt-2 pb-1 text-sm font-semibold">
              Attached to tasks
            </h2>
            <ul>
              {fromTasks.map((a) => (
                <li key={a.id}>
                  <TreeRow file={asDriveFile(a)} detail={taskById.get(a.task_id)?.title} {...tree} />
                </li>
              ))}
            </ul>
          </section>
        )}
        {files.length === 0 && fromTasks.length === 0 && (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            Add your Drive folder once and the whole team works from it here.
          </p>
        )}
      </aside>

      <div className="hidden min-h-0 min-w-0 flex-col lg:flex">
        {open ? (
          <DriveFrame
            file={open}
            title={open.name}
            onUseSheet={onUseSheet}
            actions={
              <>
                <Button variant="ghost" size="icon" aria-pressed={wide} aria-label={wide ? 'Show the file list' : 'Hide the file list'} onClick={() => setWide((v) => !v)}>
                  <PanelLeft />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Close this file"
                  onClick={() => {
                    setWide(false)
                    onOpen(null)
                  }}
                >
                  <X />
                </Button>
              </>
            }
          />
        ) : (
          <div className="grid flex-1 place-items-center p-10 text-center">
            <div>
              <p className="font-display text-5xl leading-[0.9] uppercase">Open a file</p>
              <p className="mx-auto mt-4 max-w-sm text-muted-foreground">
                Docs, Sheets and Slides open here, ready to edit with everyone else.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
