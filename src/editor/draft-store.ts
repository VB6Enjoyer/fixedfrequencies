import { toDraft, type Draft } from './draft';

const DATABASE_NAME = 'fixedfrequencies-editor';
const DATABASE_VERSION = 1;
/** One draft per site, keyed by the site's content address. */
const DRAFTS = 'drafts';
/** Pictures picked for a draft, keyed by [site, path], saved once each when picked. */
const IMAGES = 'images';

/** Changes kept from an earlier visit, not yet downloaded. */
export interface SavedDraft {
  /** When the changes were last saved, in milliseconds since 1970. */
  savedAt: number;
  /** What was being edited, as the editor names it: "the site's content", a file's name. */
  source: string;
  draft: Draft;
  /** Pictures picked for the draft, by their path in the content folder. */
  images: Map<string, File>;
}

interface DraftRecord {
  savedAt: number;
  source: string;
  draft: unknown;
  imagePaths: string[];
}

/**
 * Keeps the editor's changes in this browser (IndexedDB), so closing the page doesn't lose
 * them. Each site has its own draft: GitHub Pages serves all of a person's sites from one
 * address (`username.github.io`), and so from one browser storage.
 */
export class DraftStore {
  private constructor(
    private readonly database: IDBDatabase,
    private readonly site: string,
  ) {}

  /**
   * Opens the store for one site.
   *
   * @param site names the site, such as its `content.json` address.
   * @throws if the browser won't give the page storage (some private windows don't).
   */
  static async open(site: string, factory: IDBFactory = indexedDB): Promise<DraftStore> {
    const request = factory.open(DATABASE_NAME, DATABASE_VERSION);
    request.addEventListener('upgradeneeded', () => {
      request.result.createObjectStore(DRAFTS);
      request.result.createObjectStore(IMAGES);
    });
    return new DraftStore(await settled(request), site);
  }

  /** Saves the draft, replacing the one before. Pictures go in with {@link saveImage}. */
  async saveDraft(draft: Draft, source: string, imagePaths: readonly string[]): Promise<void> {
    const record: DraftRecord = { savedAt: Date.now(), source, draft, imagePaths: [...imagePaths] };
    const transaction = this.database.transaction(DRAFTS, 'readwrite');
    transaction.objectStore(DRAFTS).put(record, this.site);
    await finished(transaction);
  }

  async saveImage(path: string, file: File): Promise<void> {
    const transaction = this.database.transaction(IMAGES, 'readwrite');
    transaction.objectStore(IMAGES).put(file, [this.site, path]);
    await finished(transaction);
  }

  /**
   * The site's saved draft with its pictures, if there is one. A saved draft that can no
   * longer be read (from an older editor, say) counts as none.
   */
  async load(): Promise<SavedDraft | undefined> {
    const drafts = this.database.transaction(DRAFTS, 'readonly').objectStore(DRAFTS);
    const record = (await settled(drafts.get(this.site))) as unknown;
    if (!isDraftRecord(record)) return undefined;
    const result = toDraft(record.draft);
    if (!('draft' in result)) return undefined;

    // All gets are made before waiting on any, so the transaction stays open for them.
    const images = this.database.transaction(IMAGES, 'readonly').objectStore(IMAGES);
    const files = await Promise.all(
      record.imagePaths.map((path) => settled(images.get([this.site, path])) as Promise<unknown>),
    );
    const found = new Map<string, File>();
    record.imagePaths.forEach((path, index) => {
      const file = files[index];
      if (file instanceof Blob) found.set(path, toFile(file, path));
    });
    return { savedAt: record.savedAt, source: record.source, draft: result.draft, images: found };
  }

  /** Forgets the site's draft and its pictures. */
  async clear(): Promise<void> {
    const transaction = this.database.transaction([DRAFTS, IMAGES], 'readwrite');
    transaction.objectStore(DRAFTS).delete(this.site);
    // Every [site, path] key sorts between [site] and [site, []]: arrays sort after strings.
    transaction.objectStore(IMAGES).delete(IDBKeyRange.bound([this.site], [this.site, []]));
    await finished(transaction);
  }
}

function isDraftRecord(value: unknown): value is DraftRecord {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Partial<DraftRecord>;
  return (
    typeof record.savedAt === 'number' &&
    typeof record.source === 'string' &&
    Array.isArray(record.imagePaths) &&
    record.imagePaths.every((path) => typeof path === 'string')
  );
}

// Browsers keep a stored File as one, but fall back gracefully if one comes back a Blob.
function toFile(blob: Blob, path: string): File {
  if (blob instanceof File) return blob;
  return new File([blob], path.split('/').pop() ?? path, { type: blob.type });
}

function settled<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.addEventListener('success', () => resolve(request.result));
    request.addEventListener('error', () => reject(request.error ?? new Error('Storage failed')));
  });
}

function finished(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.addEventListener('complete', () => resolve());
    const fail = () => reject(transaction.error ?? new Error('Storage failed'));
    transaction.addEventListener('error', fail);
    transaction.addEventListener('abort', fail);
  });
}
