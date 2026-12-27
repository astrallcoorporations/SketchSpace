import { Link } from 'react-router-dom'
import { SwatchCover } from '@/components/swatch/swatch-bar'
import type { PathProgress } from '@/features/learning/types'

/** A learning path; progress is a swatch ladder, inked as far as the lessons go. */
export function PathCard({ path }: { path: PathProgress }) {
  const isComplete = path.totalLessons > 0 && path.completedLessons === path.totalLessons

  return (
    <Link
      to={`/learning/${path.slug}`}
      className="group flex h-full flex-col rounded-md border-2 border-border bg-pass-v4 p-3 transition-colors duration-200 hover:border-ink-violet-light"
    >
      <SwatchCover
        value={path.completedLessons}
        max={path.totalLessons}
        label={`${path.title} progress`}
        seed={path.title.length}
        cells={Math.min(6, Math.max(1, path.totalLessons))}
      />
      <h3 className="mt-5 px-2 font-display text-4xl leading-[0.9] uppercase">{path.title}</h3>
      <p className="mt-2 flex-1 px-2 text-muted-foreground">{path.description}</p>

      <div className="mt-4 px-2 pb-1">
        <p className="flex justify-between font-code text-xs text-muted-foreground">
          <span>
            {path.completedLessons}/{path.totalLessons} lessons
          </span>
          {isComplete && <span className="text-ink-violet-light">Complete</span>}
        </p>
      </div>
    </Link>
  )
}
