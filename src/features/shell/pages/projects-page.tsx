import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { LoadError } from '@/components/shared/load-error'
import { PageHeader } from '@/components/shared/page-header'
import { EmptyState } from '@/features/shell/components/empty-state'
import { useAuth } from '@/hooks/use-auth'
import { listProjects } from '@/features/projects/api'
import { ProjectCard } from '@/features/projects/components/project-card'
import { CreateProjectDialog } from '@/features/projects/components/create-project-dialog'
import { ProjectSlots } from '@/features/projects/components/project-slots'
import { useProjectQuota } from '@/features/projects/hooks/use-project-quota'
import type { Project } from '@/features/projects/types'

type ProjectWithMembers = Project & {
  profiles: { id: string; username: string; display_name: string | null; avatar_url: string | null }
  project_members: { id: string; user_id: string; role: string; joined_at: string }[]
  tasks: { status: string }[]
}

export function ProjectsPage() {
  const { user } = useAuth()
  const [projects, setProjects] = useState<ProjectWithMembers[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const quota = useProjectQuota()

  const load = useCallback(async () => {
    if (!user) return
    setFailed(false)
    try {
      const data = await listProjects(user.id)
      setProjects(data)
    } catch {
      setFailed(true)
    }
  }, [user])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-10">
      <PageHeader
        title="Projects"
        lead={
          <>
            <p>Plan the work, share the files, finish the piece.</p>
            <div className="mt-2 min-h-5">
              <ProjectSlots state={quota} compact />
            </div>
          </>
        }
        actions={
          <Button variant="brand" onClick={() => setCreateOpen(true)}>
            New project
          </Button>
        }
      />

      {failed && !projects ? (
        <LoadError what="your projects" onRetry={() => void load()} />
      ) : projects === null ? (
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-56 rounded-md" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          title="Create your first project"
          description="Break a piece into tasks, attach your Drive references, and invite whoever is helping."
          action={
            <Button variant="brand" onClick={() => setCreateOpen(true)}>
              New project
            </Button>
          }
        />
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      )}

      <CreateProjectDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={load}
        quota={quota}
      />
    </div>
  )
}
