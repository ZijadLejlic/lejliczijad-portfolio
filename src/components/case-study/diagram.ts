// Rules for architecture diagram SVGs (P1.WORK.07). The SVG carries structure only: every colour,
// stroke and font size comes from the `arch-*` classes styled in ArchitectureDiagram.astro, so a
// diagram always follows the design tokens and never drifts from the dark palette.

/** The class vocabulary a diagram may use; each one is styled in ArchitectureDiagram.astro. */
export const ARCH_CLASSES = [
  'arch-group',
  'arch-group-label',
  'arch-node',
  'arch-node--accent',
  'arch-node--external',
  'arch-label',
  'arch-sublabel',
  'arch-edge',
  'arch-edge--dashed',
  'arch-edge-label',
  'arch-arrowhead',
] as const;

/** Shortest `<desc>` that can describe a flow (the template's is ~190 characters). */
export const DESC_MIN_LENGTH = 60;

/** Tags that would bypass the CSP, load something, or carry colour outside the tokens. */
const FORBIDDEN_TAGS = ['script', 'style', 'foreignObject', 'image', 'a', 'use', 'link'];

/** Presentation attributes: colour and type come from the classes, not from the file. */
const FORBIDDEN_ATTRIBUTES = [
  'fill',
  'stroke',
  'style',
  'color',
  'font-size',
  'font-family',
  'opacity',
];

const textOf = (svg: string, id: string): string => {
  const match = new RegExp(
    `<(?:title|desc)[^>]*\\bid="${id}"[^>]*>([\\s\\S]*?)</(?:title|desc)>`,
  ).exec(svg);
  return (match?.[1] ?? '').replace(/\s+/g, ' ').trim();
};

/** Returns a list of problems with a diagram SVG; an empty list means it follows the rules. */
export function checkDiagramSvg(svg: string): string[] {
  const problems: string[] = [];
  const root = /<svg\b[^>]*>/.exec(svg)?.[0] ?? '';
  if (root === '') return ['No <svg> element.'];

  if (!/\bviewBox="0 0 \d+ \d+"/.test(root)) problems.push('The root needs viewBox="0 0 W H".');
  if (/\s(?:width|height)=/.test(root)) {
    problems.push('The root must not set width or height; the box scales the diagram.');
  }
  if (!/\brole="img"/.test(root)) problems.push('The root needs role="img".');

  const labelledBy = /\baria-labelledby="([^"]*)"/.exec(root)?.[1]?.split(/\s+/) ?? [];
  if (labelledBy.length !== 2) {
    problems.push('aria-labelledby must list the <title> id and the <desc> id.');
  } else {
    const [titleId = '', descId = ''] = labelledBy;
    if (textOf(svg, titleId) === '')
      problems.push('The <title> is missing, empty, or its id does not match.');
    const desc = textOf(svg, descId);
    if (desc.length < DESC_MIN_LENGTH) {
      problems.push(`The <desc> must describe the flow in at least ${DESC_MIN_LENGTH} characters.`);
    }
  }

  for (const tag of FORBIDDEN_TAGS) {
    if (new RegExp(`<${tag}[\\s>/]`).test(svg)) problems.push(`<${tag}> is not allowed.`);
  }
  for (const attribute of FORBIDDEN_ATTRIBUTES) {
    if (new RegExp(`\\s${attribute}=`).test(svg))
      problems.push(`The ${attribute} attribute is not allowed; use a class.`);
  }
  if (/\son[a-z]+=/i.test(svg)) problems.push('Event handler attributes are not allowed.');
  // No href at all, and url() only for in-file references: nothing can load an external resource.
  if (/\shref=|xlink:href=/.test(svg)) problems.push('External URLs are not allowed.');
  if (/url\((?!#)/.test(svg)) problems.push('External URLs are not allowed.');

  const ids = [...svg.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1] ?? '');
  const duplicate = ids.find((id, index) => ids.indexOf(id) !== index);
  if (duplicate !== undefined) problems.push(`The id "${duplicate}" is used twice.`);
  for (const [, id] of svg.matchAll(/url\(#([^)]+)\)/g)) {
    if (!ids.includes(id ?? '')) problems.push(`url(#${id}) points at a missing id.`);
  }

  for (const [, value] of svg.matchAll(/\sclass="([^"]*)"/g)) {
    for (const name of (value ?? '').split(/\s+/).filter(Boolean)) {
      if (!(ARCH_CLASSES as readonly string[]).includes(name))
        problems.push(`Unknown class "${name}".`);
    }
  }
  if (!/\sclass="[^"]*\barch-label\b/.test(svg))
    problems.push('A diagram needs at least one arch-label.');

  return problems;
}
