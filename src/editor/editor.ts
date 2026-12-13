import './editor.css';
import { checkDraft, withPreviewImages } from './check';
import { createDownload, saveFile, ZIP_FILE_NAME } from './download';
import { createEmptyDraft, imagePaths, toDraft, type Draft, type SongEntry } from './draft';
import { DraftStore, type SavedDraft } from './draft-store';
import { button, uniqueId } from './fields';
import { renderForm } from './form';
import { NewImages } from './new-images';
import { connectPreview, PREVIEW_PAGE } from './preview';

/** How long typing pauses before the checks and preview catch up. */
export const REFRESH_DELAY_MS = 300;

const SITE_SOURCE = "the site's content";
const NEW_FILE_SOURCE = 'a new file';
const KEPT_NOTE = 'Your changes are kept in this browser until you download them.';

export interface EditorOptions {
  /** Where the site's `content.json` is; images are shown from the folder it's in. */
  contentUrl: URL;
  /** Fetches the site's content; injectable for tests. */
  fetchFn?: typeof fetch;
  confirm?: (message: string) => boolean;
}

/**
 * The content editor: loads the site's `content.json` (or a file from the computer, or a
 * new one), lets every field be edited with a live preview of the wall, checks it the
 * way the site does, and downloads the result to upload to the repository. Changes are
 * kept in the browser as they're made, and offered back on the next visit until they're
 * downloaded or discarded.
 */
export function mountEditor(root: HTMLElement, options: EditorOptions): void {
  const { contentUrl } = options;
  const fetchFn = options.fetchFn ?? fetch.bind(globalThis);
  const confirm = options.confirm ?? ((message: string) => window.confirm(message));
  const newImages = new NewImages();
  let draft: Draft = createEmptyDraft();
  let openSongs = new WeakSet<SongEntry>();
  let unsaved = false;
  let refreshTimer: ReturnType<typeof setTimeout> | undefined;
  /** What's being edited, for the message offering the changes back. */
  let source = SITE_SOURCE;
  /** Picked pictures already kept in the browser, so each is stored once. */
  let keptImagePaths = new Set<string>();
  let pendingKeeps = 0;
  let keepFailed = false;
  /** Goes up whenever kept changes are forgotten, so a keep still under way doesn't bring them back. */
  let generation = 0;

  const view = createView({
    loadSite: async () => {
      if (!mayDiscard()) return;
      const problem = await loadSiteContent();
      if (problem !== undefined) view.setStatus(problem);
    },
    openFile: async (file) => {
      if (!mayDiscard()) return;
      const data = parseJson(await file.text());
      const problem =
        data instanceof Error
          ? `${file.name} isn't valid JSON: ${data.message}`
          : startFromData(data, file.name);
      if (problem !== undefined) view.setStatus(problem);
    },
    startNew: () => {
      if (mayDiscard()) startFrom(createEmptyDraft(), NEW_FILE_SOURCE, 'Started a new file.');
    },
    download: async () => {
      refresh();
      const download = await createDownload(draft, newImages);
      saveFile(download);
      unsaved = false;
      await forget();
      view.setStatus(
        download.name === ZIP_FILE_NAME
          ? `Downloaded ${download.name}. Unzip it, then upload everything inside to public/content/ in your repository.`
          : `Downloaded ${download.name}. Upload it to public/content/ in your repository, replacing the old one.`,
      );
    },
  });
  root.replaceChildren(view.element);
  const showPreview = connectPreview(view.previewFrame);
  const store = DraftStore.open(contentUrl.href).catch((error: unknown) => {
    cannotKeep(error);
    return undefined;
  });

  const imageUrl = (path: string) => newImages.previewUrl(path) ?? new URL(path, contentUrl).href;

  function redrawForm(focusKey?: string): void {
    view.form.replaceChildren(
      ...renderForm({
        draft,
        newImages,
        imageUrl,
        edited,
        restructured,
        openSongs,
        confirm,
      }),
    );
    if (focusKey !== undefined) {
      view.form.querySelector<HTMLElement>(`[data-key="${CSS.escape(focusKey)}"]`)?.focus();
    }
  }

  function edited(): void {
    unsaved = true;
    void keep();
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(refresh, REFRESH_DELAY_MS);
  }

  function restructured(focusKey: string): void {
    unsaved = true;
    void keep();
    redrawForm(focusKey);
    refresh();
  }

  /** Checks the draft, lists any problems and, when there are none, updates the preview. */
  function refresh(): void {
    clearTimeout(refreshTimer);
    const result = checkDraft(draft, contentUrl);
    view.showProblems('problems' in result ? result.problems : []);
    if ('content' in result) {
      const previewUrls = new Map(
        [...imagePaths(draft)]
          .filter((path) => newImages.has(path))
          .map((path) => [new URL(path, contentUrl).href, imageUrl(path)]),
      );
      showPreview(withPreviewImages(result.content, (url) => previewUrls.get(url)));
      view.previewShown();
    }
  }

  function show(next: Draft): void {
    draft = next;
    openSongs = new WeakSet();
    redrawForm();
    refresh();
  }

  /** Starts editing something else, forgetting any changes kept from before. */
  function startFrom(next: Draft, nextSource: string, message: string): void {
    newImages.clear();
    source = nextSource;
    unsaved = false;
    void forget();
    show(next);
    view.setStatus(message);
  }

  /** Picks up changes kept from an earlier visit, pictures and all. */
  function restore(saved: SavedDraft): void {
    newImages.clear();
    for (const [path, file] of saved.images) newImages.restore(path, file);
    keptImagePaths = new Set(saved.images.keys());
    source = saved.source;
    unsaved = true;
    view.closeRestoreOffer();
    show(saved.draft);
    view.setStatus(`Restored your changes to ${saved.source}.`);
    view.setStorageNote(KEPT_NOTE);
  }

  /** Keeps the draft, and any picked pictures not kept yet, in this browser. */
  async function keep(): Promise<void> {
    const kept = await store;
    if (kept === undefined) return;
    const startedIn = generation;
    pendingKeeps += 1;
    try {
      const pictures = newImages.filesFor(imagePaths(draft));
      for (const [path, file] of pictures) {
        if (keptImagePaths.has(path)) continue;
        await kept.saveImage(path, file);
        keptImagePaths.add(path);
      }
      if (startedIn !== generation) return;
      await kept.saveDraft(draft, source, [...pictures.keys()]);
      keepFailed = false;
      view.setStorageNote(KEPT_NOTE);
    } catch (error) {
      cannotKeep(error);
    } finally {
      pendingKeeps -= 1;
    }
  }

  /** Forgets the changes kept in this browser, once they're downloaded or discarded. */
  async function forget(): Promise<void> {
    generation += 1;
    keptImagePaths = new Set();
    const kept = await store;
    // Without storage, the note keeps saying so.
    if (kept === undefined) return;
    view.setStorageNote('');
    try {
      await kept.clear();
    } catch (error) {
      cannotKeep(error);
    }
  }

  function cannotKeep(error: unknown): void {
    keepFailed = true;
    const reason = error instanceof Error ? error.message : String(error);
    view.setStorageNote(
      `Your changes can't be kept in this browser (${reason}), so download them before you close the page.`,
    );
  }

  /**
   * Starts editing parsed file data.
   *
   * @returns why the data can't be edited, if it can't.
   */
  function startFromData(data: unknown, source: string): string | undefined {
    const result = toDraft(data);
    if ('problems' in result) return `${source} can't be edited here: ${result.problems.join(' ')}`;
    startFrom(result.draft, source, `Editing ${source}.`);
    return undefined;
  }

  function mayDiscard(): boolean {
    return !unsaved || confirm('Discard the changes you haven’t downloaded?');
  }

  /** @returns why the site's content couldn't be loaded, if it couldn't. */
  async function loadSiteContent(): Promise<string | undefined> {
    const text = await fetchSiteContent(contentUrl, fetchFn);
    if (typeof text !== 'string') return text.problem;
    const data = parseJson(text);
    if (data instanceof Error) return `The site's content.json isn't valid JSON: ${data.message}`;
    return startFromData(data, SITE_SOURCE);
  }

  async function loadSiteOrStartNew(): Promise<void> {
    view.setStatus("Loading the site's content…");
    const problem = await loadSiteContent();
    if (problem !== undefined) {
      startFrom(createEmptyDraft(), NEW_FILE_SOURCE, `${problem} Started a new file instead.`);
    }
  }

  /** Offers back changes kept from an earlier visit, or loads the site's content. */
  async function start(): Promise<void> {
    const saved = await (await store)?.load().catch((error: unknown) => {
      cannotKeep(error);
      return undefined;
    });
    if (saved === undefined) {
      await loadSiteOrStartNew();
      return;
    }
    view.offerRestore(describeSaved(saved), {
      restore: () => restore(saved),
      discard: async () => {
        view.closeRestoreOffer();
        await forget();
        await loadSiteOrStartNew();
      },
    });
  }

  // Changes are kept as they're made, so the browser only needs to warn while the last
  // ones are still being kept, or when they can't be.
  window.addEventListener('beforeunload', (event) => {
    if (unsaved && (keepFailed || pendingKeeps > 0)) event.preventDefault();
  });

  void start();
}

const SAVED_AT_FORMAT = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

function describeSaved({ savedAt, source }: SavedDraft): string {
  return `Last changed ${SAVED_AT_FORMAT.format(savedAt)}, while editing ${source}.`;
}

async function fetchSiteContent(
  url: URL,
  fetchFn: typeof fetch,
): Promise<string | { problem: string }> {
  try {
    const response = await fetchFn(url, { cache: 'no-cache' });
    if (!response.ok) {
      return { problem: `Couldn't load the site's content.json (HTTP ${response.status}).` };
    }
    return await response.text();
  } catch (error) {
    return { problem: `Couldn't reach the site's content.json: ${String(error)}.` };
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
}

interface RestoreChoices {
  restore: () => void;
  discard: () => Promise<void>;
}

interface ViewHandlers {
  loadSite: () => Promise<void>;
  openFile: (file: File) => Promise<void>;
  startNew: () => void;
  download: () => Promise<void>;
}

/** The editor's page: header with its actions and problems, the form, and the preview. */
function createView(handlers: ViewHandlers) {
  const element = document.createElement('div');
  element.className = 'editor';

  const header = document.createElement('header');
  header.className = 'editor__header';
  const heading = document.createElement('h1');
  heading.id = uniqueId('editor-title');
  heading.textContent = 'Content editor';
  // Named, so it stays told apart from the wall's own header in the preview.
  header.setAttribute('aria-labelledby', heading.id);
  const intro = document.createElement('p');
  intro.textContent =
    'Edit the songs, lyrics and pictures on your wall, see them on the preview, then download the result and upload it to your repository. Your changes are kept in this browser until you download them, and nothing leaves your computer until you upload it.';

  const actions = document.createElement('div');
  actions.className = 'editor__actions';
  const loadSite = button("Load the site's content", 'load-site', () => void handlers.loadSite());
  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = '.json,application/json';
  fileInput.hidden = true;
  fileInput.dataset['key'] = 'open-file.file';
  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (file !== undefined) void handlers.openFile(file);
  });
  const openFile = button('Open a file…', 'open-file', () => fileInput.click());
  const startNew = button('Start a new file', 'start-new', handlers.startNew);
  const download = button('Download', 'download', () => void handlers.download());
  download.className = 'button--primary';
  actions.append(loadSite, openFile, fileInput, startNew, download);

  const status = document.createElement('p');
  status.className = 'editor__status';
  status.setAttribute('role', 'status');
  // Not announced: it would repeat after every change.
  const storageNote = document.createElement('p');
  storageNote.className = 'editor__note';

  const restoreOffer = document.createElement('section');
  restoreOffer.className = 'restore-offer';
  restoreOffer.hidden = true;
  const restoreHeading = document.createElement('h2');
  restoreHeading.id = uniqueId('restore');
  restoreHeading.textContent = 'You have changes you haven’t downloaded';
  restoreOffer.setAttribute('aria-labelledby', restoreHeading.id);
  const restoreDetails = document.createElement('p');
  const restoreButton = button('Restore them', 'restore', () => restoreChoices?.restore());
  restoreButton.className = 'button--primary';
  const discardButton = button('Discard them', 'discard', () => void restoreChoices?.discard());
  restoreOffer.append(restoreHeading, restoreDetails, restoreButton, ' ', discardButton);
  let restoreChoices: RestoreChoices | undefined;

  const problems = document.createElement('section');
  problems.className = 'problems';
  // Shown once there's content to check.
  problems.hidden = true;
  const problemsHeading = document.createElement('h2');
  problemsHeading.id = uniqueId('problems');
  problems.setAttribute('aria-labelledby', problemsHeading.id);
  const problemsList = document.createElement('ul');
  problems.append(problemsHeading, problemsList);

  header.append(
    heading,
    intro,
    actions,
    restoreOffer,
    status,
    storageNote,
    problems,
    createHowTo(),
  );

  const form = document.createElement('form');
  form.className = 'editor__form';
  form.noValidate = true;
  form.setAttribute('aria-label', 'Content');
  form.addEventListener('submit', (event) => event.preventDefault());

  const preview = document.createElement('section');
  preview.className = 'editor__preview';
  preview.setAttribute('aria-label', 'Preview');
  const previewFrame = document.createElement('iframe');
  previewFrame.title = 'Preview of the wall';
  previewFrame.src = PREVIEW_PAGE;
  const previewEmpty = document.createElement('p');
  previewEmpty.className = 'editor__preview-empty';
  previewEmpty.textContent = 'The preview appears once the content has no problems.';
  preview.append(previewEmpty, previewFrame);
  // Hidden by the stylesheet until there's something to show, but still laid out at its
  // full size, so the wall inside is arranged for the width it will be seen at.
  preview.classList.add('editor__preview--empty');

  const panes = document.createElement('main');
  panes.className = 'editor__panes';
  // Named, like the header, to tell it apart from the wall's own main area in the preview.
  panes.setAttribute('aria-label', 'Editor');
  panes.append(form, preview);
  element.append(header, panes);

  return {
    element,
    form,
    previewFrame,
    setStatus(message: string): void {
      status.textContent = message;
    },
    setStorageNote(message: string): void {
      storageNote.textContent = message;
    },
    /** Asks whether to pick up kept changes; nothing else can be started until answered. */
    offerRestore(details: string, choices: RestoreChoices): void {
      restoreChoices = choices;
      restoreDetails.textContent = details;
      restoreOffer.hidden = false;
      for (const action of actions.querySelectorAll('button')) action.disabled = true;
      status.textContent = '';
      restoreButton.focus();
    },
    closeRestoreOffer(): void {
      restoreChoices = undefined;
      restoreOffer.hidden = true;
      for (const action of actions.querySelectorAll('button')) action.disabled = false;
    },
    showProblems(list: readonly string[]): void {
      problems.hidden = false;
      problems.classList.toggle('problems--none', list.length === 0);
      problemsHeading.textContent =
        list.length === 0
          ? 'No problems: the wall can show this.'
          : `${list.length} ${list.length === 1 ? 'problem' : 'problems'} to fix before the wall can show this`;
      problemsList.replaceChildren(
        ...list.map((text) => {
          const item = document.createElement('li');
          item.textContent = text;
          return item;
        }),
      );
    },
    previewShown(): void {
      preview.classList.remove('editor__preview--empty');
    },
  };
}

function createHowTo(): HTMLElement {
  const details = document.createElement('details');
  details.className = 'how-to';
  const summary = document.createElement('summary');
  summary.textContent = 'How to put it on your site';
  const steps = document.createElement('ol');
  const items = [
    `Click Download. You get content.json, or ${ZIP_FILE_NAME} when you've added pictures: unzip that one.`,
    'On GitHub, open your repository and go to the public/content folder.',
    'Click Add file, then Upload files, and drag in content.json, plus the covers, stickers and photos folders from the download if there are any.',
    'Click Commit changes. Your wall updates within a couple of minutes.',
  ];
  steps.append(
    ...items.map((text) => {
      const item = document.createElement('li');
      item.textContent = text;
      return item;
    }),
  );
  details.append(summary, steps);
  return details;
}
