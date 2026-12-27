import { useId, useRef, useState, type DragEvent } from 'react'
import { UploadCloud } from 'lucide-react'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import { ART_ACCEPT, openArtFile } from '@/lib/art-files'

export function UploadDropzone({ onFilesAdded }: { onFilesAdded: (files: File[]) => void }) {
  const [opening, setOpening] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const inputId = useId()

  async function acceptFiles(fileList: FileList | null) {
    if (!fileList) return
    // Copied first: the browser empties this list as soon as the event ends.
    const files = Array.from(fileList)
    setOpening(true)
    for (const f of files) {
      try {
        const { file, note } = await openArtFile(f)
        if (note) toast.info(note, { duration: 10_000 })
        onFilesAdded([file])
      } catch (e) {
        toast.error(`${f.name}: ${e instanceof Error ? e.message : 'could not be opened.'}`)
      }
    }
    setOpening(false)
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault()
    setIsDragging(false)
    void acceptFiles(event.dataTransfer.files)
  }

  return (
    <label
      htmlFor={inputId}
      onDragOver={(e) => {
        e.preventDefault()
        setIsDragging(true)
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={cn(
        'flex cursor-pointer flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed p-10 text-center transition-colors has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50',
        isDragging ? 'border-brand bg-brand-muted' : 'border-border hover:border-brand/50',
      )}
    >
      <UploadCloud className={cn('size-8', isDragging ? 'text-brand' : 'text-muted-foreground')} />
      <div>
        <span className="font-medium text-brand hover:underline">{opening ? 'Opening your art' : 'Choose files'}</span>
        <span className="text-muted-foreground"> or drag and drop</span>
        <span className="mt-1 block text-sm text-muted-foreground">
          PNG, JPEG, WebP, Procreate, Photoshop or Krita
        </span>
      </div>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={ART_ACCEPT}
        multiple
        className="sr-only"
        onChange={(e) => {
          void acceptFiles(e.target.files)
          e.target.value = ''
        }}
      />
    </label>
  )
}
