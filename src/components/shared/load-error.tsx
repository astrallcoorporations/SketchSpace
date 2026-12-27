import { RotateCw } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div role="alert" className="mt-8 flex flex-col items-start gap-4 rounded-md border-2 border-border bg-pass-v4 p-6">
      <div>
        <p className="font-medium">Could not load {what}.</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Nothing is lost. Check your connection, then try again.
        </p>
      </div>
      <Button variant="outline" size="sm" onClick={onRetry}>
        <RotateCw aria-hidden="true" /> Try again
      </Button>
    </div>
  )
}
