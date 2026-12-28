import type { SongDetails } from '../api/types';
import { DEMO_SONG_DETAILS } from './demoCatalog';
import { buildDemoCatalog, parseLocalSong, type LocalSong } from './localSong';

// Files in ./local are ignored by git: unlicensed lyrics stay on the developer machine only.
const sheetFiles = import.meta.glob<string>('./local/*.chordpro', { eager: true, query: '?raw', import: 'default' });
const melodyFiles = import.meta.glob<unknown>('./local/*.melody.json', { eager: true, import: 'default' });

function loadLocalSongs(): LocalSong[] {
  const songs: LocalSong[] = [];
  for (const [path, source] of Object.entries(sheetFiles).sort(([a], [b]) => a.localeCompare(b))) {
	const fileName = path.replace('./local/', '');
	try {
	  const { song, warnings } = parseLocalSong(source, melodyFiles[path.replace(/\.chordpro$/, '.melody.json')]);
	  for (const warning of warnings) {
		console.warn(`[VoiceTabs] ${fileName}: ${warning}`);
	  }
	  songs.push(song);
	} catch (error) {
	  console.error(`[VoiceTabs] ${fileName} ignorado: ${error instanceof Error ? error.message : String(error)}`);
	}
  }
  return songs;
}

/** Songs available in demo mode: the public-domain demo song plus the local files. */
export const DEMO_SONGS: SongDetails[] = buildDemoCatalog([DEMO_SONG_DETAILS], loadLocalSongs());
