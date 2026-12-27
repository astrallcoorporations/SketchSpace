import { MarkerSwatch } from '@/components/swatch/marker-swatch'
import type { Milestone } from '@/features/growth/types'

/** Reached milestones are filled swatches; the rest are cells still waiting for colour. */
export function MilestoneBadges({ milestones }: { milestones: Milestone[] }) {
  return (
    <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
      {milestones.map((m, i) => (
        <li key={m.id} className="flex items-start gap-3.5">
          <span
            className={`block size-11 shrink-0 overflow-hidden rounded-[2px] ${m.achieved ? 'bg-paper p-0.5' : 'border-2 border-dashed border-input'}`}
          >
            {m.achieved && <MarkerSwatch ink="violet" passes={3} seed={i + 3} />}
          </span>
          <div className="min-w-0">
            <p className={`text-sm font-medium ${m.achieved ? '' : 'text-muted-foreground'}`}>
              {m.title}
              <span className="sr-only">{m.achieved ? ' (reached)' : ' (not reached yet)'}</span>
            </p>
            <p className="mt-0.5 text-sm text-muted-foreground">{m.description}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}
