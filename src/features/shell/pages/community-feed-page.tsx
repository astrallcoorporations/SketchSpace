import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LoadError } from '@/components/shared/load-error'
import { PageHeader } from '@/components/shared/page-header'
import { EmptyState } from '@/features/shell/components/empty-state'
import { ArtworkCard, ArtworkCardSkeleton } from '@/features/artwork/components/artwork-card'
import { useInfiniteArtworks } from '@/features/artwork/hooks/use-infinite-artworks'
import { useIntersectionObserver } from '@/hooks/use-intersection-observer'

const SKELETONS = ['h-72', 'h-52', 'h-64', 'h-80', 'h-56', 'h-72', 'h-60', 'h-52']

export function CommunityFeedPage() {
  const [search, setSearch] = useState('')
  const { items, hasMore, loading, failed, loadMore, refresh } = useInfiniteArtworks({
    visibility: 'public',
    search: search || undefined,
  })
  const sentinelRef = useIntersectionObserver(loadMore, hasMore && !loading && !failed)

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <PageHeader
        title="Community"
        lead="Fresh work from every artist who shares publicly."
        actions={
          <div className="relative w-full sm:w-64">
            <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search titles and tags"
              placeholder="Search titles and tags"
              className="rounded-full pl-10"
            />
          </div>
        }
      />

      {items.length > 0 || loading ? (
        <div className="mt-8 columns-2 gap-4 sm:columns-3 lg:columns-4">
          {items.map((artwork) => (
            <div key={artwork.id} className="mb-4 break-inside-avoid">
              <ArtworkCard artwork={artwork} showArtist />
            </div>
          ))}
          {loading && SKELETONS.map((h, i) => <ArtworkCardSkeleton key={i} heightClass={h} />)}
        </div>
      ) : search && !failed ? (
        <p className="py-20 text-center text-muted-foreground">Nothing matches “{search}”.</p>
      ) : (
        !failed && (
          <EmptyState
            title="The wall is bare"
            description="Set a piece to public and it hangs here first."
            action={
              <Button asChild variant="brand">
                <Link to="/portfolio">Open portfolio</Link>
              </Button>
            }
          />
        )
      )}
      {failed && <LoadError what="the community wall" onRetry={() => void refresh()} />}
      <div ref={sentinelRef} className="h-1" />
    </div>
  )
}
