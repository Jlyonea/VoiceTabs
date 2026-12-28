-- Demo content (also used by the site in demo mode: web/src/demo/demoCatalog.ts).
-- Traditional melody (public domain); the lyrics are the names of the notes, so there is no copyrighted text.
-- Unlicensed lyrics for local tests go in supabase/seed.local.sql, which is ignored by git.

with artist as (
  insert into public.artists (name, slug)
  values ('VoiceTabs Demo', 'voicetabs-demo')
  on conflict (slug) do update set name = excluded.name
  returning id
), song as (
  insert into public.songs (artist_id, title, slug, original_key, status)
  select id, 'Escala das Estrelas (demonstração)', 'escala-das-estrelas', 'C', 'published' from artist
  on conflict (artist_id, slug) do update set title = excluded.title
  returning id
), sheet as (
  insert into public.chord_sheets (song_id, content)
  select id, $chordpro${comment: Melodia tradicional (domínio público). A letra são os nomes das notas.}
{start_of_verse: Intro}
[C]  [G]  [C]
{end_of_verse}

{start_of_verse: Parte 1}
[C]Dó dó sol sol [F]lá lá [C]sol
[F]Fá fá [C]mi mi [G]ré ré [C]dó
{end_of_verse}

{start_of_chorus: Parte 2}
[C]Sol sol [F]fá fá [C]mi mi [G]ré
[C]Sol sol [F]fá fá [C]mi mi [G]ré
{end_of_chorus}

{start_of_verse: Parte 3}
[C]Dó dó sol sol [F]lá lá [C]sol
[F]Fá fá [C]mi mi [G]ré ré [C]dó
{end_of_verse}
$chordpro$ from song
  on conflict (song_id) do update set content = excluded.content
  returning song_id
), melody as (
  insert into public.song_melodies (song_id, notes, range_low, range_high, source)
  select id, '[{"startMs":3600,"durationMs":550,"midi":60},{"startMs":4200,"durationMs":550,"midi":60},{"startMs":4800,"durationMs":550,"midi":67},{"startMs":5400,"durationMs":550,"midi":67},{"startMs":6000,"durationMs":550,"midi":69},{"startMs":6600,"durationMs":550,"midi":69},{"startMs":7200,"durationMs":1100,"midi":67},{"startMs":8400,"durationMs":550,"midi":65},{"startMs":9000,"durationMs":550,"midi":65},{"startMs":9600,"durationMs":550,"midi":64},{"startMs":10200,"durationMs":550,"midi":64},{"startMs":10800,"durationMs":550,"midi":62},{"startMs":11400,"durationMs":550,"midi":62},{"startMs":12000,"durationMs":1100,"midi":60},{"startMs":13200,"durationMs":550,"midi":67},{"startMs":13800,"durationMs":550,"midi":67},{"startMs":14400,"durationMs":550,"midi":65},{"startMs":15000,"durationMs":550,"midi":65},{"startMs":15600,"durationMs":550,"midi":64},{"startMs":16200,"durationMs":550,"midi":64},{"startMs":16800,"durationMs":1100,"midi":62},{"startMs":18000,"durationMs":550,"midi":67},{"startMs":18600,"durationMs":550,"midi":67},{"startMs":19200,"durationMs":550,"midi":65},{"startMs":19800,"durationMs":550,"midi":65},{"startMs":20400,"durationMs":550,"midi":64},{"startMs":21000,"durationMs":550,"midi":64},{"startMs":21600,"durationMs":1100,"midi":62},{"startMs":22800,"durationMs":550,"midi":60},{"startMs":23400,"durationMs":550,"midi":60},{"startMs":24000,"durationMs":550,"midi":67},{"startMs":24600,"durationMs":550,"midi":67},{"startMs":25200,"durationMs":550,"midi":69},{"startMs":25800,"durationMs":550,"midi":69},{"startMs":26400,"durationMs":1100,"midi":67},{"startMs":27600,"durationMs":550,"midi":65},{"startMs":28200,"durationMs":550,"midi":65},{"startMs":28800,"durationMs":550,"midi":64},{"startMs":29400,"durationMs":550,"midi":64},{"startMs":30000,"durationMs":550,"midi":62},{"startMs":30600,"durationMs":550,"midi":62},{"startMs":31200,"durationMs":1100,"midi":60}]'::jsonb,
    60, 69, 'demo'
  from song
  on conflict (song_id) do update
    set notes = excluded.notes, range_low = excluded.range_low, range_high = excluded.range_high, source = excluded.source
  returning song_id
)
insert into public.song_line_timings (song_id, line_index, start_ms, chord_times)
select song.id, timing.line_index, timing.start_ms, timing.chord_times::jsonb
from song, (values
  (0, 0, '[0,1200,2400]'),
  (1, 3600, '[3600,6000,7200]'),
  (2, 8400, '[8400,9600,10800,12000]'),
  (3, 13200, '[13200,14400,15600,16800]'),
  (4, 18000, '[18000,19200,20400,21600]'),
  (5, 22800, '[22800,25200,26400]'),
  (6, 27600, '[27600,28800,30000,31200]')
) as timing (line_index, start_ms, chord_times)
on conflict (song_id, line_index) do update
  set start_ms = excluded.start_ms, chord_times = excluded.chord_times;
