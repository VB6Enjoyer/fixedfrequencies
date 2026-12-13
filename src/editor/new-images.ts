/** Content-folder subfolders each kind of image goes in, as in the sample content. */
export type ImageFolder = 'covers' | 'stickers' | 'photos';

const FALLBACK_NAME = 'image';

/**
 * Images picked in the editor that aren't in the site's content folder yet. Each gets a
 * path there (like `covers/my-album.jpg`) for `content.json`, and goes into the download
 * so it can be uploaded to that path.
 */
export class NewImages {
  private readonly files = new Map<string, File>();
  private readonly previewUrls = new Map<string, string>();

  /**
   * Adds a picked image and returns its path: the file's name, made safe for a web address,
   * in the given folder. If that path is taken, a number is added (`star-2.png`).
   *
   * @param takenPaths image paths the content already uses.
   */
  add(folder: ImageFolder, file: File, takenPaths: ReadonlySet<string>): string {
    const { stem, extension } = splitName(safeFileName(file.name));
    let path = `${folder}/${stem}${extension}`;
    for (let copy = 2; takenPaths.has(path) || this.files.has(path); copy++) {
      path = `${folder}/${stem}-${copy}${extension}`;
    }
    this.files.set(path, file);
    return path;
  }

  /** Puts back an image picked in an earlier visit, at the path it had then. */
  restore(path: string, file: File): void {
    this.files.set(path, file);
  }

  /** Whether `path` names an image picked here. */
  has(path: string): boolean {
    return this.files.has(path);
  }

  /** An address the browser can show the picked image from, while the page is open. */
  previewUrl(path: string): string | undefined {
    const file = this.files.get(path);
    if (file === undefined) return undefined;
    let url = this.previewUrls.get(path);
    if (url === undefined) {
      url = URL.createObjectURL(file);
      this.previewUrls.set(path, url);
    }
    return url;
  }

  /** The picked images among `paths`, for the download: ones no longer used are left out. */
  filesFor(paths: Iterable<string>): Map<string, File> {
    const used = new Map<string, File>();
    for (const path of paths) {
      const file = this.files.get(path);
      if (file !== undefined) used.set(path, file);
    }
    return used;
  }

  /** Forgets every picked image, as when starting from another file. */
  clear(): void {
    for (const url of this.previewUrls.values()) URL.revokeObjectURL(url);
    this.previewUrls.clear();
    this.files.clear();
  }
}

/**
 * Lowercase letters, digits, dots, dashes and underscores only: accents are dropped and
 * anything else becomes a dash, so `Mañana (live).JPG` becomes `manana-live.jpg`.
 */
export function safeFileName(name: string): string {
  const { stem, extension } = splitName(name);
  const clean = (text: string) =>
    text
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '-')
      .replace(/-{2,}/g, '-')
      .replace(/^[-.]+|[-.]+$/g, '');
  return `${clean(stem) || FALLBACK_NAME}${clean(extension) === '' ? '' : `.${clean(extension)}`}`;
}

function splitName(name: string): { stem: string; extension: string } {
  const dot = name.lastIndexOf('.');
  if (dot <= 0) return { stem: name, extension: '' };
  return { stem: name.slice(0, dot), extension: name.slice(dot) };
}
