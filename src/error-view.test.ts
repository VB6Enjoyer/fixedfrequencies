import { describe, expect, it } from 'vitest';
import { ContentError } from './data/content-error';
import { renderError } from './error-view';

describe('renderError', () => {
  it('lists every content problem so the editor can fix them', () => {
    const root = document.createElement('div');

    renderError(root, new ContentError(['first problem', 'second problem']));

    expect(root.querySelector('h1')?.textContent).toBe('The content file has 2 problems');
    expect([...root.querySelectorAll('li')].map((item) => item.textContent)).toEqual([
      'first problem',
      'second problem',
    ]);
  });

  it('uses singular wording for a single problem', () => {
    const root = document.createElement('div');

    renderError(root, new ContentError(['only problem']));

    expect(root.querySelector('h1')?.textContent).toBe('The content file has a problem');
  });

  it('announces the error to assistive technology', () => {
    const root = document.createElement('div');

    renderError(root, new ContentError(['x']));

    expect(root.querySelector('[role="alert"]')).not.toBeNull();
  });

  it('shows problem text literally instead of interpreting it as HTML', () => {
    const root = document.createElement('div');

    renderError(root, new ContentError(['<img src=x onerror=alert(1)>']));

    expect(root.querySelector('img')).toBeNull();
    expect(root.querySelector('li')?.textContent).toBe('<img src=x onerror=alert(1)>');
  });

  it('shows a generic message for unexpected errors without leaking details', () => {
    const root = document.createElement('div');

    renderError(root, new Error('secret internals'));

    expect(root.querySelector('h1')?.textContent).toBe('The page failed to load');
    expect(root.textContent).not.toContain('secret internals');
  });
});
