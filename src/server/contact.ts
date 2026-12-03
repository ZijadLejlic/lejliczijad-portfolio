import { contactSchema } from '@/server/schemas/contact';
import { errorResponse, guardPost, parseJson, validate, type GuardOptions } from '@/server/http';

/**
 * POST /api/contact (tech.md §9.2). Transport guards (P1.CONT.05), JSON parsing and strict schema
 * validation with normalization (P1.CONT.06) are in place. Until spam checks, Turnstile and
 * delivery land (P1.CONT.07–11), a valid request gets a generic 501, so nothing is ever accepted
 * and silently dropped.
 */
export async function handleContact(request: Request, options: GuardOptions): Promise<Response> {
  const body = await guardPost(request, options);
  if (!body.ok) return body.response;
  const parsed = parseJson(body.text);
  if (!parsed.ok) return parsed.response;
  const input = validate(contactSchema, parsed.value);
  if (!input.ok) return input.response;
  return errorResponse('internal_error', 501);
}
