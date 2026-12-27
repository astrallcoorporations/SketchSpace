import { MarkerSwatch } from './marker-swatch'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MAX_PASSES = 6

/** A year of practice as a marker test chart: one cell a month, one pass per upload or revision. */
export function YearChart({ year, counts, className }: { year: number; counts: number[]; className?: string }) {
  const now = new Date()
  return (
    <ol aria-label={`Activity by month in ${year}`} className={className ?? 'grid grid-cols-6 gap-1.5'}>
      {MONTHS.map((month, i) => {
        const count = counts[i] ?? 0
        const future = year > now.getFullYear() || (year === now.getFullYear() && i > now.getMonth())
        return (
          <li key={month}>
            <span
              className={`block aspect-[4/3] overflow-hidden border-[1.5px] ${future ? 'border-dashed border-paper-ink/30' : 'border-paper-ink'}`}
            >
              {count > 0 && <MarkerSwatch ink="violet" passes={Math.min(count, MAX_PASSES)} seed={year + i} />}
            </span>
            <span className="mt-1 flex justify-between font-code text-[0.7rem] text-paper-ink/75">
              <span>{month}</span>
              <span className={count > 0 ? 'text-paper-ink' : 'sr-only'}>{count}</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}
