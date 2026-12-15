// Last line of defence for API routes (tech.md §18, AGENTS.md §6.5): an exception nobody handled
// becomes a generic 500 for the client and a PII-free log line for us. The client never sees a
// message, a stack or a file path; the log keeps only the error's class name, because `message`
// and `stack` can echo request input (an email address inside a parse error, for example).

import { errorResponse } from '@/server/http';
import { logEvent, type Logger } from '@/server/log';

// A class name is code we wrote or the runtime's (`TypeError`), but a thrown object can carry any
// string as `name`, so only a short identifier is kept.
const SAFE_NAME = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;

/** The error's class name when it is a plain identifier, else a fixed placeholder. */
export function safeErrorName(error: unknown): string {
  if (error instanceof Error && SAFE_NAME.test(error.name)) return error.name;
  return 'NonError';
}

/**
 * Runs an endpoint and turns anything it throws into `500 internal_error`. The handler itself may
 * build its options inside `run`, so a missing secret or binding that throws is covered as well.
 */
export async function withErrorBoundary(
  endpoint: string,
  run: () => Promise<Response> | Response,
  log: Logger = logEvent,
): Promise<Response> {
  try {
    return await run();
  } catch (error) {
    log({ event: 'unhandled_error', endpoint, name: safeErrorName(error) });
    return errorResponse('internal_error', 500);
  }
}
