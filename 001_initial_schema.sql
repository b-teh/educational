-- ============================================================
-- Exam Question Bank – Supabase Schema
-- Run via: supabase db push  OR paste into Supabase SQL editor
-- ============================================================

create extension if not exists "uuid-ossp";
create extension if not exists "pg_trgm";

-- 1. SOURCES
create table public.sources (
  id            uuid primary key default uuid_generate_v4(),
  user_id       uuid references auth.users(id) on delete cascade not null,
  file_name     text not null,
  storage_path  text not null,
  school        text,
  subject       text,
  paper         text,
  year          integer,
  total_pages   integer,
  status        text not null default 'pending',
  error_message text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- 2. QUESTIONS
create table public.questions (
  id              uuid primary key default uuid_generate_v4(),
  source_id       uuid references public.sources(id) on delete cascade not null,
  user_id         uuid references auth.users(id) on delete cascade not null,
  question_number text not null,
  marks           integer,
  text            text not null,
  has_image       boolean not null default false,
  image_path      text,
  difficulty      text,
  page_number     integer,
  created_at      timestamptz not null default now()
);

-- 3. TOPICS
create table public.topics (
  id   uuid primary key default uuid_generate_v4(),
  name text unique not null
);

create table public.question_topics (
  question_id uuid references public.questions(id) on delete cascade,
  topic_id    uuid references public.topics(id)    on delete cascade,
  primary key (question_id, topic_id)
);

-- 4. ANSWERS
create table public.answers (
  id            uuid primary key default uuid_generate_v4(),
  question_id   uuid references public.questions(id) on delete cascade unique not null,
  answer_text   text,
  steps         jsonb not null default '[]',
  has_image     boolean not null default false,
  image_path    text,
  created_at    timestamptz not null default now()
);

-- 5. INDEXES
create index questions_text_trgm on public.questions using gin (text gin_trgm_ops);
create index questions_source_id on public.questions(source_id);
create index questions_user_id   on public.questions(user_id);

-- 6. RLS
alter table public.sources         enable row level security;
alter table public.questions       enable row level security;
alter table public.topics          enable row level security;
alter table public.question_topics enable row level security;
alter table public.answers         enable row level security;

create policy "owner select" on public.sources for select using (auth.uid() = user_id);
create policy "owner insert" on public.sources for insert with check (auth.uid() = user_id);
create policy "owner update" on public.sources for update using (auth.uid() = user_id);
create policy "owner delete" on public.sources for delete using (auth.uid() = user_id);

create policy "owner select" on public.questions for select using (auth.uid() = user_id);
create policy "owner insert" on public.questions for insert with check (auth.uid() = user_id);
create policy "owner delete" on public.questions for delete using (auth.uid() = user_id);

create policy "auth read"   on public.topics for select using (auth.role() = 'authenticated');
create policy "auth insert" on public.topics for insert with check (auth.role() = 'authenticated');

create policy "owner select" on public.question_topics for select
  using (exists (select 1 from public.questions q where q.id = question_id and q.user_id = auth.uid()));
create policy "owner insert" on public.question_topics for insert
  with check (exists (select 1 from public.questions q where q.id = question_id and q.user_id = auth.uid()));
create policy "owner delete" on public.question_topics for delete
  using (exists (select 1 from public.questions q where q.id = question_id and q.user_id = auth.uid()));

create policy "owner select" on public.answers for select
  using (exists (select 1 from public.questions q where q.id = question_id and q.user_id = auth.uid()));
create policy "owner insert" on public.answers for insert
  with check (exists (select 1 from public.questions q where q.id = question_id and q.user_id = auth.uid()));

-- 7. HELPER VIEW
create or replace view public.questions_full as
select
  q.id, q.source_id, q.user_id, q.question_number, q.marks,
  q.text, q.has_image, q.image_path, q.difficulty, q.page_number, q.created_at,
  s.school, s.subject, s.paper, s.year, s.file_name as source_name,
  coalesce(array_agg(t.name) filter (where t.name is not null), '{}') as topics,
  a.answer_text, a.steps as answer_steps,
  a.has_image as answer_has_image, a.image_path as answer_image_path
from public.questions q
join public.sources s on s.id = q.source_id
left join public.question_topics qt on qt.question_id = q.id
left join public.topics t           on t.id = qt.topic_id
left join public.answers a          on a.question_id = q.id
group by q.id, s.id, a.id;

-- 8. UPDATED_AT TRIGGER
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;
create trigger sources_updated_at
  before update on public.sources
  for each row execute procedure public.set_updated_at();
