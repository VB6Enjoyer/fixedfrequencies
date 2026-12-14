import { COVER_STYLES, INK_TYPES, PAPER_TYPES, PHOTO_SHAPES } from '../data/style-overrides';
import {
  createImageEntry,
  createLyric,
  createSong,
  duplicateSong,
  fieldText,
  imagePaths,
  linkText,
  moveItem,
  setFlag,
  setLink,
  setOptionalText,
  setTags,
  setYear,
  tagsText,
  type Draft,
  type Entry,
  type SongEntry,
} from './draft';
import {
  button,
  checkboxField,
  dragHandle,
  itemControls,
  type ItemControlsOptions,
  readableChoice,
  selectField,
  textAreaField,
  textField,
  uniqueId,
  type Choice,
} from './fields';
import type { ImageFolder, NewImages } from './new-images';
import { makeReorderable } from './reorder';

export interface FormContext {
  draft: Draft;
  newImages: NewImages;
  /** Where to show the image at a content-folder path from. */
  imageUrl: (path: string) => string;
  /** A field changed. */
  edited: () => void;
  /** An item was added, moved or removed: redraw, then focus the control with this key. */
  restructured: (focusKey: string) => void;
  /** Songs shown unfolded, so they stay that way when the form is redrawn. */
  openSongs: WeakSet<SongEntry>;
  confirm: (message: string) => boolean;
}

const PAPER_CHOICES: Choice[] = [
  { value: '', label: 'Picked from the words' },
  ...PAPER_TYPES.map((paper) => ({ value: paper, label: readableChoice(paper) })),
];
const INK_CHOICES: Choice[] = [
  { value: '', label: 'Picked from the words' },
  ...INK_TYPES.map((ink) => ({ value: ink, label: readableChoice(ink) })),
];
const COVER_STYLE_CHOICES: Choice[] = [
  { value: '', label: 'Picked from the song' },
  ...COVER_STYLES.map((style) => ({ value: style, label: readableChoice(style) })),
];
const SHAPE_CHOICES: Choice[] = [
  { value: '', label: 'Square (the default)' },
  ...PHOTO_SHAPES.filter((shape) => shape !== 'square').map((shape) => ({
    value: shape,
    label: readableChoice(shape),
  })),
];

/** The whole form: site settings, songs with their lyrics, stickers and photos. */
export function renderForm(context: FormContext): HTMLElement[] {
  return [
    siteSection(context),
    songsSection(context),
    stickersSection(context),
    photosSection(context),
  ];
}

function section(title: string, ...children: HTMLElement[]): HTMLElement {
  const element = document.createElement('section');
  element.className = 'form-section';
  const heading = document.createElement('h2');
  heading.id = uniqueId('section');
  heading.textContent = title;
  element.setAttribute('aria-labelledby', heading.id);
  element.append(heading, ...children);
  return element;
}

function siteSection({ draft, edited }: FormContext): HTMLElement {
  const site = draft.site;
  const optional = (key: string) => (value: string) => {
    setOptionalText(site, key, value);
    edited();
  };
  return section(
    'Site',
    textField({
      label: 'Title',
      key: 'site.title',
      value: fieldText(site, 'title'),
      onInput: (value) => {
        site['title'] = value;
        edited();
      },
      hint: 'Shown at the top of the wall and in the browser tab.',
    }),
    textAreaField({
      label: 'Description',
      key: 'site.description',
      rows: 2,
      value: fieldText(site, 'description'),
      onInput: optional('description'),
      hint: 'A sentence or two about the wall, for the about note and link previews.',
    }),
    textField({
      label: 'Published at',
      key: 'site.url',
      value: fieldText(site, 'url'),
      onInput: optional('url'),
      placeholder: 'https://you.github.io/my-wall/',
      hint: 'Where the wall is published. Needed for the picture in link previews.',
    }),
    textField({
      label: 'Repository',
      key: 'site.repository',
      value: fieldText(site, 'repository'),
      onInput: optional('repository'),
      placeholder: 'https://github.com/you/my-wall',
      hint: 'Your copy of the site on GitHub, linked as "Make your own".',
    }),
    textField({
      label: 'Language of translations',
      key: 'site.translationLanguage',
      value: fieldText(site, 'translationLanguage'),
      onInput: optional('translationLanguage'),
      placeholder: 'en',
      hint: 'A language code, like en or es. English when left empty.',
    }),
    checkboxField({
      label: 'Shuffle on every visit',
      key: 'site.shuffle',
      checked: site['shuffle'] === true,
      onChange: (checked) => {
        setFlag(site, 'shuffle', checked);
        edited();
      },
      hint: 'Songs, stickers and photos come in a new order each time the wall opens. A song’s lyrics stay together. The preview keeps the file’s order.',
    }),
    checkboxField({
      label: 'Drop notes onto the wall while scrolling',
      key: 'site.dropIn',
      checked: site['dropIn'] === true,
      onChange: (checked) => {
        setFlag(site, 'dropIn', checked);
        edited();
      },
      hint: 'Each scrap and picture drops onto the wall as it scrolls into view. Off, everything is already there, which scrolls more smoothly on slower computers.',
    }),
    checkboxField({
      label: 'Let visitors filter by tag',
      key: 'site.tagFilter',
      checked: site['tagFilter'] === true,
      onChange: (checked) => {
        setFlag(site, 'tagFilter', checked);
        edited();
      },
      hint: 'Adds a list of every tag under the title, with its number of lyrics, to tick or untick.',
    }),
  );
}

function songsSection(context: FormContext): HTMLElement {
  const { draft, restructured, openSongs } = context;
  const list = document.createElement('div');
  list.className = 'item-list';
  list.append(...draft.songs.map((song, index) => songItem(context, song, index)));
  reorderable(context, list, draft.songs, 'songs');
  const add = button('Add a song', 'songs.add', () => {
    const song = createSong();
    draft.songs.push(song);
    openSongs.add(song);
    restructured(`songs.${draft.songs.length - 1}.title`);
  });
  add.className = 'button--add';
  return section('Songs', list, add);
}

function songItem(context: FormContext, song: SongEntry, index: number): HTMLElement {
  const { draft, edited, restructured, openSongs, confirm } = context;
  const key = `songs.${index}`;
  const details = document.createElement('details');
  details.className = 'item item--song';
  const row = document.createElement('div');
  row.className = 'item-row';
  details.open = openSongs.has(song);
  details.addEventListener('toggle', () => {
    if (details.open) openSongs.add(song);
    else openSongs.delete(song);
  });

  const summary = document.createElement('summary');
  const describe = () => {
    const title = fieldText(song, 'title').trim() || 'New song';
    const artist = fieldText(song, 'artist').trim();
    const count = song.lyrics.length;
    summary.textContent = `${index + 1}. ${title}${artist === '' ? '' : ` · ${artist}`} (${count} ${count === 1 ? 'lyric' : 'lyrics'})`;
  };
  describe();

  const required = (field: string) => (value: string) => {
    song[field] = value;
    describe();
    edited();
  };
  const optional = (field: string) => (value: string) => {
    setOptionalText(song, field, value);
    edited();
  };
  const name = `song ${index + 1}`;

  const lyrics = document.createElement('div');
  lyrics.className = 'item-list';
  lyrics.append(...song.lyrics.map((_, lyricIndex) => lyricItem(context, song, index, lyricIndex)));
  reorderable(context, lyrics, song.lyrics, `${key}.lyrics`);
  const addLyric = button('Add a lyric', `${key}.lyrics.add`, () => {
    song.lyrics.push(createLyric());
    restructured(`${key}.lyrics.${song.lyrics.length - 1}.text`);
  });
  addLyric.className = 'button--add';

  details.append(
    summary,
    itemControls({
      ...moveOptions(context, draft.songs, 'songs', index, name),
      onDuplicate: () => {
        const copy = duplicateSong(song);
        draft.songs.splice(index + 1, 0, copy);
        openSongs.add(copy);
        restructured(`songs.${index + 1}.title`);
      },
      onRemove: () => {
        const label = fieldText(song, 'title').trim() || name;
        if (!confirm(`Remove "${label}" and its lyrics?`)) return;
        draft.songs.splice(index, 1);
        restructured('songs.add');
      },
    }),
    fieldRow(
      textField({
        label: 'Title',
        key: `${key}.title`,
        value: fieldText(song, 'title'),
        onInput: required('title'),
      }),
      textField({
        label: 'Artist',
        key: `${key}.artist`,
        value: fieldText(song, 'artist'),
        onInput: required('artist'),
      }),
    ),
    fieldRow(
      textField({
        label: 'Album',
        key: `${key}.album`,
        value: fieldText(song, 'album'),
        onInput: optional('album'),
      }),
      textField({
        label: 'Year',
        key: `${key}.year`,
        value: fieldText(song, 'year'),
        onInput: (value) => {
          setYear(song, value);
          edited();
        },
        placeholder: '1998',
      }),
    ),
    imageField(context, song, {
      label: 'Album cover',
      name: `the cover of ${name}`,
      key: `${key}.cover`,
      field: 'cover',
      folder: 'covers',
      hint: 'Shown beside the song’s first lyric.',
    }),
    selectField({
      label: 'Cover style',
      key: `${key}.coverStyle`,
      value: fieldText(song, 'coverStyle'),
      choices: COVER_STYLE_CHOICES,
      onInput: optional('coverStyle'),
      hint: 'An instant photo has the album name, or else the song title, written under it.',
    }),
    fieldRow(
      textField({
        label: 'Spotify link',
        key: `${key}.spotify`,
        value: linkText(song, 'spotify'),
        onInput: (value) => {
          setLink(song, 'spotify', value);
          edited();
        },
        placeholder: 'https://open.spotify.com/track/…',
      }),
      textField({
        label: 'YouTube link',
        key: `${key}.youtube`,
        value: linkText(song, 'youtube'),
        onInput: (value) => {
          setLink(song, 'youtube', value);
          edited();
        },
        placeholder: 'https://www.youtube.com/watch?v=…',
      }),
    ),
    lyrics,
    addLyric,
  );
  row.append(dragHandle(moveOptions(context, draft.songs, 'songs', index, name)), details);
  return row;
}

function lyricItem(
  context: FormContext,
  song: SongEntry,
  songIndex: number,
  index: number,
): HTMLElement {
  const { edited, restructured } = context;
  const lyric = song.lyrics[index]!;
  const key = `songs.${songIndex}.lyrics.${index}`;
  const optional = (field: string) => (value: string) => {
    setOptionalText(lyric, field, value);
    edited();
  };
  const name = `lyric ${index + 1} of song ${songIndex + 1}`;
  return fieldset(
    `Lyric ${index + 1}`,
    'item item--lyric',
    itemToolbar(
      dragHandle(moveOptions(context, song.lyrics, `songs.${songIndex}.lyrics`, index, name)),
      itemControls({
        ...moveOptions(context, song.lyrics, `songs.${songIndex}.lyrics`, index, name),
        onRemove: () => {
          song.lyrics.splice(index, 1);
          restructured(`songs.${songIndex}.lyrics.add`);
        },
      }),
    ),
    textAreaField({
      label: 'Words',
      key: `${key}.text`,
      rows: 4,
      value: fieldText(lyric, 'text'),
      onInput: (value) => {
        lyric['text'] = value;
        edited();
      },
      hint: 'Line breaks are kept. Keep it short: a few lines.',
    }),
    fieldRow(
      textField({
        label: 'Language',
        key: `${key}.lang`,
        value: fieldText(lyric, 'lang'),
        onInput: optional('lang'),
        hint: 'A code like es or pt-BR. Leave empty for English.',
      }),
      textField({
        label: 'Tags',
        key: `${key}.tags`,
        value: tagsText(lyric),
        onInput: (value) => {
          setTags(lyric, value);
          edited();
        },
        hint: 'Separated by commas.',
      }),
    ),
    textAreaField({
      label: 'Translation',
      key: `${key}.translation`,
      rows: 3,
      value: fieldText(lyric, 'translation'),
      onInput: optional('translation'),
      hint: 'Shown on the back of the scrap.',
    }),
    fieldRow(
      selectField({
        label: 'Paper',
        key: `${key}.paper`,
        value: fieldText(lyric, 'paper'),
        choices: PAPER_CHOICES,
        onInput: optional('paper'),
      }),
      selectField({
        label: 'Pen',
        key: `${key}.ink`,
        value: fieldText(lyric, 'ink'),
        choices: INK_CHOICES,
        onInput: optional('ink'),
      }),
    ),
    hintParagraph(
      'Paper and pen are picked from the words unless you choose them, so they can change as you type.',
    ),
    checkboxField({
      label: 'Hide on the site',
      key: `${key}.hidden`,
      checked: lyric['hidden'] === true,
      onChange: (checked) => {
        setFlag(lyric, 'hidden', checked);
        edited();
      },
      hint: 'Stays in the file, so you can bring it back later.',
    }),
  );
}

function stickersSection(context: FormContext): HTMLElement {
  const { draft, restructured } = context;
  const list = document.createElement('div');
  list.className = 'item-list';
  list.append(
    ...draft.stickers.map((sticker, index) =>
      fieldset(
        `Sticker ${index + 1}`,
        'item',
        imageListControls(context, draft.stickers, index, 'stickers', `sticker ${index + 1}`),
        imageField(context, sticker, {
          label: 'Image',
          name: `sticker ${index + 1}`,
          key: `stickers.${index}.src`,
          field: 'src',
          folder: 'stickers',
          hint: 'A PNG or SVG with a see-through background looks best.',
        }),
        descriptionField(context, sticker, `stickers.${index}.alt`),
      ),
    ),
  );
  reorderable(context, list, draft.stickers, 'stickers');
  const add = button('Add a sticker', 'stickers.add', () => {
    draft.stickers.push(createImageEntry());
    restructured(`stickers.${draft.stickers.length - 1}.src.choose`);
  });
  add.className = 'button--add';
  return section('Stickers', list, add);
}

function photosSection(context: FormContext): HTMLElement {
  const { draft, restructured, edited } = context;
  const list = document.createElement('div');
  list.className = 'item-list';
  list.append(
    ...draft.photos.map((photo, index) =>
      fieldset(
        `Photo ${index + 1}`,
        'item',
        imageListControls(context, draft.photos, index, 'photos', `photo ${index + 1}`),
        imageField(context, photo, {
          label: 'Image',
          name: `photo ${index + 1}`,
          key: `photos.${index}.src`,
          field: 'src',
          folder: 'photos',
          hint: 'Cropped to fill the print.',
        }),
        descriptionField(context, photo, `photos.${index}.alt`),
        fieldRow(
          textField({
            label: 'Caption',
            key: `photos.${index}.caption`,
            value: fieldText(photo, 'caption'),
            onInput: (value) => {
              setOptionalText(photo, 'caption', value);
              edited();
            },
            hint: 'Handwritten under the photo. About 20 characters fit.',
          }),
          selectField({
            label: 'Shape',
            key: `photos.${index}.shape`,
            value: fieldText(photo, 'shape'),
            choices: SHAPE_CHOICES,
            onInput: (value) => {
              setOptionalText(photo, 'shape', value);
              edited();
            },
          }),
        ),
      ),
    ),
  );
  reorderable(context, list, draft.photos, 'photos');
  const add = button('Add a photo', 'photos.add', () => {
    draft.photos.push(createImageEntry());
    restructured(`photos.${draft.photos.length - 1}.src.choose`);
  });
  add.className = 'button--add';
  return section('Photos', list, add);
}

function imageListControls(
  context: FormContext,
  list: Entry[],
  index: number,
  listKey: 'stickers' | 'photos',
  name: string,
): HTMLElement {
  const { restructured } = context;
  const move = moveOptions(context, list, listKey, index, name);
  return itemToolbar(
    dragHandle(move),
    itemControls({
      ...move,
      onDuplicate: () => {
        list.splice(index + 1, 0, structuredClone(list[index]!));
        restructured(`${listKey}.${index + 1}.src`);
      },
      onRemove: () => {
        list.splice(index, 1);
        restructured(`${listKey}.add`);
      },
    }),
  );
}

/** What every list item's move controls need: its name and place, and how to move it. */
function moveOptions(
  { restructured }: FormContext,
  list: unknown[],
  listKey: string,
  index: number,
  name: string,
): Pick<ItemControlsOptions, 'name' | 'listKey' | 'index' | 'count' | 'onMove'> {
  return {
    name,
    listKey,
    index,
    count: list.length,
    onMove: (to, focusKey) => {
      moveItem(list, index, to);
      restructured(focusKey);
    },
  };
}

/** Lets a list's items be dragged into a new order, keeping the draft's list in step. */
function reorderable(
  { restructured }: FormContext,
  element: HTMLElement,
  list: unknown[],
  listKey: string,
): void {
  makeReorderable(element, (from, to) => {
    moveItem(list, from, to);
    restructured(`${listKey}.${to}.handle`);
  });
}

function itemToolbar(handle: HTMLElement, controls: HTMLElement): HTMLElement {
  const toolbar = document.createElement('div');
  toolbar.className = 'item-toolbar';
  toolbar.append(handle, controls);
  return toolbar;
}

function descriptionField({ edited }: FormContext, entry: Entry, key: string): HTMLElement {
  return textField({
    label: 'Description',
    key,
    value: fieldText(entry, 'alt'),
    onInput: (value) => {
      entry['alt'] = value;
      edited();
    },
    hint: 'Read out by screen readers. Leave empty if it is only decoration.',
  });
}

interface ImageFieldOptions {
  label: string;
  /** What the image is for, as a person would say it: "the cover of song 2". */
  name: string;
  key: string;
  /** The entry's field holding the image's path. */
  field: string;
  folder: ImageFolder;
  hint: string;
}

/**
 * An image's path in the content folder or its https link, with a button to pick an image
 * from the computer (which fills in the path) and a thumbnail of what's there.
 */
function imageField(context: FormContext, entry: Entry, options: ImageFieldOptions): HTMLElement {
  const { draft, newImages, imageUrl, edited } = context;
  // A cover can be left out; a sticker or photo needs its image.
  const isOptional = options.field === 'cover';
  const thumbnail = document.createElement('img');
  thumbnail.className = 'image-field__thumbnail';
  thumbnail.alt = '';
  // Linked images are fetched from their own site: don't tell it which page is asking.
  thumbnail.referrerPolicy = 'no-referrer';
  thumbnail.addEventListener('error', () => (thumbnail.hidden = true));
  const showThumbnail = (path: string) => {
    thumbnail.hidden = path.trim() === '';
    if (!thumbnail.hidden) thumbnail.src = imageUrl(path.trim());
  };

  const wrapper = textField({
    label: options.label,
    key: options.key,
    value: fieldText(entry, options.field),
    onInput: (value) => {
      if (isOptional) setOptionalText(entry, options.field, value);
      else entry[options.field] = value;
      showThumbnail(value);
      edited();
    },
    placeholder: `${options.folder}/…`,
    hint: `${options.hint} Pick one from your computer, type the path of one already in the content folder, or paste a link starting with https://.`,
  });
  wrapper.classList.add('image-field');
  const pathInput = wrapper.querySelector('input')!;

  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = 'image/*';
  picker.hidden = true;
  picker.dataset['key'] = `${options.key}.file`;
  picker.addEventListener('change', () => {
    const file = picker.files?.[0];
    if (file === undefined) return;
    const path = newImages.add(options.folder, file, imagePaths(draft));
    entry[options.field] = path;
    pathInput.value = path;
    showThumbnail(path);
    picker.value = '';
    edited();
  });
  const choose = button('Choose image…', `${options.key}.choose`, () => picker.click());
  choose.setAttribute('aria-label', `Choose image for ${options.name}`);

  const row = document.createElement('div');
  row.className = 'image-field__row';
  pathInput.replaceWith(row);
  row.append(thumbnail, pathInput, choose, picker);
  showThumbnail(pathInput.value);
  return wrapper;
}

function fieldset(legend: string, className: string, ...children: HTMLElement[]): HTMLElement {
  const element = document.createElement('fieldset');
  element.className = className;
  const legendElement = document.createElement('legend');
  legendElement.textContent = legend;
  element.append(legendElement, ...children);
  return element;
}

function fieldRow(...fields: HTMLElement[]): HTMLElement {
  const row = document.createElement('div');
  row.className = 'field-row';
  row.append(...fields);
  return row;
}

function hintParagraph(text: string): HTMLElement {
  const paragraph = document.createElement('p');
  paragraph.className = 'field__hint';
  paragraph.textContent = text;
  return paragraph;
}
