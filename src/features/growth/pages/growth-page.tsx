import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { LoadError } from '@/components/shared/load-error'
import { PageHeader, SectionTitle } from '@/components/shared/page-header'
import { YearChart } from '@/components/swatch/year-chart'
import { EmptyState } from '@/features/shell/components/empty-state'
import { useAuth } from '@/hooks/use-auth'
import { getGrowthData } from '@/features/growth/api'
import { ContributionHeatmap } from '@/features/growth/components/contribution-heatmap'
import { BeforeAfterSlider } from '@/features/growth/components/before-after-slider'
import { MilestoneBadges } from '@/features/growth/components/milestone-badges'
import {
  buildActivityCounts,
  buildBeforeAfterCandidates,
  buildHeatmapWeeks,
  computeMilestones,
  countsByMonth,
  computeStreak,
  computeYearOptions,
  computeYearlyRecap,
} from '@/features/growth/computations'
import { sanitizeImageUrl } from '@/lib/image-url'
import type { GrowthData } from '@/features/growth/types'

export function GrowthPage() {
  const { user } = useAuth()
  const [data, setData] = useState<GrowthData | null>(null)
  const [failed, setFailed] = useState(false)
  const [year, setYear] = useState<number>(new Date().getFullYear())
  const [medium, setMedium] = useState<string>('all')

  const load = useCallback(async () => {
    if (!user) return
    setFailed(false)
    try {
      const result = await getGrowthData(user.id)
      setData(result)
      setYear(computeYearOptions(result.artworks)[0] ?? new Date().getFullYear())
    } catch {
      setFailed(true)
    }
  }, [user])

  useEffect(() => {
    void load()
  }, [load])

  const mediums = useMemo(() => {
    if (!data) return []
    return [...new Set(data.artworks.map((a) => a.medium).filter((m): m is string => Boolean(m)))].sort()
  }, [data])

  const filteredArtworks = useMemo(() => {
    if (!data) return []
    return medium === 'all' ? data.artworks : data.artworks.filter((a) => a.medium === medium)
  }, [data, medium])

  const activityCounts = useMemo(
    () => (data ? buildActivityCounts(data.artworks, data.versions) : new Map<string, number>()),
    [data],
  )
  const heatmapWeeks = useMemo(() => buildHeatmapWeeks(activityCounts), [activityCounts])
  const streak = useMemo(() => computeStreak(new Set(activityCounts.keys())), [activityCounts])
  const yearOptions = useMemo(() => (data ? computeYearOptions(data.artworks) : []), [data])
  const yearlyRecap = useMemo(
    () => (data ? computeYearlyRecap(data.artworks, data.versions, year) : null),
    [data, year],
  )
  const months = useMemo(() => countsByMonth(activityCounts, year), [activityCounts, year])
  const milestones = useMemo(
    () => (data ? computeMilestones(data.artworks, data.versions, streak.longest) : []),
    [data, streak.longest],
  )
  const beforeAfter = useMemo(
    () => (data ? buildBeforeAfterCandidates(data.artworks, data.versions).slice(0, 4) : []),
    [data],
  )

  if (!data) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <PageHeader title="Growth" />
        {failed ? (
          <LoadError what="your growth timeline" onRetry={() => void load()} />
        ) : (
          <div aria-busy="true" aria-label="Loading growth" className="mt-8 space-y-8">
            <Skeleton className="h-64 rounded-md" />
            <Skeleton className="h-36 rounded-md" />
          </div>
        )}
      </div>
    )
  }

  if (data.artworks.length === 0) {
    return (
      <div className="mx-auto flex min-h-[60vh] w-full max-w-6xl flex-col px-6 py-10">
        <EmptyState
          title="Your growth timeline starts with one upload"
          description="Uploads and revisions fill in your year, month by month."
          action={
            <Button asChild variant="brand">
              <Link to="/portfolio">Upload artwork</Link>
            </Button>
          }
        />
      </div>
    )
  }

  const revisions = data.versions.filter((v) => v.version_number > 1).length

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-10">
      <PageHeader
        title="Growth"
        lead={
          <p>
            {data.artworks.length} piece{data.artworks.length === 1 ? '' : 's'} and {revisions} revision
            {revisions === 1 ? '' : 's'} so far.
            {streak.current > 1 ? ` ${streak.current} days in a row right now.` : ''}
            {streak.longest > 1 ? ` Longest run: ${streak.longest} days.` : ''}
          </p>
        }
      />

      <section aria-labelledby="year-heading" className="sheet mt-8 p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 id="year-heading" className="font-display text-5xl leading-[0.86] uppercase sm:text-6xl">
              {year} in passes
            </h2>
            {yearlyRecap && (
              <p className="mt-2 text-sm text-paper-ink/80">
                {yearlyRecap.busiestMonth
                  ? `Most uploads in ${yearlyRecap.busiestMonth}.`
                  : `No uploads in ${year} yet.`}
                {yearlyRecap.topMediums.length > 0 && ` Mostly ${yearlyRecap.topMediums.join(', ')}.`}
              </p>
            )}
          </div>
          {yearOptions.length > 1 && (
            <div role="group" aria-label="Year" className="flex flex-wrap gap-1.5">
              {yearOptions.map((y) => (
                <button
                  key={y}
                  type="button"
                  aria-pressed={y === year}
                  onClick={() => setYear(y)}
                  className={`rounded-full border-2 border-paper-ink px-3 py-1 font-code text-xs ${y === year ? 'bg-paper-ink text-paper' : ''}`}
                >
                  {y}
                </button>
              ))}
            </div>
          )}
        </div>
        <YearChart year={year} counts={months} className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-12" />
      </section>

      <section className="mt-16">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <SectionTitle>Every day</SectionTitle>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground" aria-hidden="true">
            <span>Less</span>
            {['bg-pass-v2', 'bg-ink-violet-light/35', 'bg-ink-violet-light/55', 'bg-ink-violet-light/75', 'bg-ink-violet-light'].map((c) => (
              <span key={c} className={`size-[10px] rounded-[2px] ${c}`} />
            ))}
            <span>More</span>
          </div>
        </div>
        <div className="mt-4 rounded-md border-2 border-border bg-pass-v4 p-4 sm:p-5">
          <ContributionHeatmap weeks={heatmapWeeks} />
        </div>
      </section>

      {beforeAfter.length > 0 && (
        <div className="mt-16">
          <SectionTitle>Before and after</SectionTitle>
          <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2">
            {beforeAfter.map((candidate) => (
              <BeforeAfterSlider key={candidate.artwork.id} candidate={candidate} />
            ))}
          </div>
        </div>
      )}

      <div className="mt-16">
        <SectionTitle>Milestones</SectionTitle>
        <div className="mt-4">
          <MilestoneBadges milestones={milestones} />
        </div>
      </div>

      <div className="mt-16">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <SectionTitle>Timeline</SectionTitle>
          {mediums.length > 1 && (
            <Select value={medium} onValueChange={setMedium}>
              <SelectTrigger size="sm" aria-label="Filter timeline by medium" className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All mediums</SelectItem>
                {mediums.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
        <div className="mt-4 divide-y-2 divide-border overflow-hidden rounded-md border-2 border-border bg-pass-v4">
          {[...filteredArtworks]
            .sort((a, b) => b.created_at.localeCompare(a.created_at))
            .map((artwork) => (
              <Link
                key={artwork.id}
                to={`/artwork/${artwork.id}`}
                className="group flex items-center gap-4 p-3 transition-colors hover:bg-pass-v3"
              >
                <div className="size-16 shrink-0 overflow-hidden rounded-[2px] border-4 border-paper bg-paper-rule">
                  {sanitizeImageUrl(artwork.cover_image_url) && (
                    <img src={sanitizeImageUrl(artwork.cover_image_url)!} alt={artwork.title} crossOrigin="anonymous" className="size-full object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium underline-offset-4 group-hover:underline">{artwork.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(artwork.created_at).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                    {artwork.medium ? ` · ${artwork.medium}` : ''}
                  </p>
                </div>
              </Link>
            ))}
        </div>
      </div>
    </div>
  )
}
