# Session Sync API (Azure Functions + MongoDB)

Backend TypeScript Azure Functions to sync workout session history with MongoDB.

## Endpoints

- `GET /api/health`
- `GET /api/sessions`
- `POST /api/sessions/sync`

### `POST /api/sessions/sync` payload

```json
{
  "sessions": [
    {
      "id": "abc-123",
      "date": "2026-08-05T10:00:00.000Z",
      "reps": 120,
      "failedReps": 4,
      "durationSeconds": 600,
      "side": "auto"
    }
  ]
}
```

Response:

```json
{
  "pushed": 1,
  "total": 42,
  "sessions": []
}
```

## Configuration

Copy `local.settings.json.example` to `local.settings.json` and update values:

- `MONGODB_URI`
- `MONGODB_DB_NAME`
- `MONGODB_COLLECTION`
- `SYNC_API_KEY` (optional)

### Optional API key protection

If `SYNC_API_KEY` is set, the endpoints below require header `x-api-key` with the same value:

- `GET /api/sessions`
- `POST /api/sessions/sync`

If `SYNC_API_KEY` is empty or missing, auth is disabled.

## Run locally

```bash
npm install
npm run start
```

Default local URL: `http://localhost:7071`.

The frontend can target this backend with:

- `http://localhost:7071`

## Notes

- Sync is idempotent: records are upserted by `id`.
- CORS headers are returned for browser calls.
