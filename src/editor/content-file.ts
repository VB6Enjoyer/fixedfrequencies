import schema from '../data/content.schema.json';
import { isEntry, type Draft, type Entry } from './draft';

/** The repository's Prettier width: the file comes out already formatted the way it checks. */
const PRINT_WIDTH = 100;
const INDENT = '  ';

// Field order follows the schema, which is also the order the guide and sample use.
const ROOT_ORDER = ['$schema', ...Object.keys(schema.properties)];
const SITE_ORDER = Object.keys(schema.properties.site.properties);
const SONG_ORDER = Object.keys(schema.definitions.song.properties);
const LINK_ORDER = Object.keys(schema.definitions.song.properties.links.properties);
const LYRIC_ORDER = Object.keys(schema.definitions.lyric.properties);
const STICKER_ORDER = Object.keys(schema.definitions.sticker.properties);
const PHOTO_ORDER = Object.keys(schema.definitions.photo.properties);

/**
 * The draft as `content.json` data: fields in the usual order (any unknown ones after),
 * and the optional sticker and photo lists left out when they're empty.
 */
export function toContentData(draft: Draft): Entry {
  const { stickers, photos, ...rest } = draft;
  return ordered(
    {
      ...rest,
      site: ordered(draft.site, SITE_ORDER),
      songs: draft.songs.map((song) => {
        const links = song['links'];
        return ordered(
          {
            ...song,
            ...(isEntry(links) && { links: ordered(links, LINK_ORDER) }),
            lyrics: song.lyrics.map((lyric) => ordered(lyric, LYRIC_ORDER)),
          },
          SONG_ORDER,
        );
      }),
      ...(stickers.length > 0 && {
        stickers: stickers.map((sticker) => ordered(sticker, STICKER_ORDER)),
      }),
      ...(photos.length > 0 && { photos: photos.map((photo) => ordered(photo, PHOTO_ORDER)) }),
    },
    ROOT_ORDER,
  );
}

/** The draft as the text of `content.json`, ending with a newline. */
export function serializeContent(draft: Draft): string {
  return `${formatJson(toContentData(draft), '', 0)}\n`;
}

function ordered(entry: Entry, order: readonly string[]): Entry {
  const known = order.filter((key) => key in entry);
  const unknown = Object.keys(entry).filter((key) => !order.includes(key));
  return Object.fromEntries([...known, ...unknown].map((key) => [key, entry[key]]));
}

/**
 * Formats JSON as Prettier does for this file: groups of fields one per line, and lists of
 * plain values (like tags) on one line when they fit, one per line when they don't.
 *
 * @param indent the current line's indentation.
 * @param besideValue how many other characters share the value's line (a field name before
 *   it, a comma after it), not counting the indentation.
 */
function formatJson(value: unknown, indent: string, besideValue: number): string {
  if (Array.isArray(value)) return formatList(value, indent, besideValue);
  if (isEntry(value)) return formatEntry(value, indent);
  return JSON.stringify(value) ?? 'null';
}

function formatEntry(entry: Entry, indent: string): string {
  const keys = Object.keys(entry);
  if (keys.length === 0) return '{}';
  const inner = indent + INDENT;
  const lines = keys.map((key, index) => {
    const label = `${JSON.stringify(key)}: `;
    const comma = index < keys.length - 1 ? ',' : '';
    return `${inner}${label}${formatJson(entry[key], inner, label.length + comma.length)}${comma}`;
  });
  return `{\n${lines.join('\n')}\n${indent}}`;
}

function formatList(list: unknown[], indent: string, besideValue: number): string {
  if (list.length === 0) return '[]';
  const allPlain = list.every((item) => typeof item !== 'object' || item === null);
  if (allPlain) {
    const oneLine = `[${list.map((item) => JSON.stringify(item)).join(', ')}]`;
    if (indent.length + besideValue + oneLine.length <= PRINT_WIDTH) return oneLine;
  }
  const inner = indent + INDENT;
  const lines = list.map((item, index) => {
    const comma = index < list.length - 1 ? ',' : '';
    return `${inner}${formatJson(item, inner, comma.length)}${comma}`;
  });
  return `[\n${lines.join('\n')}\n${indent}]`;
}
