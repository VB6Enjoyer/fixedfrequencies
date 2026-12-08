import Ajv, { type ErrorObject, type ValidateFunction } from 'ajv';
import { ContentError } from './content-error';
import schema from './content.schema.json';
import type { RawContent } from './types';

/**
 * Custom schema keyword holding a plain-language explanation for when a value is invalid.
 * Editors ignore it; we use it to explain pattern and type failures in human terms.
 */
const ERROR_HINT_KEYWORD = 'errorHint';

const LOCATION_SEPARATOR = ' › ';

/** Lists whose items get a friendly label ("lyric 2") instead of a bare index. */
const LIST_FIELDS = new Set(['songs', 'lyrics', 'stickers', 'photos', 'tags']);

const TYPE_DESCRIPTIONS: Record<string, string> = {
  string: 'text in quotes',
  integer: 'a whole number',
  number: 'a number',
  boolean: 'true or false',
  array: 'a list in [ ]',
  object: 'a group of fields in { }',
};

let compiledValidator: ValidateFunction<RawContent> | undefined;

function getValidator(): ValidateFunction<RawContent> {
  if (!compiledValidator) {
    const ajv = new Ajv({ allErrors: true, verbose: true });
    ajv.addVocabulary([ERROR_HINT_KEYWORD]);
    compiledValidator = ajv.compile<RawContent>(schema);
  }
  return compiledValidator;
}

/**
 * Checks parsed `content.json` data against the content schema.
 *
 * @returns the same data, typed as {@link RawContent}.
 * @throws {ContentError} listing every problem found, each naming the song/lyric affected.
 */
export function validateContent(data: unknown): RawContent {
  const validator = getValidator();
  if (validator(data)) {
    return data;
  }
  const problems = (validator.errors ?? []).map((error) => describeError(error, data));
  throw new ContentError([...new Set(problems)]);
}

function describeError(error: ErrorObject, data: unknown): string {
  return `${describeLocation(error.instancePath, data)}: ${describeProblem(error)}`;
}

function describeProblem(error: ErrorObject): string {
  if (error.keyword === 'required') {
    return `is missing "${String(error.params['missingProperty'])}"`;
  }
  if (error.keyword === 'additionalProperties') {
    return `has an unknown field "${String(error.params['additionalProperty'])}" (check the spelling)`;
  }

  const hint: unknown = (error.parentSchema as Record<string, unknown> | undefined)?.[
    ERROR_HINT_KEYWORD
  ];
  if (typeof hint === 'string') {
    return hint;
  }

  switch (error.keyword) {
    case 'type': {
      const expected = String(error.params['type']);
      return `must be ${TYPE_DESCRIPTIONS[expected] ?? expected}`;
    }
    case 'minLength':
      return 'must not be empty';
    case 'minItems': {
      const limit = Number(error.params['limit']);
      return `must have at least ${limit} ${limit === 1 ? 'entry' : 'entries'}`;
    }
    case 'uniqueItems':
      return 'has duplicate entries';
    default:
      return error.message ?? 'is invalid';
  }
}

/**
 * Turns a JSON pointer like `/songs/2/lyrics/0/text` into
 * `Song 3 ("Title" by Artist) › lyric 1 › "text"`.
 */
export function describeLocation(instancePath: string, data: unknown): string {
  const tokens = instancePath
    .split('/')
    .slice(1)
    .map((token) => token.replace(/~1/g, '/').replace(/~0/g, '~'));
  if (tokens.length === 0) {
    return 'The content file';
  }

  const labels: string[] = [];
  tokens.forEach((token, index) => {
    const previous = tokens[index - 1];
    const next = tokens[index + 1];
    if (isIndex(token)) {
      labels.push(describeListItem(previous, Number(token), data));
    } else if (next !== undefined && isIndex(next) && LIST_FIELDS.has(token)) {
      // The list name is folded into the next label ("lyric 2"), so skip it here.
    } else if (token === 'site' && index === 0) {
      labels.push('site settings');
    } else {
      labels.push(`"${token}"`);
    }
  });

  const location = labels.join(LOCATION_SEPARATOR);
  return location.charAt(0).toUpperCase() + location.slice(1);
}

function isIndex(token: string): boolean {
  return /^\d+$/.test(token);
}

function describeListItem(listName: string | undefined, index: number, data: unknown): string {
  const position = index + 1;
  switch (listName) {
    case 'songs':
      return describeSong(data, index);
    case 'lyrics':
      return `lyric ${position}`;
    case 'stickers':
      return `sticker ${position}`;
    case 'photos':
      return `photo ${position}`;
    case 'tags':
      return `tag ${position}`;
    default:
      return `item ${position}`;
  }
}

function describeSong(data: unknown, index: number): string {
  const label = `song ${index + 1}`;
  const song = getProperty(getProperty(data, 'songs'), index);
  const title = getProperty(song, 'title');
  const artist = getProperty(song, 'artist');
  if (typeof title !== 'string' || title.trim() === '') {
    return label;
  }
  if (typeof artist !== 'string' || artist.trim() === '') {
    return `${label} ("${title}")`;
  }
  return `${label} ("${title}" by ${artist})`;
}

function getProperty(value: unknown, key: string | number): unknown {
  if (typeof value !== 'object' || value === null) {
    return undefined;
  }
  return (value as Record<string | number, unknown>)[key];
}
