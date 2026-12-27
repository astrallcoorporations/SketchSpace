-- Membership now opens project files and the live room, so only the owner can grant it.
-- Before this, anyone signed in could add themselves to a public project.
alter policy "owners add members or users join public projects" on public.project_members
  to authenticated
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_members.project_id and p.owner_id = (select auth.uid())
    )
  );
alter policy "owners add members or users join public projects" on public.project_members
  rename to "owners add members";
