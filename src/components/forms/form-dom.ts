// DOM writes shared by the forms (contact, guide): one field's error, the form status and the
// submit button's busy state. The markup they touch comes from the field components.

export type FormControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function describedByTokens(control: Element): string[] {
  return (control.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
}

/**
 * Writes or clears one field's error with the same markup FieldError renders on the server: the
 * paragraph is cloned from a <template> (no HTML strings), the text goes in with textContent.
 */
export function setFieldError(
  form: HTMLFormElement,
  template: HTMLTemplateElement | null,
  control: FormControl | null,
  message: string | undefined,
): void {
  const root = control?.closest<HTMLElement>('.field, .checkbox');
  if (!control || !root) return;

  const errorId = `${control.id}-error`;
  let error = form.querySelector<HTMLElement>(`#${errorId}`);
  const tokens = describedByTokens(control).filter((token) => token !== errorId);

  if (message === undefined) {
    const footer = error?.parentElement;
    error?.remove();
    if (footer?.classList.contains('field__footer') && footer.childElementCount === 0) {
      footer.remove();
    }
    control.removeAttribute('aria-invalid');
    delete root.dataset['invalid'];
  } else {
    if (!error) {
      const clone = template?.content.firstElementChild?.cloneNode(true);
      if (!(clone instanceof HTMLElement)) return;
      error = clone;
      error.id = errorId;
      if (root.classList.contains('checkbox')) {
        root.append(error);
      } else {
        let footer = root.querySelector<HTMLElement>(':scope > .field__footer');
        if (!footer) {
          footer = document.createElement('div');
          footer.className = 'field__footer';
          root.append(footer);
        }
        footer.prepend(error);
      }
    }
    const span = error.querySelector('span');
    if (span) span.textContent = message;
    tokens.push(errorId);
    control.setAttribute('aria-invalid', 'true');
    root.dataset['invalid'] = '';
  }

  if (tokens.length > 0) control.setAttribute('aria-describedby', tokens.join(' '));
  else control.removeAttribute('aria-describedby');
}

/**
 * Writes or clears the error of a radio group (FieldGroup with `radios`), with the markup FieldGroup
 * renders on the server: the state sits on the fieldset, since a lone radio has no aria-invalid.
 */
export function setGroupError(
  group: HTMLFieldSetElement | null,
  template: HTMLTemplateElement | null,
  id: string,
  message: string | undefined,
): void {
  if (!group) return;
  const errorId = `${id}-error`;
  const tokens = describedByTokens(group).filter((token) => token !== errorId);
  group.querySelector(`#${errorId}`)?.remove();

  if (message === undefined) {
    group.removeAttribute('aria-invalid');
    delete group.dataset['invalid'];
  } else {
    const error = template?.content.firstElementChild?.cloneNode(true);
    if (!(error instanceof HTMLElement)) return;
    error.id = errorId;
    const span = error.querySelector('span');
    if (span) span.textContent = message;
    group.append(error);
    tokens.push(errorId);
    group.setAttribute('aria-invalid', 'true');
    group.dataset['invalid'] = '';
  }

  if (tokens.length > 0) group.setAttribute('aria-describedby', tokens.join(' '));
  else group.removeAttribute('aria-describedby');
}

export function setStatus(
  status: HTMLElement | null,
  state: 'idle' | 'sending' | 'success' | 'error',
  message = '',
): void {
  if (!status) return;
  status.dataset['state'] = state;
  const paragraph = status.querySelector<HTMLElement>('[data-status-message]');
  if (!paragraph) return;
  paragraph.hidden = state === 'idle';
  for (const icon of paragraph.querySelectorAll<HTMLElement>('[data-status-icon]')) {
    icon.hidden = icon.dataset['statusIcon'] !== state;
  }
  const label = paragraph.querySelector<HTMLElement>('[data-status-text]');
  if (label) label.textContent = state === 'idle' ? '' : message;
}

export function setBusy(
  form: HTMLFormElement,
  button: HTMLButtonElement | null,
  busy: boolean,
  busyLabel: string,
): void {
  form.setAttribute('aria-busy', String(busy));
  if (!button) return;
  // Same contract as Button's `loading` prop (P1.DS.10): focus stays on the button, and
  // button-guard.ts cancels clicks and implicit submission while aria-disabled is set.
  button.querySelector('.button__spinner')?.remove();
  button.querySelector('.button__status')?.remove();
  if (busy) {
    button.dataset['loading'] = '';
    button.setAttribute('aria-disabled', 'true');
    const spinner = document.createElement('span');
    spinner.className = 'button__spinner';
    spinner.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.className = 'button__status';
    label.textContent = busyLabel;
    button.append(spinner, label);
  } else {
    delete button.dataset['loading'];
    button.removeAttribute('aria-disabled');
  }
}
