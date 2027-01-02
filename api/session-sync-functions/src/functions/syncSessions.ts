import { app, HttpRequest, HttpResponseInit } from '@azure/functions';
import { getSessionsCollection } from '../shared/mongo';
import { preflight, withCors } from '../shared/cors';
import { SyncRequestBody, SyncResponseBody } from '../shared/models';
import { toUniqueSessions } from '../shared/validation';
import { isAuthorized, unauthorizedResponse } from '../shared/auth';

export async function syncSessions(req: HttpRequest): Promise<HttpResponseInit> {
  if (req.method === 'OPTIONS') return preflight(req);
  if (!isAuthorized(req)) return unauthorizedResponse(req);

  try {
    const body = (await req.json()) as SyncRequestBody;
    const incoming = Array.isArray(body?.sessions) ? body.sessions : [];
    const sessions = toUniqueSessions(incoming);

    const collection = await getSessionsCollection();
    const now = new Date().toISOString();

    if (sessions.length) {
      await collection.bulkWrite(
        sessions.map((session) => ({
          updateOne: {
            filter: { id: session.id },
            update: {
              $set: {
                ...session,
                updatedAt: now,
              },
              $setOnInsert: {
                createdAt: now,
              },
            },
            upsert: true,
          },
        }))
      );
    }

    const merged = await collection
      .find({}, { projection: { _id: 0 } })
      .sort({ date: -1 })
      .toArray();

    const response: SyncResponseBody = {
      pushed: sessions.length,
      total: merged.length,
      sessions: merged,
    };

    return withCors(req, {
      status: 200,
      jsonBody: response,
    });
  } catch (error) {
    return withCors(req, {
      status: 500,
      jsonBody: {
        error: 'Failed to sync sessions',
        detail: error instanceof Error ? error.message : String(error),
      },
    });
  }
}

app.http('syncSessions', {
  methods: ['POST', 'OPTIONS'],
  authLevel: 'anonymous',
  route: 'sessions/sync',
  handler: syncSessions,
});
