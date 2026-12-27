-- Drive files and folders that belong to a whole project rather than one task.
create table public.project_files (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  file_id text not null check (file_id ~ '^[A-Za-z0-9_-]{10,200}$'),
  name text not null check (char_length(name) between 1 and 300),
  url text not null check (url ~ '^https://(drive|docs)\.google\.com/' and length(url) <= 2048),
  mime_type text check (length(mime_type) <= 200),
  added_by uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (project_id, file_id)
);
create index project_files_added_by_idx on public.project_files(added_by);
alter table public.project_files enable row level security;
revoke all on public.project_files from anon;

create or replace function private.is_on_project(pid uuid)
returns boolean language sql security definer stable set search_path = ''
as $$
  select exists (select 1 from public.projects p where p.id = pid and p.owner_id = (select auth.uid()))
      or exists (select 1 from public.project_members m where m.project_id = pid and m.user_id = (select auth.uid()));
$$;
revoke execute on function private.is_on_project(uuid) from public, anon;
grant execute on function private.is_on_project(uuid) to authenticated;

create policy "project files readable by people on the project"
  on public.project_files for select to authenticated using (private.is_on_project(project_id));
create policy "people on the project add files"
  on public.project_files for insert to authenticated
  with check (added_by = (select auth.uid()) and private.is_on_project(project_id));
create policy "uploader or project owner removes project files"
  on public.project_files for delete to authenticated
  using (
    exists (select 1 from public.projects p where p.id = project_id and p.owner_id = (select auth.uid()))
    or (added_by = (select auth.uid()) and private.is_on_project(project_id))
  );

-- Live cursors: only people on a project can listen to or speak in its room.
create or replace function private.can_use_project_room(topic text)
returns boolean language plpgsql security definer stable set search_path = ''
as $$
begin
  if topic !~ '^project-room:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  return private.is_on_project(split_part(topic, ':', 2)::uuid);
end;
$$;
revoke execute on function private.can_use_project_room(text) from public, anon;
grant execute on function private.can_use_project_room(text) to authenticated;

create policy "people on a project hear its room"
  on realtime.messages for select to authenticated
  using (extension in ('broadcast', 'presence') and private.can_use_project_room((select realtime.topic())));
create policy "people on a project speak in its room"
  on realtime.messages for insert to authenticated
  with check (extension in ('broadcast', 'presence') and private.can_use_project_room((select realtime.topic())));
