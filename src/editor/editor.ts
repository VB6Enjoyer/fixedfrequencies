import './editor.css';
import { checkDraft, withPreviewImages } from './check';
import { createDownload, saveFile, ZIP_FILE_NAME } from './download';
import { createEmptyDraft, imagePaths, toDraft, type Draft, type SongEntry } from './draft';
import { button, uniqueId } from './fields';
import { renderForm } from './form';
import { NewImages } from './new-images';
import { connectPreview, PREVIEW_PAGE } from './preview';

/** How long typing pauses before the checks and preview catch up. */
export const REFRESH_DELAY_MS = 300;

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
 * way the site does, and downloads the result to upload to the repository.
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
      if (mayDiscard()) startFrom(createEmptyDraft(), 'Started a new file.');
    },
    download: async () => {
      refresh();
      const download = await createDownload(draft, newImages);
      saveFile(download);
      unsaved = false;
      view.setStatus(
        download.name === ZIP_FILE_NAME
          ? `Downloaded ${download.name}. Unzip it, then upload everything inside to public/content/ in your repository.`
          : `Downloaded ${download.name}. Upload it to public/content/ in your repository, replacing the old one.`,
      );
    },
  });
  root.replaceChildren(view.element);
  const showPreview = connectPreview(view.previewFrame);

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
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(refresh, REFRESH_DELAY_MS);
  }

  function restructured(focusKey: string): void {
    unsaved = true;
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

  function startFrom(next: Draft, message: string): void {
    newImages.clear();
    draft = next;
    openSongs = new WeakSet();
    unsaved = false;
    redrawForm();
    refresh();
    view.setStatus(message);
  }

  /**
   * Starts editing parsed file data.
   *
   * @returns why the data can't be edited, if it can't.
   */
  function startFromData(data: unknown, source: string): string | undefined {
    const result = toDraft(data);
    if ('problems' in result) return `${source} can't be edited here: ${result.problems.join(' ')}`;
    startFrom(result.draft, `Editing ${source}.`);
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
    return startFromData(data, "the site's content");
  }

  window.addEventListener('beforeunload', (event) => {
    if (unsaved) event.preventDefault();
  });

  view.setStatus("Loading the site's content…");
  void loadSiteContent().then((problem) => {
    if (problem !== undefined) {
      startFrom(createEmptyDraft(), `${problem} Started a new file instead.`);
    }
  });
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
    'Edit the songs, lyrics and pictures on your wall, see them on the preview, then download the result and upload it to your repository. Nothing leaves your computer until you do.';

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

  const problems = document.createElement('section');
  problems.className = 'problems';
  const problemsHeading = document.createElement('h2');
  problemsHeading.id = uniqueId('problems');
  problems.setAttribute('aria-labelledby', problemsHeading.id);
  const problemsList = document.createElement('ul');
  problems.append(problemsHeading, problemsList);

  header.append(heading, intro, actions, status, problems, createHowTo());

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

  const panes = document.createElement('div');
  panes.className = 'editor__panes';
  panes.append(form, preview);
  element.append(header, panes);

  return {
    element,
    form,
    previewFrame,
    setStatus(message: string): void {
      status.textContent = message;
    },
    showProblems(list: readonly string[]): void {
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
