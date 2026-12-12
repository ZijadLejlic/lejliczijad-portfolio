import type { Page, Route } from '@playwright/test';

// A stand-in for Cloudflare's Turnstile api.js (P1.CONT.04), so no test contacts the challenge
// host. It implements the explicit-rendering surface the contact form uses (render, reset,
// remove), adds the hidden `cf-turnstile-response` input like the real widget and issues tokens
// `test-token-1`, `test-token-2`, … one tick after render or reset. `window.__turnstileStub` records
// the render options (without the callbacks) and the number of resets.

export const TURNSTILE_HOST = 'https://challenges.cloudflare.com/**';

export interface TurnstileStubOptions {
  /** `false` renders the widget but never issues a token, like an unsolved interactive check. */
  issueTokens?: boolean;
}

function stubScript({ issueTokens = true }: TurnstileStubOptions): string {
  return `(() => {
  const issueTokens = ${JSON.stringify(issueTokens)};
  const widgets = new Map();
  let issued = 0;
  const record = { renders: [], resets: 0, removes: 0 };
  const issue = (id) => {
    const widget = widgets.get(id);
    if (!widget || !issueTokens) return;
    issued += 1;
    const token = 'test-token-' + issued;
    widget.input.value = token;
    widget.options.callback?.(token);
  };
  window.__turnstileStub = record;
  window.turnstile = {
    render(container, options) {
      const id = 'stub-' + (widgets.size + 1);
      const box = document.createElement('div');
      box.dataset.turnstileStub = id;
      box.style.blockSize = '65px';
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = options['response-field-name'] || 'cf-turnstile-response';
      container.append(box, input);
      widgets.set(id, { options, input, box });
      const plain = {};
      for (const [key, value] of Object.entries(options)) {
        if (typeof value !== 'function') plain[key] = value;
      }
      record.renders.push(plain);
      setTimeout(() => issue(id), 0);
      return id;
    },
    reset(id) {
      const widget = widgets.get(id);
      if (!widget) return;
      record.resets += 1;
      widget.input.value = '';
      setTimeout(() => issue(id), 0);
    },
    remove(id) {
      const widget = widgets.get(id);
      if (!widget) return;
      record.removes += 1;
      widget.box.remove();
      widget.input.remove();
      widgets.delete(id);
    },
  };
  const src = document.currentScript && document.currentScript.src;
  const onload = src ? new URL(src).searchParams.get('onload') : null;
  if (onload && typeof window[onload] === 'function') window[onload]();
})();`;
}

export function fulfillTurnstile(route: Route, options: TurnstileStubOptions = {}): Promise<void> {
  return route.fulfill({
    status: 200,
    contentType: 'text/javascript',
    body: stubScript(options),
  });
}

/** Serves the stub for every request to the challenge host; a later route takes precedence. */
export async function stubTurnstile(page: Page, options: TurnstileStubOptions = {}): Promise<void> {
  await page.route(TURNSTILE_HOST, (route) => fulfillTurnstile(route, options));
}
