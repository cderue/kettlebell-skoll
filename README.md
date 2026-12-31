---
title: Kettlebell Skoll
description: A .NET 10 Blazor WebAssembly PWA and API for tracking kettlebell workouts.
ms.date: 2026-12-22
---

## Overview

Kettlebell Skoll is a responsive training application for recording, reviewing, and syncing
kettlebell workouts. The Blazor WebAssembly PWA runs in a browser on desktop or mobile, counts
repetitions from the camera with an in-browser YOLO26 pose model, stores workout history in
browser storage, and supports optional session synchronization through the companion API.

![Kettlebell Skoll session setup on desktop](docs/screenshots/blazor-session-desktop.png)

## Blazor WebAssembly App

The PWA includes:

* **Live session**: configure AMRAP, EMOM, FOR TIME, or TABATA workouts and track repetitions
* **Camera counting**: use a device camera for pose-based counting or add repetitions manually
* **Remote camera**: connect a second device to the live session by scanning a QR code
* **History**: browse up to 50 locally stored sessions and export them as CSV
* **Recordings**: capture and manage workout clips stored in the browser (IndexedDB)
* **Sync**: merge local workouts with a configured session API
* **Settings**: default exercise, camera view (front or profile), failed-rep counting,
  half-snatch fixation thresholds, and recordings
* **Profile**: athlete details and training targets kept in the browser
* **Training plan** and **Analysis**: shown in the navigation as *Coming soon*; preview pages
  remain reachable at `/plan` and `/analysis`

The app is built with .NET 10, Blazor WebAssembly, Tailwind CSS, and DaisyUI. A web app manifest
and service worker provide PWA installation and update behavior. The side rail collapses into a
drawer on small screens.

### Session setup and live counting

The setup page shows two numbered panels, **Workout format** and **Movement setup**, next to a
**Session summary** card, with the **Start session** button in the page heading. Every numeric
parameter uses a bounded step control (−/+ buttons plus a slider), and the format, active hand
(Left/Auto/Right), kettlebell count (1 or 2), and camera source use segmented controls. The summary
shows the total duration, the format, the hand, the load with the total mass, a kettlebell
illustration colored by weight, and a **Camera** selector with two exclusive choices: **This
device** or **2nd device** (the internal camera-off mode is currently hidden). TABATA duration
includes every configured work and rest interval, matching the timer; FOR TIME shows its time cap,
not a predicted finish time. The current Blazor session engine supports one movement per session.

Starting a session shows a 10-second preparation countdown centered over the camera area,
including when the camera is off. The workout timer and both
manual and automatic repetition counts start only after it ends. You can pause the countdown
or cancel it without saving an empty session. Camera access requires HTTPS or localhost.
All supported movements use the YOLO26n-pose ONNX model in the browser. The COCO-17 model
provides the wrists, elbows, shoulders, nose, and hips required by the repetition counter rules.

### Supported movements

The exercise selector offers four kettlebell movements. Each one is counted automatically from
the same pose keypoints, using the rule that matches its mechanics:

| Movement | Counting rule |
| --- | --- |
| Half Snatch | Wrist locked to one side (or auto-detected), backswing → drive → overhead → descent; optional elbow fixation check |
| Swing | Wrist cycle between backswing and chest height; the arm must touch the torso during the backswing |
| KB Clean | Wrist cycle to rack height (threshold adjusted for the profile camera view) |
| KB Press | Wrist cycle from rack to overhead |

### Automatic counting

Every movement goes through the same pipeline: the YOLO26 pose runs on each camera frame, the
counter picks the wrist to track according to the **Active hand** selector (**Auto** follows the
highest visible wrist, or the rising wrist for half snatch), and a repetition is a full
backswing → drive → top → descent cycle. The live panel shows the current phase next to
**AUTO COUNTING** so you can see what the counter is waiting for. An attempt that ends without
reaching its top position is recorded as a failed rep; **Settings > Count failed reps** controls
whether failed reps are shown and saved with the session. **Settings > Camera view** (front or
profile) adjusts the height thresholds for half snatch and KB clean.

Movement-specific checks:

* **Swing**: the arm must touch the torso during the backswing, otherwise the cycle is a failed rep.
* **KB Clean** and **KB Press**: the wrist must reach rack height (clean) or overhead (press)
  before coming back down.
* **Half Snatch**: the wrist stays locked to one arm for the whole attempt; if it drops below the
  confidence threshold the counter waits (`tracking-lost`) rather than switching arms. An optional
  elbow fixation check requires the elbow to stay extended overhead for a configured time.

### Pose model and licensing

Pose estimation uses the official Ultralytics `yolo26n-pose.onnx` release asset
([v8.4.0](https://github.com/ultralytics/assets/releases/tag/v8.4.0), SHA-256
`93fc5e1d6b7690f33b4e1d60d6e9aec1cea14bdbc361bfae11778969be662078`). It is a COCO-17 pose
model with a `[1, 3, 640, 640]` input and `[1, 300, 57]` output. The browser runs it with
ONNX Runtime Web 1.31.1 (MIT) using WebAssembly; the ONNX model and this project are licensed
under AGPL-3.0. See the [Ultralytics license terms](https://www.ultralytics.com/license).

The ONNX model is stored in `apps/blazor-webassembly/wwwroot/models`. The pinned runtime package
is copied into the app's static assets by `npm run build:blazor-css`; Docker builds perform that
step before publishing. The published service worker caches `.onnx`, `.mjs`, and `.wasm` assets for offline sessions.

## Screenshots

| Mobile session setup | Live session |
| --- | --- |
| ![Session setup on mobile](docs/screenshots/blazor-session-mobile.png) | ![Live session with a half snatch camera feed, 130 repetitions at 10:00](docs/screenshots/blazor-session-countdown.png) |

The screenshots show the English interface with the AMRAP format (12 min, 100-rep goal, Half
Snatch, 24 kg). They were captured from the local development server at 1440×900 (desktop and
live session) and 390×844 at 2× (mobile). The live session camera area shows a sample half
snatch photo (`docs/snatch.jpeg`, background extended to landscape in `docs/snatch-wide.jpeg`) in
place of the live feed, with the repetition count and elapsed time set to illustrative values.

## Repository Structure

* `apps/blazor-webassembly`: .NET 10 Blazor WebAssembly PWA, its Node pose/authentication tests,
  and the bundled `yolo26n-pose.onnx` model
* `apps/api`: ASP.NET Core API, Identity, OpenIddict, and PostgreSQL integration
* `tests/RepCounterRegression`: .NET regression harness for the repetition counter
* `infra`: Azure Bicep template and parameters (see [infra/README.md](infra/README.md))
* `scripts`: PowerShell deployment helpers (ACR image builds, infrastructure, App Service
  deployment, Key Vault secrets) and the ONNX Runtime copy step used by the CSS build
* `.github/workflows`: `deploy-application.yml` builds and deploys the containers to Azure on
  pushes to `main`
* `justfile`: `just` recipes wrapping the ACR build and Bicep preview/deploy scripts
* `compose.yaml`: local Docker Compose stack (PostgreSQL, migrations, API, PWA)
* `docs/screenshots`: application screenshots

## Prerequisites

* .NET 10 SDK
* Node.js 22 and npm
* Docker with Docker Compose for the full local stack
* PostgreSQL, if running the API outside Docker Compose

## Run With Docker Compose

Docker Compose starts PostgreSQL, applies API migrations, and serves the PWA and API.
The complete application is available at <http://localhost:8090>.

Set a database password in the current PowerShell session, then start the services:

```powershell
$password = Read-Host 'PostgreSQL password' -AsSecureString
$env:POSTGRES_PASSWORD = [System.Net.NetworkCredential]::new('', $password).Password
$password.Dispose()
docker compose up --build -d
docker compose run --rm api --register-oidc-client
```

Run client registration once for a fresh database. Open the Sync page to create an account and
sign in. Database data and OpenIddict development keys persist in named Docker volumes.

Stop the stack without removing its data:

```powershell
docker compose down
```

Keep the same database password when restarting an existing database.

## Run the PWA Locally

Install the root npm dependencies, because the Blazor build also generates the Tailwind/DaisyUI
stylesheet:

```bash
npm ci
dotnet run --project apps/blazor-webassembly/KettlebellSkoll.Blazor.csproj
```

The PWA uses <http://localhost:5054> in the default development profile.

## Run the API Locally

Set `Authentication__Mode=OpenIddict` for browser session login, or keep the default `Identity`
mode for the built-in Identity API endpoints. The API uses <http://localhost:5080> in the default
development profile.

For example, with PostgreSQL running locally:

```powershell
$env:ASPNETCORE_ENVIRONMENT = 'Development'
$env:ConnectionStrings__workouts = '<PostgreSQL connection string>'
$env:Authentication__Mode = 'OpenIddict'
$env:Authentication__OpenIddict__Issuer = 'http://localhost:5080/api/'
$env:Authentication__OpenIddict__RedirectUri = 'http://localhost:5054/sync'

dotnet run --project apps/api/KettlebellSkoll.Api.csproj -- --migrate
dotnet run --project apps/api/KettlebellSkoll.Api.csproj -- --register-oidc-client
dotnet run --project apps/api/KettlebellSkoll.Api.csproj
```

Do not run the registration command again after the same client ID has been registered. Update the
registered client explicitly if you change its redirect URI.

## Tests

The repository includes Node-based authentication and pose-inference tests, plus a focused
.NET regression harness for repetition counting. `npm test` runs everything, including the
.NET harness; use the second command to run only the harness:

```powershell
npm test
npm run test:rep-counter
```

The pose tests exercise the YOLO26 ONNX decoding (highest-confidence person, COCO-17 keypoint
mapping, output-shape validation), tracking-loss reporting, the movement-to-keypoint routing, the
bundled WebAssembly runtime, and the published service worker cache list.

Build both .NET projects before deployment:

```powershell
dotnet build apps/api/KettlebellSkoll.Api.csproj
dotnet build apps/blazor-webassembly/KettlebellSkoll.Blazor.csproj
```

## API Authentication

Set `Authentication__Mode` on the API to select the authentication mechanism. The default, `Identity`, retains the existing Identity API behavior. The sync page supports the following modes:

* `StaticWebApps`: use the Azure Static Web Apps login and a linked App Service backend. Set `Authentication__StaticWebApps__LinkedBackendOnly=true` only after verifying that App Service authentication accepts traffic exclusively from the linked Static Web App. The API trusts the `x-ms-client-principal` header; exposing the backend directly allows callers to impersonate users. Linked App Service APIs require the Static Web Apps Standard plan.
* `OpenIddict`: host the OpenID Connect provider in the API. It uses authorization code with PKCE and local Identity accounts. The sync page allows account creation and sign-in. Registration is open; review account provisioning, recovery, email verification, and multi-factor authentication before production use.

Both modes require PostgreSQL through `ConnectionStrings__workouts`. Run the API with `--migrate` to apply the database migrations before using either mode. Static Web Apps users receive separate local identities; switching modes does not automatically merge accounts or session histories.

For OpenIddict, configure these API settings:

* `Authentication__OpenIddict__Issuer`: the externally accessible API origin followed by `/api/`, for example `https://example.com/api/`.
* `Authentication__OpenIddict__RedirectUri`: the exact frontend callback URL, for example `https://example.com/sync`.
* `Authentication__OpenIddict__ClientId`: optional; defaults to `kettlebell-skoll`.
* `Authentication__OpenIddict__CertificatePath` and `Authentication__OpenIddict__CertificatePassword`: a PFX certificate with a private key, required outside development. Store the password in a secret store, not in source control. Development uses development certificates.

After migrating the database, run the API with `--register-oidc-client` once to register the configured public client. Registration fails if that client ID already exists; update the registered client explicitly when changing its redirect URI. Use the same HTTPS origin for frontend and API in production. For local development, HTTP is allowed on localhost and the frontend origin must be listed under `Cors:AllowedOrigins` in the API configuration. See [Run the API Locally](#run-the-api-locally) for a complete local OpenIddict example.

In production behind a TLS-terminating proxy, configure trusted forwarded headers so the API recognizes the original HTTPS request. Never accept forwarded headers from untrusted clients.

The OpenIddict client stores its access token in browser session storage. Tokens are not silently renewed; sign in again when the token expires. End-to-end authentication requires a running PostgreSQL database and the configured public URLs.
