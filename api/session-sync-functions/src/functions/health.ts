import { app, HttpRequest, HttpResponseInit } from '@azure/functions';
import { preflight, withCors } from '../shared/cors';

export async function health(req: HttpRequest): Promise<HttpResponseInit> {
  if (req.method === 'OPTIONS') return preflight(req);

  return withCors(req, {
    status: 200,
    jsonBody: {
      ok: true,
      service: 'session-sync-functions',
    },
  });
}

app.http('health', {
  methods: ['GET', 'OPTIONS'],
  authLevel: 'anonymous',
  route: 'health',
  handler: health,
});
