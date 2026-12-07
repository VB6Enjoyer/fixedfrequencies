import { describe, expect, it } from 'vitest';
import sampleContent from '../../public/content/content.json';
import { CONTENT_URL } from '../test/fixtures';
import { normalizeContent } from './normalize';
import { validateContent } from './validate';

// Guards the shipped content.json, so a broken edit fails CI instead of the live site.
describe('public/content/content.json', () => {
  it('is valid and normalizes without errors', () => {
    const content = normalizeContent(validateContent(sampleContent), CONTENT_URL);

    expect(content.lyrics.length).toBeGreaterThan(0);
  });
});
