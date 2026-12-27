import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Paperclip, Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import type { TaskDraft } from '@/features/projects/hooks/use-project-board'
import {
  TASK_STATUSES,
  TASK_STATUS_LABEL,
  type MemberProfile,
  type Task,
  type TaskStatus,
} from '@/features/projects/types'
import { StatusMark } from './status-mark'

const NONE = 'none'
const ALL = 'all'

type SortKey = 'title' | 'status' | 'updated_at'
type Sort = { key: SortKey; dir: 1 | -1 }

type Props = {
  tasks: Task[]
  members: MemberProfile[]
  pending: ReadonlySet<string>
  fileCount: (taskId: string) => number
  onOpen: (task: Task) => void
  onPatch: (id: string, changes: Partial<Pick<Task, 'status' | 'assignee_id'>>) => void
  onAdd: (draft: TaskDraft) => void
}

const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })

function compare(a: Task, b: Task, key: SortKey) {
  if (key === 'title') return a.title.localeCompare(b.title)
  if (key === 'updated_at') return a.updated_at.localeCompare(b.updated_at)
  return (
    TASK_STATUSES.indexOf(a.status as TaskStatus) - TASK_STATUSES.indexOf(b.status as TaskStatus) ||
    a.position - b.position
  )
}

function SortHeader({
  label,
  id,
  sort,
  onSort,
  className,
}: {
  label: string
  id: SortKey
  sort: Sort
  onSort: (key: SortKey) => void
  className?: string
}) {
  const active = sort.key === id
  const Arrow = sort.dir === 1 ? ArrowUp : ArrowDown
  return (
    <th
      scope="col"
      aria-sort={active ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}
      className={cn('px-3 py-2 text-left font-medium', className)}
    >
      <button
        type="button"
        onClick={() => onSort(id)}
        className={cn('inline-flex items-center gap-1 hover:text-foreground', active && 'text-foreground')}
      >
        {label}
        <Arrow className={cn('size-3.5', !active && 'invisible')} aria-hidden="true" />
      </button>
    </th>
  )
}

const cellSelect = 'h-8 w-full border-transparent bg-transparent hover:border-input'

export function TaskList({ tasks, members, pending, fileCount, onOpen, onPatch, onAdd }: Props) {
  const [query, setQuery] = useState('')
  const [who, setWho] = useState(ALL)
  const [sort, setSort] = useState<Sort>({ key: 'status', dir: 1 })
  const [title, setTitle] = useState('')

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return tasks
      .filter((t) => who === ALL || (who === NONE ? !t.assignee_id : t.assignee_id === who))
      .filter((t) => !q || t.title.toLowerCase().includes(q) || t.description?.toLowerCase().includes(q))
      .sort((a, b) => compare(a, b, sort.key) * sort.dir)
  }, [tasks, query, who, sort])

  const onSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: key === 'updated_at' ? -1 : 1 }))

  function quickAdd() {
    const trimmed = title.trim()
    if (!trimmed) return
    onAdd({ title: trimmed, description: null, status: 'todo', assignee_id: null })
    setTitle('')
    setQuery('')
    setWho(ALL)
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 sm:max-w-64">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            value={query}
            aria-label="Search tasks"
            placeholder="Search tasks"
            onChange={(e) => setQuery(e.target.value)}
            className="rounded-full pl-9"
          />
        </div>
        <Select value={who} onValueChange={setWho}>
          <SelectTrigger aria-label="Filter by assignee" className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Everyone</SelectItem>
            <SelectItem value={NONE}>Unassigned</SelectItem>
            {members.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {m.display_name || m.username}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="mt-4 overflow-hidden rounded-md border-2 border-border bg-pass-v4">
        <table className="w-full table-fixed text-sm">
          <thead className="border-b-2 border-border bg-pass-v3 text-muted-foreground">
            <tr>
              <SortHeader label="Task" id="title" sort={sort} onSort={onSort} />
              <th scope="col" className="hidden w-44 px-3 py-2 text-left font-medium md:table-cell">
                Assignee
              </th>
              <SortHeader label="Status" id="status" sort={sort} onSort={onSort} className="w-38 sm:w-42" />
              <SortHeader label="Updated" id="updated_at" sort={sort} onSort={onSort} className="hidden w-28 lg:table-cell" />
            </tr>
          </thead>
          <tbody className="divide-y-2 divide-border">
            {rows.map((task) => {
              const files = fileCount(task.id)
              const status = task.status as TaskStatus
              return (
                <tr
                  key={task.id}
                  data-cursor={task.id}
                  className={cn('transition-colors hover:bg-pass-v3', pending.has(task.id) && 'opacity-60')}
                >
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      onClick={() => onOpen(task)}
                      className="flex w-full min-w-0 items-center gap-2 py-1 text-left underline-offset-4 hover:underline"
                    >
                      <span className={cn('truncate font-medium', status === 'done' && 'text-muted-foreground line-through')}>
                        {task.title}
                      </span>
                      {files > 0 && (
                        <span className="flex shrink-0 items-center gap-0.5 font-code text-xs text-muted-foreground">
                          <Paperclip className="size-3" aria-hidden="true" />
                          {files}
                          <span className="sr-only"> attached</span>
                        </span>
                      )}
                    </button>
                  </td>
                  <td className="hidden px-1 py-1 md:table-cell">
                    <Select
                      value={task.assignee_id ?? NONE}
                      onValueChange={(v) => onPatch(task.id, { assignee_id: v === NONE ? null : v })}
                    >
                      <SelectTrigger size="sm" aria-label={`Assignee of ${task.title}`} className={cellSelect}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>Unassigned</SelectItem>
                        {members.map((m) => (
                          <SelectItem key={m.id} value={m.id}>
                            {m.display_name || m.username}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="px-1 py-1">
                    <Select value={status} onValueChange={(v) => onPatch(task.id, { status: v as TaskStatus })}>
                      <SelectTrigger size="sm" aria-label={`Status of ${task.title}`} className={cellSelect}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {TASK_STATUSES.map((s) => (
                          <SelectItem key={s} value={s}>
                            <StatusMark status={s} />
                            {TASK_STATUS_LABEL[s]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="hidden px-3 py-2 font-code text-xs text-muted-foreground lg:table-cell">
                    {shortDate.format(new Date(task.updated_at))}
                  </td>
                </tr>
              )
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={4} className="px-3 py-10 text-center text-muted-foreground">
                  {tasks.length === 0 ? 'No tasks yet. Type the first one below.' : 'No tasks match.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            quickAdd()
          }}
          className="flex items-center gap-1 border-t-2 border-border px-1.5 py-1.5"
        >
          <Button type="submit" variant="ghost" size="icon-sm" aria-label="Add task" disabled={!title.trim()}>
            <Plus />
          </Button>
          <Input
            value={title}
            maxLength={200}
            aria-label="New task title"
            placeholder="Type a task and press Enter"
            onChange={(e) => setTitle(e.target.value)}
            className="h-9 border-transparent bg-transparent px-1.5 hover:border-transparent"
          />
        </form>
      </div>
    </div>
  )
}
