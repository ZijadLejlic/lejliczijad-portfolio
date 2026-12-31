// Behavior of the contact form (P1.CONT.03): shows the form (it is `hidden` until this runs, so a
// visitor without JS only sees the mailto fallback), validates with the shared schema on submit,
// shows errors per field (text + icon, aria-invalid, aria-describedby) and moves focus to the
// first invalid field, sends JSON to /api/contact and reports sending / success / error in the
// polite status region. After the first submit, a field's error updates as it is corrected.
// The Turnstile widget (P1.CONT.04, turnstile-widget.ts) loads lazily into the form's slot and is
// reset after every request that used its single-use token.
// Rules live in contact-form.ts; the field markup comes from the shared form components.
import { setBusy, setFieldError, setStatus, type FormControl } from '@/components/forms/form-dom';
import { syncCounter } from '@/components/forms/textarea-counter';
import { track } from '@/lib/analytics';
import { contactMessageBs } from '@/i18n/bs/contact-form';
import { documentLocale } from '@/lib/i18n';
import { onPage } from '@/lib/lifecycle';

import {
  CONTACT_ENDPOINT,
  CONTACT_FIELD_IDS,
  CONTACT_FORM_COPY,
  SEND_TIMEOUT_MS,
  VISIBLE_FIELDS,
  buildPayload,
  failureMessage,
  firstInvalidField,
  interpretResponse,
  validateContact,
  type ContactFormValues,
  type FormProblems,
  type SendOutcome,
  type VisibleField,
} from './contact-form';
import { TURNSTILE_RESPONSE_FIELD } from './turnstile';
import { attachTurnstile } from './turnstile-widget';

export const CONTACT_FORM_SELECTOR = 'form[data-contact-form]';
/** Fired on the form after a successful send; the analytics event (P1.ANL.03) listens to it. */
export const CONTACT_SUCCESS_EVENT = 'contact-form:success';

const installed = new WeakSet<Document>();

function text(form: HTMLFormElement, name: string): string {
  const value = new FormData(form).get(name);
  return typeof value === 'string' ? value : '';
}

function readValues(form: HTMLFormElement): ContactFormValues {
  return {
    name: text(form, 'name'),
    email: text(form, 'email'),
    company: text(form, 'company'),
    projectType: text(form, 'projectType'),
    budget: text(form, 'budget'),
    timeline: text(form, 'timeline'),
    message: text(form, 'message'),
    consent: new FormData(form).has('consent'),
    website: text(form, 'website'),
    turnstileToken: text(form, TURNSTILE_RESPONSE_FIELD),
  };
}

function controlFor(form: HTMLFormElement, field: VisibleField): FormControl | null {
  const element = form.querySelector(`#${CONTACT_FIELD_IDS[field]}`);
  return element instanceof HTMLInputElement ||
    element instanceof HTMLSelectElement ||
    element instanceof HTMLTextAreaElement
    ? element
    : null;
}

/** The message in the language of the page; the rules and the server speak English. */
const local = (message: string): string =>
  documentLocale() === 'bs' ? contactMessageBs(message) : message;

const isOffline = (): boolean => navigator.onLine === false;

async function send(payload: Record<string, unknown>, signal: AbortSignal): Promise<SendOutcome> {
  try {
    const response = await fetch(CONTACT_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      credentials: 'same-origin',
      signal,
    });
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    return interpretResponse(response.status, body);
  } catch {
    // The only abort that reaches the visitor is the send timeout; dispose() ignores the outcome.
    const message = failureMessage({ offline: isOffline(), timedOut: signal.aborted });
    return { kind: 'error', message };
  }
}

function setupForm(form: HTMLFormElement): () => void {
  const template = form.querySelector<HTMLTemplateElement>('template[data-field-error-template]');
  const status = form.querySelector<HTMLElement>('[data-contact-status]');
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]');
  let startedAt = performance.now();
  let attempted = false;
  let sending = false;
  let inFlight: AbortController | null = null;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let disposed = false;

  form.hidden = false;
  status?.setAttribute('tabindex', '-1');

  const slot = form.querySelector<HTMLElement>('[data-turnstile-slot]');
  const turnstile = slot
    ? attachTurnstile(form, slot, {
        onUnavailable: () => {
          if (!sending) setStatus(status, 'error', local(unavailableMessage()));
        },
      })
    : null;

  // Reloading an offline page would lose it, so offline never asks for a reload.
  const unavailableMessage = (): string =>
    isOffline() ? CONTACT_FORM_COPY.offlineError : CONTACT_FORM_COPY.securityCheckUnavailable;

  // A check that failed to load while the network was down gets another try once it is back.
  const onOnline = (): void => {
    turnstile?.retry();
    const label = status?.querySelector('[data-status-text]');
    if (label?.textContent === local(CONTACT_FORM_COPY.offlineError)) setStatus(status, 'idle');
  };

  const showProblems = (problems: FormProblems): void => {
    for (const field of VISIBLE_FIELDS) {
      const message = problems.fields[field];
      setFieldError(form, template, controlFor(form, field), message && local(message));
    }
    const first = firstInvalidField(problems);
    // Fields the visitor can fix come first; a form-level problem (the security check) shows once
    // they are all valid, so the status never points away from the highlighted fields.
    setStatus(
      status,
      'error',
      local(
        first ? CONTACT_FORM_COPY.checkFields : (problems.form ?? CONTACT_FORM_COPY.checkFields),
      ),
    );
    if (first) controlFor(form, first)?.focus();
  };

  const onSubmit = async (event: SubmitEvent): Promise<void> => {
    event.preventDefault();
    if (sending) return;
    attempted = true;

    const payload = buildPayload(readValues(form), performance.now() - startedAt);
    const problems = validateContact(payload);
    if (problems) {
      // Without a token because the check cannot run, asking to "complete" it would be a dead end.
      const noToken = problems.form !== undefined && payload['turnstileToken'] === '';
      if (noToken && (isOffline() || turnstile?.unavailable())) {
        problems.form = unavailableMessage();
      }
      showProblems(problems);
      // Field errors keep the status; otherwise a failed check is loaded again for the next try.
      if (noToken && !isOffline() && !firstInvalidField(problems)) turnstile?.retry();
      return;
    }

    sending = true;
    setBusy(form, button, true, local(CONTACT_FORM_COPY.sending));
    setStatus(status, 'sending', local(CONTACT_FORM_COPY.sendingStatus));
    inFlight = new AbortController();
    timeout = setTimeout(() => inFlight?.abort(), SEND_TIMEOUT_MS);
    const outcome = await send(payload, inFlight.signal);
    clearTimeout(timeout);
    inFlight = null;
    sending = false;
    if (disposed) return;
    setBusy(form, button, false, local(CONTACT_FORM_COPY.sending));
    // Siteverify spends the token (tech.md §9.1, step 9). A 422 is answered before that step, so
    // only then is the current token still good.
    if (outcome.kind !== 'invalid') turnstile?.reset();

    if (outcome.kind === 'success') {
      form.reset();
      for (const field of VISIBLE_FIELDS)
        setFieldError(form, template, controlFor(form, field), undefined);
      const textarea = controlFor(form, 'message');
      if (textarea instanceof HTMLTextAreaElement) syncCounter(textarea, false);
      attempted = false;
      startedAt = performance.now();
      setStatus(status, 'success', local(CONTACT_FORM_COPY.success));
      // The polite region announces it; focus follows so keyboard users land on the outcome.
      status?.focus();
      form.dispatchEvent(new CustomEvent(CONTACT_SUCCESS_EVENT, { bubbles: true }));
      track('contact_submit_success');
    } else if (outcome.kind === 'invalid') {
      showProblems(outcome.problems);
    } else {
      setStatus(status, 'error', local(outcome.message));
    }
  };

  // After the first submit, the edited field's error follows its value, so a fix shows at once.
  const onEdit = (event: Event): void => {
    if (!attempted || sending) return;
    const target = event.target;
    const field = VISIBLE_FIELDS.find((name) => CONTACT_FIELD_IDS[name] === (target as Element).id);
    if (!field) return;
    const problems = validateContact(buildPayload(readValues(form), performance.now() - startedAt));
    const message = problems?.fields[field];
    setFieldError(form, template, controlFor(form, field), message && local(message));
  };

  const submitListener = (event: SubmitEvent): void => void onSubmit(event);
  form.addEventListener('submit', submitListener);
  form.addEventListener('input', onEdit);
  form.addEventListener('change', onEdit);
  window.addEventListener('online', onOnline);

  return () => {
    disposed = true;
    clearTimeout(timeout);
    inFlight?.abort();
    turnstile?.dispose();
    form.removeEventListener('submit', submitListener);
    form.removeEventListener('input', onEdit);
    form.removeEventListener('change', onEdit);
    window.removeEventListener('online', onOnline);
  };
}

/** Once per document; every page load wires the contact forms on that page. */
export function installContactForms(doc: Document): void {
  if (installed.has(doc)) return;
  installed.add(doc);
  onPage(() => {
    const cleanups = [...doc.querySelectorAll<HTMLFormElement>(CONTACT_FORM_SELECTOR)].map(
      setupForm,
    );
    return cleanups.length > 0 ? () => cleanups.forEach((cleanup) => cleanup()) : undefined;
  });
}
