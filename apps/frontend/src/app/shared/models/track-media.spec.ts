import { describe, expect, it } from 'vitest';

import {
  coverLetter,
  trackArtist,
  trackCoverUrl,
  trackPreviewUrl,
  trackTitle,
} from './track-media';

describe('PP-06: modulo unico anteprima e copertina dei brani', () => {
  it('normalizza i campi dei tre giochi (Musica, Azzardo, Karaoke)', () => {
    expect(trackPreviewUrl({ previewUrl: ' /media/music/a.m4a ' })).toBe('/media/music/a.m4a');
    expect(trackPreviewUrl({ file: '/media/music/b.m4a' })).toBe('/media/music/b.m4a');
    expect(trackPreviewUrl({})).toBe('');
    expect(trackCoverUrl({ albumCover: '/media/covers/a.jpg' })).toBe('/media/covers/a.jpg');
    expect(trackCoverUrl({ coverUrl: ' /media/covers/b.jpg ' })).toBe('/media/covers/b.jpg');
    expect(trackCoverUrl({ albumCover: '' })).toBe('');
    expect(trackTitle({ title: 'Imagine', titolo: 'Imagine IT' })).toBe('Imagine');
    expect(trackTitle({ titolo: 'La solitudine' })).toBe('La solitudine');
    expect(trackArtist({ artist: 'John Lennon' })).toBe('John Lennon');
    expect(trackArtist({ artista: 'Laura Pausini' })).toBe('Laura Pausini');
    expect(coverLetter({ title: 'Imagine' })).toBe('I');
    expect(coverLetter({ titolo: 'La solitudine' })).toBe('L');
    expect(coverLetter({})).toBe('A');
  });
});
