// Keep the annotated sources in dev. Only strip line comments from the site's own raw
// shaders, preserving line boundaries for directives and joins between shader modules.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const directory = fileURLToPath(new URL('../../src/fx/shaders/', import.meta.url)).replaceAll(
  '\\',
  '/',
);

export function compactShader(source: string): string {
  // Leave other comment styles and preprocessor continuations to the GLSL compiler.
  if (source.includes('/*') || /\\\r?\n/.test(source)) return source;
  return (
    source
      .split('\n')
      .map((line) => line.split('//', 1)[0]?.trim())
      .filter(Boolean)
      .join('\n') + '\n'
  );
}

export const fxShaders = {
  name: 'portfolio:fx-shaders',
  apply: 'build',
  enforce: 'pre',
  load(id: string) {
    if (!id.startsWith(directory) || !/^[\w.-]+\.glsl\?raw$/.test(id.slice(directory.length)))
      return null;
    const source = readFileSync(id.slice(0, -'?raw'.length), 'utf8');
    return `export default ${JSON.stringify(compactShader(source))};`;
  },
} as const;
