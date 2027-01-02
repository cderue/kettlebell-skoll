import { app, HttpRequest, HttpResponseInit } from '@azure/functions';
import { getSessionsCollection } from '../shared/mongo';
import { preflight, withCors } from '../shared/cors';
import { isAuthorized, unauthorizedResponse } from '../shared/auth';

export async function getSessions(req: HttpRequest): Promise<HttpResponseInit> {
  if (req.method === 'OPTIONS') return preflight(req);
  if (!isAuthorized(req)) return unauthorizedResponse(req);

  try {
    const collection = await getSessionsCollection();
    const sessions = await collection
      .find({}, { projection: { _id: 0 } })
      .sort({ date: -1 })
      .toArray();

    return withCors(req, {
      status: 200,
      jsonBody: { sessions },
    });
  } catch (error) {
    return withCors(req, {
      status: 500,
      jsonBody: {
        error: 'Failed to fetch sessions',
        detail: error instanceof Error ? error.message : String(error),
      },
    });
  }
}

app.http('getSessions', {
  methods: ['GET', 'OPTIONS'],
  authLevel: 'anonymous',
  route: 'sessions',
  handler: getSessions,
});
