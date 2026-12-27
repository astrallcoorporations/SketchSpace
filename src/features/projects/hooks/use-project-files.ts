import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import type { DriveFile } from '@/features/projects/drive'
import { addProjectFiles, listProjectFiles, removeProjectFile, type ProjectFile } from '@/features/projects/project-files-api'

export function useProjectFiles(projectId: string, userId: string | undefined) {
  const [items, setItems] = useState<ProjectFile[]>([])

  const reload = useCallback(
    () =>
      listProjectFiles(projectId)
        .then(setItems)
        .catch(() => {
          toast.error('Could not load project files. Reload to try again.')
        }),
    [projectId],
  )

  useEffect(() => {
    setItems([])
    void reload()
  }, [reload])

  const add = useCallback(
    async (files: DriveFile[]) => {
      if (!userId) return []
      const saved = await addProjectFiles(projectId, userId, files)
      setItems((prev) => [...prev, ...saved].sort((a, b) => a.name.localeCompare(b.name)))
      return saved
    },
    [projectId, userId],
  )

  const remove = useCallback(async (file: ProjectFile) => {
    setItems((prev) => prev.filter((f) => f.id !== file.id))
    try {
      await removeProjectFile(file.id)
    } catch (e) {
      setItems((prev) => [...prev, file].sort((a, b) => a.name.localeCompare(b.name)))
      toast.error(e instanceof Error ? e.message : 'Could not remove that. It was put back.')
    }
  }, [])

  return { items, add, remove, reload }
}
