import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react'
import type { CursorPoint, Peer } from '@/features/projects/hooks/use-project-room'
import type { MemberProfile } from '@/features/projects/types'

const SEND_EVERY = 100
const IDLE_AFTER = 20_000

const INKS = ['var(--ink-pink-light)', 'var(--ink-violet-light)', '#8fd6c4', '#f3c66b', '#8cc0f5', '#f2a184']
export const cursorInk = (id: string) => INKS[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % INKS.length]

type Props = {
  view: string
  peers: ReadonlyMap<string, Peer>
  members: ReadonlyMap<string, MemberProfile>
  onMove: (point: CursorPoint | null) => void
  onCursor: (listen: (userId: string, point: CursorPoint | null) => void) => () => void
  children: ReactNode
}

/** Shows teammates' pointers over whatever is inside it. Mark elements with data-cursor to pin pointers to them. */
export function LiveCursors({ view, peers, members, onMove, onCursor, children }: Props) {
  const area = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<string, HTMLDivElement>())
  const idle = useRef(new Map<string, number>())
  const pending = useRef<{ timer: number; point: CursorPoint | null }>({ timer: 0, point: null })

  useEffect(
    () =>
      onCursor((userId, point) => {
        const pointer = pointers.current.get(userId)
        const box = area.current?.getBoundingClientRect()
        if (!pointer || !box) return
        window.clearTimeout(idle.current.get(userId))
        const anchor = point?.anchor ? area.current!.querySelector(`[data-cursor="${CSS.escape(point.anchor)}"]`) : null
        if (!point || (point.anchor && !anchor)) {
          pointer.style.opacity = '0'
          return
        }
        const on = anchor?.getBoundingClientRect()
        const x = on ? on.left - box.left + point.x * on.width : point.x * box.width
        const y = on ? on.top - box.top + point.y * on.height : point.y
        pointer.style.transform = `translate(${x}px, ${y}px)`
        pointer.style.opacity = '1'
        idle.current.set(
          userId,
          window.setTimeout(() => {
            pointer.style.opacity = '0'
          }, IDLE_AFTER),
        )
      }),
    [onCursor],
  )

  useEffect(() => {
    const timers = idle.current
    const sending = pending.current
    return () => {
      timers.forEach((t) => window.clearTimeout(t))
      window.clearTimeout(sending.timer)
    }
  }, [])

  function track(e: PointerEvent) {
    if (e.pointerType === 'touch' || peers.size === 0) return
    const box = area.current!.getBoundingClientRect()
    const anchor = (e.target as Element).closest<HTMLElement>('[data-cursor]')
    const on = anchor?.getBoundingClientRect()
    pending.current.point =
      anchor && on
        ? { anchor: anchor.dataset.cursor!, x: (e.clientX - on.left) / on.width, y: (e.clientY - on.top) / on.height }
        : { anchor: null, x: (e.clientX - box.left) / box.width, y: e.clientY - box.top }
    if (pending.current.timer) return
    pending.current.timer = window.setTimeout(() => {
      pending.current.timer = 0
      onMove(pending.current.point)
    }, SEND_EVERY)
  }

  function leave() {
    window.clearTimeout(pending.current.timer)
    pending.current.timer = 0
    if (peers.size > 0) onMove(null)
  }

  return (
    <div ref={area} className="relative" onPointerMove={track} onPointerLeave={leave}>
      {children}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
        {[...peers].map(([id, peer]) => {
          const member = members.get(id)
          if (!member || peer.view !== view) return null
          return (
            <div
              key={id}
              ref={(el) => {
                if (el) pointers.current.set(id, el)
                else pointers.current.delete(id)
              }}
              className="absolute top-0 left-0 opacity-0 transition-[transform,opacity] duration-100 ease-linear motion-reduce:transition-none"
              style={{ color: cursorInk(id) }}
            >
              <svg width="20" height="22" viewBox="0 0 20 22" className="block">
                <path d="M2 1.5 17.5 12l-7 1.4L6.6 20z" fill="currentColor" stroke="#16101c" strokeWidth="1.5" strokeLinejoin="round" />
              </svg>
              <span className="ml-3.5 block w-max max-w-40 truncate rounded-full bg-current px-2.5 py-1 text-xs leading-none font-semibold">
                <span className="text-paper-ink">{member.display_name || member.username}</span>
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
