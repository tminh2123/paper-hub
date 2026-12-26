-- PaperHub — Supabase PostgreSQL Schema & Strict Single-User RLS
-- Run this entire script once in Supabase Dashboard -> SQL Editor.

create extension if not exists pgcrypto;

-- 1. Papers table
create table if not exists public.papers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  title text not null,
  authors text not null default '',
  year integer,
  venue text not null default '',
  arxiv_id text not null default '',
  doi text not null default '',
  url text not null default '',
  pdf_url text not null default '',
  pdf_storage_path text not null default '',
  status text not null default 'to_read' check (status in ('to_read', 'reading', 'done', 'key')),
  rating integer not null default 0 check (rating >= 0 and rating <= 5),
  tags text[] not null default '{}',
  abstract text not null default '',
  notes_md text not null default '',
  bibtex text not null default '',
  matrix_fields jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_papers_user_updated on public.papers (user_id, updated_at desc);
create index if not exists idx_papers_tags on public.papers using gin (tags);

-- 2. Workspace settings (customizable Literature Review Matrix columns)
create table if not exists public.workspace_settings (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  matrix_columns jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- Auto-update updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_papers_updated_at on public.papers;
create trigger trg_papers_updated_at
before update on public.papers
for each row execute function public.set_updated_at();

drop trigger if exists trg_workspace_settings_updated_at on public.workspace_settings;
create trigger trg_workspace_settings_updated_at
before update on public.workspace_settings
for each row execute function public.set_updated_at();

-- 3. Table grants & Strict Row Level Security (only the owner can read/write)
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.papers to authenticated;
grant select, insert, update, delete on table public.workspace_settings to authenticated;

alter table public.papers enable row level security;
alter table public.workspace_settings enable row level security;

drop policy if exists "Users read own papers" on public.papers;
create policy "Users read own papers"
  on public.papers for select
  using (auth.uid() = user_id);

drop policy if exists "Users insert own papers" on public.papers;
create policy "Users insert own papers"
  on public.papers for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users update own papers" on public.papers;
create policy "Users update own papers"
  on public.papers for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users delete own papers" on public.papers;
create policy "Users delete own papers"
  on public.papers for delete
  using (auth.uid() = user_id);

drop policy if exists "Users manage own settings" on public.workspace_settings;
create policy "Users manage own settings"
  on public.workspace_settings for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. Private Storage Buckets for uploaded PDFs and pasted note screenshots
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('paper-pdfs', 'paper-pdfs', false, 52428800, array['application/pdf']),
  ('note-images', 'note-images', false, 10485760, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

-- Storage RLS: users can only access files under their own <user_id>/ prefix
drop policy if exists "Owner access paper-pdfs" on storage.objects;
create policy "Owner access paper-pdfs"
  on storage.objects for all
  using (
    bucket_id = 'paper-pdfs'
    and auth.uid()::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id = 'paper-pdfs'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Owner access note-images" on storage.objects;
create policy "Owner access note-images"
  on storage.objects for all
  using (
    bucket_id = 'note-images'
    and auth.uid()::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id = 'note-images'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
