import { countTags, isShownBy, type TagChoice } from '../../data/tag-filter';
import type { Lyric } from '../../data/types';

const UNTAGGED_LABEL = 'No tag';

/**
 * The visitor's tag filter: a fold-out card with a box per tag (and one for lyrics with
 * no tags), each with its number of lyrics. Every box starts ticked; unticking one hides
 * the lyrics that have no other ticked tag. "Show all" and "Hide all" tick or untick
 * every box, and a line below says how many lyrics are showing.
 *
 * @param onChange called with the new choice whenever a box changes.
 */
export function createTagFilter(
  lyrics: readonly Lyric[],
  onChange: (choice: TagChoice) => void,
): HTMLElement {
  const { tags, untagged } = countTags(lyrics);
  const filter = document.createElement('details');
  filter.className = 'tag-filter';
  const summary = document.createElement('summary');
  summary.textContent = 'Filter by tag';

  const boxes = document.createElement('fieldset');
  boxes.className = 'tag-filter__choices';
  const legend = document.createElement('legend');
  legend.className = 'visually-hidden';
  legend.textContent = 'Show lyrics tagged';
  boxes.append(legend);
  const tagBoxes = tags.map(({ tag, count }) => {
    const box = checkbox(`${tag} (${count})`);
    boxes.append(box.label);
    return { tag, input: box.input };
  });
  const untaggedBox = untagged > 0 ? checkbox(`${UNTAGGED_LABEL} (${untagged})`) : undefined;
  if (untaggedBox) boxes.append(untaggedBox.label);

  const status = document.createElement('p');
  status.className = 'tag-filter__status';
  status.setAttribute('role', 'status');

  const choice = (): TagChoice => ({
    hiddenTags: new Set(tagBoxes.filter(({ input }) => !input.checked).map(({ tag }) => tag)),
    untaggedHidden: untaggedBox !== undefined && !untaggedBox.input.checked,
  });
  const update = (): void => {
    const current = choice();
    status.textContent = describeShown(
      lyrics.filter((lyric) => isShownBy(current, lyric)).length,
      lyrics.length,
    );
    onChange(current);
  };
  const setAll = (checked: boolean): void => {
    for (const { input } of [...tagBoxes, ...(untaggedBox ? [untaggedBox] : [])]) {
      input.checked = checked;
    }
    update();
  };
  boxes.addEventListener('change', update);

  const actions = document.createElement('div');
  actions.className = 'tag-filter__actions';
  actions.append(
    actionButton('Show all', () => setAll(true)),
    actionButton('Hide all', () => setAll(false)),
  );

  status.textContent = describeShown(lyrics.length, lyrics.length);
  filter.append(summary, boxes, actions, status);
  return filter;
}

function describeShown(shown: number, total: number): string {
  if (shown === total) return `Showing all ${total} lyrics.`;
  if (shown === 0) return 'No lyrics showing. Tick a tag to show its lyrics.';
  return `Showing ${shown} of ${total} lyrics.`;
}

function checkbox(text: string): { label: HTMLLabelElement; input: HTMLInputElement } {
  const label = document.createElement('label');
  label.className = 'tag-filter__choice';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = true;
  label.append(input, ` ${text}`);
  return { label, input };
}

function actionButton(text: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  button.addEventListener('click', onClick);
  return button;
}
