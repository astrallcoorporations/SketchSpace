import type { ReactNode } from 'react'
import { MarkerSwatch } from '@/components/swatch/marker-swatch'

type EmptyStateProps = {
  title: string
  description: string
  action?: ReactNode
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-20 text-center">
      <div className="sheet w-24 -rotate-3 p-1.5">
        <MarkerSwatch ink="violet" passes={2} seed={title.length} animate className="aspect-square" />
      </div>
      <h2 className="mt-7 max-w-xl font-display text-3xl leading-[0.95] uppercase sm:text-4xl">{title}</h2>
      <p className="mt-3 max-w-md text-muted-foreground">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}
