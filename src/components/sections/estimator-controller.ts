// Behavior of the estimate calculator (P2.EST.03–10): shows one step at a time, keeps the answers in
// the URL fragment, follows Back and Forward, and asks the server for the result. The rules are in
// estimator.ts.
//
// An answer replaces the current history entry; moving to another step adds one. New entries go
// through the router's own navigate(), so they carry its history state: a bare pushState() entry
// would leave the visitor on the wrong page when they come back to it from another one.

import { navigate } from 'astro:transitions/client';

import { setFieldError, setGroupError } from '@/components/forms/form-dom';
import { keepStateOnLanguageSwitch } from '@/components/layout/language-switch';
import { FEATURES, PROJECT_TYPES, type EstimateInput } from '@/data/pricing';
import { documentLocale, inLocale } from '@/lib/i18n';
import { ESTIMATE_COPY_BS } from '@/i18n/bs/estimate';
import { onPage } from '@/lib/lifecycle';

import { attachEstimateEmail } from './estimate-email-controller';
import { createEstimateFunnel } from './estimate-funnel';
import {
  ESTIMATE_COPY,
  ESTIMATE_ENDPOINT,
  ESTIMATE_TIMEOUT_MS,
  EXTRA_COUNTS,
  SCOPE_COUNTS,
  countError,
  estimateHash,
  estimateOutcome,
  estimateRequest,
  estimateSummary,
  featuresFor,
  isEstimateHash,
  neighborStep,
  parseEstimateHash,
  reachableStep,
  readCount,
  resultText,
  scopeField,
  stepProgress,
  type CountField,
  type EstimateOutcome,
  type EstimateState,
  type EstimateStep,
} from './estimator';

const COUNT_FIELDS: readonly CountField[] = [...SCOPE_COUNTS, ...EXTRA_COUNTS];

let installed = false;

function setupPage(): (() => void) | undefined {
  const form = document.querySelector<HTMLFormElement>('[data-estimator]');
  if (!form) return undefined;
  const locale = documentLocale();
  const copy = inLocale(locale, ESTIMATE_COPY, ESTIMATE_COPY_BS);

  const panels = Array.from(form.querySelectorAll<HTMLElement>('[data-estimate-step]'));
  const typeRadios = Array.from(form.querySelectorAll<HTMLInputElement>('input[name="type"]'));
  const scopeFields = Array.from(form.querySelectorAll<HTMLElement>('[data-estimate-scope]'));
  const countInputs = COUNT_FIELDS.flatMap((field) => {
    const input = form.querySelector<HTMLInputElement>(`[data-estimate-count="${field}"]`);
    return input ? [{ field, input }] : [];
  });
  const featureBoxes = Array.from(
    form.querySelectorAll<HTMLInputElement>('input[name="features"]'),
  );
  const timelineRadios = Array.from(
    form.querySelectorAll<HTMLInputElement>('input[name="timeline"]'),
  );
  const progressText = form.querySelector<HTMLElement>('[data-estimate-progress]');
  const back = form.querySelector<HTMLButtonElement>('[data-estimate-back]');
  const next = form.querySelector<HTMLButtonElement>('[data-estimate-next]');
  const errorTemplate = form.querySelector<HTMLTemplateElement>('[data-field-error-template]');

  const price = form.querySelector<HTMLElement>('[data-estimate-price]');
  const detail = form.querySelector<HTMLElement>('[data-estimate-detail]');
  const retry = form.querySelector<HTMLElement>('[data-estimate-retry]');
  const summary = form.querySelector<HTMLElement>('[data-estimate-summary]');
  const cta = form.querySelector<HTMLElement>('[data-estimate-cta]');
  const guide = document.querySelector<HTMLElement>('[data-estimate-guide]');
  const itemTemplate = form.querySelector<HTMLTemplateElement>('[data-estimate-item-template]');

  let state: EstimateState = parseEstimateHash(location.hash);
  /** The request whose answer is on the page or on its way; `null` when a new one is needed. */
  let askedFor: string | null = null;
  let inFlight: AbortController | null = null;
  /** The answers whose estimate is on the page; only those can be emailed. */
  let answered: EstimateInput | null = null;
  const email = attachEstimateEmail(form);
  const funnel = createEstimateFunnel();

  const href = (): string => `${location.pathname}${location.search}${estimateHash(state)}`;

  function setTypeError(message?: string): void {
    const group = typeRadios[0]?.closest('fieldset') ?? null;
    setGroupError(group, errorTemplate, 'estimate-type', message);
  }

  /** Writes the saved numbers back, which also drops a rejected entry and its error. */
  function renderCounts(): void {
    if (!form) return;
    for (const { field, input } of countInputs) {
      input.value = String(state.draft[field]);
      setFieldError(form, errorTemplate, input, undefined);
    }
  }

  /** Marks the wrong numbers on the open step and returns the first one. */
  function rejectedCount(): HTMLInputElement | undefined {
    if (!form) return undefined;
    const rejected = countInputs.filter(
      ({ field, input }) =>
        input.closest('[hidden]') === null && readCount(field, input.value) === null,
    );
    for (const { field, input } of rejected) {
      setFieldError(form, errorTemplate, input, countError(field, locale));
    }
    return rejected[0]?.input;
  }

  function render(): void {
    for (const panel of panels) panel.hidden = panel.dataset['estimateStep'] !== state.step;
    for (const radio of typeRadios) radio.checked = radio.value === state.draft.type;
    if (state.draft.type !== null) setTypeError();
    const asked = state.draft.type === null ? null : scopeField(state.draft.type);
    for (const field of scopeFields) field.hidden = field.dataset['estimateScope'] !== asked;
    const offered = state.draft.type === null ? FEATURES : featuresFor(state.draft.type);
    for (const box of featureBoxes) {
      const root = box.closest<HTMLElement>('.checkbox');
      if (root) root.hidden = !offered.some((feature) => feature === box.value);
      box.checked = state.draft.features.some((feature) => feature === box.value);
    }
    for (const radio of timelineRadios) {
      radio.checked = (radio.value === 'fast') === state.draft.fastTrack;
    }

    const { text, ratio } = stepProgress(state, locale);
    if (progressText) progressText.textContent = text;
    form?.style.setProperty('--estimate-progress', String(ratio));
    if (back) back.hidden = neighborStep(state, 'previous') === null;
    if (next) next.hidden = neighborStep(state, 'next') === null;
    if (cta) cta.hidden = state.step !== 'result';
    if (guide) guide.hidden = state.step !== 'result';
    void updateResult();
    offerEmail();
  }

  function offerEmail(): void {
    email?.update(state.step === 'result' ? answered : null);
  }

  /** The answer, or its error, or `null` while it is on its way. */
  function renderAnswer(outcome: EstimateOutcome | null): void {
    let text: { price: string; detail: string } = { price: '', detail: copy.loading };
    if (outcome) {
      text = outcome.ok
        ? resultText(outcome.result, locale)
        : { price: '', detail: outcome.message };
    }
    if (price) {
      price.hidden = text.price === '';
      price.textContent = text.price;
    }
    if (detail) detail.textContent = text.detail;
    if (retry) retry.hidden = outcome === null || outcome.ok;
  }

  function renderSummary(): void {
    const items = estimateSummary(state.draft, locale).flatMap((text) => {
      const item = itemTemplate?.content.firstElementChild?.cloneNode(true);
      if (!(item instanceof HTMLElement)) return [];
      const label = item.querySelector('span');
      if (label) label.textContent = text;
      return [item];
    });
    summary?.replaceChildren(...items);
  }

  /** On the result step, asks the server once per set of answers; on any other step, stops asking. */
  async function updateResult(): Promise<void> {
    const request = state.step === 'result' ? estimateRequest(state.draft) : null;
    const body = request && JSON.stringify(request);
    if (body !== null && body === askedFor) return;
    // An answer that is already here stays valid for a visitor who goes back and returns.
    if (body === null && inFlight === null) return;
    inFlight?.abort();
    inFlight = null;
    answered = null;
    askedFor = body;
    if (body === null) return;

    const current = new AbortController();
    inFlight = current;
    renderSummary();
    renderAnswer(null);
    let outcome: EstimateOutcome;
    try {
      const response = await fetch(ESTIMATE_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        credentials: 'same-origin',
        signal: AbortSignal.any([current.signal, AbortSignal.timeout(ESTIMATE_TIMEOUT_MS)]),
      });
      outcome = estimateOutcome(response.status, await response.json().catch(() => null), locale);
    } catch {
      outcome = { ok: false, message: copy.failed };
    }
    if (current.signal.aborted) return;
    inFlight = null;
    // A failed request may be repeated by leaving the step and coming back.
    if (outcome.ok) {
      answered = request;
      funnel.completed();
    } else askedFor = null;
    renderAnswer(outcome);
    offerEmail();
  }

  /** After a step change: bring the new step into view and read its title to screen readers. */
  function focusStep(): void {
    const title = panels
      .find((panel) => !panel.hidden)
      ?.querySelector<HTMLElement>('[data-estimate-title]');
    if (form && form.getBoundingClientRect().top < 0) form.scrollIntoView({ block: 'start' });
    title?.focus({ preventScroll: true });
  }

  function goTo(step: EstimateStep): void {
    state = { ...state, step };
    void navigate(href());
    render();
    renderCounts();
    focusStep();
  }

  const onSubmit = (event: SubmitEvent): void => {
    event.preventDefault();
    if (state.draft.type === null) {
      setTypeError(copy.typeRequired);
      typeRadios[0]?.focus();
      return;
    }
    const rejected = rejectedCount();
    if (rejected) {
      rejected.focus();
      return;
    }
    const step = neighborStep(state, 'next');
    if (!step) return;
    // Before goTo(), which asks for the estimate: the funnel must be open when the answer arrives.
    funnel.reached(step);
    goTo(step);
  };

  const onBack = (): void => {
    const step = neighborStep(state, 'previous');
    if (step) goTo(step);
  };

  const onRetry = (): void => {
    void updateResult();
    // The button is hidden while the request runs, so the focus needs another place.
    focusStep();
  };

  // A number is saved while it is typed and its error clears at once, not on `change`: that fires
  // when a click on a button takes the focus away, and the button would move from under the pointer.
  const onInput = (event: Event): void => {
    const typed = countInputs.find(({ input }) => input === event.target);
    const count = typed ? readCount(typed.field, typed.input.value) : null;
    if (!typed || count === null) return;
    state = { ...state, draft: { ...state.draft, [typed.field]: count } };
    setFieldError(form, errorTemplate, typed.input, undefined);
  };

  const onChange = (event: Event): void => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    if (input.name === 'type') {
      const type = PROJECT_TYPES.find((value) => value === input.value) ?? null;
      state = { ...state, draft: { ...state.draft, type } };
    } else if (input.name === 'features') {
      const checked = featureBoxes.filter((box) => box.checked).map((box) => box.value);
      const features = FEATURES.filter((feature) => checked.includes(feature));
      state = { ...state, draft: { ...state.draft, features } };
    } else if (input.name === 'timeline') {
      state = { ...state, draft: { ...state.draft, fastTrack: input.value === 'fast' } };
    }
    funnel.started();
    // Numbers are already in the state (onInput); here they only reach the URL, because browsers
    // limit how often a page may call replaceState().
    history.replaceState(history.state, '', href());
    render();
  };

  const onHashChange = (): void => {
    if (location.hash !== '' && !isEstimateHash(location.hash)) return;
    const linked = parseEstimateHash(location.hash);
    const previous = state.step;
    // Back and Forward (entries with the router's state) only change the step: an older entry does
    // not know the answers given after it. A link pasted over the address has no state and wins.
    state =
      history.state === null
        ? linked
        : { ...state, step: reachableStep(linked.step, state.draft.type) };
    history.replaceState(history.state, '', href());
    render();
    renderCounts();
    if (state.step !== previous) focusStep();
  };

  form.addEventListener('submit', onSubmit);
  form.addEventListener('input', onInput);
  form.addEventListener('change', onChange);
  back?.addEventListener('click', onBack);
  retry?.addEventListener('click', onRetry);
  window.addEventListener('hashchange', onHashChange);
  const stopKeepingState = keepStateOnLanguageSwitch(() => estimateHash(state));

  render();
  renderCounts();
  form.dataset['ready'] = '';

  return () => {
    inFlight?.abort();
    email?.dispose();
    window.removeEventListener('hashchange', onHashChange);
    stopKeepingState();
  };
}

/** Registers the page lifecycle once per visit; later calls do nothing. */
export function installEstimator(): void {
  if (installed) return;
  installed = true;
  onPage(setupPage);
}
