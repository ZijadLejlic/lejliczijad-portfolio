// Behavior of the "Email me this estimate" form (P2.EST.10). The calculator's controller says which
// answers have an estimate on the page (`update`); this one opens the form, validates with the
// shared schema, sends and reports the outcome in the polite status region. The form stays closed
// until the visitor asks for it, so the result alone never loads Turnstile (ADR-028).
import { setBusy, setFieldError, setStatus } from '@/components/forms/form-dom';
import type { EstimateInput } from '@/data/pricing';
import { documentLocale, inLocale } from '@/lib/i18n';
import { ESTIMATE_EMAIL_COPY_BS } from '@/i18n/bs/estimate';
import { contactMessageBs } from '@/i18n/bs/contact-form';
import { track } from '@/lib/analytics';
import { ESTIMATE_TURNSTILE_ACTION } from '@/server/schemas/estimate-email';

import {
  SEND_TIMEOUT_MS,
  interpretResponse,
  type FormProblems,
  type SendOutcome,
} from './contact-form';
import {
  ESTIMATE_EMAIL_COPY,
  ESTIMATE_EMAIL_ENDPOINT,
  ESTIMATE_EMAIL_FIELDS as FIELDS,
  ESTIMATE_EMAIL_FIELD_IDS as FIELD_IDS,
  ESTIMATE_EMAIL_FORM_ID,
  buildEstimateEmailPayload,
  validateEstimateEmail,
} from './estimate-email-form';
import { TURNSTILE_RESPONSE_FIELD } from './turnstile';
import { attachTurnstile } from './turnstile-widget';

export interface EstimateEmail {
  /** The answers of the estimate on the page, or `null` when there is none to email. */
  update(answers: EstimateInput | null): void;
  dispose(): void;
}

/** The same answers, also when the calculator made a new object for them. */
function sameEstimate(a: EstimateInput | null, b: EstimateInput | null): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function attachEstimateEmail(calculator: HTMLFormElement): EstimateEmail | null {
  const toggle = calculator.querySelector<HTMLButtonElement>('[data-estimate-email-toggle]');
  const found = calculator.ownerDocument.getElementById(ESTIMATE_EMAIL_FORM_ID);
  if (!toggle || !(found instanceof HTMLFormElement)) return null;
  const form = found;
  const locale = documentLocale();
  const COPY = inLocale(locale, ESTIMATE_EMAIL_COPY, ESTIMATE_EMAIL_COPY_BS);
  const message = (value: string | undefined) =>
    value && locale === 'bs'
      ? Object.values(ESTIMATE_EMAIL_COPY_BS).includes(value)
        ? value
        : contactMessageBs(value)
      : value;

  const template = form.querySelector<HTMLTemplateElement>('template[data-field-error-template]');
  const status = form.querySelector<HTMLElement>('[data-estimate-email-status]');
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]');
  const slot = form.querySelector<HTMLElement>('[data-turnstile-slot]');
  const startedAt = performance.now();
  const abort = new AbortController();
  let answers: EstimateInput | null = null;
  /** The last estimate that was on the page; stays while the visitor is on an earlier step. */
  let shown: EstimateInput | null = null;
  /** The estimate being sent, or `null`. */
  let sentFor: EstimateInput | null = null;
  let open = false;
  let attempted = false;
  let sending = false;

  status?.setAttribute('tabindex', '-1');
  const turnstile = slot
    ? attachTurnstile(form, slot, {
        action: ESTIMATE_TURNSTILE_ACTION,
        onUnavailable: () => setStatus(status, 'error', COPY.securityCheckUnavailable),
      })
    : null;

  const control = (field: (typeof FIELDS)[number]): HTMLInputElement | null =>
    form.querySelector<HTMLInputElement>(`#${FIELD_IDS[field]}`);

  const render = (): void => {
    toggle.hidden = answers === null;
    toggle.setAttribute('aria-expanded', String(open));
    form.hidden = answers === null || !open;
  };

  const read = (forAnswers: EstimateInput) => {
    const data = new FormData(form);
    const text = (name: string): string => String(data.get(name) ?? '');
    return buildEstimateEmailPayload(
      {
        name: text('name'),
        email: text('email'),
        consent: data.has('consent'),
        website: text('website'),
        turnstileToken: text(TURNSTILE_RESPONSE_FIELD),
      },
      forAnswers,
      performance.now() - startedAt,
    );
  };

  const showProblems = (problems: FormProblems): void => {
    for (const field of FIELDS) {
      setFieldError(form, template, control(field), message(problems.fields[field]));
    }
    const first = FIELDS.find((field) => problems.fields[field] !== undefined);
    setStatus(
      status,
      'error',
      first
        ? inLocale(locale, 'Please check the highlighted fields.', 'Provjerite označena polja.')
        : (message(problems.form) ?? COPY.securityCheckUnavailable),
    );
    if (first) control(first)?.focus();
  };

  const send = async (): Promise<void> => {
    if (sending || answers === null) return;
    attempted = true;
    const payload = read(answers);
    const problems = validateEstimateEmail(payload);
    if (problems) {
      if (payload.turnstileToken === '' && turnstile?.unavailable()) {
        problems.form = COPY.securityCheckUnavailable;
        turnstile.retry();
      }
      showProblems(problems);
      return;
    }

    sending = true;
    const requested = answers;
    sentFor = requested;
    setBusy(form, button, true, COPY.sending);
    setStatus(status, 'sending', COPY.sendingStatus);
    let outcome: SendOutcome;
    try {
      const response = await fetch(ESTIMATE_EMAIL_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        credentials: 'same-origin',
        signal: AbortSignal.any([abort.signal, AbortSignal.timeout(SEND_TIMEOUT_MS)]),
      });
      outcome = interpretResponse(response.status, await response.json().catch(() => null));
    } catch {
      outcome = { kind: 'error', message: COPY.networkError };
    }
    if (abort.signal.aborted) return;
    sending = false;
    sentFor = null;
    setBusy(form, button, false, COPY.sending);
    // A 422 is answered before the token is spent (tech.md §9.1, step 9).
    if (outcome.kind !== 'invalid') turnstile?.reset();

    if (outcome.kind === 'success') track('estimate_email_sent');
    // The answer is about the estimate that was sent. With another one on the page by now, saying
    // "on its way" (or an error) would be about the wrong estimate (P6.REF.38, A1).
    if (!sameEstimate(shown, requested)) return;

    if (outcome.kind === 'success') {
      form.reset();
      attempted = false;
      for (const field of FIELDS) setFieldError(form, template, control(field), undefined);
      setStatus(status, 'success', COPY.success);
      status?.focus();
    } else if (outcome.kind === 'invalid') {
      showProblems(outcome.problems);
    } else {
      setStatus(status, 'error', message(outcome.message) ?? COPY.networkError);
    }
  };

  const onToggle = (): void => {
    open = !open;
    render();
    if (open) control('name')?.focus();
  };

  const onSubmit = (event: SubmitEvent): void => {
    event.preventDefault();
    void send();
  };

  // After the first submit, a field's error follows its value, so a fix shows at once.
  const onEdit = (event: Event): void => {
    if (!attempted || sending || answers === null) return;
    const id = (event.target as Element).id;
    const field = FIELDS.find((name) => FIELD_IDS[name] === id);
    if (!field) return;
    const problems = validateEstimateEmail(read(answers));
    setFieldError(form, template, control(field), message(problems?.fields[field]));
  };

  toggle.addEventListener('click', onToggle);
  form.addEventListener('submit', onSubmit);
  form.addEventListener('input', onEdit);
  form.addEventListener('change', onEdit);

  return {
    update: (next) => {
      // Coming back to the result starts clean: "on its way" was about the estimate sent before.
      // While one is being sent, only another estimate clears its "sending" line.
      const stillSending = sending && sameEstimate(next, sentFor);
      if (next !== null && next !== answers && !stillSending) setStatus(status, 'idle');
      answers = next;
      if (next !== null) shown = next;
      render();
    },
    dispose: () => {
      abort.abort();
      turnstile?.dispose();
      toggle.removeEventListener('click', onToggle);
      form.removeEventListener('submit', onSubmit);
      form.removeEventListener('input', onEdit);
      form.removeEventListener('change', onEdit);
    },
  };
}
