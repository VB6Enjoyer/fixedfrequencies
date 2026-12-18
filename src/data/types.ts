import type { CoverStyle, InkType, PaperType, PhotoShape } from './style-overrides';

/**
 * Shape of `content.json` exactly as written by hand. Mirrors `content.schema.json`;
 * keep the two in sync.
 */
export interface RawContent {
  site: RawSite;
  songs: RawSong[];
  stickers?: RawSticker[];
  photos?: RawPhoto[];
}

export interface RawSite {
  title: string;
  translationLanguage?: string;
  description?: string;
  repository?: string;
  url?: string;
  shuffle?: boolean;
  dropIn?: boolean;
  tagFilter?: boolean;
}

export interface RawSong {
  title: string;
  artist: string;
  album?: string;
  year?: number;
  cover?: string;
  coverStyle?: CoverStyle;
  links?: SongLinks;
  lyrics: RawLyric[];
}

export interface RawLyric {
  text: string;
  lang?: string;
  translation?: string;
  tags?: string[];
  paper?: PaperType;
  ink?: InkType;
  hidden?: boolean;
}

export interface RawSticker {
  src: string;
  alt: string;
}

export interface RawPhoto {
  src: string;
  alt: string;
  caption?: string;
  shape?: PhotoShape;
}

/** Listening links for a song. Always `https:` URLs. */
export interface SongLinks {
  spotify?: string;
  youtube?: string;
}

/** Content after validation and normalization: what the site renders. */
export interface Content {
  site: Site;
  /** Every lyric from every song, in file order. */
  lyrics: Lyric[];
  stickers: Sticker[];
  photos: Photo[];
}

export interface Site {
  title: string;
  translationLanguage: string;
  /** What the site is, in a sentence or two. */
  description: string;
  /** Where to copy the site from (an `https:` URL). */
  repositoryUrl: string;
  /** Where the site is published, if the author said. Always an `https:` URL. */
  url?: string;
  /** Whether songs, stickers and photos come in a new order on every visit. */
  shuffle: boolean;
  /** Whether scraps and pictures drop onto the wall as they scroll into view. */
  dropIn: boolean;
  /** Whether visitors can choose which tags' lyrics to show. */
  tagFilter: boolean;
}

export interface Song {
  title: string;
  artist: string;
  album?: string;
  year?: number;
  /** Absolute URL of the cover image. */
  coverUrl?: string;
  /** Author-chosen look for the cover; themes pick one when absent. */
  coverStyle?: CoverStyle;
  links: SongLinks;
}

export interface Lyric {
  /** Stable, URL-safe identifier, used for deep links and seeded styling. */
  id: string;
  text: string;
  lang?: string;
  translation?: string;
  tags: string[];
  /** Author-chosen paper; themes pick one when absent. */
  paper?: PaperType;
  /** Author-chosen pen or type; themes pick one when absent. */
  ink?: InkType;
  song: Song;
}

export interface Sticker {
  /** Absolute URL of the image. */
  url: string;
  alt: string;
}

/** One of the author's own photos, not tied to a song. */
export interface Photo {
  /** Absolute URL of the image. */
  url: string;
  alt: string;
  caption?: string;
  shape: PhotoShape;
}
