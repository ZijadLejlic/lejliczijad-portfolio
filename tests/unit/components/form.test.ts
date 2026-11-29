import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';

import Checkbox from '@/components/forms/Checkbox.astro';
import FieldError from '@/components/forms/FieldError.astro';
import FieldGroup from '@/components/forms/FieldGroup.astro';
import FormStatus from '@/components/forms/FormStatus.astro';
import Input from '@/components/forms/Input.astro';
import RadioCard from '@/components/forms/RadioCard.astro';
import Select from '@/components/forms/Select.astro';
import Textarea from '@/components/forms/Textarea.astro';
import {
  ariaInvalid,
  counterState,
  describedBy,
  fieldIds,
  requireLabel,
} from '@/components/forms/form';

import formCss from '@/styles/form.css?raw';

// Rendered markup of the form fields (P1.DS.21): the label, aria-describedby and aria-invalid
// contract. Behavior in the browser (counter, keyboard) is in tests/e2e/form.spec.ts.
let container: AstroContainer;

beforeAll(async () => {
  container = await AstroContainer.create();
});

/** The first tag with the given name, as a plain attribute map. */
function tag(html: string, name: string): Record<string, string> {
  const match = new RegExp(`<${name}\\b([^>]*)>`).exec(html);
  if (!match) throw new Error(`No <${name}> in: ${html}`);
  const attributes: Record<string, string> = {};
  for (const [, key, value] of (match[1] ?? '').matchAll(/([\w:-]+)(?:="([^"]*)")?/g)) {
    if (key) attributes[key] = value ?? '';
  }
  return attributes;
}

describe('field ids and rules', () => {
  it('derives the hint and error ids from the control id', () => {
    expect(fieldIds('contact-email')).toEqual({
      control: 'contact-email',
      hint: 'contact-email-hint',
      error: 'contact-email-error',
    });
  });

  it('rejects ids that cannot be referenced safely', () => {
    for (const bad of ['', '1name', 'a b', 'a"b', 'a>b']) expect(() => fieldIds(bad)).toThrow();
  });

  it('refuses a field without a visible label', () => {
    expect(() => requireLabel('   ', 'x')).toThrow(/visible label/);
    expect(requireLabel(' Email ', 'x')).toBe('Email');
  });

  it('lists only the descriptions that exist, in reading order', () => {
    expect(describedBy('a', {})).toBeUndefined();
    expect(describedBy('a', { hint: true })).toBe('a-hint');
    expect(describedBy('a', { error: true })).toBe('a-error');
    expect(describedBy('a', { hint: true, error: true })).toBe('a-hint a-error');
  });

  it('sets aria-invalid only for a real message', () => {
    expect(ariaInvalid('Enter a valid email address.')).toBe('true');
    expect(ariaInvalid('   ')).toBeUndefined();
    expect(ariaInvalid(undefined)).toBeUndefined();
  });
});

describe('counterState', () => {
  it('stays quiet while far from the limit', () => {
    const state = counterState(120, 5000);
    expect(state).toMatchObject({ level: 'ok', remaining: 4880, text: '120 / 5000' });
    expect(state.announcement).toBe('');
  });

  it('warns within 10% of the limit and at the limit', () => {
    expect(counterState(179, 200).level).toBe('ok');
    const near = counterState(180, 200);
    expect(near.level).toBe('near');
    expect(near.announcement).toBe('20 characters left.');
    expect(counterState(199, 200).announcement).toBe('1 character left.');
    const limit = counterState(200, 200);
    expect(limit.level).toBe('limit');
    expect(limit.announcement).toBe('Character limit reached (200).');
  });

  it('clamps nonsense input and rejects a bad limit', () => {
    expect(counterState(-3, 10).length).toBe(0);
    expect(counterState(15, 10).remaining).toBe(0);
    expect(() => counterState(1, 0)).toThrow();
  });
});

describe('Input', () => {
  const props = { id: 'email', name: 'email', label: 'Email', type: 'email' };

  it('renders a real label for the control and no description by default', async () => {
    const html = await container.renderToString(Input, { props });
    expect(html).toMatch(/<label class="field__label" for="email">\s*Email\s*<\/label>/);
    const input = tag(html, 'input');
    expect(input['id']).toBe('email');
    expect(input['type']).toBe('email');
    expect(input).not.toHaveProperty('aria-invalid');
    expect(input).not.toHaveProperty('aria-describedby');
  });

  it('points aria-describedby at the hint and the error, and sets aria-invalid', async () => {
    const html = await container.renderToString(Input, {
      props: { ...props, hint: 'Where I reply.', error: 'Enter a valid email address.' },
    });
    const input = tag(html, 'input');
    expect(input['aria-invalid']).toBe('true');
    expect(input['aria-describedby']).toBe('email-hint email-error');
    expect(html).toContain('id="email-hint"');
    expect(html).toContain('id="email-error"');
    expect(html).toContain('Enter a valid email address.');
  });

  it('marks required with the attribute and a decorative asterisk', async () => {
    const html = await container.renderToString(Input, { props: { ...props, required: true } });
    expect(tag(html, 'input')).toHaveProperty('required');
    expect(html).toMatch(/<span class="field__required"[^>]*aria-hidden="true">\*<\/span>/);
  });

  it('fails the build when the label is empty', async () => {
    await expect(
      container.renderToString(Input, { props: { ...props, label: ' ' } }),
    ).rejects.toThrow(/visible label/);
  });

  it('keeps native attributes and cannot be overridden into losing the description', async () => {
    const html = await container.renderToString(Input, {
      props: { ...props, error: 'Bad.', autocomplete: 'email', 'aria-describedby': 'other' },
    });
    const input = tag(html, 'input');
    expect(input['autocomplete']).toBe('email');
    expect(input['aria-describedby']).toBe('email-error');
  });
});

describe('Textarea', () => {
  const props = { id: 'message', name: 'message', label: 'Message' };

  it('has no counter without maxlength', async () => {
    const html = await container.renderToString(Textarea, { props });
    expect(html).not.toContain('data-counter');
  });

  it('adds a hidden counter, with the number hidden from assistive tech', async () => {
    const html = await container.renderToString(Textarea, {
      props: { ...props, maxlength: 200, value: 'Hello' },
    });
    expect(tag(html, 'textarea')['maxlength']).toBe('200');
    expect(html).toMatch(/<div class="field__counter"[^>]*data-counter[^>]*hidden/);
    expect(html).toMatch(/<span aria-hidden="true" data-counter-text>\s*5 \/ 200\s*<\/span>/);
    expect(html).toMatch(/role="status"[^>]*data-counter-status/);
    // The counter is not part of aria-describedby: its text goes stale between keystrokes.
    expect(tag(html, 'textarea')).not.toHaveProperty('aria-describedby');
  });

  it('puts the initial value inside the element and describes an error', async () => {
    const html = await container.renderToString(Textarea, {
      props: { ...props, value: 'Too short', error: 'Write at least 20 characters.' },
    });
    expect(html).toMatch(/>Too short<\/textarea>/);
    const area = tag(html, 'textarea');
    expect(area['aria-invalid']).toBe('true');
    expect(area['aria-describedby']).toBe('message-error');
  });
});

describe('Select', () => {
  const options = [
    { value: 'a', label: 'Option A' },
    { value: 'b', label: 'Option B', disabled: true },
  ];

  it('adds an empty first option for the placeholder and selects the given value', async () => {
    const html = await container.renderToString(Select, {
      props: {
        id: 'kind',
        name: 'kind',
        label: 'Kind',
        options,
        placeholder: 'Choose',
        value: 'a',
      },
    });
    expect(html).toMatch(/<option value="">Choose<\/option>/);
    expect(html).toMatch(/<option value="a"[^>]*selected/);
    expect(html).toMatch(/<option value="b"[^>]*disabled/);
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/);
  });

  it('describes an error and sets aria-invalid', async () => {
    const html = await container.renderToString(Select, {
      props: { id: 'kind', name: 'kind', label: 'Kind', options, error: 'Choose one.' },
    });
    const select = tag(html, 'select');
    expect(select['aria-invalid']).toBe('true');
    expect(select['aria-describedby']).toBe('kind-error');
  });
});

describe('Checkbox', () => {
  it('wraps the control in its label and accepts a link in the label slot', async () => {
    const html = await container.renderToString(Checkbox, {
      props: { id: 'consent', name: 'consent', required: true, error: 'Please accept.' },
      slots: { default: 'I agree to the <a href="/privacy">Privacy Policy</a>.' },
    });
    expect(html).toMatch(/<label class="checkbox__label" for="consent">/);
    expect(html).toContain('<a href="/privacy">Privacy Policy</a>');
    const input = tag(html, 'input');
    expect(input['type']).toBe('checkbox');
    expect(input['aria-invalid']).toBe('true');
    expect(input['aria-describedby']).toBe('consent-error');
    expect(input).toHaveProperty('required');
  });

  it('fails the build without label content', async () => {
    await expect(
      container.renderToString(Checkbox, { props: { id: 'consent', name: 'consent' } }),
    ).rejects.toThrow(/label content/);
  });
});

describe('RadioCard and FieldGroup', () => {
  it('names the radio by its title and describes it by the description', async () => {
    const html = await container.renderToString(RadioCard, {
      props: {
        id: 'kind-app',
        name: 'kind',
        value: 'app',
        label: 'Custom web app',
        description: 'Accounts and roles.',
      },
    });
    const input = tag(html, 'input');
    expect(input['type']).toBe('radio');
    expect(input['aria-labelledby']).toBe('kind-app-label');
    expect(input['aria-describedby']).toBe('kind-app-hint');
    expect(html).toContain('id="kind-app-label"');
    expect(html).toContain('id="kind-app-hint"');
  });

  it('omits the description reference when there is no description', async () => {
    const html = await container.renderToString(RadioCard, {
      props: { id: 'kind-video', name: 'kind', value: 'video', label: 'Promo video' },
    });
    expect(tag(html, 'input')).not.toHaveProperty('aria-describedby');
  });

  it('renders a fieldset with a legend; radios make it a radiogroup that exposes the error', async () => {
    const html = await container.renderToString(FieldGroup, {
      props: {
        id: 'kind',
        legend: 'Project type',
        hint: 'Pick one.',
        error: 'Choose a type.',
        radios: true,
      },
      slots: { default: '<input type="radio" name="kind">' },
    });
    const fieldset = tag(html, 'fieldset');
    expect(fieldset['role']).toBe('radiogroup');
    expect(fieldset['aria-invalid']).toBe('true');
    expect(fieldset['aria-describedby']).toBe('kind-hint kind-error');
    expect(html).toMatch(/<legend class="field__label">\s*Project type\s*<\/legend>/);
  });

  it('is a plain group without radios: no role and no aria-invalid', async () => {
    const html = await container.renderToString(FieldGroup, {
      props: { id: 'topics', legend: 'Topics', error: 'Pick one.' },
      slots: { default: '<input type="checkbox">' },
    });
    const fieldset = tag(html, 'fieldset');
    expect(fieldset).not.toHaveProperty('role');
    expect(fieldset).not.toHaveProperty('aria-invalid');
    expect(fieldset['aria-describedby']).toBe('topics-error');
  });
});

describe('FieldError and FormStatus', () => {
  it('renders nothing without a message', async () => {
    expect((await container.renderToString(FieldError, { props: { id: 'x-error' } })).trim()).toBe(
      '',
    );
    expect(
      (
        await container.renderToString(FieldError, { props: { id: 'x-error', message: '  ' } })
      ).trim(),
    ).toBe('');
  });

  it('shows the message as text next to a hidden icon', async () => {
    const html = await container.renderToString(FieldError, {
      props: { id: 'x-error', message: 'Required.' },
    });
    expect(tag(html, 'p')['id']).toBe('x-error');
    expect(html).toContain('Required.');
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/);
  });

  it('keeps an empty polite live region while idle', async () => {
    const html = await container.renderToString(FormStatus, { props: { message: 'Ignored' } });
    const region = tag(html, 'div');
    expect(region['role']).toBe('status');
    expect(region['aria-live']).toBe('polite');
    expect(region['data-state']).toBe('idle');
    expect(html).not.toContain('Ignored');
  });

  it('shows the message and an icon per state', async () => {
    const success = await container.renderToString(FormStatus, {
      props: { state: 'success', message: 'Sent.' },
    });
    expect(success).toContain('Sent.');
    expect(success).toContain('data-icon="check"');
    const error = await container.renderToString(FormStatus, {
      props: { state: 'error', message: 'Failed.' },
    });
    expect(error).toContain('data-icon="circle-alert"');
    const sending = await container.renderToString(FormStatus, {
      props: { state: 'sending', message: 'Sending…' },
    });
    expect(sending).toContain('form-status__spinner');
  });
});

describe('form.css', () => {
  it('scopes every rule under a form class, so the global sheet cannot leak', () => {
    const css = formCss.replace(/\/\*[\s\S]*?\*\//g, '');
    const prefix = /^\.(field|checkbox|radio-card|form-status)/;
    let checked = 0;
    for (const [, selectors] of css.matchAll(/(?:^|})\s*([^{}@]+)\{/g)) {
      const list = selectors?.trim();
      if (!list || /^(from|to|\d+%)/.test(list)) continue;
      for (const part of list.split(/,(?![^(]*\))/)) {
        expect(part.trim()).toMatch(prefix);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(40);
  });

  it('uses no hardcoded colors outside the forced-colors block', () => {
    const outside = formCss.split('@media (forced-colors')[0] ?? '';
    expect(outside).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
  });
});
