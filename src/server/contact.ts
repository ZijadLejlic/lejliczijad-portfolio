import { errorResponse, guardPost, type GuardOptions } from '@/server/http';

/**
 * POST /api/contact (tech.md §9.2). Only the transport guards exist so far (P1.CONT.05): method,
 * content type, origin and body size. Until validation and delivery land (P1.CONT.06–11), a request
 * that passes them gets a generic 501, so nothing is ever accepted and silently dropped.
 */
export async function handleContact(request: Request, options: GuardOptions): Promise<Response> {
  const body = await guardPost(request, options);
  if (!body.ok) return body.response;
  return errorResponse('internal_error', 501);
}
