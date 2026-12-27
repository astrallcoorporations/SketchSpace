import { useEffect, useState } from 'react'
import { ChevronRight, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  canBrowseFolders,
  canSignInToGoogle,
  driveKind,
  DRIVE_KIND_LABEL,
  listFolder,
  signInForFolders,
  type DriveFile,
} from '@/features/projects/drive'
import type { Peer } from '@/features/projects/hooks/use-project-room'
import type { MemberProfile } from '@/features/projects/types'
import { cn } from '@/lib/utils'
import { cursorInk } from '../live-cursors'
import { DriveIcon } from './drive-icon'

export type TreeProps = {
  openId: string | null
  onOpen: (file: DriveFile) => void
  peers: ReadonlyMap<string, Peer>
  members: ReadonlyMap<string, MemberProfile>
}

function Viewers({ fileId, peers, members }: { fileId: string } & Pick<TreeProps, 'peers' | 'members'>) {
  const here = [...peers].flatMap(([id, p]) => {
    const member = members.get(id)
    return p.file === fileId && member ? [member] : []
  })
  if (here.length === 0) return null
  const names = here.map((m) => m.display_name || m.username)
  return (
    <span className="flex shrink-0 -space-x-1" title={`${names.join(', ')} here now`}>
      <span className="sr-only">{names.join(', ')} here now</span>
      {here.slice(0, 3).map((m) => (
        <span
          key={m.id}
          aria-hidden="true"
          className="grid size-5 place-items-center rounded-full text-[0.6rem] font-bold text-paper-ink"
          style={{ background: cursorInk(m.id) }}
        >
          {(m.display_name || m.username).slice(0, 1).toUpperCase()}
        </span>
      ))}
    </span>
  )
}

function FolderContents({ folder, ...tree }: { folder: DriveFile } & TreeProps) {
  const [state, setState] = useState<{ files?: DriveFile[]; error?: string }>({})
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    setState({})
    listFolder(folder.file_id)
      .then((files) => {
        if (!cancelled) setState({ files })
      })
      .catch((e: Error) => {
        if (!cancelled) setState({ error: e.message })
      })
    return () => {
      cancelled = true
    }
  }, [folder.file_id, attempt])

  if (state.error) {
    return (
      <div className="py-2 pr-2 pl-4 text-xs text-muted-foreground" role="alert">
        <p>{state.error}</p>
        <Button
          variant="outline"
          size="xs"
          className="mt-2"
          onClick={() => {
            if (!canSignInToGoogle) return setAttempt((n) => n + 1)
            signInForFolders()
              .then((ok) => ok && setAttempt((n) => n + 1))
              .catch((e: Error) => setState({ error: e.message }))
          }}
        >
          {canSignInToGoogle ? 'Sign in to Google' : 'Try again'}
        </Button>
      </div>
    )
  }
  if (!state.files) {
    return (
      <p className="flex items-center gap-2 py-2 pl-4 text-xs text-muted-foreground" role="status">
        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> Opening folder
      </p>
    )
  }
  if (state.files.length === 0) return <p className="py-2 pl-4 text-xs text-muted-foreground">This folder is empty.</p>
  return (
    <ul>
      {state.files.map((file) => (
        <li key={file.file_id}>
          <TreeRow file={file} {...tree} />
        </li>
      ))}
    </ul>
  )
}

/** One file, or a folder that opens in place. */
export function TreeRow({ file, detail, action, ...tree }: { file: DriveFile; detail?: string; action?: React.ReactNode } & TreeProps) {
  const [expanded, setExpanded] = useState(false)
  const kind = driveKind(file.mime_type)
  const browsable = kind === 'folder' && canBrowseFolders
  const active = tree.openId === file.file_id

  return (
    <>
      <div className={cn('group/row flex items-center gap-1 rounded-md pr-1 transition-colors hover:bg-pass-v3', active && 'bg-pass-v2 hover:bg-pass-v2')}>
        <button
          type="button"
          aria-expanded={browsable ? expanded : undefined}
          aria-current={active ? 'true' : undefined}
          onClick={() => (browsable ? setExpanded((v) => !v) : tree.onOpen(file))}
          className="flex min-w-0 flex-1 items-center gap-2 py-1.5 pl-1.5 text-left"
        >
          <ChevronRight
            aria-hidden="true"
            className={cn('size-4 shrink-0 text-muted-foreground transition-transform duration-150', expanded && 'rotate-90', !browsable && 'invisible')}
          />
          <DriveIcon mime={file.mime_type} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{file.name}</span>
            <span className="block truncate text-xs text-muted-foreground">{detail ?? DRIVE_KIND_LABEL[kind]}</span>
          </span>
          <Viewers fileId={file.file_id} peers={tree.peers} members={tree.members} />
        </button>
        {action}
      </div>
      {browsable && expanded && (
        <div className="ml-4 border-l-2 border-border pl-1">
          <FolderContents folder={file} {...tree} />
        </div>
      )}
    </>
  )
}
