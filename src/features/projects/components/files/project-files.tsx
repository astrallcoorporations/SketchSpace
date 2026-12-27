import { ExternalLink } from 'lucide-react'
import type { TaskAttachment } from '@/features/projects/attachments-api'
import { DRIVE_KIND_LABEL, driveKind } from '@/features/projects/drive'
import type { MemberProfile, Task } from '@/features/projects/types'
import { DriveIcon } from './drive-icon'

const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })

/** Every Drive file in the project, each beside the task it belongs to. */
export function ProjectFiles({
  attachments,
  tasks,
  members,
  onOpenTask,
}: {
  attachments: TaskAttachment[]
  tasks: Task[]
  members: ReadonlyMap<string, MemberProfile>
  onOpenTask: (task: Task) => void
}) {
  if (attachments.length === 0) {
    return (
      <div className="rounded-md border-2 border-dashed border-border px-6 py-14 text-center">
        <h2 className="font-display text-3xl leading-none uppercase">No files yet</h2>
        <p className="mx-auto mt-3 max-w-sm text-sm text-muted-foreground">
          Open any task and paste a Google Drive link. Docs, sheets, reference folders: they all collect here.
        </p>
      </div>
    )
  }

  const taskById = new Map(tasks.map((t) => [t.id, t]))

  return (
    <ul className="divide-y-2 divide-border rounded-md border-2 border-border bg-pass-v4">
      {attachments.map((a) => {
        const task = taskById.get(a.task_id)
        const by = members.get(a.added_by)
        return (
          <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2.5 sm:flex-nowrap">
            <a
              href={a.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex min-w-0 basis-full items-center gap-3 sm:flex-1 sm:basis-auto"
            >
              <DriveIcon mime={a.mime_type} />
              <span className="min-w-0">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-medium group-hover:underline">{a.name}</span>
                  <ExternalLink className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </span>
                <span className="block text-xs text-muted-foreground">
                  {DRIVE_KIND_LABEL[driveKind(a.mime_type)]}
                  {by && ` added by ${by.display_name || by.username}`}
                </span>
              </span>
            </a>
            {task && (
              <button
                type="button"
                onClick={() => onOpenTask(task)}
                className="ml-12 min-w-0 flex-1 truncate text-left text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline sm:ml-0 sm:max-w-64"
              >
                {task.title}
              </button>
            )}
            <span className="shrink-0 font-code text-xs text-muted-foreground">
              {shortDate.format(new Date(a.created_at))}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
