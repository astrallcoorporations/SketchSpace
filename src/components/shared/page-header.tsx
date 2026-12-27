import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Page headings on app screens. Never animated: it is above the fold and must be readable at once. */
export function PageTitle({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <h1
      className={cn(
        'max-w-full font-display text-[clamp(3rem,7vw,5.5rem)] leading-[0.86] break-words uppercase',
        className,
      )}
    >
      {children}
    </h1>
  )
}

export function PageHeader({
  title,
  lead,
  actions,
  className,
}: {
  title: ReactNode
  lead?: ReactNode
  actions?: ReactNode
  className?: string
}) {
  return (
    <header className={cn('flex flex-wrap items-end justify-between gap-x-6 gap-y-4', className)}>
      <div className="min-w-0 max-w-4xl">
        <PageTitle>{title}</PageTitle>
        {lead && <div className="mt-4 text-lg text-muted-foreground">{lead}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}

export function SectionTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={cn('font-display text-4xl leading-none uppercase sm:text-5xl', className)}>{children}</h2>
}
