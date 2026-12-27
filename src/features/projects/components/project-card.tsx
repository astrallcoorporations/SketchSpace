import { Link } from 'react-router-dom'
import { Users } from 'lucide-react'
import { useAuth } from '@/hooks/use-auth'
import { SwatchCover } from '@/components/swatch/swatch-bar'
import type { Project } from '@/features/projects/types'

type ProjectCardProps = {
  project: Project & {
    profiles: { id: string; username: string; display_name: string | null; avatar_url: string | null }
    project_members: { id: string; user_id: string; role: string; joined_at: string }[]
    tasks: { status: string }[]
  }
}

export function ProjectCard({ project }: ProjectCardProps) {
  const { user } = useAuth()
  const memberCount = project.project_members?.length ?? 0
  const total = project.tasks.length
  const done = project.tasks.filter((t) => t.status === 'done').length
  const shared = project.owner_id !== user?.id

  return (
    <Link
      to={`/projects/${project.id}`}
      className="group flex h-full flex-col rounded-md border-2 border-border bg-pass-v4 p-3 transition-colors duration-200 hover:border-ink-violet-light"
    >
      <SwatchCover value={done} max={total} label={`${project.name} progress`} seed={project.name.length} />
      <h3 className="mt-5 line-clamp-2 px-2 font-display text-4xl leading-[0.9] break-words uppercase">{project.name}</h3>
      {project.description && (
        <p className="mt-2 line-clamp-2 px-2 text-muted-foreground">{project.description}</p>
      )}

      <div className="mt-auto px-2 pt-6">
        <p className="text-sm font-medium">
          {total === 0 ? 'No tasks yet' : `${done} of ${total} task${total === 1 ? '' : 's'} done`}
        </p>
      </div>

      <div className="mx-2 mt-3 mb-1 flex flex-wrap items-center gap-x-4 gap-y-1 border-t-2 border-border pt-3 font-code text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Users className="size-3.5" aria-hidden="true" />
          {memberCount} member{memberCount !== 1 ? 's' : ''}
        </span>
        <span className="capitalize">{project.visibility}</span>
        {shared && <span>by {project.profiles?.display_name || project.profiles?.username}</span>}
      </div>
    </Link>
  )
}
