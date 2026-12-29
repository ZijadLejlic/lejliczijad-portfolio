// Behavior of the guide form (P2.LEAD.03): the same steps as the contact form, with three fields.
// It shows the form (invisible until this runs), shows the expired-link notice, validates with the
// shared schema, sends to /api/lead and reports the outcome in the polite status region.
import { setBusy, setFieldError, setStatus } from '@/components/forms/form-dom';
import { track } from '@/lib/analytics';
import { onPage } from '@/lib/lifecycle';

import { SEND_TIMEOUT_MS } from './contact-form';
import {
  GUIDE_COPY,
  GUIDE_FIELDS,
  GUIDE_FIELD_IDS,
  LEAD_ENDPOINT,
  buildLeadPayload,
  leadOutcome,
  securityCheckMessage,
  validateLead,
  type GuideProblems,
} from './guide-form';
import { TURNSTILE_RESPONSE_FIELD } from './turnstile';
import { attachTurnstile } from './turnstile-widget';
import { LEAD_TURNSTILE_ACTION } from '@/server/schemas/lead';

const installed = new WeakSet<Document>();

function setupForm(form: HTMLFormElement): () => void {
  const template = form.querySelector<HTMLTemplateElement>('template[data-field-error-template]');
  const status = form.querySelector<HTMLElement>('[data-guide-status]');
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]');
  const startedAt = performance.now();
  const abort = new AbortController();
  let attempted = false;
  let sending = false;

  form.dataset['ready'] = '';
  status?.setAttribute('tabindex', '-1');
  const expired = form.ownerDocument.querySelector<HTMLElement>('[data-guide-expired]');
  if (expired && new URLSearchParams(location.search).has('expired')) expired.hidden = false;

  const slot = form.querySelector<HTMLElement>('[data-turnstile-slot]');
  const turnstile = slot
    ? attachTurnstile(form, slot, {
        action: LEAD_TURNSTILE_ACTION,
        onUnavailable: () => setStatus(status, 'error', securityCheckMessage),
      })
    : null;

  const control = (field: string): HTMLInputElement | null =>
    form.querySelector<HTMLInputElement>(`#${field}`);

  const read = () => {
    const data = new FormData(form);
    const text = (name: string): string => String(data.get(name) ?? '');
    return buildLeadPayload(
      {
        name: text('name'),
        email: text('email'),
        consent: data.has('consent'),
        website: text('website'),
        turnstileToken: text(TURNSTILE_RESPONSE_FIELD),
      },
      performance.now() - startedAt,
    );
  };

  const showProblems = (problems: GuideProblems): void => {
    for (const field of GUIDE_FIELDS) {
      setFieldError(form, template, control(GUIDE_FIELD_IDS[field]), problems.fields[field]);
    }
    const first = GUIDE_FIELDS.find((field) => problems.fields[field] !== undefined);
    setStatus(
      status,
      'error',
      first ? 'Please check the highlighted fields.' : (problems.form ?? securityCheckMessage),
    );
    if (first) control(GUIDE_FIELD_IDS[first])?.focus();
  };

  const onSubmit = async (): Promise<void> => {
    if (sending) return;
    attempted = true;
    const payload = read();
    const problems = validateLead(payload);
    if (problems) {
      if (payload.turnstileToken === '' && turnstile?.unavailable()) {
        problems.form = securityCheckMessage;
        turnstile.retry();
      }
      showProblems(problems);
      return;
    }

    sending = true;
    setBusy(form, button, true, GUIDE_COPY.sending);
    setStatus(status, 'sending', GUIDE_COPY.sendingStatus);
    let outcome;
    try {
      const response = await fetch(LEAD_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        credentials: 'same-origin',
        signal: AbortSignal.any([abort.signal, AbortSignal.timeout(SEND_TIMEOUT_MS)]),
      });
      outcome = leadOutcome(response.status, await response.json().catch(() => null));
    } catch {
      outcome = { kind: 'error' as const, message: GUIDE_COPY.networkError };
    }
    if (abort.signal.aborted) return;
    sending = false;
    setBusy(form, button, false, GUIDE_COPY.sending);
    // A 422 is answered before the token is spent (tech.md §9.1, step 9).
    if (outcome.kind !== 'invalid') turnstile?.reset();

    if (outcome.kind === 'success') {
      form.reset();
      attempted = false;
      for (const field of GUIDE_FIELDS) {
        setFieldError(form, template, control(GUIDE_FIELD_IDS[field]), undefined);
      }
      setStatus(status, 'success', GUIDE_COPY.success);
      status?.focus();
      track('lead_magnet_submit');
    } else if (outcome.kind === 'invalid') {
      showProblems(outcome.problems);
    } else {
      setStatus(status, 'error', outcome.message);
    }
  };

  // After the first submit, a field's error follows its value, so a fix shows at once.
  const onEdit = (event: Event): void => {
    if (!attempted || sending) return;
    const id = (event.target as Element).id;
    const field = GUIDE_FIELDS.find((name) => GUIDE_FIELD_IDS[name] === id);
    if (!field) return;
    setFieldError(form, template, control(id), validateLead(read())?.fields[field]);
  };

  const onSubmitEvent = (event: SubmitEvent): void => {
    event.preventDefault();
    void onSubmit();
  };
  form.addEventListener('submit', onSubmitEvent);
  form.addEventListener('input', onEdit);
  form.addEventListener('change', onEdit);

  return () => {
    abort.abort();
    turnstile?.dispose();
    form.removeEventListener('submit', onSubmitEvent);
    form.removeEventListener('input', onEdit);
    form.removeEventListener('change', onEdit);
  };
}

/** Once per document; every page load wires the guide form on that page. */
export function installGuideForms(doc: Document): void {
  if (installed.has(doc)) return;
  installed.add(doc);
  onPage(() => {
    const cleanups = [...doc.querySelectorAll<HTMLFormElement>('form[data-guide-form]')].map(
      setupForm,
    );
    return cleanups.length > 0 ? () => cleanups.forEach((cleanup) => cleanup()) : undefined;
  });
}
