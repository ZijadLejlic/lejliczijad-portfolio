// Shiki transformer: swaps the `style` attributes of highlighted code for classes (styled in
// src/styles/prose.css). Astro's `css-variables` theme still writes `style` on <pre> and on every
// token, which html-validate rejects (`no-inline-style`) and CSP only allows by hash. Runs at build
// time, after Astro's own transformer, so it sees the final styles.

interface HastNode {
  type: string;
  properties?: Record<string, unknown> | undefined;
  children?: unknown[] | undefined;
}

/** Declarations that the stylesheet already applies to every code block. */
const COVERED = new Set([
  'background-color:var(--astro-code-background)',
  'color:var(--astro-code-foreground)',
  'overflow-x:auto',
]);

const FIXED_CLASSES: Record<string, string> = {
  'font-style:italic': 'astro-code-italic',
  'font-weight:bold': 'astro-code-bold',
  'text-decoration:underline': 'astro-code-underline',
  'user-select:none': 'astro-code-noselect',
};

const VARIABLE_COLOR = /^color:var\(--(astro-code-[a-z-]+)\)$/;

function classFor(declaration: string): string {
  const name = FIXED_CLASSES[declaration] ?? VARIABLE_COLOR.exec(declaration)?.[1];
  // Failing the build beats silently dropping a style the theme or a new option introduced.
  if (!name) throw new Error(`shiki-classes: no class for "${declaration}".`);
  return name;
}

function convert(node: HastNode): void {
  const { properties } = node;
  if (properties && typeof properties.style === 'string') {
    const classes = properties.style
      .split(';')
      .map((part) => part.replace(/\s/g, ''))
      .filter((part) => part !== '' && !COVERED.has(part))
      .map(classFor);
    delete properties.style;
    if (classes.length > 0) {
      properties.class = [properties.class, ...classes].flat().filter(Boolean).join(' ');
    }
  }
  for (const child of node.children ?? []) convert(child as HastNode);
}

export function shikiClasses() {
  return {
    name: 'lejliczijad:shiki-classes',
    pre(node: HastNode): void {
      convert(node);
    },
  };
}
