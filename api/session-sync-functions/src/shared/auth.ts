import { HttpRequest, HttpResponseInit } from '@azure/functions';
import { withCors } from './cors';

function configuredApiKey(): string | null {
  const value = process.env.SYNC_API_KEY?.trim();
  return value ? value : null;
}

export function unauthorizedResponse(req: HttpRequest): HttpResponseInit {
  return withCors(req, {
    status: 401,
    jsonBody: {
      error: 'Unauthorized',
      detail: 'Invalid or missing x-api-key header',
    },
  });
}

/**
 * Returns true when request is authorized.
 * If SYNC_API_KEY is not configured, auth is disabled.
 */
export function isAuthorized(req: HttpRequest): boolean {
  const expected = configuredApiKey();
  if (!expected) return true;

  const provided = req.headers.get('x-api-key')?.trim();
  return provided === expected;
}
