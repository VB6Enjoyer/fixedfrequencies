import type { PaperEdge } from './materials';
import { TEXTURE_VARIANT_COUNT } from './scrap-style';

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const FILTER_ID_PREFIX = 'mg';

export const INK_FILTER_ID = `${FILTER_ID_PREFIX}-ink`;
export const GRAIN_FILTER_ID = `${FILTER_ID_PREFIX}-grain`;
export const WOOD_FILTER_ID = `${FILTER_ID_PREFIX}-wood`;
export const STICKER_FILTER_ID = `${FILTER_ID_PREFIX}-sticker`;
export const STAIN_FILTER_ID = `${FILTER_ID_PREFIX}-stain`;

/** ID of the texture filter for a paper edge and seeded variant, e.g. `mg-paper-torn-2`. */
export function paperFilterId(edge: PaperEdge, variant: number): string {
  return `${FILTER_ID_PREFIX}-paper-${edge}-${variant}`;
}

interface PaperTextureSettings {
  /** Frequency and strength of the edge roughness (displacement of the outline). */
  edgeFrequency: number;
  edgeScale: number;
  /** Size of the crumples, as x/y noise frequencies, and how deep they look. */
  crumpleFrequency: string;
  crumpleDepth: number;
}

const EDGE_SETTINGS: Readonly<Record<PaperEdge, PaperTextureSettings>> = {
  torn: { edgeFrequency: 0.07, edgeScale: 10, crumpleFrequency: '0.011 0.018', crumpleDepth: 3.2 },
  cut: { edgeFrequency: 0.03, edgeScale: 3, crumpleFrequency: '0.005 0.009', crumpleDepth: 2 },
};

/** Noise seeds, one per variant (needs at least TEXTURE_VARIANT_COUNT); any distinct integers work. */
const VARIANT_SEEDS = [7, 19, 23, 31, 43];

/** Width and height, in CSS pixels, of one tile of baked paper texture (see paper-texture.ts). */
export const PAPER_TEXTURE_SIZE = 512;

/**
 * Builds a paper edge filter: the outline roughened so it looks torn or cut by hand. It is
 * the only part of the paper worked out live, per scrap; the crumples and fibres are baked
 * into an image once (see `paperTextureSvg`), since redrawing them for every scrap while
 * scrolling made the wall stutter.
 */
function paperFilterMarkup(edge: PaperEdge, variant: number): string {
  const settings = EDGE_SETTINGS[edge];
  return `
    <filter id="${paperFilterId(edge, variant)}" x="-6%" y="-6%" width="112%" height="112%"
            color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="${settings.edgeFrequency}" numOctaves="4"
                    seed="${variantSeed(variant)}" result="edgeNoise"/>
      <feDisplacementMap in="SourceGraphic" in2="edgeNoise" scale="${settings.edgeScale}"
                         xChannelSelector="R" yChannelSelector="G"/>
    </filter>`;
}

/**
 * Builds a standalone SVG image of one seamless tile of paper surface: crumples lit from
 * the top left, with fine fibres over them. Multiplied onto a scrap's paper colour, it
 * makes a flat colour look like a real sheet without shipping any image files.
 */
export function paperTextureSvg(edge: PaperEdge, variant: number): string {
  const settings = EDGE_SETTINGS[edge];
  const seed = variantSeed(variant);
  const size = PAPER_TEXTURE_SIZE;
  return `<svg xmlns="${SVG_NAMESPACE}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <filter id="texture" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="${settings.crumpleFrequency}" numOctaves="5"
                    seed="${seed + 1}" stitchTiles="stitch" result="crumples"/>
      <feDiffuseLighting in="crumples" surfaceScale="${settings.crumpleDepth}" lighting-color="#fff"
                         diffuseConstant="1.15" result="light">
        <feDistantLight azimuth="235" elevation="58"/>
      </feDiffuseLighting>
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="${seed + 2}"
                    stitchTiles="stitch" result="fibreNoise"/>
      <feColorMatrix in="fibreNoise" type="matrix"
                     values="0 0 0 0 .45  0 0 0 0 .4  0 0 0 0 .32  0 0 0 -1.6 1" result="fibres"/>
      <feComposite in="fibres" in2="light" operator="atop"/>
    </filter>
    <rect width="100%" height="100%" filter="url(#texture)"/>
  </svg>`;
}

function variantSeed(variant: number): number {
  return VARIANT_SEEDS[variant % VARIANT_SEEDS.length] ?? 1;
}

// Ink: a tiny wobble plus a hint of bleed, so type doesn't look digitally perfect.
const INK_FILTER_MARKUP = `
  <filter id="${INK_FILTER_ID}" x="-2%" y="-2%" width="104%" height="104%">
    <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="9" result="noise"/>
    <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.6" xChannelSelector="R"
                       yChannelSelector="G" result="wobbly"/>
    <feGaussianBlur in="wobbly" stdDeviation="0.3" result="bleed"/>
    <feComposite in="wobbly" in2="bleed" operator="over"/>
  </filter>`;

// Grain for tape strips. The region is exactly the strip: by default filters draw into a
// margin around their element, and that invisible margin still widens the page.
const GRAIN_FILTER_MARKUP = `
  <filter id="${GRAIN_FILTER_ID}" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="1" result="noise"/>
    <feColorMatrix in="noise" type="matrix"
                   values="0 0 0 0 .5  0 0 0 0 .45  0 0 0 0 .35  0 0 0 -1.4 .9" result="grain"/>
    <feComposite in="grain" in2="SourceGraphic" operator="atop"/>
  </filter>`;

// Desk wood grain: noise stretched along one axis and tinted brown.
const WOOD_FILTER_MARKUP = `
  <filter id="${WOOD_FILTER_ID}" x="0" y="0" width="100%" height="100%"
          color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.0025 0.09" numOctaves="4" seed="3"/>
    <feColorMatrix type="matrix"
                   values="0 0 0 .55 .12  0 0 0 .38 .08  0 0 0 .25 .05  0 0 0 0 1"/>
  </filter>`;

// Die-cut sticker: the image's outline grown into a white border, with a soft shadow.
// The region stays inside the sticker's padding, so it can't widen the page.
const STICKER_FILTER_MARKUP = `
  <filter id="${STICKER_FILTER_ID}" x="-12%" y="-12%" width="124%" height="124%"
          color-interpolation-filters="sRGB">
    <feMorphology in="SourceAlpha" operator="dilate" radius="4" result="outline"/>
    <feFlood flood-color="#fffdf6"/>
    <feComposite in2="outline" operator="in" result="border"/>
    <feGaussianBlur in="outline" stdDeviation="2" result="blurred"/>
    <feOffset dx="1" dy="3" result="offsetBlur"/>
    <feFlood flood-color="#000" flood-opacity="0.45"/>
    <feComposite in2="offsetBlur" operator="in" result="shadow"/>
    <feMerge>
      <feMergeNode in="shadow"/>
      <feMergeNode in="border"/>
      <feMergeNode in="SourceGraphic"/>
    </feMerge>
  </filter>`;

// Coffee ring: a smooth ring made uneven, like a dried drip from the bottom of a mug.
const STAIN_FILTER_MARKUP = `
  <filter id="${STAIN_FILTER_ID}" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="3" seed="5" result="noise"/>
    <feDisplacementMap in="SourceGraphic" in2="noise" scale="7" xChannelSelector="R"
                       yChannelSelector="G"/>
  </filter>`;

/**
 * Creates the hidden `<svg>` holding every Marginalia filter. It must be in the document
 * for CSS `filter: url(#…)` references to resolve. The markup is built only from the
 * constants above, never from content.
 */
export function createFilterDefinitions(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', 'mg-filters');

  const paperFilters = (['torn', 'cut'] as const).flatMap((edge) =>
    Array.from({ length: TEXTURE_VARIANT_COUNT }, (_, variant) => paperFilterMarkup(edge, variant)),
  );
  svg.innerHTML = `<defs>${paperFilters.join('')}${INK_FILTER_MARKUP}${GRAIN_FILTER_MARKUP}${WOOD_FILTER_MARKUP}${STICKER_FILTER_MARKUP}${STAIN_FILTER_MARKUP}</defs>`;
  return svg;
}
