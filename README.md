---
title: Kettlebell Skoll
description: A .NET 10 Blazor WebAssembly PWA and API for tracking kettlebell workouts.
ms.date: 2026-11-26
---

## Overview

Kettlebell Skoll is a responsive training application for planning, recording, reviewing, and
syncing kettlebell workouts. The Blazor WebAssembly PWA can run in a browser on desktop or mobile,
uses browser storage for local workout history, and supports optional session synchronization
through the companion API.

## Blazor WebAssembly App

The PWA includes:

* **Session**: configure AMRAP, EMOM, FOR TIME, or TABATA workouts and track repetitions
* **Camera counting**: use a device camera for pose-based counting or add repetitions manually
* **Remote camera**: connect a second device to the live session
* **History**: browse up to 50 locally stored sessions
* **Plan**: schedule planned workouts
* **Analysis**: review session totals and progress
* **Games**: practice with interactive training modes
* **Recordings**: capture and manage browser workout recordings
* **Profile and settings**: manage athlete details and workout preferences
* **Sync**: merge local workouts with a configured session API

The app is built with .NET 10, Blazor WebAssembly, Tailwind CSS, and DaisyUI. A web app manifest
and service worker provide PWA installation and update behavior.

Starting a session shows a 10-second preparation countdown. The workout timer and both
manual and automatic repetition counts start only after it ends. You can pause the countdown
or cancel it without saving an empty session. Camera access requires HTTPS or localhost;
the container serves MediaPipe `.mjs` modules as JavaScript so automatic counting can load.

## Screenshots

![Kettlebell Skoll workout session setup](docs/screenshots/blazor-session-desktop.png)

## Repository Structure

* `apps/blazor-webassembly`: .NET 10 Blazor WebAssembly PWA
* `apps/api`: ASP.NET Core API, Identity, OpenIddict, and PostgreSQL integration
* `infra`: Azure Bicep deployment and image-build scripts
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

The repository includes a Node-based authentication test:

```powershell
npm test
```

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

After migrating the database, run the API with `--register-oidc-client` once to register the configured public client. Registration fails if that client ID already exists; update the registered client explicitly when changing its redirect URI. Use the same HTTPS origin for frontend and API in production. For local development, HTTP is allowed on localhost and the frontend origin must be listed under `Cors:AllowedOrigins` in the API configuration.

For example, with PostgreSQL running locally and the Blazor app at `http://localhost:5054`, configure the API in PowerShell:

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

In production behind a TLS-terminating proxy, configure trusted forwarded headers so the API recognizes the original HTTPS request. Never accept forwarded headers from untrusted clients.

The OpenIddict client stores its access token in browser session storage. Tokens are not silently renewed; sign in again when the token expires. End-to-end authentication requires a running PostgreSQL database and the configured public URLs.
