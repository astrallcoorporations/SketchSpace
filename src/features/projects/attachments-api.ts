import { supabase } from '@/lib/supabase'
import type { Tables } from '@/types/database'
import type { DriveFile } from './drive'

export type TaskAttachment = Tables<'task_attachments'>

const COLUMNS = 'id, task_id, provider, file_id, name, url, icon_url, mime_type, added_by, created_at'

export async function listProjectAttachments(projectId: string): Promise<TaskAttachment[]> {
  const { data, error } = await supabase
    .from('task_attachments')
    .select(`${COLUMNS}, tasks!inner(project_id)`)
    .eq('tasks.project_id', projectId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data as TaskAttachment[]
}

export async function addAttachments(taskId: string, userId: string, files: DriveFile[]): Promise<TaskAttachment[]> {
  const { data, error } = await supabase
    .from('task_attachments')
    .insert(files.map((f) => ({ ...f, task_id: taskId, added_by: userId })))
    .select(COLUMNS)
  if (error) {
    if (error.code === '23505') throw new Error('That file is already attached to this task.')
    throw new Error('Could not attach that file. Try again.')
  }
  return data
}

export async function removeAttachment(id: string) {
  // A refused delete is not an error in the database: it simply removes nothing.
  const { data, error } = await supabase.from('task_attachments').delete().eq('id', id).select('id')
  if (error) throw error
  if (data.length === 0) throw new Error('Not allowed to remove this file.')
}
