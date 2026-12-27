import type { ReactNode } from 'react'
import { ArtworkCardSkeleton } from '@/features/artwork/components/artwork-card'

const LOADING_RATIOS = [1.4, 0.8, 1, 0.7, 1.3, 1, 0.8, 1.5]

/**
 * Pieces hung in level rows, newest first, left to right. Each piece keeps its own
 * proportions: wide work takes more of the row, tall work takes less.
 */
export function ArtWall({ children, loading = false }: { children?: ReactNode; loading?: boolean }) {
  return (
    <div className="flex flex-wrap gap-3 [--row:9.5rem] sm:gap-4 sm:[--row:15rem] xl:[--row:17rem]">
      {children}
      {loading && LOADING_RATIOS.map((ratio, i) => <ArtworkCardSkeleton key={i} ratio={ratio} />)}
      {/* Soaks up the slack so a short last row is not blown up to full width. */}
      <div aria-hidden="true" className="h-0" style={{ flexGrow: 1e6 }} />
    </div>
  )
}
