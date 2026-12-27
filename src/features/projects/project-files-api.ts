import { supabase } from '@/lib/supabase'
import type { Tables } from '@/types/database'
import type { DriveFile } from './drive'

export type ProjectFile = Tables<'project_files'>

export async function listProjectFiles(projectId: string): Promise<ProjectFile[]> {
  const { data, error } = await supabase.from('project_files').select('*').eq('project_id', projectId).order('name')
  if (error) throw error
  return data
}

export async function addProjectFiles(projectId: string, userId: string, files: DriveFile[]): Promise<ProjectFile[]> {
  const { data, error } = await supabase
    .from('project_files')
    .insert(
      files.map(({ file_id, name, url, mime_type }) => ({ file_id, name, url, mime_type, project_id: projectId, added_by: userId })),
    )
    .select('*')
  if (error) {
    if (error.code === '23505') throw new Error('That is already in this project.')
    throw new Error('Could not add that. Try again.')
  }
  return data
}

export async function removeProjectFile(id: string) {
  // A refused delete is not an error in the database: it simply removes nothing.
  const { data, error } = await supabase.from('project_files').delete().eq('id', id).select('id')
  if (error) throw error
  if (data.length === 0) throw new Error('Only the person who added this, or the project owner, can remove it.')
}
