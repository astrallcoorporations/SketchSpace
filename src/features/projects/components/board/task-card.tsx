import { memo } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Paperclip } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { cn } from '@/lib/utils'
import type { MemberProfile, Task } from '@/features/projects/types'

function initials(m: MemberProfile) {
  return (m.display_name || m.username).slice(0, 2).toUpperCase()
}

type CardViewProps = {
  task: Task
  assignee: MemberProfile | undefined
  files?: number
  pending?: boolean
  overlay?: boolean
  dragging?: boolean
}

/** Pure presentation, shared by the in-column card and the drag overlay. */
export const TaskCardView = memo(function TaskCardView({ task, assignee, files = 0, pending, overlay, dragging }: CardViewProps) {
  return (
    <div
      data-cursor={overlay ? undefined : task.id}
      className={cn(
        'flex flex-col gap-3 rounded-md border-2 border-border bg-pass-v3 p-3 text-left transition-[border-color,opacity,background-color] duration-150',
        'hover:border-ink-violet-light',
        pending && 'opacity-60',
        dragging && 'opacity-30',
        overlay && 'cursor-grabbing border-ink-magenta shadow-lg',
      )}
    >
      <div className="min-w-0">
        <p className="line-clamp-2 break-words text-sm font-medium">{task.title}</p>
        {task.description && (
          <p className="mt-1 line-clamp-2 break-words text-xs text-muted-foreground">{task.description}</p>
        )}
      </div>
      {(assignee || files > 0) && (
        <div className="flex min-h-6 items-center justify-between gap-2 text-xs text-muted-foreground">
          {assignee ? (
            <span className="flex min-w-0 items-center gap-1.5">
              <Avatar size="sm">
                {assignee.avatar_url && <AvatarImage src={assignee.avatar_url} alt="" />}
                <AvatarFallback className="text-[10px]">{initials(assignee)}</AvatarFallback>
              </Avatar>
              <span className="truncate">{assignee.display_name || assignee.username}</span>
            </span>
          ) : (
            <span />
          )}
          {files > 0 && (
            <span className="flex items-center gap-1 font-code">
              <Paperclip className="size-3.5" aria-hidden="true" />
              {files}
              <span className="sr-only"> attached</span>
            </span>
          )}
        </div>
      )}
    </div>
  )
})

type SortableProps = {
  task: Task
  assignee: MemberProfile | undefined
  files: number
  pending: boolean
  onOpen: (task: Task) => void
}

export const SortableTaskCard = memo(function SortableTaskCard({ task, assignee, files, pending, onOpen }: SortableProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id })
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className="list-none touch-manipulation"
    >
      {/* The whole card is the drag handle; Enter / click opens the editor. */}
      <div
        {...attributes}
        {...listeners}
        role="button"
        aria-roledescription="sortable task"
        aria-label={`${task.title}. Press space to pick up, arrow keys to move, space to drop. Press Enter to edit.`}
        onClick={() => onOpen(task)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            onOpen(task)
            return
          }
          listeners?.onKeyDown?.(e)
        }}
        className="cursor-grab rounded-md outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:cursor-grabbing"
      >
        <TaskCardView task={task} assignee={assignee} files={files} pending={pending} dragging={isDragging} />
      </div>
    </li>
  )
})
