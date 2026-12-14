/**
 * Form controls for the editor. Each has a visible label and, when given, a hint the
 * label's control is described by. `key` names the control (`songs.0.title`), so the
 * editor can put focus back on it after redrawing the form.
 */

export interface FieldOptions {
  label: string;
  key: string;
  value: string;
  onInput: (value: string) => void;
  hint?: string;
  placeholder?: string;
}

export interface CheckboxOptions {
  label: string;
  key: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  hint?: string;
}

export interface Choice {
  value: string;
  label: string;
}

export interface SelectOptions extends FieldOptions {
  choices: readonly Choice[];
}

export interface ItemControlsOptions {
  /** The item as a person would call it, like "song 2". */
  name: string;
  keyPrefix: string;
  index: number;
  count: number;
  onMove: (to: number) => void;
  onRemove: () => void;
}

let lastId = 0;

/** A page-unique id for tying labels and hints to their controls. */
export function uniqueId(prefix: string): string {
  lastId += 1;
  return `${prefix}-${lastId}`;
}

export function textField(options: FieldOptions): HTMLElement {
  const input = document.createElement('input');
  input.type = 'text';
  return field(input, options);
}

export function textAreaField(options: FieldOptions & { rows: number }): HTMLElement {
  const textarea = document.createElement('textarea');
  textarea.rows = options.rows;
  return field(textarea, options);
}

export function selectField(options: SelectOptions): HTMLElement {
  const select = document.createElement('select');
  select.append(
    ...options.choices.map(({ value, label }) => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = label;
      return option;
    }),
  );
  // A value from the file that isn't one of the choices is shown as is, so it isn't lost.
  if (!options.choices.some(({ value }) => value === options.value)) {
    const option = document.createElement('option');
    option.value = options.value;
    option.textContent = options.value;
    select.append(option);
  }
  return field(select, options);
}

/** Wraps a control with its label and hint, and wires it to the draft. */
export function field(
  control: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement,
  { label, key, value, onInput, hint, placeholder }: FieldOptions,
): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'field';
  control.id = uniqueId('field');
  control.dataset['key'] = key;
  control.value = value;
  if (placeholder !== undefined && !(control instanceof HTMLSelectElement)) {
    control.placeholder = placeholder;
  }
  control.addEventListener(control instanceof HTMLSelectElement ? 'change' : 'input', () =>
    onInput(control.value),
  );

  const labelElement = document.createElement('label');
  labelElement.htmlFor = control.id;
  labelElement.textContent = label;
  wrapper.append(labelElement, control);

  if (hint !== undefined) {
    const hintElement = document.createElement('p');
    hintElement.className = 'field__hint';
    hintElement.id = `${control.id}-hint`;
    hintElement.textContent = hint;
    control.setAttribute('aria-describedby', hintElement.id);
    wrapper.append(hintElement);
  }
  return wrapper;
}

/** A checkbox with its label beside it, for a yes-or-no field. */
export function checkboxField({
  label,
  key,
  checked,
  onChange,
  hint,
}: CheckboxOptions): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'field field--checkbox';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.id = uniqueId('field');
  input.dataset['key'] = key;
  input.checked = checked;
  input.addEventListener('change', () => onChange(input.checked));

  const labelElement = document.createElement('label');
  labelElement.htmlFor = input.id;
  labelElement.textContent = label;
  wrapper.append(input, labelElement);

  if (hint !== undefined) {
    const hintElement = document.createElement('p');
    hintElement.className = 'field__hint';
    hintElement.id = `${input.id}-hint`;
    hintElement.textContent = hint;
    input.setAttribute('aria-describedby', hintElement.id);
    wrapper.append(hintElement);
  }
  return wrapper;
}

export function button(text: string, key: string, onClick: () => void): HTMLButtonElement {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = text;
  element.dataset['key'] = key;
  element.addEventListener('click', onClick);
  return element;
}

/** Up, Down and Remove buttons for an item in a list. */
export function itemControls({
  name,
  keyPrefix,
  index,
  count,
  onMove,
  onRemove,
}: ItemControlsOptions): HTMLElement {
  const controls = document.createElement('div');
  controls.className = 'item-controls';
  const up = button('Up', `${keyPrefix}.up`, () => onMove(index - 1));
  up.setAttribute('aria-label', `Move ${name} up`);
  up.disabled = index === 0;
  const down = button('Down', `${keyPrefix}.down`, () => onMove(index + 1));
  down.setAttribute('aria-label', `Move ${name} down`);
  down.disabled = index === count - 1;
  const remove = button('Remove', `${keyPrefix}.remove`, onRemove);
  remove.setAttribute('aria-label', `Remove ${name}`);
  remove.className = 'button--quiet';
  controls.append(up, down, remove);
  return controls;
}

/** "Sticky note" for `sticky-note`: how a choice from the schema reads in a list. */
export function readableChoice(value: string): string {
  const words = value.replaceAll('-', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}
