-- Google Drive files and folders attached to project tasks.
create table public.task_attachments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  provider text not null default 'drive' check (provider in ('drive')),
  file_id text not null,
  name text not null,
  url text not null,
  icon_url text,
  mime_type text,
  added_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint task_attachments_url_is_google check (url ~ '^https://(drive|docs)\.google\.com/' and length(url) <= 2048),
  constraint task_attachments_icon_is_https check (icon_url is null or (icon_url ~ '^https://[a-z0-9.-]+\.(googleusercontent|gstatic|google)\.com/' and length(icon_url) <= 2048)),
  constraint task_attachments_name_length check (char_length(name) between 1 and 300),
  constraint task_attachments_unique_file unique (task_id, file_id)
);

create index task_attachments_added_by_idx on public.task_attachments(added_by);

alter table public.task_attachments enable row level security;

create policy "task attachments readable by project members"
  on public.task_attachments for select
  using (exists (select 1 from public.tasks t where t.id = task_attachments.task_id and private.can_read_project(t.project_id)));

create policy "project members add task attachments"
  on public.task_attachments for insert to authenticated
  with check (
    added_by = (select auth.uid())
    and exists (
      select 1 from public.tasks t
      join public.projects p on p.id = t.project_id
      where t.id = task_attachments.task_id
        and (p.owner_id = (select auth.uid())
          or exists (select 1 from public.project_members m where m.project_id = p.id and m.user_id = (select auth.uid())))
    )
  );

create policy "project members remove task attachments"
  on public.task_attachments for delete to authenticated
  using (
    exists (
      select 1 from public.tasks t
      join public.projects p on p.id = t.project_id
      where t.id = task_attachments.task_id
        and (p.owner_id = (select auth.uid())
          or exists (select 1 from public.project_members m where m.project_id = p.id and m.user_id = (select auth.uid())))
    )
  );
