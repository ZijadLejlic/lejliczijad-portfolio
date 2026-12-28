// Behavior of the estimate calculator (P2.EST.03, P2.EST.08): shows one step at a time, keeps the
// answers in the URL fragment and follows Back and Forward. The rules are in estimator.ts.
//
// An answer replaces the current history entry; moving to another step adds one. New entries go
// through the router's own navigate(), so they carry its history state: a bare pushState() entry
// would leave the visitor on the wrong page when they come back to it from another one.

import { navigate } from 'astro:transitions/client';

import { setGroupError } from '@/components/forms/form-dom';
import { PROJECT_TYPES } from '@/data/pricing';
import { onPage } from '@/lib/lifecycle';

import {
  ESTIMATE_COPY,
  estimateHash,
  isEstimateHash,
  neighborStep,
  parseEstimateHash,
  reachableStep,
  stepProgress,
  type EstimateState,
  type EstimateStep,
} from './estimator';

let installed = false;

function setupPage(): (() => void) | undefined {
  const form = document.querySelector<HTMLFormElement>('[data-estimator]');
  if (!form) return undefined;

  const panels = Array.from(form.querySelectorAll<HTMLElement>('[data-estimate-step]'));
  const typeRadios = Array.from(form.querySelectorAll<HTMLInputElement>('input[name="type"]'));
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

  function render(): void {
    for (const panel of panels) panel.hidden = panel.dataset['estimateStep'] !== state.step;
    for (const radio of typeRadios) radio.checked = radio.value === state.draft.type;
    if (state.draft.type !== null) setTypeError();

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
    focusStep();
  }

  const onSubmit = (event: SubmitEvent): void => {
    event.preventDefault();
    if (state.draft.type === null) {
      setTypeError(ESTIMATE_COPY.typeRequired);
      typeRadios[0]?.focus();
      return;
    }
    const step = neighborStep(state, 'next');
    if (step) goTo(step);
  };

  const onBack = (): void => {
    const step = neighborStep(state, 'previous');
    if (step) goTo(step);
  };

  const onChange = (event: Event): void => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || input.name !== 'type') return;
    const type = PROJECT_TYPES.find((value) => value === input.value) ?? null;
    state = { ...state, draft: { ...state.draft, type } };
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
    if (state.step !== previous) focusStep();
  };

  form.addEventListener('submit', onSubmit);
  form.addEventListener('change', onChange);
  back?.addEventListener('click', onBack);
  window.addEventListener('hashchange', onHashChange);

  render();
  form.dataset['ready'] = '';

  return () => window.removeEventListener('hashchange', onHashChange);
}

/** Registers the page lifecycle once per visit; later calls do nothing. */
export function installEstimator(): void {
  if (installed) return;
  installed = true;
  onPage(setupPage);
}
