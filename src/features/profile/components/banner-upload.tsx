import { useRef, useState } from 'react'
import { Camera, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export function BannerUpload({
  bannerUrl,
  onUpload,
}: {
  bannerUrl: string | null
  onUpload: (file: File) => Promise<void>
}) {
  const [uploading, setUploading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  async function handleChange(file: File | undefined) {
    if (!file) return
    setUploading(true)
    try {
      await onUpload(file)
    } finally {
      setUploading(false)
    }
  }

  return (
    <button
      type="button"
      onClick={() => inputRef.current?.click()}
      aria-label={bannerUrl ? 'Change banner' : 'Add a banner'}
      className="group relative block h-40 w-full overflow-hidden rounded-md border-2 border-border bg-pass-v3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-52"
    >
      {bannerUrl && <img src={bannerUrl} alt="" className="size-full object-cover" />}
      <span
        className={cn(
          'absolute inset-0 flex items-center justify-center gap-2 transition-opacity',
          bannerUrl && 'bg-pass-v6/70 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100',
          bannerUrl && uploading && 'opacity-100',
        )}
      >
        {uploading ? <Loader2 className="size-5 animate-spin" /> : <Camera className="size-5" />}
        <span className="text-sm font-medium">{uploading ? 'Uploading…' : bannerUrl ? 'Change banner' : 'Add a banner'}</span>
      </span>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        onChange={(e) => {
          void handleChange(e.target.files?.[0])
          e.target.value = ''
        }}
      />
    </button>
  )
}
