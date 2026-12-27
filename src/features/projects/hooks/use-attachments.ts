import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import {
  addAttachments,
  listProjectAttachments,
  removeAttachment,
  type TaskAttachment,
} from '@/features/projects/attachments-api'
import type { DriveFile } from '@/features/projects/drive'

export function useAttachments(projectId: string, userId: string | undefined) {
  const [items, setItems] = useState<TaskAttachment[]>([])

  useEffect(() => {
    let cancelled = false
    setItems([])
    listProjectAttachments(projectId)
      .then((list) => {
        if (!cancelled) setItems(list)
      })
      .catch(() => {
        if (!cancelled) toast.error('Could not load attached files. Reload to try again.')
      })
    return () => {
      cancelled = true
    }
  }, [projectId])

  const byTask = useMemo(() => {
    const map = new Map<string, TaskAttachment[]>()
    for (const a of items) map.set(a.task_id, [...(map.get(a.task_id) ?? []), a])
    return map
  }, [items])

  const attach = useCallback(
    async (taskId: string, files: DriveFile[]) => {
      if (!userId) return
      const saved = await addAttachments(taskId, userId, files)
      setItems((prev) => [...saved, ...prev])
    },
    [userId],
  )

  const detach = useCallback(async (attachment: TaskAttachment) => {
    setItems((prev) => prev.filter((a) => a.id !== attachment.id))
    try {
      await removeAttachment(attachment.id)
    } catch {
      setItems((prev) => [attachment, ...prev])
      toast.error('Could not remove that file. It was put back.')
    }
  }, [])

  return { items, byTask, attach, detach }
}
