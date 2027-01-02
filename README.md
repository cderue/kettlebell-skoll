---
title: kettlebell-skoll
description: Developer and deployment guide for the Angular coaching app, NativeScript mobile app, and Azure Functions sync backend
author: GitHub Copilot
ms.date: 2026-08-06
ms.topic: overview
keywords:
	- angular
	- nativescript
	- azure functions
	- mongodb
	- kettlebell
estimated_reading_time: 10
---

## Overview

kettlebell-skoll is a monorepo for a kettlebell coaching and session-tracking product. It combines a browser-based Angular application, a NativeScript mobile application, shared TypeScript domain code, and a dedicated Azure Functions backend used to synchronize session history into MongoDB.

The repository is managed as a Sculpt workspace and is organized around feature development rather than a single deployable artifact.

## Applications and services

| Component | Path | Purpose |
|---|---|---|
| Web application | `apps/web-app-cli` | Main browser UI for live sessions, history, planning, analytics, recordings, sync, profile, and settings |
| Mobile application | `apps/mobile-native` | NativeScript mobile experience for Android-focused usage |
| Shared library | `libs/shared-core` | Shared models, defaults, contracts, and services |
| Sync backend | `api/session-sync-functions` | Azure Functions API for history synchronization with MongoDB |

## Key user-facing capabilities

The current web experience includes these major feature areas:

* Live kettlebell session setup and tracking
* Session history with detailed metrics
* Training plan management
* Analytics dashboards
* Session recordings
* Profile and settings management
* History synchronization to a remote MongoDB-backed API
* Remote camera pairing flow

## Workspace Map

```text
demo-workspace-cliwrap/
├── apps/
│   ├── web-app-cli/
│   └── mobile-native/
├── api/
│   └── session-sync-functions/
├── libs/
│   └── shared-core/
├── tools/
├── package.json
├── sculpt.json
├── tsconfig.base.json
├── tailwind.config.js
└── postcss.config.js
```

## Top-Level Directories

| Path | Role |
|---|---|
| `apps/` | Hosts executable applications in the workspace |
| `api/` | Hosts dedicated backend services |
| `apps/web-app-cli/` | Angular web client (UI, routes, feature screens, PWA config) |
| `apps/mobile-native/` | NativeScript mobile app focused on Android setup and runtime scripts |
| `api/session-sync-functions/` | Azure Functions TypeScript API for session sync and health endpoints |
| `libs/` | Reusable libraries shared across apps |
| `libs/shared-core/` | Shared cross-platform domain layer (models, repository ports, app services) |
| `tools/` | Reserved location for workspace tooling scripts (currently placeholder) |

## Web application routes

The Angular web app lazily loads feature pages for the following routes:

| Route | Purpose |
|---|---|
| `/session` | Live training session and session setup |
| `/history` | Review synchronized and local session history |
| `/plan` | Weekly planning workflow |
| `/analysis` | Analytics and trends |
| `/games` | Competitive game mode |
| `/sync` | Backend sync configuration and execution |
| `/profile` | Athlete profile management |
| `/recordings` | Video recording review |
| `/settings` | Detection and application settings |
| `/remote/:peerId` | Remote camera connection flow |

## Local development

### Prerequisites

* Node.js 20 or later
* npm 10 or later
* Azure Functions Core Tools v4 for local API execution
* MongoDB instance for sync testing
* Android tooling only if you plan to work on the NativeScript app

### Install dependencies

From the repository root:

```bash
npm install
```

From the API project:

```bash
cd api/session-sync-functions
npm install
```

### Run the web application

The workspace defines a root script for the web app:

```bash
npm run start:web-app-cli
```

If your local Sculpt wrapper path is not available, run the Angular app directly from the project folder:

```bash
cd apps/web-app-cli
npx ng serve --configuration development --host 0.0.0.0 --port 4200
```

The web application is then available at <http://localhost:4200>.

### Run the sync API

Create a local settings file from the sample:

```bash
cd api/session-sync-functions
cp local.settings.json.example local.settings.json
```

Configure these values in `local.settings.json`:

* `MONGODB_URI`
* `MONGODB_DB_NAME`
* `MONGODB_COLLECTION`
* `SYNC_API_KEY` (optional)

Start the API locally:

```bash
npm run start
```

The API runs by default at <http://localhost:7071>.

### Connect the frontend to the API

Open the Sync page in the web application and configure:

* Backend URL: `http://localhost:7071`
* API key: optional, only when `SYNC_API_KEY` is configured in the backend

The frontend calls these endpoints:

* `GET /api/health`
* `GET /api/sessions`
* `POST /api/sessions/sync`

## Synchronization behavior

The synchronization model is intentionally simple and idempotent.

* The frontend submits its local history to `POST /api/sessions/sync`
* The backend upserts each session by logical `id`
* The backend returns the canonical merged dataset from MongoDB
* The frontend replaces its local cache with that returned dataset

This keeps local state consistent across repeated sync operations without creating duplicates.

## Azure deployment

This repository now supports a clean split between static frontend hosting and serverless API hosting.

### Recommended topology

* Host the Angular web app on Azure Static Web Apps or Azure Storage Static Website
* Host the sync API on Azure Functions
* Store configuration and secrets in Azure App Settings and Azure Key Vault
* Use MongoDB Atlas or Azure Cosmos DB for MongoDB as the persistence layer
* Enable Application Insights for monitoring

### Backend deployment inputs

The Azure Functions API needs these application settings:

* `MONGODB_URI`
* `MONGODB_DB_NAME`
* `MONGODB_COLLECTION`
* `SYNC_API_KEY` (optional)

### Frontend deployment input

The frontend only needs the deployed backend URL and, when enabled, the shared API key entered on the Sync page.

> [!IMPORTANT]
> The current API key model is suitable for development and simple controlled deployments. For broader production exposure, we recommend moving toward a stronger identity and secret-management approach.

## Repository structure details

### Significant top-level files

| File | Role |
|---|---|
| `package.json` | Root workspace scripts |
| `package-lock.json` | Root dependency lockfile |
| `sculpt.json` | Workspace project registry, tags, generators, and dependency rules |
| `tsconfig.base.json` | Shared TypeScript compiler options |
| `tailwind.config.js` | Root Tailwind configuration |
| `postcss.config.js` | Root PostCSS configuration |
| `.gitignore` | Ignore rules for build and local artifacts |

## Web App Directory

Key files in `apps/web-app-cli/`:

| File | Role |
|---|---|
| `project.json` | Angular build, serve, test, and lint target definitions |
| `angular.json` | Angular CLI project mapping used by tooling |
| `src/main.ts` | Web app bootstrap entry point |
| `src/index.html` | Host HTML document |
| `src/styles.scss` | Global web styles |
| `src/app/app.routes.ts` | Route definitions for feature pages |
| `src/app/core/layout/` | Shell layout and navigation structure |
| `src/app/features/` | Feature-oriented modules (session, history, settings, plan, profile, and others) |
| `src/app/shared/` | Shared web-level domain types and i18n services |

## Sync API Directory

Key files in `api/session-sync-functions/`:

| File | Role |
|---|---|
| `package.json` | Azure Functions API scripts and dependencies |
| `host.json` | Azure Functions host configuration |
| `local.settings.json.example` | Local environment variable template |
| `src/index.ts` | Function registration entry point |
| `src/functions/health.ts` | Health endpoint |
| `src/functions/getSessions.ts` | Session retrieval endpoint |
| `src/functions/syncSessions.ts` | Session sync endpoint |
| `src/shared/mongo.ts` | MongoDB connection and collection access |
| `src/shared/auth.ts` | Optional API key authorization |
| `src/shared/cors.ts` | Browser CORS support |

## Mobile App Directory

Key files in `apps/mobile-native/`:

| File | Role |
|---|---|
| `nativescript.config.ts` | NativeScript project configuration (`id`, app paths, Android runtime settings) |
| `package.json` | Mobile-local dependencies and Android-focused scripts |
| `webpack.config.js` | NativeScript webpack build entry |
| `src/main.ts` | NativeScript Angular runtime bootstrap |
| `src/polyfills.ts` | NativeScript polyfills setup |
| `src/app/app.config.ts` | App providers and router setup |
| `src/app/app.routes.ts` | Mobile route map |
| `src/app/pages/` | Mobile UI pages (home, session, history, plan, profile, settings) |
| `src/app/shared/` | Mobile repository adapters and storage implementation |
| `App_Resources/Android/` | Android manifest, resources, and platform metadata |
| `scripts/android-env.ps1` | Wrapper script that pins Android Studio JDK for NativeScript Android commands |

## Shared Library Directory

Key files in `libs/shared-core/`:

| File | Role |
|---|---|
| `src/lib/shared-core.models.ts` | Shared domain models, enums, constants, and defaults |
| `src/lib/shared-core.ports.ts` | Abstract repository contracts for persistence |
| `src/lib/shared-core.services.ts` | Shared application services built on top of repository ports |
| `src/index.ts` | Library public API exports |
| `project.json` | Library project metadata for workspace tooling |

## Dependency Layer Rules

The workspace enforces dependency boundaries using tags in `sculpt.json`:

| Layer | Tag | Allowed dependencies |
|---|---|---|
| app | `scope:app` | `scope:feature`, `scope:shared`, `scope:ui`, `scope:data` |
| feature | `scope:feature` | `scope:shared`, `scope:ui`, `scope:data` |
| data | `scope:data` | `scope:shared` |
| ui | `scope:ui` | `scope:shared` |
| shared | `scope:shared` | none |

## Common Commands

From repository root:

```bash
npm run start:web-app-cli
npm run prepare:android-mobile
npm run build:android-mobile
npm run run:android-mobile
npm run graph
npm run lint
```

From `api/session-sync-functions/`:

```bash
npm run build
npm run start
```

## Architecture reference

For a deeper architecture and Azure deployment view, see [docs/architecture.md](docs/architecture.md).

## Sculpt CLI Commands

```bash
sculpt new <name>                        # Create a workspace
sculpt generate app <name>              # Generate an app
sculpt generate lib <name> --layer=ui   # Generate a library
sculpt generate component <name>        # Generate a component
sculpt generate service <name>          # Generate a service
sculpt generate page <name>             # Generate a NativeScript page
sculpt graph                            # Visualize dependency graph
sculpt lint                             # Check boundary violations
sculpt list                             # List all projects
```
