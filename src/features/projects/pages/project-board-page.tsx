import { useCallback, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Columns3, List, Paperclip, Table2, UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage, AvatarGroup } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/features/shell/components/empty-state'
import { Seo } from '@/components/shared/seo'
import { useAuth } from '@/hooks/use-auth'
import { MembersDialog } from '@/features/projects/components/board/members-dialog'
import { BoardSkeleton } from '@/features/projects/components/board/board-skeleton'
import { KanbanBoard } from '@/features/projects/components/board/kanban-board'
import { TaskDialog, type TaskDialogTarget } from '@/features/projects/components/board/task-dialog'
import { TaskList } from '@/features/projects/components/board/task-list'
import { DriveViewer } from '@/features/projects/components/files/drive-viewer'
import { SheetImportDialog } from '@/features/projects/components/files/sheet-import-dialog'
import { LiveCursors } from '@/features/projects/components/live-cursors'
import type { DriveFile } from '@/features/projects/drive'
import { useProjectFiles } from '@/features/projects/hooks/use-project-files'
import { useProjectRoom } from '@/features/projects/hooks/use-project-room'
import { ProjectFiles } from '@/features/projects/components/files/project-files'
import { useAttachments } from '@/features/projects/hooks/use-attachments'
import { PageTitle } from '@/components/shared/page-header'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useProjectBoard, type TaskDraft } from '@/features/projects/hooks/use-project-board'
import type { Task, TaskStatus } from '@/features/projects/types'

type View = 'board' | 'list' | 'files'

export function ProjectBoardPage() {
  const { projectId = '' } = useParams()
  const board = useProjectBoard(projectId)
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const requested = params.get('view')
  const view: View = requested === 'list' || requested === 'files' ? requested : 'board'
  const files = useAttachments(projectId, user?.id)
  const fileCount = useCallback((taskId: string) => files.byTask.get(taskId)?.length ?? 0, [files.byTask])
  const [dialog, setDialog] = useState<TaskDialogTarget | null>(null)
  const [viewing, setViewing] = useState<DriveFile | null>(null)
  const [openFile, setOpenFile] = useState<DriveFile | null>(null)
  const shared = useProjectFiles(projectId, user?.id)
  const room = useProjectRoom(
    projectId,
    user?.id,
    { view, file: viewing?.file_id ?? (view === 'files' ? (openFile?.file_id ?? null) : null) },
    () => void shared.reload(),
  )
  const [sheetLink, setSheetLink] = useState<string | null>(null)
  const [peopleOpen, setPeopleOpen] = useState(false)
  const { add, patch, move, remove, addMember, removeMember } = board

  const membersById = useMemo(
    () => new Map((board.project?.members ?? []).map((m) => [m.id, m])),
    [board.project],
  )

  const openTask = useCallback((task: Task) => setDialog({ mode: 'edit', task }), [])
  const addTo = useCallback((status: TaskStatus) => setDialog({ mode: 'create', status }), [])
  const closeDialog = useCallback(() => setDialog(null), [])
  const save = useCallback(
    (id: string, draft: TaskDraft) => {
      void patch(id, draft)
    },
    [patch],
  )
  const create = useCallback(
    (draft: TaskDraft) => {
      void add(draft)
    },
    [add],
  )
  const del = useCallback(
    (id: string) => {
      void remove(id)
    },
    [remove],
  )
  const moveTask = useCallback(
    (id: string, status: TaskStatus, index: number) => {
      void move(id, status, index)
    },
    [move],
  )

  const useSheet = (url: string) => {
    setViewing(null)
    setDialog(null)
    setSheetLink(url)
  }

  // Two panes need room; on a small screen the file takes the whole screen instead.
  const showFile = (file: DriveFile | null) => {
    if (file && !window.matchMedia('(min-width: 64rem)').matches) setViewing(file)
    else setOpenFile(file)
  }

  if (board.load.kind === 'missing' || board.load.kind === 'error') {
    const missing = board.load.kind === 'missing'
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-1 px-6 py-10">
        <EmptyState
          title={missing ? 'Project not found' : 'Could not load this project'}
          description={
            missing
              ? 'It may have been deleted, or it is private to its members.'
              : 'Check your connection and reload the page.'
          }
          action={
            <Button asChild variant="outline">
              <Link to="/projects">Back to projects</Link>
            </Button>
          }
        />
      </div>
    )
  }

  const project = board.project
  const ready = board.load.kind === 'ready' && project !== null

  return (
    <div className="mx-auto w-full max-w-[96rem] px-4 py-8 sm:px-6">
      <Seo title={project ? project.name : 'Project'} description="Project board" />
      <Link
        to="/projects"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Projects
      </Link>

      <div className="mt-3 flex min-h-14 flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          {ready ? (
            <>
              {/* Files need the height, so the heading steps back there. */}
              <PageTitle className={view === 'files' ? 'text-4xl' : undefined}>{project.name}</PageTitle>
              {project.description && view !== 'files' && (
                <p className="mt-2 line-clamp-2 max-w-2xl text-muted-foreground">{project.description}</p>
              )}
            </>
          ) : (
            <>
              <Skeleton className="h-8 w-56" />
              <Skeleton className="mt-2 h-4 w-80 max-w-full" />
            </>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {ready && (
            <button
              type="button"
              onClick={() => setPeopleOpen(true)}
              aria-label={`${project.members.length} member${project.members.length === 1 ? '' : 's'}. Open people list`}
              className="flex items-center gap-2 rounded-full border-2 border-pass-v1 py-1 pr-3 pl-1.5 transition-colors duration-200 hover:border-input hover:bg-pass-v2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-magenta-light"
            >
              <AvatarGroup>
                {project.members.slice(0, 4).map((m) => (
                  <Avatar
                    key={m.id}
                    size="sm"
                    title={`${m.display_name || m.username}${room.peers.has(m.id) ? ', here now' : ''}`}
                    className={room.peers.has(m.id) ? 'ring-2 ring-ink-magenta-light' : undefined}
                  >
                    {m.avatar_url && <AvatarImage src={m.avatar_url} alt="" />}
                    <AvatarFallback className="text-[10px]">{(m.display_name || m.username).slice(0, 2).toUpperCase()}</AvatarFallback>
                  </Avatar>
                ))}
              </AvatarGroup>
              <span className="flex items-center gap-1 text-sm font-medium">
                <UserPlus className="size-4" aria-hidden="true" />
                {project.owner_id === user?.id ? 'Add people' : 'People'}
              </span>
            </button>
          )}
          <Button variant="secondary" disabled={!ready} onClick={() => setSheetLink('')}>
            <Table2 aria-hidden="true" /> Import sheet
          </Button>
          <Button variant="brand" disabled={!ready} onClick={() => addTo('todo')}>
            New task
          </Button>
        </div>
      </div>

      <Tabs
        value={view}
        onValueChange={(v) => setParams(v === 'board' ? {} : { view: v }, { replace: true })}
        className="mt-6"
      >
        <TabsList aria-label="Project view">
          <TabsTrigger value="board">
            <Columns3 aria-hidden="true" /> Board
          </TabsTrigger>
          <TabsTrigger value="list">
            <List aria-hidden="true" /> List
          </TabsTrigger>
          <TabsTrigger value="files">
            <Paperclip aria-hidden="true" /> Files
            {shared.items.length + files.items.length > 0 && (
              <span className="font-code text-xs">{shared.items.length + files.items.length}</span>
            )}
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="mt-4">
        <LiveCursors view={view} peers={room.peers} members={membersById} onMove={room.moveCursor} onCursor={room.onCursor}>
          {!ready ? (
            <BoardSkeleton />
          ) : view === 'files' ? (
            <ProjectFiles
              files={shared.items}
              attachments={files.items}
              tasks={board.tasks}
              members={membersById}
              peers={room.peers}
              open={openFile}
              onOpen={showFile}
              onAdd={async (added) => {
                const saved = await shared.add(added)
                if (saved.length > 0) room.announceFiles()
              }}
              onRemove={(file) => {
                if (openFile?.file_id === file.file_id) setOpenFile(null)
                void shared.remove(file).then(room.announceFiles)
              }}
              canRemove={(file) => file.added_by === user?.id || project.owner_id === user?.id}
              onUseSheet={useSheet}
            />
          ) : view === 'list' ? (
            <TaskList
              tasks={board.tasks}
              members={project.members}
              pending={board.pending}
              fileCount={fileCount}
              onOpen={openTask}
              onPatch={(id, changes) => void patch(id, changes)}
              onAdd={create}
            />
          ) : board.tasks.length === 0 ? (
            <div className="rounded-md border-2 border-dashed border-border px-6 py-14 text-center">
              <h2 className="font-display text-3xl leading-none uppercase">No tasks yet</h2>
              <p className="mx-auto mt-3 max-w-sm text-sm text-muted-foreground">
                Break the project into tasks, assign them to members, and drag them across as work moves.
              </p>
              <Button variant="brand" className="mt-5" onClick={() => addTo('todo')}>
                Add the first task
              </Button>
            </div>
          ) : (
            <KanbanBoard
              tasks={board.tasks}
              columns={board.columns}
              members={membersById}
              pending={board.pending}
              fileCount={fileCount}
              onMove={moveTask}
              onOpen={openTask}
              onAdd={addTo}
            />
          )}
        </LiveCursors>
      </div>

      {project && user && (
        <MembersDialog
          open={peopleOpen}
          onOpenChange={setPeopleOpen}
          members={project.members}
          ownerId={project.owner_id}
          currentUserId={user.id}
          onAdd={addMember}
          onRemove={removeMember}
        />
      )}

      <TaskDialog
        target={dialog}
        members={project?.members ?? []}
        onClose={closeDialog}
        onCreate={create}
        onSave={save}
        onDelete={del}
        attachments={dialog?.mode === 'edit' ? (files.byTask.get(dialog.task.id) ?? []) : []}
        onAttach={files.attach}
        onDetach={files.detach}
        onView={setViewing}
        canRemove={(a) => a.added_by === user?.id || project?.owner_id === user?.id}
      />

      <DriveViewer
        file={viewing}
        onClose={() => setViewing(null)}
        onUseSheet={useSheet}
      />
      <SheetImportDialog
        open={sheetLink !== null}
        initialLink={sheetLink ?? ''}
        projectName={project?.name ?? 'my project'}
        onClose={() => setSheetLink(null)}
        onAddTask={(title) => add({ title, description: null, status: 'todo', assignee_id: null })}
      />
    </div>
  )
}
