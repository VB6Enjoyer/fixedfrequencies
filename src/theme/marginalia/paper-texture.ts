import { PAPER_TEXTURE_SIZE, paperTextureSvg } from './filters';
import type { PaperEdge } from './materials';
import { TEXTURE_VARIANT_COUNT } from './scrap-style';

const PAPER_EDGE_KINDS: readonly PaperEdge[] = ['torn', 'cut'];

/** Sharpest the baked texture gets: twice the CSS size covers retina screens. */
const MAX_TEXTURE_SCALE = 2;

// The texture is opaque noise: JPEG encodes and decodes it far faster than PNG.
const TEXTURE_FORMAT = 'image/jpeg';
const TEXTURE_QUALITY = 0.9;

/** Name of the custom property holding the baked texture for a paper edge and variant. */
export function paperTextureProperty(edge: PaperEdge, variant: number): string {
  return `--paper-texture-${edge}-${variant}`;
}

// Baked once per page: the editor preview redraws the wall on every change.
let bakedTextures: Promise<ReadonlyMap<string, string>> | undefined;

/**
 * Bakes every paper texture into an image, once per page, and sets them on `root` as
 * custom properties (`--paper-texture-torn-0: url(blob:…)`) for its scraps to use. Until
 * they are ready, or where a browser can't draw them, scraps keep their flat paper colour.
 */
export function applyPaperTextures(root: HTMLElement): void {
  bakedTextures ??= bakeAllTextures();
  bakedTextures.then(
    (textures) => {
      for (const [property, url] of textures) root.style.setProperty(property, `url("${url}")`);
    },
    (error: unknown) => {
      console.warn('Paper textures could not be drawn; scraps stay flat.', error);
    },
  );
}

// One at a time, so drawing them doesn't hold up the page in one long stretch.
async function bakeAllTextures(): Promise<ReadonlyMap<string, string>> {
  const scale = Math.min(MAX_TEXTURE_SCALE, Math.ceil(window.devicePixelRatio || 1));
  const textures = new Map<string, string>();
  for (const edge of PAPER_EDGE_KINDS) {
    for (let variant = 0; variant < TEXTURE_VARIANT_COUNT; variant++) {
      const url = await bakeTexture(paperTextureSvg(edge, variant), scale);
      textures.set(paperTextureProperty(edge, variant), url);
    }
  }
  return textures;
}

// Drawing the SVG into a canvas runs its filter once; the resulting bitmap is then just
// an image to the browser, cheap to paint on every scrap.
async function bakeTexture(svgMarkup: string, scale: number): Promise<string> {
  const pixels = PAPER_TEXTURE_SIZE * scale;
  const canvas = document.createElement('canvas');
  canvas.width = pixels;
  canvas.height = pixels;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser has no 2D canvas.');

  const image = new Image();
  image.src = `data:image/svg+xml,${encodeURIComponent(svgMarkup)}`;
  await image.decode();
  context.drawImage(image, 0, 0, pixels, pixels);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, TEXTURE_FORMAT, TEXTURE_QUALITY),
  );
  if (!blob) throw new Error('The paper texture could not be encoded.');
  return URL.createObjectURL(blob);
}
