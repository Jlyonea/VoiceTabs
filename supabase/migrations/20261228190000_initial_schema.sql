-- VoiceTabs: initial schema.
-- The SPA talks to Postgres directly with supabase-js; Row Level Security restricts writes to admins.
-- The melody pipeline (tools/melody-pipeline) writes melodies and timings with the service role.

create extension if not exists unaccent with schema extensions;

-- ---------------------------------------------------------------------------
-- Profiles and roles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Catalog
-- ---------------------------------------------------------------------------
create table public.artists (
  id bigint generated always as identity primary key,
  name text not null check (length(trim(name)) > 0),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  created_at timestamptz not null default now()
);

create table public.songs (
  id bigint generated always as identity primary key,
  artist_id bigint not null references public.artists (id) on delete restrict,
  title text not null check (length(trim(title)) > 0),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  -- Key of the original recording, e.g. 'G', 'Bb', 'F#m'.
  original_key text not null check (original_key ~ '^[A-G][#b]?m?$'),
  youtube_video_id text check (youtube_video_id is null or youtube_video_id ~ '^[A-Za-z0-9_-]{11}$'),
  -- Video time (ms) at which the admin's audio file starts: melody time = video time - offset.
  youtube_offset_ms integer not null default 0,
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (artist_id, slug)
);

create index songs_artist_idx on public.songs (artist_id);

-- ChordPro text (see docs/chord-format.md).
create table public.chord_sheets (
  song_id bigint primary key references public.songs (id) on delete cascade,
  content text not null default '',
  updated_at timestamptz not null default now()
);

-- Reference melody extracted by the pipeline: [{ "startMs": 0, "durationMs": 400, "midi": 60 }, ...].
create table public.song_melodies (
  song_id bigint primary key references public.songs (id) on delete cascade,
  notes jsonb not null check (jsonb_typeof(notes) = 'array'),
  range_low smallint not null check (range_low between 0 and 127),
  range_high smallint not null check (range_high between 0 and 127),
  source text not null default '',
  created_at timestamptz not null default now(),
  check (range_low <= range_high)
);

-- Start time of each content line of the chord sheet, in melody time.
create table public.song_line_timings (
  song_id bigint not null references public.songs (id) on delete cascade,
  line_index integer not null check (line_index >= 0),
  start_ms integer not null check (start_ms >= 0),
  chord_times jsonb not null default '[]'::jsonb check (jsonb_typeof(chord_times) = 'array'),
  primary key (song_id, line_index)
);

-- Key chosen by each user for each song.
create table public.user_song_keys (
  user_id uuid not null references auth.users (id) on delete cascade,
  song_id bigint not null references public.songs (id) on delete cascade,
  semitone_offset smallint not null check (semitone_offset between -5 and 6),
  capo smallint not null default 0 check (capo between 0 and 11),
  updated_at timestamptz not null default now(),
  primary key (user_id, song_id)
);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.song_is_visible(target_song_id bigint)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.songs
    where id = target_song_id and (status = 'published' or public.is_admin())
  );
$$;

-- Search by song title or artist name, ignoring case and accents. RLS of songs applies (security invoker).
create or replace function public.search_songs(search_text text)
returns table (
  song_id bigint,
  song_slug text,
  title text,
  original_key text,
  artist_name text,
  artist_slug text
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select s.id, s.slug, s.title, s.original_key, a.name, a.slug
  from public.songs s
  join public.artists a on a.id = s.artist_id
  where coalesce(trim(search_text), '') = ''
     or unaccent(lower(s.title)) like '%' || unaccent(lower(trim(search_text))) || '%'
     or unaccent(lower(a.name)) like '%' || unaccent(lower(trim(search_text))) || '%'
  order by a.name, s.title
  limit 50;
$$;

-- ---------------------------------------------------------------------------
-- Grants (new projects may not expose tables automatically)
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.song_is_visible(bigint) to anon, authenticated;
grant execute on function public.search_songs(text) to anon, authenticated;

grant select on
  public.artists, public.songs, public.chord_sheets, public.song_melodies, public.song_line_timings
to anon, authenticated;

grant insert, update, delete on
  public.artists, public.songs, public.chord_sheets, public.song_melodies, public.song_line_timings
to authenticated;

grant select, insert, update, delete on public.user_song_keys to authenticated;

grant usage, select on all sequences in schema public to authenticated;

-- Users may only change their own display name (never the role).
grant select on public.profiles to authenticated;
grant update (display_name, updated_at) on public.profiles to authenticated;

-- The melody pipeline uses the service role.
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;

create policy "Users read own profile, admins read all"
  on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());

create policy "Users update own profile"
  on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

alter table public.artists enable row level security;

create policy "Public read" on public.artists for select to anon, authenticated using (true);

alter table public.songs enable row level security;

create policy "Published songs are public, admins see drafts"
  on public.songs for select to anon, authenticated
  using (status = 'published' or public.is_admin());

alter table public.chord_sheets enable row level security;
alter table public.song_melodies enable row level security;
alter table public.song_line_timings enable row level security;

create policy "Read with visible song" on public.chord_sheets
  for select to anon, authenticated using (public.song_is_visible(song_id));
create policy "Read with visible song" on public.song_melodies
  for select to anon, authenticated using (public.song_is_visible(song_id));
create policy "Read with visible song" on public.song_line_timings
  for select to anon, authenticated using (public.song_is_visible(song_id));

do $$
declare
  table_name text;
begin
  foreach table_name in array array['artists', 'songs', 'chord_sheets', 'song_melodies', 'song_line_timings']
  loop
    execute format(
      'create policy "Admins insert" on public.%I for insert to authenticated with check (public.is_admin())',
      table_name
    );
    execute format(
      'create policy "Admins update" on public.%I for update to authenticated using (public.is_admin()) with check (public.is_admin())',
      table_name
    );
    execute format(
      'create policy "Admins delete" on public.%I for delete to authenticated using (public.is_admin())',
      table_name
    );
  end loop;
end;
$$;

alter table public.user_song_keys enable row level security;

create policy "Users manage own keys"
  on public.user_song_keys for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.song_is_visible(song_id));
