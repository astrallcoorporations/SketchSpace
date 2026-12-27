import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { LoadError } from '@/components/shared/load-error'
import { PageHeader, SectionTitle } from '@/components/shared/page-header'
import { MarkerSwatch } from '@/components/swatch/marker-swatch'
import { YearChart } from '@/components/swatch/year-chart'
import { sanitizeImageUrl } from '@/lib/image-url'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/use-auth'
import { useOwnProfile } from '@/features/profile/hooks/use-own-profile'
import { listArtworks } from '@/features/artwork/api'
import { ArtWall } from '@/features/artwork/components/art-wall'
import { ArtworkCard } from '@/features/artwork/components/artwork-card'
import { UploadDialog } from '@/features/artwork/components/upload-dialog'
import { getGrowthData } from '@/features/growth/api'
import { buildActivityCounts, countsByMonth } from '@/features/growth/computations'
import { getContinueLearningTarget, getStreak } from '@/features/learning/api'
import { listProjects } from '@/features/projects/api'
import type { ArtworkWithOwner } from '@/features/artwork/types'

const XP_PER_LEVEL = 100
const monthYear = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' })

async function loadStudio(userId: string) {
  const [artworks, streak, lesson, projects, growth] = await Promise.all([
    listArtworks({ ownerId: userId, page: 0 }),
    getStreak(userId),
    getContinueLearningTarget(userId),
    listProjects(userId),
    getGrowthData(userId),
  ])
  return {
    artworks: artworks.items.slice(0, 9),
    streak: streak?.current_streak ?? 0,
    lesson,
    projects: projects.slice(0, 3),
    months: countsByMonth(buildActivityCounts(growth.artworks, growth.versions), new Date().getFullYear()),
  }
}

type StudioData = Awaited<ReturnType<typeof loadStudio>>

/** A piece pinned to the studio wall. Side pieces hang crooked and straighten under the pointer. */
function Pinned({ artwork, lead = false, className }: { artwork: ArtworkWithOwner; lead?: boolean; className?: string }) {
  const src = sanitizeImageUrl(artwork.cover_image_url)
  return (
    <Link
      to={`/artwork/${artwork.id}`}
      className={cn('group sheet page-enter block transition-[rotate,translate] duration-300 ease-out', lead ? 'p-3 sm:p-4' : 'p-2.5', className)}
    >
      <div className={cn('overflow-hidden bg-paper-rule', lead ? 'aspect-[4/3]' : 'aspect-[5/4]')}>
        {src && (
          <img
            src={src}
            alt={artwork.title}
            crossOrigin="anonymous"
            className="size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
        )}
      </div>
      <div className={cn('mt-3 flex justify-between gap-x-4 gap-y-1.5', lead ? 'items-end' : 'flex-col sm:flex-row sm:items-end')}>
        <p className={cn('max-w-full min-w-0 truncate font-display leading-none uppercase', lead ? 'text-3xl sm:text-5xl' : 'text-xl sm:text-2xl')}>
          {artwork.title}
        </p>
        <p className="shrink-0 font-code text-xs text-paper-ink/75">{monthYear.format(new Date(artwork.created_at))}</p>
      </div>
    </Link>
  )
}

/** Room left on the wall: blank paper that opens the uploader. */
function BlankSheet({ onUpload, className }: { onUpload: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onUpload}
      className={cn(
        'flex aspect-[5/4] flex-col items-center justify-center gap-2 rounded-[4px] border-2 border-dashed border-input text-muted-foreground transition-[rotate,translate,color,border-color] duration-300 ease-out hover:border-ink-violet-light hover:text-foreground',
        className,
      )}
    >
      <Plus className="size-7" strokeWidth={1.5} aria-hidden="true" />
      <span className="font-display text-2xl leading-none uppercase">Next piece</span>
    </button>
  )
}

const HANG = [
  'relative z-10 lg:w-[88%] lg:ml-auto rotate-2 hover:rotate-0',
  'lg:w-[80%] -rotate-3 hover:rotate-0 lg:-mt-8',
]

function FirstPiece({ onUpload }: { onUpload: () => void }) {
  return (
    <div className="flex min-h-96 flex-col items-center justify-center rounded-md border-2 border-dashed border-input px-6 py-14 text-center">
      <div className="sheet w-32 -rotate-3 p-2">
        <MarkerSwatch ink="magenta" passes={3} seed={4} animate className="aspect-square" />
      </div>
      <h2 className="mt-7 font-display text-4xl leading-[0.95] uppercase">Pin up your first piece</h2>
      <p className="mt-3 max-w-sm text-muted-foreground">
        A sketch counts. Each upload lays another pass of colour on your year.
      </p>
      <Button variant="brand" className="mt-6" onClick={onUpload}>
        Upload artwork
      </Button>
    </div>
  )
}

function NextRow({ to, title, detail }: { to: string; title: string; detail: string }) {
  return (
    <li>
      <Link to={to} className="group flex items-center gap-6 py-5 transition-colors">
        <span className="min-w-0 flex-1">
          <span className="block font-display text-3xl leading-[0.95] text-foreground uppercase decoration-4 underline-offset-4 group-hover:text-ink-violet-light sm:text-4xl">
            {title}
          </span>
          <span className="mt-1.5 block truncate text-muted-foreground">{detail}</span>
        </span>
        <ArrowRight
          className="size-7 shrink-0 text-muted-foreground transition-transform duration-300 ease-out group-hover:translate-x-1.5"
          aria-hidden="true"
        />
      </Link>
    </li>
  )
}

export function StudioPage() {
  const { user } = useAuth()
  const { profile } = useOwnProfile()
  const [data, setData] = useState<StudioData | null>(null)
  const [failed, setFailed] = useState(false)
  const [uploadOpen, setUploadOpen] = useState(false)
  const userId = user?.id

  const load = useCallback(async () => {
    if (!userId) return
    setFailed(false)
    try {
      setData(await loadStudio(userId))
    } catch {
      setFailed(true)
    }
  }, [userId])

  useEffect(() => {
    void load()
  }, [load])

  const xp = profile?.xp ?? 0
  const level = Math.floor(xp / XP_PER_LEVEL) + 1
  const year = new Date().getFullYear()
  const [latest, ...rest] = data?.artworks ?? []
  const hung = rest.slice(0, HANG.length)
  const recent = rest.slice(HANG.length)
  const openUpload = () => setUploadOpen(true)

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <PageHeader
        title={profile?.display_name ? `Welcome back, ${profile.display_name}` : 'Welcome back'}
        lead={
          profile &&
          data && (
            <p>
              Level {level}, {XP_PER_LEVEL - (xp % XP_PER_LEVEL)} XP to the next.
              {data.streak > 0 && ` ${data.streak}-day learning streak.`}
            </p>
          )
        }
      />

      {failed && !data ? (
        <LoadError what="your studio" onRetry={() => void load()} />
      ) : !data ? (
        <div aria-busy="true" aria-label="Loading studio" className="mt-8 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <Skeleton className="h-[34rem] rounded-md" />
          <div className="space-y-6">
            <Skeleton className="h-56 rounded-md" />
            <Skeleton className="h-52 rounded-md" />
          </div>
        </div>
      ) : (
        <>
          {latest ? (
            <div className="mt-10 grid items-center gap-x-8 gap-y-8 lg:grid-cols-[1.55fr_1fr]">
              <Pinned artwork={latest} lead />
              <div className="grid grid-cols-2 items-start gap-5 lg:block">
                {HANG.map((hang, i) =>
                  hung[i] ? (
                    <Pinned key={hung[i].id} artwork={hung[i]} className={hang} />
                  ) : (
                    <BlankSheet key={i} onUpload={openUpload} className={cn('w-full', hang)} />
                  ),
                )}
              </div>
            </div>
          ) : (
            <div className="mt-10">
              <FirstPiece onUpload={openUpload} />
            </div>
          )}

          <section aria-labelledby="year-title" className="sheet mt-16 p-4 sm:p-6">
            <div className="flex items-end justify-between gap-3">
              <h2 id="year-title" className="font-display text-5xl leading-[0.86] uppercase sm:text-6xl">
                Your {year}
              </h2>
              <Link to="/growth" className="shrink-0 text-sm font-medium underline underline-offset-4">
                See growth
              </Link>
            </div>
            <YearChart year={year} counts={data.months} className="mt-5 grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-12" />
          </section>

          <section className="mt-16">
            <SectionTitle>Pick up again</SectionTitle>
            <ul className="mt-4 divide-y-2 divide-border border-y-2 border-border">
              {data.lesson && (
                <NextRow
                  to={`/learning/lesson/${data.lesson.lesson.id}`}
                  title={data.lesson.lesson.title}
                  detail={`Next lesson in ${data.lesson.path.title}`}
                />
              )}
              {data.projects.map((p) => {
                const open = p.tasks.filter((t) => t.status !== 'done').length
                return (
                  <NextRow
                    key={p.id}
                    to={`/projects/${p.id}`}
                    title={p.name}
                    detail={open > 0 ? `${open} open task${open === 1 ? '' : 's'}` : 'No open tasks'}
                  />
                )
              })}
              {data.projects.length === 0 && (
                <NextRow to="/projects" title="Start a project" detail="Plan a piece, alone or with a team" />
              )}
            </ul>
          </section>

          {recent.length > 0 && (
            <section className="mt-16">
              <div className="flex items-end justify-between gap-4">
                <SectionTitle>Recent work</SectionTitle>
                <Link to="/portfolio" className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">
                  Open portfolio
                </Link>
              </div>
              <div className="mt-5">
                <ArtWall>
                  {recent.map((artwork) => (
                    <ArtworkCard key={artwork.id} artwork={artwork} />
                  ))}
                </ArtWall>
              </div>
            </section>
          )}
        </>
      )}

      <UploadDialog open={uploadOpen} onOpenChange={setUploadOpen} onUploaded={load} />
    </div>
  )
}
