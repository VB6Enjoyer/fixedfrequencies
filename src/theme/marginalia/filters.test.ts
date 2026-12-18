import { describe, expect, it } from 'vitest';
import {
  createFilterDefinitions,
  GRAIN_FILTER_ID,
  PAPER_TEXTURE_SIZE,
  paperTextureSvg,
  INK_FILTER_ID,
  paperFilterId,
  WOOD_FILTER_ID,
  STAIN_FILTER_ID,
  STICKER_FILTER_ID,
} from './filters';
import { PAPER_EDGES } from './materials';
import { TEXTURE_VARIANT_COUNT } from './scrap-style';

describe('createFilterDefinitions', () => {
  const svg = createFilterDefinitions();
  const filterIds = [...svg.querySelectorAll('filter')].map((filter) => filter.id);

  it('defines a texture filter for every paper edge and variant a scrap can use', () => {
    for (const edge of new Set(Object.values(PAPER_EDGES))) {
      for (let variant = 0; variant < TEXTURE_VARIANT_COUNT; variant++) {
        expect(filterIds).toContain(paperFilterId(edge, variant));
      }
    }
  });

  it('defines the ink, tape grain and desk wood filters', () => {
    expect(filterIds).toContain(INK_FILTER_ID);
    expect(filterIds).toContain(GRAIN_FILTER_ID);
    expect(filterIds).toContain(WOOD_FILTER_ID);
  });

  it('defines the sticker border and coffee ring filters', () => {
    expect(filterIds).toContain(STICKER_FILTER_ID);
    expect(filterIds).toContain(STAIN_FILTER_ID);
  });

  it('gives every filter a unique ID', () => {
    expect(new Set(filterIds).size).toBe(filterIds.length);
  });

  it('is hidden from assistive technology', () => {
    expect(svg.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('paperFilterId', () => {
  it('names filters by edge and variant', () => {
    expect(paperFilterId('torn', 2)).toBe('mg-paper-torn-2');
  });
});

describe('paperTextureSvg', () => {
  const parse = (markup: string) =>
    new DOMParser().parseFromString(markup, 'image/svg+xml').documentElement;

  it('draws one tile of texture at the size the stylesheet repeats it', () => {
    const svg = parse(paperTextureSvg('torn', 0));
    expect(svg.getAttribute('width')).toBe(String(PAPER_TEXTURE_SIZE));
    expect(svg.getAttribute('height')).toBe(String(PAPER_TEXTURE_SIZE));
  });

  it('makes its noise seamless, so repeated tiles join without a line', () => {
    const noise = [...parse(paperTextureSvg('cut', 1)).querySelectorAll('feTurbulence')];
    expect(noise.length).toBeGreaterThan(0);
    for (const layer of noise) expect(layer.getAttribute('stitchTiles')).toBe('stitch');
  });

  it('differs between variants, so neighbouring scraps do not match', () => {
    expect(paperTextureSvg('torn', 0)).not.toBe(paperTextureSvg('torn', 1));
  });
});
