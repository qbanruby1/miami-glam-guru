-- Miami Glam Guru
-- Apply this whole script once in the Supabase SQL editor.
-- The project database is expected to be empty.
-- Course files are not seeded. Titles only. File bytes belong in the private academy bucket.

-- ---------------------------------------------------------------------------
-- Saved library
-- ---------------------------------------------------------------------------

create table public.procedure_dossiers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null default '',
  entries jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint procedure_dossiers_entries_check check (
    jsonb_typeof(entries) = 'array'
    and jsonb_array_length(entries) = 8
  )
);

comment on table public.procedure_dossiers is
  '8-point procedure dossiers. entries is a JSON array of 8 objects {done, note}.';

create index procedure_dossiers_user_id_idx on public.procedure_dossiers (user_id);

create table public.provider_vettings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  provider_name text not null default '',
  license_verified boolean not null default false,
  npi_checked boolean not null default false,
  board_certified boolean not null default false,
  facility_accredited boolean not null default false,
  anesthesia_qualified boolean not null default false,
  transfer_agreement boolean not null default false,
  disciplinary_reviewed boolean not null default false,
  disciplinary_status text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint provider_vettings_disciplinary_status_check check (
    disciplinary_status in ('', 'missing', 'none_shown', 'action_found')
  )
);

comment on table public.provider_vettings is
  'Provider vetting checklists. Social media is not a column and is never treated as evidence.';

create index provider_vettings_user_id_idx on public.provider_vettings (user_id);

create table public.trip_budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null default '',
  procedure_cost numeric(12, 2) not null default 0,
  anesthesia numeric(12, 2) not null default 0,
  facility numeric(12, 2) not null default 0,
  labs numeric(12, 2) not null default 0,
  supplies numeric(12, 2) not null default 0,
  travel numeric(12, 2) not null default 0,
  companion numeric(12, 2) not null default 0,
  recovery_housing numeric(12, 2) not null default 0,
  contingency_pct numeric(4, 1) not null default 20,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint trip_budgets_amounts_check check (
    procedure_cost >= 0
    and anesthesia >= 0
    and facility >= 0
    and labs >= 0
    and supplies >= 0
    and travel >= 0
    and companion >= 0
    and recovery_housing >= 0
  ),
  constraint trip_budgets_contingency_check check (
    contingency_pct >= 15 and contingency_pct <= 25
  )
);

create index trip_budgets_user_id_idx on public.trip_budgets (user_id);

create table public.value_comparisons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null default '',
  rows jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint value_comparisons_rows_check check (jsonb_typeof(rows) = 'array')
);

comment on column public.value_comparisons.rows is
  'JSON array of {id, item, budget, best_value, premium}. Each price cell is {amount, label, as_of, source} and label is advertised, estimated, or confirmed.';

create index value_comparisons_user_id_idx on public.value_comparisons (user_id);

create table public.personal_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null default '',
  body_md text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index personal_notes_user_id_idx on public.personal_notes (user_id);

-- ---------------------------------------------------------------------------
-- Academy: titles, per-course notes, and private file metadata
-- ---------------------------------------------------------------------------

create table public.academy_catalog (
  id bigint generated always as identity primary key,
  category text not null,
  category_sort integer not null,
  course text not null,
  course_sort integer not null,
  constraint academy_catalog_category_course_key unique (category, course)
);

comment on table public.academy_catalog is
  'Suggested course titles only. No copyrighted course material is stored here.';

create table public.academy_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category text not null,
  course text not null,
  body_md text not null default '',
  studied boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint academy_notes_user_course_key unique (user_id, category, course)
);

comment on table public.academy_notes is
  'Per-course markdown notes and studied progress. One row per user and course.';

create table public.academy_files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category text not null,
  course text not null,
  title text not null,
  storage_path text not null,
  mime_type text not null default '',
  size_bytes bigint not null,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  constraint academy_files_size_check check (size_bytes >= 0 and size_bytes <= 52428800),
  constraint academy_files_path_check check (
    storage_path ~ '^[0-9a-fA-F-]{36}/[^/]+/[^/]+$'
    and storage_path not like '%..%'
    and split_part(storage_path, '/', 1) = user_id::text
  )
);

comment on table public.academy_files is
  'Metadata for private Academy files. Bytes live in the academy storage bucket under <user_id>/<course>/<file>.';

create index academy_files_user_course_idx
  on public.academy_files (user_id, category, course, sort);

-- ---------------------------------------------------------------------------
-- Grants and row level security
-- (select auth.uid()) is evaluated once per query, not once per row.
-- ---------------------------------------------------------------------------

alter table public.procedure_dossiers enable row level security;
alter table public.provider_vettings enable row level security;
alter table public.trip_budgets enable row level security;
alter table public.value_comparisons enable row level security;
alter table public.personal_notes enable row level security;
alter table public.academy_catalog enable row level security;
alter table public.academy_notes enable row level security;
alter table public.academy_files enable row level security;

revoke all on table public.procedure_dossiers from public, anon;
revoke all on table public.provider_vettings from public, anon;
revoke all on table public.trip_budgets from public, anon;
revoke all on table public.value_comparisons from public, anon;
revoke all on table public.personal_notes from public, anon;
revoke all on table public.academy_catalog from public, anon, authenticated;
revoke all on table public.academy_notes from public, anon;
revoke all on table public.academy_files from public, anon;

grant select, insert, update, delete on table public.procedure_dossiers to authenticated, service_role;
grant select, insert, update, delete on table public.provider_vettings to authenticated, service_role;
grant select, insert, update, delete on table public.trip_budgets to authenticated, service_role;
grant select, insert, update, delete on table public.value_comparisons to authenticated, service_role;
grant select, insert, update, delete on table public.personal_notes to authenticated, service_role;
grant select on table public.academy_catalog to authenticated, service_role;
grant select, insert, update, delete on table public.academy_notes to authenticated, service_role;
grant select, insert, update, delete on table public.academy_files to authenticated, service_role;

create policy procedure_dossiers_owner
  on public.procedure_dossiers
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy provider_vettings_owner
  on public.provider_vettings
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy trip_budgets_owner
  on public.trip_budgets
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy value_comparisons_owner
  on public.value_comparisons
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy personal_notes_owner
  on public.personal_notes
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy academy_catalog_read
  on public.academy_catalog
  for select
  to authenticated
  using (true);

create policy academy_notes_owner
  on public.academy_notes
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy academy_files_owner
  on public.academy_files
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Suggested course tree. Titles only.
-- ---------------------------------------------------------------------------

insert into public.academy_catalog (category, category_sort, course, course_sort)
values
  ('Foundations Salon', 10, '101C.01 Healthy Body and Mind', 10),
  ('Foundations Salon', 10, '102C.01-08 and 11-17 Science/anatomy/infection control lessons', 20),
  ('Foundations Salon', 10, '104C.01-06', 30),
  ('Foundations Salon', 10, '105C.01-02 Sculpture', 40),
  ('Foundations Salon', 10, '107C.01-02 Hair Design', 50),
  ('Foundations Salon', 10, '109C.01-04 Wigs & Hair Additions', 60),
  ('Foundations Salon', 10, '113C.01 Nail Theory', 70),
  ('Color Couture', 20, 'Color Fundamentals', 10),
  ('Color Couture', 20, 'Permanent Color', 20),
  ('Color Couture', 20, 'Color Cleanse Application', 30),
  ('Color Couture', 20, 'Virgin Darker Application', 40),
  ('Cut & Style Studio', 30, 'Haircutting Curriculum', 10),
  ('Cut & Style Studio', 30, 'Circles Technique', 20),
  ('Cut & Style Studio', 30, 'Mastering Movement Round Brush', 30),
  ('Cut & Style Studio', 30, 'Texture Essentials', 40),
  ('Cut & Style Studio', 30, 'What is Hair', 50),
  ('Cut & Style Studio', 30, 'Station Setup', 60),
  ('Cut & Style Studio', 30, 'Men''s Grooming', 70),
  ('Skin & Esthetics Suite', 40, 'Peels and Enzymes', 10),
  ('Skin & Esthetics Suite', 40, 'Wood''s Lamp', 20),
  ('Skin & Esthetics Suite', 40, 'Microneedling', 30),
  ('Skin & Esthetics Suite', 40, 'Mastering Eye Applications', 40),
  ('Skin & Esthetics Suite', 40, 'Vintage Makeup', 50),
  ('Wellness & Massage', 50, 'Tappan''s Handbook', 10),
  ('Program Essentials', 60, 'Student Handbook', 10),
  ('Program Essentials', 60, 'Phase 1 Product Knowledge', 20),
  ('Program Essentials', 60, 'Phase 1 Final Practical', 30);

-- ---------------------------------------------------------------------------
-- Private Storage bucket. Object path is <user id>/<course slug>/<file>.
-- The first folder must be the signed-in user. 50 MB ceiling.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('academy', 'academy', false)
on conflict (id) do update set public = false;

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'storage'
      and table_name = 'buckets'
      and column_name = 'file_size_limit'
  ) then
    update storage.buckets
    set file_size_limit = 52428800
    where id = 'academy';
  end if;
end $$;

alter table storage.objects enable row level security;

create policy academy_objects_select
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'academy'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy academy_objects_insert
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'academy'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy academy_objects_update
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'academy'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'academy'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy academy_objects_delete
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'academy'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
