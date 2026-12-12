import { zipSync } from 'fflate';
import { serializeContent } from './content-file';
import { imagePaths, type Draft } from './draft';
import type { NewImages } from './new-images';

export const CONTENT_FILE_NAME = 'content.json';
export const ZIP_FILE_NAME = 'content.zip';

export interface Download {
  name: string;
  blob: Blob;
}

/**
 * What to download: `content.json` on its own, or, when the content uses images picked in
 * the editor, a zip of `content.json` and those images at their paths (`covers/…`), ready
 * to unzip into `public/content/`.
 */
export async function createDownload(draft: Draft, newImages: NewImages): Promise<Download> {
  const json = serializeContent(draft);
  const images = newImages.filesFor(imagePaths(draft));
  if (images.size === 0) {
    return { name: CONTENT_FILE_NAME, blob: new Blob([json], { type: 'application/json' }) };
  }

  const entries: Record<string, Uint8Array | [Uint8Array, { level: 0 }]> = {
    [CONTENT_FILE_NAME]: new TextEncoder().encode(json),
  };
  for (const [path, file] of images) {
    // Images are already compressed: storing them as they are is as small, and quicker.
    entries[path] = [new Uint8Array(await file.arrayBuffer()), { level: 0 }];
  }
  const zip = zipSync(entries);
  return { name: ZIP_FILE_NAME, blob: new Blob([zip], { type: 'application/zip' }) };
}

/** Hands a file to the browser to save, as a link to it would. */
export function saveFile({ name, blob }: Download): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // The browser has the file once the click is handled; the address can then go.
  setTimeout(() => URL.revokeObjectURL(url));
}
