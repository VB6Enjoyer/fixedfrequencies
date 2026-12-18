/**
 * The content being edited, shaped like `content.json` itself. Fields the editor knows are
 * changed through the form; anything else in a loaded file (even a misspelt field) is kept
 * as it was, so the checks can point it out rather than it silently disappearing.
 */
export type Entry = Record<string, unknown>;

export interface Draft extends Entry {
  site: Entry;
  songs: SongEntry[];
  stickers: Entry[];
  photos: Entry[];
}

export interface SongEntry extends Entry {
  lyrics: Entry[];
}

/** Where `content.json` finds the schema, from `public/content/`. */
export const SCHEMA_PATH = '../../src/data/content.schema.json';

/** A file to start from: a title to fill in and one empty song. */
export function createEmptyDraft(): Draft {
  return {
    $schema: SCHEMA_PATH,
    site: { title: '' },
    songs: [createSong()],
    stickers: [],
    photos: [],
  };
}

export function createSong(): SongEntry {
  return { title: '', artist: '', lyrics: [createLyric()] };
}

export function createLyric(): Entry {
  return { text: '' };
}

/**
 * A copy of a song with its lyrics, titled "(copy)" so its lyrics don't clash with the
 * original's: a lyric is known by its song's title, artist and words.
 */
export function duplicateSong(song: SongEntry): SongEntry {
  const copy = structuredClone(song);
  copy['title'] = `${fieldText(song, 'title')} (copy)`;
  return copy;
}

/** A sticker or photo: both need an image and its description. */
export function createImageEntry(): Entry {
  return { src: '', alt: '' };
}

export type DraftResult = { draft: Draft } | { problems: string[] };

/**
 * Turns parsed `content.json` data into a draft. The data doesn't need to be valid, only
 * shaped so the form can show it: lists where lists belong and groups of fields in them.
 * Missing lists start empty. The data is copied, never changed.
 *
 * @returns the draft, or what stops the file from being edited.
 */
export function toDraft(data: unknown): DraftResult {
  if (!isEntry(data)) {
    return {
      problems: ['The file must be a group of fields in { }, like the sample content.json.'],
    };
  }
  const copy = structuredClone(data);
  const problems: string[] = [];

  const site = copy['site'] ?? {};
  if (!isEntry(site)) problems.push('"site" must be a group of fields in { }.');

  const songs = entryList(copy, 'songs', '"songs"', problems);
  songs.forEach((song, index) => {
    entryList(song, 'lyrics', `Song ${index + 1} › "lyrics"`, problems);
  });
  const stickers = entryList(copy, 'stickers', '"stickers"', problems);
  const photos = entryList(copy, 'photos', '"photos"', problems);

  if (problems.length > 0 || !isEntry(site)) return { problems };
  return {
    draft: { ...copy, site, songs: songs as SongEntry[], stickers, photos },
  };
}

/**
 * Reads `owner[key]` as a list of groups of fields, writing an empty list back if it's
 * missing, and noting a problem if it's something else.
 */
function entryList(owner: Entry, key: string, label: string, problems: string[]): Entry[] {
  const value = owner[key] ?? [];
  if (!Array.isArray(value)) {
    problems.push(`${label} must be a list in [ ].`);
    return [];
  }
  if (!value.every(isEntry)) {
    problems.push(`Every item in ${label} must be a group of fields in { }.`);
    return [];
  }
  owner[key] = value;
  return value;
}

export function isEntry(value: unknown): value is Entry {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** A field's value as text for a form field: empty when it's missing. */
export function fieldText(entry: Entry, key: string): string {
  const value = entry[key];
  if (value === undefined || value === null) return '';
  return typeof value === 'string' ? value : String(value);
}

/**
 * Sets an optional text field, leaving it out of the file when it's emptied, as someone
 * editing the file by hand would.
 */
export function setOptionalText(entry: Entry, key: string, value: string): void {
  if (value === '') delete entry[key];
  else entry[key] = value;
}

/**
 * Sets the year: a number when it's all digits, as the file expects, otherwise the text as
 * typed, so the checks can say what's wrong with it.
 */
export function setYear(song: Entry, value: string): void {
  const trimmed = value.trim();
  if (trimmed === '') delete song['year'];
  else song['year'] = /^\d+$/.test(trimmed) ? Number(trimmed) : value;
}

/** Sets a yes-or-no field, leaving it out of the file when it's no, its usual value. */
export function setFlag(entry: Entry, key: string, on: boolean): void {
  if (on) entry[key] = true;
  else delete entry[key];
}

/** Tags are typed as a comma-separated list. */
export function tagsText(lyric: Entry): string {
  const tags = lyric['tags'];
  return Array.isArray(tags) ? tags.map(String).join(', ') : fieldText(lyric, 'tags');
}

export function setTags(lyric: Entry, value: string): void {
  const tags = value
    .split(',')
    .map((tag) => tag.trim())
    .filter((tag) => tag !== '');
  if (tags.length === 0) delete lyric['tags'];
  else lyric['tags'] = tags;
}

export type LinkKind = 'spotify' | 'youtube';

export function linkText(song: Entry, kind: LinkKind): string {
  const links = song['links'];
  return isEntry(links) ? fieldText(links, kind) : '';
}

/** Sets one listening link, leaving `links` out altogether once both are empty. */
export function setLink(song: Entry, kind: LinkKind, value: string): void {
  const links = isEntry(song['links']) ? song['links'] : {};
  setOptionalText(links, kind, value);
  if (Object.keys(links).length === 0) delete song['links'];
  else song['links'] = links;
}

/** Every image path the draft uses, for naming new images so they don't clash. */
export function imagePaths(draft: Draft): Set<string> {
  const paths = [
    ...draft.songs.map((song) => song['cover']),
    ...draft.stickers.map((sticker) => sticker['src']),
    ...draft.photos.map((photo) => photo['src']),
  ];
  return new Set(paths.filter((path): path is string => typeof path === 'string' && path !== ''));
}

/** Moves the item at `from` to `to` in place; out-of-range moves do nothing. */
export function moveItem<T>(list: T[], from: number, to: number): void {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return;
  const [item] = list.splice(from, 1);
  list.splice(to, 0, item!);
}
