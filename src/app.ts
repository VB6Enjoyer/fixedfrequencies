export const SITE_TITLE = 'fixedfrequencies';

/**
 * Renders the site into `root`, replacing anything already there.
 * Placeholder until the content loader (step 2) and the Marginalia theme (step 3) exist.
 */
export function mountApp(root: HTMLElement): void {
  const heading = document.createElement('h1');
  heading.textContent = SITE_TITLE;
  root.replaceChildren(heading);
}
