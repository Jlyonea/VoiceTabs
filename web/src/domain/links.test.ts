import { describe, expect, it } from 'vitest';
import { slugify, validateSlug } from './slug';
import { parseYouTubeVideoId } from './youtube';

describe('youtube', () => {
  it('accepts a bare id and the common link formats', () => {
    expect(parseYouTubeVideoId('dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(parseYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10')).toBe('dQw4w9WgXcQ');
    expect(parseYouTubeVideoId('https://youtu.be/dQw4w9WgXcQ?si=abc')).toBe('dQw4w9WgXcQ');
    expect(parseYouTubeVideoId('https://www.youtube.com/embed/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(parseYouTubeVideoId('https://m.youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
  });

  it('rejects other hosts and invalid ids', () => {
    expect(parseYouTubeVideoId('https://example.com/watch?v=dQw4w9WgXcQ')).toBeNull();
    expect(parseYouTubeVideoId('javascript:alert(1)')).toBeNull();
    expect(parseYouTubeVideoId('short')).toBeNull();
  });
});

describe('slug', () => {
  it('removes accents and symbols', () => {
    expect(slugify('Canção Nº 1!')).toBe('cancao-n-1');
    expect(slugify('  Olá, Mundo  ')).toBe('ola-mundo');
  });

  it('rejects invalid and reserved artist slugs', () => {
    expect(validateSlug('ola-mundo', 'artist')).toBeNull();
    expect(validateSlug('Ola', 'song')).not.toBeNull();
    expect(validateSlug('admin', 'artist')).not.toBeNull();
    expect(validateSlug('admin', 'song')).toBeNull();
  });
});
