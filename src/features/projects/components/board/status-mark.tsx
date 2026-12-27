import type { TaskStatus } from '@/features/projects/types'

const FILL: Record<TaskStatus, string> = { todo: '0%', in_progress: '50%', review: '75%', done: '100%' }

/** A swatch cell filled as far as the task has gone. Always paired with the status name. */
export function StatusMark({ status }: { status: TaskStatus }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-3 shrink-0 items-end overflow-hidden rounded-[2px] border-[1.5px] border-ink-violet-light"
    >
      <span className="block w-full bg-ink-violet-light" style={{ height: FILL[status] }} />
    </span>
  )
}
