// Reads one string from the Worker env (tech.md §9.7).

/** `openssl rand` output is 44+ characters; anything under this is a typo, not a salt. */
export const MIN_SALT_LENGTH = 32;

/**
 * The value, or `''` when it is missing or shorter than `minLength`. Every consumer treats `''` as
 * "misconfigured" and answers 503, so a deploy mistake fails closed with a readable error.
 *
 * Not `astro:env/server`: importing it validates every required secret at once, so one missing
 * value threw before the route's own guards and error boundary existed, and the visitor got a bare
 * 500 without the JSON body or the security headers (P1.QA.10).
 */
export function envString(
  env: Readonly<Record<string, unknown>>,
  name: string,
  minLength = 1,
): string {
  const value = env[name];
  return typeof value === 'string' && value.length >= minLength ? value : '';
}
