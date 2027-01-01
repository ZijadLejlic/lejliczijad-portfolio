// Markdown → HTML for the guide PDF (P2.LEAD.02). The guide uses a small, fixed subset (headings,
// lists, checklists, tables, quotes, fill-in lines), so a short parser avoids a new dependency.
// Every piece of text is escaped before any tag is added.

import { escapeHtml } from '../../src/server/email/escape.ts';

export interface GuidePage {
  number: number;
  title: string;
  html: string;
}

const PAGE_HEADING = /^## Page (\d+) · (.+)$/;
const FILL_LINE = /^_{10,}$/;
const LIST_ITEM = /^(?:-|\d+\.) /;
const TABLE_RULE = /^\|(?:\s*:?-+:?\s*\|)+$/;
/** Bare addresses as the guide writes them; `.com` is the only ending it uses. */
const ADDRESS = /(?:[\w.-]+@)?(?:[a-z\d-]+\.)+com(?:\/[\w/-]*)?/g;

/** Price ranges and durations, which must not break across lines. */
const AMOUNT = /€[\d,]+ – €[\d,]+|(?:From )?\d+(?:–\d+)? weeks/g;

const pageLink = (number: string, label = number): string =>
  `<a href="#page-${number}">${label}</a>`;

function link(address: string): string {
  const href = address.includes('@') ? `mailto:${address}` : `https://${address}`;
  return `<a href="${href}">${address}</a>`;
}

/** The source uses straight quotes; print wants curly ones. */
function curlyQuotes(text: string): string {
  return text
    .replace(/(^|[\s(*])"/g, '$1“')
    .replace(/"/g, '”')
    .replace(/'/g, '’');
}

export function inline(text: string): string {
  return escapeHtml(curlyQuotes(text))
    .replace(ADDRESS, link)
    .replace(AMOUNT, '<span class="nowrap">$&</span>')
    .replace(/\b([Pp]age) (\d+)/g, (_, word: string, n: string) => pageLink(n, `${word}&nbsp;${n}`))
    .replace(/\bpages \d+(?:(?:, | and )\d+)+/g, (run) => run.replace(/\d+/g, (n) => pageLink(n)))
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/_{4,}/g, '<span class="blank"></span>');
}

function list(lines: string[]): string {
  const tag = /^\d/.test(lines[0] ?? '') ? 'ol' : 'ul';
  const isChecklist = lines.every((line) => line.startsWith('- [ ] '));
  const items = lines.map((line) => {
    const text = line.replace(LIST_ITEM, '').replace(/^\[ \] /, '');
    return `<li>${inline(text)}</li>`;
  });
  return `<${tag}${isChecklist ? ' class="checklist"' : ''}>${items.join('')}</${tag}>`;
}

function cells(row: string): string[] {
  return row
    .slice(1, -1)
    .split('|')
    .map((cell) => cell.trim());
}

function table(lines: string[]): string {
  const [head = '', rule = '', ...rows] = lines;
  if (!TABLE_RULE.test(rule)) throw new Error(`Guide: table without a header rule: ${head}`);
  const headers = cells(head);
  // An empty first header means the first column labels the rows.
  const hasRowLabels = headers[0] === '';
  const headHtml = headers
    .map((cell) => (cell === '' ? '<td></td>' : `<th scope="col">${inline(cell)}</th>`))
    .join('');
  const body = rows.map((row) => {
    const values = cells(row);
    if (values.length !== headers.length) throw new Error(`Guide: uneven table row: ${row}`);
    return `<tr>${values
      .map((cell, i) =>
        i === 0 && hasRowLabels
          ? `<th scope="row">${inline(cell)}</th>`
          : `<td>${inline(cell)}</td>`,
      )
      .join('')}</tr>`;
  });
  return `<table><thead><tr>${headHtml}</tr></thead><tbody>${body.join('')}</tbody></table>`;
}

/** A line that is bold from end to end is a subheading; the rest is running text. */
function textLine(line: string): string {
  const subheading = /^\*\*([^*]+)\*\*$/.exec(line)?.[1];
  if (subheading) return `<h3>${inline(subheading)}</h3>`;
  if (FILL_LINE.test(line)) return '<div class="fill"></div>';
  return `<p>${inline(line)}</p>`;
}

export function renderBlocks(markdown: string): string {
  const lines = markdown.split('\n').map((line) => line.trim());
  const html: string[] = [];
  let i = 0;
  /** Consumes the run of lines that match, starting at the current one. */
  const take = (matches: (line: string) => boolean): string[] => {
    const start = i;
    while (i < lines.length && matches(lines[i] ?? '')) i += 1;
    return lines.slice(start, i);
  };

  while (i < lines.length) {
    const line = lines[i] ?? '';
    if (line === '') {
      i += 1;
    } else if (/^(?:#|```|!\[|<)/.test(line)) {
      throw new Error(`Guide: unsupported Markdown: ${line}`);
    } else if (LIST_ITEM.test(line)) {
      html.push(list(take((l) => LIST_ITEM.test(l))));
    } else if (line.startsWith('|')) {
      html.push(table(take((l) => l.startsWith('|'))));
    } else if (line.startsWith('> ')) {
      const quote = take((l) => l.startsWith('> ')).map((l) => inline(l.slice(2)));
      html.push(`<blockquote>${quote.join('<br>')}</blockquote>`);
    } else {
      html.push(textLine(line));
      i += 1;
    }
  }
  return html.join('\n');
}

export function frontmatterValue(source: string, key: string): string {
  const block = /^---\n([\s\S]*?)\n---\n/.exec(source)?.[1] ?? '';
  const value = new RegExp(`^${key}: *(.+)$`, 'm').exec(block)?.[1];
  if (!value) throw new Error(`Guide: "${key}" is missing in the frontmatter.`);
  return value.trim().replace(/^'(.*)'$/, '$1');
}

/** Splits the guide into its pages. The cover (page 1) is drawn from the frontmatter instead. */
export function parseGuide(rawSource: string): GuidePage[] {
  const source = rawSource.replace(/\r\n/g, '\n');
  const pages: GuidePage[] = [];
  for (const part of source.split(/^(?=## )/m).slice(1)) {
    const [heading = '', ...rest] = part.split('\n');
    const match = PAGE_HEADING.exec(heading.trim());
    if (!match?.[1] || !match[2]) throw new Error(`Guide: not a page heading: ${heading}`);
    const number = Number(match[1]);
    if (number !== pages.length + 1) throw new Error(`Guide: page ${number} is out of order.`);
    const html = number === 1 ? '' : renderBlocks(rest.join('\n'));
    pages.push({ number, title: match[2], html });
  }
  return pages;
}
