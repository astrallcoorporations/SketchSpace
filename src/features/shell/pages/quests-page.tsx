import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { LoadError } from '@/components/shared/load-error'
import { PageHeader, SectionTitle } from '@/components/shared/page-header'
import { SwatchSteps } from '@/components/swatch/swatch-bar'
import { useAuth } from '@/hooks/use-auth'
import { joinQuest, listQuestsWithProgress, logQuestProgress } from '@/features/quests/api'
import type { QuestWithProgress } from '@/features/quests/types'

function QuestRow({
  quest,
  busy,
  onJoin,
  onLog,
}: {
  quest: QuestWithProgress
  busy: boolean
  onJoin: () => void
  onLog: () => void
}) {
  const current = quest.progress?.progress ?? 0
  const done = Boolean(quest.progress?.completed_at)

  // A quest you are on gets the room; the rest stay a scannable list.
  if (quest.progress && !done) {
    return (
      <li className="p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="font-display text-4xl leading-[0.9] uppercase sm:text-5xl">{quest.title}</h3>
            <p className="mt-2 text-muted-foreground">{quest.description}</p>
          </div>
          <Button variant="brand" disabled={busy} aria-label={`Log progress on ${quest.title}`} onClick={onLog}>
            Log progress
          </Button>
        </div>
        <div className="mt-6">
          <SwatchSteps value={current} max={quest.goal} label={`${quest.title} progress`} seed={quest.title.length} large />
          <p className="mt-3 font-code text-sm text-muted-foreground">
            {current}/{quest.goal}, {quest.xp_reward} XP
          </p>
        </div>
      </li>
    )
  }

  return (
    <li className="grid items-center gap-x-6 gap-y-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_15rem_8.5rem] sm:px-5">
      <div className="min-w-0">
        <h3 className="text-lg font-semibold">{quest.title}</h3>
        <p className="mt-0.5 text-sm text-muted-foreground">{quest.description}</p>
      </div>
      <div>
        <SwatchSteps value={current} max={quest.goal} label={`${quest.title} progress`} seed={quest.title.length} />
        <p className="mt-1.5 font-code text-xs text-muted-foreground">
          {current}/{quest.goal}, {quest.xp_reward} XP
        </p>
      </div>
      <div className="sm:text-right">
        {done ? (
          <span className="text-sm text-ink-violet-light">Completed</span>
        ) : (
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            aria-label={`Join ${quest.title}`}
            onClick={onJoin}
          >
            Join quest
          </Button>
        )}
      </div>
    </li>
  )
}

export function QuestsPage() {
  const { user } = useAuth()
  const [quests, setQuests] = useState<QuestWithProgress[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const userId = user?.id

  const load = useCallback(async () => {
    if (!userId) return
    setFailed(false)
    try {
      setQuests(await listQuestsWithProgress(userId))
    } catch {
      setFailed(true)
    }
  }, [userId])

  useEffect(() => {
    void load()
  }, [load])

  async function act(quest: QuestWithProgress) {
    if (!userId) return
    setBusyId(quest.id)
    try {
      const progress = quest.progress
        ? await logQuestProgress(quest.progress, quest.goal)
        : await joinQuest(userId, quest.id)
      setQuests((prev) => prev?.map((q) => (q.id === quest.id ? { ...q, progress } : q)) ?? prev)
      if (progress.completed_at) toast.success(`${quest.title} complete. ${quest.xp_reward} XP earned.`)
    } catch {
      toast.error(quest.progress ? 'Could not log progress. Try again.' : 'Could not join that quest. Try again.')
    } finally {
      setBusyId(null)
    }
  }

  const all = quests ?? []
  const done = all.filter((q) => q.progress?.completed_at)
  const groups = [
    { title: 'In progress', items: all.filter((q) => q.progress && !q.progress.completed_at) },
    { title: 'Open to join', items: all.filter((q) => !q.progress) },
    { title: 'Completed', items: done },
  ].filter((g) => g.items.length > 0)
  const earned = done.reduce((sum, q) => sum + q.xp_reward, 0)

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <PageHeader
        title="Quests"
        lead={
          <p>
            Small challenges that reward showing up.
            {done.length > 0 && ` ${done.length} of ${all.length} complete, ${earned} XP earned.`}
          </p>
        }
      />

      {failed && !quests ? (
        <LoadError what="quests" onRetry={() => void load()} />
      ) : !quests ? (
        <div aria-busy="true" aria-label="Loading quests" className="mt-8 space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-md" />
          ))}
        </div>
      ) : (
        groups.map((group) => (
          <section key={group.title} className="mt-14">
            <SectionTitle>{group.title}</SectionTitle>
            <ul className="mt-4 divide-y-2 divide-border rounded-md border-2 border-border bg-pass-v4">
              {group.items.map((quest) => (
                <QuestRow
                  key={quest.id}
                  quest={quest}
                  busy={busyId === quest.id}
                  onJoin={() => void act(quest)}
                  onLog={() => void act(quest)}
                />
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  )
}
