import type { ReactNode } from 'react'
import { ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DRIVE_KIND_LABEL, driveEmbedUrl, driveKind, type DriveFile } from '@/features/projects/drive'

/** A Google file with its own Google editor, inside our page. */
export function DriveFrame({
  file,
  title,
  onUseSheet,
  actions,
}: {
  file: DriveFile
  title: ReactNode
  onUseSheet: (url: string) => void
  actions?: ReactNode
}) {
  const kind = driveKind(file.mime_type)
  return (
    <>
      <header className="flex items-center gap-1 border-b-2 border-border py-2 pr-2 pl-4">
        <div className="min-w-0 flex-1 truncate font-display text-2xl leading-none uppercase">{title}</div>
        {kind === 'sheet' && (
          <Button variant="secondary" size="sm" onClick={() => onUseSheet(file.url)}>
            <span className="sm:hidden">Use rows</span>
            <span className="hidden sm:inline">Make tasks or find emails</span>
          </Button>
        )}
        <Button asChild variant="ghost" size="icon">
          <a href={file.url} target="_blank" rel="noopener noreferrer" aria-label="Open in a new tab">
            <ExternalLink />
          </a>
        </Button>
        {actions}
      </header>
      <iframe
        key={file.file_id}
        src={driveEmbedUrl(file)}
        title={`${DRIVE_KIND_LABEL[kind]}: ${file.name}`}
        allow="clipboard-read; clipboard-write; fullscreen"
        className="min-h-0 w-full flex-1 border-0 bg-white"
      />
      <p className="px-4 py-2 text-xs text-muted-foreground">
        Google decides who can open and edit this. If it stays blank or asks you to sign in, open it in a new tab.
      </p>
    </>
  )
}
