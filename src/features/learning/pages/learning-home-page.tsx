import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { StaggerGroup, staggerItem } from '@/components/motion/reveal'
import { motion } from 'framer-motion'
import { Skeleton } from '@/components/ui/skeleton'
import { LoadError } from '@/components/shared/load-error'
import { PageHeader } from '@/components/shared/page-header'
import { EmptyState } from '@/features/shell/components/empty-state'
import { useAuth } from '@/hooks/use-auth'
import { listPathsWithProgress, getStreak, getContinueLearningTarget } from '@/features/learning/api'
import { PathCard } from '@/features/learning/components/path-card'
import type { PathProgress, LearningStreak } from '@/features/learning/types'

export function LearningHomePage() {
  const { user } = useAuth()
  const [paths, setPaths] = useState<PathProgress[]>([])
  const [streak, setStreak] = useState<LearningStreak | null>(null)
  const [continueTarget, setContinueTarget] = useState<Awaited<
    ReturnType<typeof getContinueLearningTarget>
  > | null>(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!user) return
    let cancelled = false
    setLoading(true)
    setFailed(false)
    void Promise.all([
      listPathsWithProgress(user.id),
      getStreak(user.id),
      getContinueLearningTarget(user.id),
    ]).then(([p, s, c]) => {
      if (cancelled) return
      setPaths(p)
      setStreak(s)
      setContinueTarget(c)
      setLoading(false)
    }).catch(() => {
      if (cancelled) return
      setFailed(true)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [user, attempt])

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-6xl px-6 py-10">
        <div className="flex items-center justify-between">
          <Skeleton className="h-7 w-32" />
          <Skeleton className="h-5 w-24" />
        </div>
        <Skeleton className="mt-6 h-24 w-full rounded-md" />
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-40 rounded-md" />
          <Skeleton className="h-40 rounded-md" />
          <Skeleton className="h-40 rounded-md" />
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-10">
      <PageHeader
        title="Learning"
        lead={
          streak && streak.current_streak > 0
            ? `${streak.current_streak}-day streak. One lesson keeps it going.`
            : 'Short lessons, one skill at a time.'
        }
      />

      {continueTarget && (
        <section className="mt-8 flex flex-wrap items-end justify-between gap-5 rounded-md border-2 border-border bg-pass-v3 p-6 sm:p-8">
          <div className="min-w-0">
            <h2 className="font-display text-5xl leading-[0.88] uppercase sm:text-6xl">{continueTarget.lesson.title}</h2>
            <p className="mt-2 text-muted-foreground">
              Next up in {continueTarget.path.title}, {continueTarget.unit.title}
            </p>
          </div>
          <Button asChild variant="brand" size="lg">
            <Link to={`/learning/lesson/${continueTarget.lesson.id}`}>Continue lesson</Link>
          </Button>
        </section>
      )}

      {failed ? (
        <LoadError what="your lessons" onRetry={() => setAttempt((n) => n + 1)} />
      ) : paths.length === 0 ? (
        <EmptyState
          title="Learning paths are on their way"
          description="Lessons for each medium are being added. Check back soon."
        />
      ) : (
        <StaggerGroup className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {paths.map((path) => (
            <motion.div key={path.id} variants={staggerItem}>
              <PathCard path={path} />
            </motion.div>
          ))}
        </StaggerGroup>
      )}
    </div>
  )
}
