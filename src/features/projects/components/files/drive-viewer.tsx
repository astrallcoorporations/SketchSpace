import { X } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import type { DriveFile } from '@/features/projects/drive'
import { DriveFrame } from './drive-frame'

/** A Google file over the whole screen. */
export function DriveViewer({
  file,
  onClose,
  onUseSheet,
}: {
  file: DriveFile | null
  onClose: () => void
  onUseSheet: (url: string) => void
}) {
  return (
    <Dialog open={file !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="flex h-[calc(100svh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-none flex-col gap-0 overflow-hidden rounded-md p-0 sm:max-w-none"
      >
        <DialogDescription className="sr-only">Google file viewer</DialogDescription>
        {file && (
          <DriveFrame
            file={file}
            title={<DialogTitle className="truncate font-[inherit] text-[length:inherit] leading-[inherit]">{file.name}</DialogTitle>}
            onUseSheet={onUseSheet}
            actions={
              <DialogClose asChild>
                <Button variant="ghost" size="icon" aria-label="Close">
                  <X />
                </Button>
              </DialogClose>
            }
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
