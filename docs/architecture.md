---
title: kettlebell-skoll architecture
description: Architecture overview for the Angular web application, session sync API, persistence model, and Azure deployment topology
author: GitHub Copilot
ms.date: 2026-08-06
ms.topic: concept
keywords:
  - angular
  - azure functions
  - mongodb
  - architecture
  - deployment
estimated_reading_time: 8
---

## Overview

kettlebell-skoll is a coaching and tracking application for kettlebell half snatch sessions. The current repository contains a browser-based Angular client, a NativeScript mobile application, a shared TypeScript library, and a dedicated Azure Functions backend used to synchronize session history into MongoDB.

The web application is the primary orchestration surface for live sessions, history review, planning, profile management, settings, recordings, analytics, and backend synchronization.

## Solution structure

| Path | Responsibility |
|---|---|
| `apps/web-app-cli` | Angular web client |
| `apps/mobile-native` | NativeScript mobile application |
| `libs/shared-core` | Shared cross-platform domain models and services |
| `api/session-sync-functions` | Azure Functions TypeScript API for history sync |

## Frontend architecture

The Angular application is organized by feature area. Routes are lazy-loaded from the application route table.

| Route | Feature |
|---|---|
| `/session` | Live training session and setup |
| `/history` | Session history and details |
| `/plan` | Weekly planning |
| `/analysis` | Analytics views |
| `/games` | Competitive session mode |
| `/sync` | History synchronization |
| `/profile` | Athlete profile |
| `/recordings` | Recorded video review |
| `/settings` | Detection and UX settings |
| `/remote/:peerId` | Remote camera pairing |

At runtime, the shell component provides the desktop navigation rail, top bar, and router outlet. The feature pages encapsulate their own presentation and application services.

## Sync API architecture

The sync backend is implemented as Azure Functions v4 in TypeScript. It exposes three HTTP endpoints.

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/health` | `GET` | Liveness and service check |
| `/api/sessions` | `GET` | Return the canonical session history from MongoDB |
| `/api/sessions/sync` | `POST` | Upsert local sessions and return the merged canonical dataset |

The API uses a small shared layer:

| File | Responsibility |
|---|---|
| `src/shared/mongo.ts` | MongoDB client lifecycle and collection access |
| `src/shared/models.ts` | Request and response types |
| `src/shared/validation.ts` | Input filtering and deduplication by session `id` |
| `src/shared/cors.ts` | Browser CORS headers and preflight handling |
| `src/shared/auth.ts` | Optional `x-api-key` authorization |

## Sync flow

```mermaid
sequenceDiagram
    participant Client as Angular web app
    participant API as Azure Functions API
    participant DB as MongoDB

    Client->>API: POST /api/sessions/sync { sessions }
    API->>API: Validate and deduplicate payload
    API->>DB: Upsert each session by id
    DB-->>API: Persisted records
    API->>DB: Read canonical session set
    DB-->>API: Merged history
    API-->>Client: { pushed, total, sessions }
    Client->>Client: Replace local cache with merged history
```

This design keeps synchronization idempotent. Repeating the same sync request does not create duplicates because the MongoDB write path uses `id` as the logical unique key.

## Persistence model

The core synchronized entity is a `SessionRecord`. Each record includes an immutable logical identifier plus the session metrics needed by the frontend.

Typical fields include:

* `id`
* `date`
* `reps`
* `failedReps`
* `durationSeconds`
* `side`
* `kettlebellKg`
* `kettlebellCount`
* `repsPerMinute`
* `minRpm`
* `meanRpm`
* `maxRpm`

MongoDB stores the canonical synchronized history. The frontend still maintains a local cache for responsive offline-first behavior between sync operations.

## Deployment topology on Azure

A pragmatic Azure deployment for this repository uses static web hosting for the Angular client and serverless hosting for the sync API.

```mermaid
flowchart LR
    User[User browser] --> Web[Angular web app]
    Web --> API[Azure Functions]
    API --> Mongo[(MongoDB)]
```

Recommended Azure topology:

| Component | Azure service | Notes |
|---|---|---|
| Web frontend | Azure Static Web Apps or Azure Storage Static Website | Best fit for static Angular assets |
| Sync backend | Azure Functions on Consumption or Flex Consumption | Simple HTTP API surface |
| Secrets | Azure Key Vault | Store MongoDB connection string and API key |
| Monitoring | Application Insights | Request tracing and failure analysis |
| Database | MongoDB Atlas or Azure Cosmos DB for MongoDB | Choose based on existing platform standards |

## Configuration

The sync API expects these environment variables:

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | MongoDB connection string |
| `MONGODB_DB_NAME` | Database name |
| `MONGODB_COLLECTION` | Collection name for session records |
| `SYNC_API_KEY` | Optional shared API key |

The Angular sync page is configured at runtime by the user through:

* Backend base URL
* Optional API key

## Security model

The current implementation supports a lightweight shared-key model.

* If `SYNC_API_KEY` is not configured, the sync API remains open for local development.
* If `SYNC_API_KEY` is configured, the frontend must send the `x-api-key` header.
* CORS is enabled for browser access.

For production, we recommend moving the shared key into managed secret storage and evaluating stronger identity options if the application expands beyond a trusted-user model.

## Operational notes

* The web application is built with Angular 17 and Tailwind plus DaisyUI.
* The sync API is built separately from the frontend and should be deployed independently.
* The frontend sync page defaults to `http://localhost:7071`, which matches the Azure Functions local runtime.
* Session history is replaced locally with the canonical merged response returned by the backend.

## Recommended next steps

* Add CI validation for the Azure Functions project.
* Add integration tests for sync conflict and duplicate handling.
* Move API configuration and secrets to Azure App Settings and Key Vault references.
* Add deployment automation for frontend and API as separate pipelines.
