import { useCallback, useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'

/** Where a pointer is: inside a marked element when there is one, so it lines up on every screen size. */
export type CursorPoint = { anchor: string | null; x: number; y: number }
export type Peer = { view: string; file: string | null }
type CursorListener = (userId: string, point: CursorPoint | null) => void

function readPoint(value: unknown): CursorPoint | null {
  const p = value as Partial<CursorPoint> | null
  if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null
  return { anchor: typeof p.anchor === 'string' ? p.anchor : null, x: p.x!, y: p.y! }
}

/** Who is on this project right now, what they are looking at, and where their pointer is. */
export function useProjectRoom(projectId: string, userId: string | undefined, here: Peer, onFilesChanged: () => void) {
  const [peers, setPeers] = useState<ReadonlyMap<string, Peer>>(new Map())
  const channel = useRef<RealtimeChannel | null>(null)
  const joined = useRef(false)
  const listeners = useRef(new Set<CursorListener>())
  const latest = useRef(here)
  latest.current = here
  const filesChanged = useRef(onFilesChanged)
  filesChanged.current = onFilesChanged

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    let room: RealtimeChannel | null = null
    void (async () => {
      // The room is private, so the server needs to know who is asking before we join.
      await supabase.realtime.setAuth()
      if (cancelled) return
      room = supabase.channel(`project-room:${projectId}`, {
        config: { private: true, broadcast: { self: false }, presence: { key: userId } },
      })
      channel.current = room
      room
        .on('presence', { event: 'sync' }, () => {
          const next = new Map<string, Peer>()
          for (const [id, states] of Object.entries(room!.presenceState<Partial<Peer>>())) {
            const state = states[states.length - 1]
            if (id !== userId && state) next.set(id, { view: String(state.view ?? ''), file: state.file ? String(state.file) : null })
          }
          setPeers(next)
        })
        .on('broadcast', { event: 'cursor' }, ({ payload }) => {
          if (typeof payload?.user !== 'string' || payload.user === userId) return
          const point = readPoint(payload.point)
          listeners.current.forEach((listen) => listen(payload.user, point))
        })
        .on('broadcast', { event: 'files' }, () => filesChanged.current())
        .subscribe((status) => {
          joined.current = status === 'SUBSCRIBED'
          if (joined.current) void room!.track(latest.current)
          else setPeers(new Map())
        })
    })().catch(() => undefined)
    return () => {
      cancelled = true
      joined.current = false
      channel.current = null
      if (room) void supabase.removeChannel(room)
    }
  }, [projectId, userId])

  useEffect(() => {
    if (joined.current) void channel.current?.track({ view: here.view, file: here.file })
  }, [here.view, here.file])

  const say = useCallback((event: string, payload: object) => {
    if (joined.current) void channel.current?.send({ type: 'broadcast', event, payload })
  }, [])
  const moveCursor = useCallback((point: CursorPoint | null) => say('cursor', { user: userId, point }), [say, userId])
  const announceFiles = useCallback(() => say('files', {}), [say])
  const onCursor = useCallback((listen: CursorListener) => {
    listeners.current.add(listen)
    return () => {
      listeners.current.delete(listen)
    }
  }, [])

  return { peers, moveCursor, announceFiles, onCursor }
}
