import { MarkerSwatch } from './marker-swatch'

/** Progress as a strip of paper filled with marker as far as the work goes. */
export function SwatchBar({ value, max, label, seed = 1 }: { value: number; max: number; label: string; seed?: number }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0
  const complete = max > 0 && value >= max
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-3 overflow-hidden rounded-[2px] bg-paper"
    >
      {pct > 0 && (
        <div className="h-full" style={{ width: `${pct}%` }}>
          <MarkerSwatch ink="violet" passes={complete ? 4 : 2} seed={seed} />
        </div>
      )}
    </div>
  )
}

/** Progress big enough to be cover art: a ladder of cells, each deeper than the last, inked as work gets done.
 *  Cells still to come show as a faint ghost of the colour they will be. */
export function SwatchCover({ value, max, label, seed = 1, cells = 5 }: { value: number; max: number; label: string; seed?: number; cells?: number }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0
  const ink = seed % 2 === 0 ? 'violet' : 'pink'
  // Any progress at all inks the first cell, and only finished work inks the last.
  const filled = pct === 0 ? 0 : Math.max(1, Math.floor((pct / 100) * cells))
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      className="sheet grid gap-1.5 p-2"
      style={{ gridTemplateColumns: `repeat(${cells}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: cells }, (_, i) => (
        <span key={i} className={`block h-28 overflow-hidden border-[1.5px] ${i < filled ? 'border-paper-ink' : 'border-dashed border-paper-ink/35'}`}>
          <MarkerSwatch
            ink={ink}
            passes={Math.min(i + 1, 6)}
            seed={seed + i}
            className={i < filled ? undefined : 'opacity-20'}
          />
        </span>
      ))}
    </div>
  )
}

/** One cell per step: each step done is one filled swatch. */
export function SwatchSteps({ value, max, label, seed = 1, large = false }: { value: number; max: number; label: string; seed?: number; large?: boolean }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
      className="flex flex-wrap gap-1.5"
    >
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={`block overflow-hidden rounded-[2px] bg-paper ${large ? 'size-12 p-0.5 sm:size-16' : 'size-7'}`}>
          {i < value && <MarkerSwatch ink="violet" passes={value >= max ? 4 : 2} seed={seed + i} />}
        </span>
      ))}
    </div>
  )
}
