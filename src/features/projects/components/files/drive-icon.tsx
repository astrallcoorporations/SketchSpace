import {
  ClipboardList,
  File,
  FileText,
  FileType,
  FileVideo,
  Folder,
  Image,
  Presentation,
  Sheet,
  type LucideIcon,
} from 'lucide-react'
import { driveKind, type DriveKind } from '@/features/projects/drive'

const ICONS: Record<DriveKind, LucideIcon> = {
  doc: FileText,
  sheet: Sheet,
  slides: Presentation,
  form: ClipboardList,
  folder: Folder,
  image: Image,
  pdf: FileType,
  video: FileVideo,
  file: File,
}

export function DriveIcon({ mime }: { mime: string | null }) {
  const Icon = ICONS[driveKind(mime)]
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-pass-v2 text-ink-violet-light">
      <Icon className="size-4.5" strokeWidth={1.75} aria-hidden="true" />
    </span>
  )
}
