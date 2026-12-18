import { describe, expect, it } from 'vitest';
import { mountApp } from './app';
import { ContentError } from './data/content-error';
import { normalizeContent } from './data/normalize';
import { CONTENT_URL, minimalRawContent } from './test/fixtures';

const content = normalizeContent(minimalRawContent(), CONTENT_URL);

describe('mountApp', () => {
  it('renders the site title and every lyric', async () => {
    const root = document.createElement('div');

    await mountApp(root, () => Promise.resolve(content));

    expect(root.querySelector('h1')?.textContent).toBe('Test Site');
    expect(root.querySelectorAll('blockquote')).toHaveLength(1);
  });

  it('gives each lyric its stable ID so deep links can target it', async () => {
    const root = document.createElement('div');

    await mountApp(root, () => Promise.resolve(content));

    expect(root.querySelector(`#${content.lyrics[0]!.id}`)).not.toBeNull();
  });

  it('shows the songs in a new order when the site asks to be shuffled', async () => {
    const raw = minimalRawContent();
    raw.site.shuffle = true;
    raw.songs.push({ title: 'Song Two', artist: 'Artist Two', lyrics: [{ text: 'second song' }] });
    const shuffledSite = normalizeContent(raw, CONTENT_URL);
    const root = document.createElement('div');

    await mountApp(
      root,
      () => Promise.resolve(shuffledSite),
      () => 0,
    );

    expect([...root.querySelectorAll('figure.scrap')].map((scrap) => scrap.id)).toEqual([
      shuffledSite.lyrics[1]!.id,
      shuffledSite.lyrics[0]!.id,
    ]);
  });

  it('keeps the file’s order when the site doesn’t ask to be shuffled', async () => {
    const raw = minimalRawContent();
    raw.songs.push({ title: 'Song Two', artist: 'Artist Two', lyrics: [{ text: 'second song' }] });
    const site = normalizeContent(raw, CONTENT_URL);
    const root = document.createElement('div');

    await mountApp(
      root,
      () => Promise.resolve(site),
      () => 0,
    );

    expect([...root.querySelectorAll('figure.scrap')].map((scrap) => scrap.id)).toEqual(
      site.lyrics.map((lyric) => lyric.id),
    );
  });

  it('replaces whatever the root already contained', async () => {
    const root = document.createElement('div');
    root.innerHTML = '<p id="stale">stale</p>';

    await mountApp(root, () => Promise.resolve(content));

    expect(root.querySelector('#stale')).toBeNull();
  });

  it('shows the content problems when loading fails with a content error', async () => {
    const root = document.createElement('div');

    await mountApp(root, () => Promise.reject(new ContentError(['broken'])));

    expect(root.querySelector('li')?.textContent).toBe('broken');
  });

  it('shows a generic error and rethrows when something unexpected fails', async () => {
    const root = document.createElement('div');
    const bug = new Error('bug');

    await expect(mountApp(root, () => Promise.reject(bug))).rejects.toBe(bug);
    expect(root.querySelector('h1')?.textContent).toBe('The page failed to load');
  });
});
