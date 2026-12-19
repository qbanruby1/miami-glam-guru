-- Interactive AI Concierge saved plans (Skincare, Fashion, Plastic Surgery, Research)
create table if not exists public.concierge_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category text not null check (category in ('skincare', 'fashion', 'plastic_surgery', 'research', 'general')),
  title text not null,
  prompt text not null default '',
  response_markdown text not null,
  citations jsonb not null default '[]'::jsonb,
  custom_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.concierge_plans is
  'Saved AI-generated routines, fashion edits, plastic surgery consult preps, and open-source research plans.';

create index if not exists concierge_plans_user_created_idx
  on public.concierge_plans (user_id, created_at desc);

create index if not exists concierge_plans_user_category_idx
  on public.concierge_plans (user_id, category, created_at desc);

alter table public.concierge_plans enable row level security;

revoke all on table public.concierge_plans from public, anon;
grant select, insert, update, delete on table public.concierge_plans to authenticated, service_role;

drop policy if exists concierge_plans_select on public.concierge_plans;
create policy concierge_plans_select
  on public.concierge_plans
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists concierge_plans_insert on public.concierge_plans;
create policy concierge_plans_insert
  on public.concierge_plans
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists concierge_plans_update on public.concierge_plans;
create policy concierge_plans_update
  on public.concierge_plans
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists concierge_plans_delete on public.concierge_plans;
create policy concierge_plans_delete
  on public.concierge_plans
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
