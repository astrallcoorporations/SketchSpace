-- Drive links are only for people on the project, even when the project itself is public.
drop policy "task attachments readable by project members" on public.task_attachments;
create policy "task attachments readable by project members"
  on public.task_attachments for select to authenticated
  using (
    exists (
      select 1 from public.tasks t
      join public.projects p on p.id = t.project_id
      where t.id = task_attachments.task_id
        and (p.owner_id = (select auth.uid()) or private.is_project_member(p.id))
    )
  );

-- Only the person who attached a file, or the project owner, can take it off.
drop policy "project members remove task attachments" on public.task_attachments;
create policy "uploader or project owner removes task attachments"
  on public.task_attachments for delete to authenticated
  using (
    exists (
      select 1 from public.tasks t
      join public.projects p on p.id = t.project_id
      where t.id = task_attachments.task_id
        and (p.owner_id = (select auth.uid())
          or (task_attachments.added_by = (select auth.uid()) and private.is_project_member(p.id)))
    )
  );
