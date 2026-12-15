-- Academy links: portal pages (videos and lessons) per course. Titles and URLs only.
create table public.academy_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category text not null,
  course text not null,
  title text not null,
  url text not null check (url ~ '^https://'),
  kind text not null default 'video',
  sort integer not null default 0,
  created_at timestamptz not null default now()
);

comment on table public.academy_links is
  'Per-user links that open videos and lessons in the school portal. No course material is stored.';

create index academy_links_user_course_idx
  on public.academy_links (user_id, category, course, sort);

alter table public.academy_links enable row level security;

revoke all on table public.academy_links from public, anon;
grant select, insert, update, delete on table public.academy_links to authenticated, service_role;

create policy academy_links_select
  on public.academy_links
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy academy_links_insert
  on public.academy_links
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy academy_links_update
  on public.academy_links
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy academy_links_delete
  on public.academy_links
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
