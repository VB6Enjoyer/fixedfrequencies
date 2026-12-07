import { ContentError } from './content-error';
import { normalizeContent } from './normalize';
import type { Content } from './types';
import { validateContent } from './validate';

/**
 * Fetches, parses, validates and normalizes `content.json`.
 *
 * @param contentUrl where the file lives; image paths inside it are resolved against this.
 * @param fetchFn injectable for tests.
 * @throws {ContentError} if the file can't be fetched, isn't JSON, or is invalid.
 */
export async function loadContent(
  contentUrl: URL,
  fetchFn: typeof fetch = fetch.bind(globalThis),
): Promise<Content> {
  const fileName = contentUrl.pathname.split('/').pop() ?? contentUrl.pathname;
  const text = await fetchText(contentUrl, fileName, fetchFn);
  const data = parseJson(text, fileName);
  return normalizeContent(validateContent(data), contentUrl);
}

async function fetchText(url: URL, fileName: string, fetchFn: typeof fetch): Promise<string> {
  let response: Response;
  try {
    // no-cache revalidates with the server, so edits to the file show up on reload.
    response = await fetchFn(url, { cache: 'no-cache' });
  } catch (error) {
    throw new ContentError([`Couldn't reach ${fileName}: ${errorMessage(error)}`]);
  }
  if (!response.ok) {
    throw new ContentError([
      `Couldn't load ${fileName} (HTTP ${response.status}). Check that the file exists at ${url.pathname}.`,
    ]);
  }
  return response.text();
}

function parseJson(text: string, fileName: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new ContentError([`${fileName} isn't valid JSON: ${errorMessage(error)}`]);
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
