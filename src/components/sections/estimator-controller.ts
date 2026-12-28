// Behavior of the estimate calculator (P2.EST.03–06, P2.EST.08): shows one step at a time, keeps the
// answers in the URL fragment and follows Back and Forward. The rules are in estimator.ts.
//
// An answer replaces the current history entry; moving to another step adds one. New entries go
// through the router's own navigate(), so they carry its history state: a bare pushState() entry
// would leave the visitor on the wrong page when they come back to it from another one.

import { navigate } from 'astro:transitions/client';

import { setFieldError, setGroupError } from '@/components/forms/form-dom';
import { FEATURES, PROJECT_TYPES } from '@/data/pricing';
import { onPage } from '@/lib/lifecycle';

import {
  ESTIMATE_COPY,
  EXTRA_COUNTS,
  SCOPE_COUNTS,
  countError,
  estimateHash,
  featuresFor,
  isEstimateHash,
  neighborStep,
  parseEstimateHash,
  reachableStep,
  readCount,
  scopeField,
  stepProgress,
  type CountField,
  type EstimateState,
  type EstimateStep,
} from './estimator';

const COUNT_FIELDS: readonly CountField[] = [...SCOPE_COUNTS, ...EXTRA_COUNTS];

let installed = false;

function setupPage(): (() => void) | undefined {
  const form = document.querySelector<HTMLFormElement>('[data-estimator]');
  if (!form) return undefined;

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

  let state: EstimateState = parseEstimateHash(location.hash);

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
      setFieldError(form, errorTemplate, input, countError(field));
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

    const { text, ratio } = stepProgress(state);
    if (progressText) progressText.textContent = text;
    form?.style.setProperty('--estimate-progress', String(ratio));
    if (back) back.hidden = neighborStep(state, 'previous') === null;
    if (next) next.hidden = neighborStep(state, 'next') === null;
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
      setTypeError(ESTIMATE_COPY.typeRequired);
      typeRadios[0]?.focus();
      return;
    }
    const rejected = rejectedCount();
    if (rejected) {
      rejected.focus();
      return;
    }
    const step = neighborStep(state, 'next');
    if (step) goTo(step);
  };

  const onBack = (): void => {
    const step = neighborStep(state, 'previous');
    if (step) goTo(step);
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
  window.addEventListener('hashchange', onHashChange);

  render();
  renderCounts();
  form.dataset['ready'] = '';

  return () => window.removeEventListener('hashchange', onHashChange);
}

/** Registers the page lifecycle once per visit; later calls do nothing. */
export function installEstimator(): void {
  if (installed) return;
  installed = true;
  onPage(setupPage);
}
