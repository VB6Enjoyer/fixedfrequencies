import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { minimalRawContent } from '../test/fixtures';
import { serializeContent } from './content-file';
import { createDownload } from './download';
import { toDraft, type Draft } from './draft';
import { NewImages } from './new-images';

function draft(): Draft {
  const result = toDraft(minimalRawContent());
  if (!('draft' in result)) throw new Error(result.problems.join('\n'));
  return result.draft;
}

async function unzip(blob: Blob): Promise<Record<string, Uint8Array>> {
  return unzipSync(new Uint8Array(await blob.arrayBuffer()));
}

describe('createDownload', () => {
  it('gives content.json on its own when no images were picked', async () => {
    const content = draft();

    const download = await createDownload(content, new NewImages());

    expect(download.name).toBe('content.json');
    expect(await download.blob.text()).toBe(serializeContent(content));
  });

  it('zips content.json with the picked images, at the paths the content names', async () => {
    const content = draft();
    const images = new NewImages();
    const cover = images.add('covers', new File(['cover pixels'], 'Cover.png'), new Set());
    content.songs[0]!['cover'] = cover;

    const download = await createDownload(content, images);
    const files = await unzip(download.blob);

    expect(download.name).toBe('content.zip');
    expect(Object.keys(files)).toEqual(['content.json', 'covers/cover.png']);
    expect(strFromU8(files['content.json']!)).toBe(serializeContent(content));
    expect(strFromU8(files['covers/cover.png']!)).toBe('cover pixels');
  });

  it('leaves out picked images the content no longer uses', async () => {
    const images = new NewImages();
    images.add('photos', new File(['unused'], 'unused.png'), new Set());

    const download = await createDownload(draft(), images);

    expect(download.name).toBe('content.json');
  });
});
