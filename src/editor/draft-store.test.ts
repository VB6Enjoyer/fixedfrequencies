// @vitest-environment node
// Node's own File survives being stored, as a browser's does; the test DOM's doesn't.
import { IDBFactory } from 'fake-indexeddb';
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { minimalRawContent } from '../test/fixtures';
import { toDraft, type Draft } from './draft';
import { DraftStore } from './draft-store';

const SITE = 'https://me.github.io/wall/content/content.json';
const OTHER_SITE = 'https://me.github.io/other-wall/content/content.json';

let browserStorage: IDBFactory;

beforeEach(() => {
  // A fresh, empty browser storage for every test.
  browserStorage = new IDBFactory();
});

function draft(title = 'Test Site'): Draft {
  const result = toDraft({ ...minimalRawContent(), site: { title } });
  if (!('draft' in result)) throw new Error(result.problems.join('\n'));
  return result.draft;
}

function open(site = SITE): Promise<DraftStore> {
  return DraftStore.open(site, browserStorage);
}

describe('DraftStore', () => {
  it('has nothing to give back before anything is saved', async () => {
    expect(await (await open()).load()).toBeUndefined();
  });

  it('gives back the saved draft, what was being edited, and when', async () => {
    const before = Date.now();
    await (await open()).saveDraft(draft('changed'), 'mine.json', []);

    const saved = await (await open()).load();

    expect(saved?.draft.site['title']).toBe('changed');
    expect(saved?.source).toBe('mine.json');
    expect(saved?.savedAt).toBeGreaterThanOrEqual(before);
  });

  it('gives back the latest save only', async () => {
    const store = await open();
    await store.saveDraft(draft('first'), 'a new file', []);
    await store.saveDraft(draft('second'), 'a new file', []);

    expect((await store.load())?.draft.site['title']).toBe('second');
  });

  it('gives back the pictures the draft uses, as files', async () => {
    const store = await open();
    await store.saveImage('covers/new.png', new File(['pixels'], 'new.png', { type: 'image/png' }));
    await store.saveImage('covers/old.png', new File(['old'], 'old.png'));
    await store.saveDraft(draft(), 'a new file', ['covers/new.png']);

    const images = (await store.load())?.images;

    expect([...(images?.keys() ?? [])]).toEqual(['covers/new.png']);
    expect(await images?.get('covers/new.png')?.text()).toBe('pixels');
  });

  it('keeps each site’s draft apart, though they share one address', async () => {
    await (await open(SITE)).saveDraft(draft('mine'), 'a new file', []);

    expect(await (await open(OTHER_SITE)).load()).toBeUndefined();
  });

  it('forgets the draft and its pictures when cleared, and only that site’s', async () => {
    const store = await open(SITE);
    const other = await open(OTHER_SITE);
    await store.saveImage('photos/me.png', new File(['me'], 'me.png'));
    await store.saveDraft(draft(), 'a new file', ['photos/me.png']);
    await other.saveImage('photos/me.png', new File(['other'], 'me.png'));
    await other.saveDraft(draft(), 'a new file', ['photos/me.png']);

    await store.clear();
    await store.saveDraft(draft(), 'a new file', ['photos/me.png']);

    expect((await store.load())?.images.size).toBe(0);
    expect(await (await other.load())?.images.get('photos/me.png')?.text()).toBe('other');
  });

  it('counts a saved draft it can no longer read as none', async () => {
    const store = await open();
    await store.saveDraft({ ...draft(), songs: 'not a list' } as unknown as Draft, 'x', []);

    expect(await store.load()).toBeUndefined();
  });
});
