---
title: Kettlebell Skoll
description: Angular and Blazor WebAssembly apps for tracking kettlebell workouts.
---

## Overview

Kettlebell Skoll helps athletes run and review kettlebell workouts. The Angular web app uses a camera and pose detection to count repetitions and show live workout metrics. It also provides workout history, planning, and analysis.

The repository also contains a Blazor WebAssembly PWA and a shared library for models and services.

## Angular Web App

The web app includes these sections:

* **Session**: start a camera-based workout, count repetitions, and follow live metrics. You can use the device camera or a remote camera.
* **History**: browse sessions and compare repetitions, duration, and pace.
* **Plan**: schedule workouts for the week and configure workout formats.
* **Analysis**: review workout statistics and progress.
* **Games**: try interactive training modes.
* **Recordings**: manage workout videos when recording is enabled.
* **Sync**: exchange workout history with a remote service.
* **Profile and settings**: maintain athlete details and configure detection and workout preferences.

The app is built with Angular, Tailwind CSS, and DaisyUI. A web app manifest and service worker support installation as a progressive web app.

## Screenshots

![Angular session setup screen](docs/screenshots/angular-session.png)

![Angular workout history screen with sample sessions](docs/screenshots/angular-history.png)

The history screenshot uses sample data for illustration.

## Blazor WebAssembly App

The .NET 10 Blazor WebAssembly PWA provides a responsive workout experience for desktop and mobile browsers. It includes local session history, planning, analysis, games, profile and settings, browser camera access, remote camera sharing, and video recordings.

Blazor uses DaisyUI with a Skoll dark theme. Its stylesheet is generated from Razor components by `npm run build:blazor-css`; the .NET build runs this step automatically when the root npm dependencies are installed.

## Repository Structure

* `apps/angular`: Angular web app
* `apps/blazor-webassembly`: Blazor WebAssembly PWA
* `libs/shared-core`: shared models, repository contracts, and services
* `tools`: repository tools and scripts

## Run the Web App

Install the Angular web app dependencies from the repository root:

```bash
npm ci
cd apps/angular
npx ng serve
```

## Run the Blazor WebAssembly App

From the repository root:

```bash
dotnet run --project apps/blazor-webassembly/KettlebellSkoll.Blazor.csproj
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
