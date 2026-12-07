import { describe, expect, it } from 'vitest';
import { CONTENT_URL, minimalRawContent } from '../test/fixtures';
import { ContentError } from './content-error';
import { loadContent } from './load';

function fetchReturning(response: Response): typeof fetch {
  return () => Promise.resolve(response);
}

async function problemsFor(promise: Promise<unknown>): Promise<readonly string[]> {
  const error: unknown = await promise.then(
    () => {
      throw new Error('Expected loading to fail');
    },
    (rejection: unknown) => rejection,
  );
  expect(error).toBeInstanceOf(ContentError);
  return (error as ContentError).problems;
}

describe('loadContent', () => {
  it('returns normalized content from a valid file', async () => {
    const response = new Response(JSON.stringify(minimalRawContent()));

    const content = await loadContent(CONTENT_URL, fetchReturning(response));

    expect(content.site.title).toBe('Test Site');
    expect(content.lyrics).toHaveLength(1);
  });

  it('requests the given URL and asks the browser to revalidate its cache', async () => {
    const calls: [RequestInfo | URL, RequestInit | undefined][] = [];
    const recordingFetch: typeof fetch = (input, init) => {
      calls.push([input, init]);
      return Promise.resolve(new Response(JSON.stringify(minimalRawContent())));
    };

    await loadContent(CONTENT_URL, recordingFetch);

    expect(calls).toEqual([[CONTENT_URL, { cache: 'no-cache' }]]);
  });

  it('explains a missing file', async () => {
    const response = new Response('Not Found', { status: 404 });

    expect(await problemsFor(loadContent(CONTENT_URL, fetchReturning(response)))).toEqual([
      "Couldn't load content.json (HTTP 404). Check that the file exists at /site/content/content.json.",
    ]);
  });

  it('explains a network failure', async () => {
    const failingFetch: typeof fetch = () => Promise.reject(new TypeError('Failed to fetch'));

    expect(await problemsFor(loadContent(CONTENT_URL, failingFetch))).toEqual([
      "Couldn't reach content.json: Failed to fetch",
    ]);
  });

  it('explains a file that is not valid JSON', async () => {
    const response = new Response('{ "site": ');

    const [problem] = await problemsFor(loadContent(CONTENT_URL, fetchReturning(response)));

    expect(problem).toMatch(/^content\.json isn't valid JSON: /);
  });

  it('passes validation problems through', async () => {
    const response = new Response(JSON.stringify({ site: { title: 'x' } }));

    expect(await problemsFor(loadContent(CONTENT_URL, fetchReturning(response)))).toEqual([
      'The content file: is missing "songs"',
    ]);
  });
});
