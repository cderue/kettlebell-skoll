---
title: Angular to Blazor WebAssembly Inventory
description: Source application inventory and baseline status for the Blazor WebAssembly migration.
---

## Migration Scope

Source: Angular 17 web application at `apps/angular`. Target: standalone Blazor WebAssembly PWA at `apps/blazor-webassembly`, using the installed .NET 10 SDK. No curated Angular-to-Blazor migration guide is available.

The Angular router defines 10 feature routes: session, history, plan, analysis, games, sync, profile, recordings, settings, and remote camera. The app also includes English/French localization, responsive navigation, and installable PWA support.

## Behavior and Integrations

* Session setup supports AMRAP, EMOM, For Time, and Tabata, with timers, pause/resume, exercise and kettlebell settings, metrics, and history persistence.
* Camera-based repetition counting uses MediaPipe pose detection and exercise-specific movement rules. Remote camera sharing uses PeerJS and QR codes.
* History supports session summaries, editing, analysis, and export. Plans, games, profile, settings, recordings, and remote sync are separate routes.
* Browser persistence is implemented through localStorage repositories. Camera, media recording, file export, and peer connections depend on browser APIs.

## Commands and Baseline

The root `package.json` owns npm dependencies. Angular commands run from `apps/angular` with `npx ng serve`, `npx ng build`, and `npx ng test --watch=false`; dependency installation is from the repository root with `npm ci`.

Baseline status: **source-baseline-blocked**. `npm ci` failed with `ENOSPC` after the workspace lockfile was generated. The partial `node_modules` created by that attempt was removed. A prior Angular development build passed before the workspace conversion, but it does not establish a baseline for the current lockfile. No source-versus-target parity claim can be made from that earlier build.

## Contract Changes

| Contract | Source value | Target value | Why required | Alternatives considered | Validation evidence | Approval status |
|----------|--------------|--------------|--------------|-------------------------|--------------------|-----------------|
| Web application framework and package path | Angular 17 at `apps/angular` | Standalone Blazor WebAssembly PWA at `apps/blazor-webassembly` | The requested target is .NET WebAssembly; keeping a sibling during migration preserves a working rollback path | Replace Angular in place before parity; rejected until review | .NET 10 SDK 10.0.204 and `blazorwasm` template are available | Pending parity review |
| Camera and pose detection integration | MediaPipe Tasks Vision through Angular services | Browser JS interop with MediaPipe, preserving the existing model/rules where feasible | Browser camera and pose APIs are JavaScript browser capabilities | Rewrite detector in C#; not required for WebAssembly | Existing source uses MediaPipe and `RepCounter`; target behavior still needs browser validation | Pending |
| QR generation | `qrcode@1.5.4` | `QRCoder@1.6.0` | Generate a local QR image from the PeerJS remote-camera URL without exposing it to an external QR service | Keep the current JavaScript dependency and bundle it; not practical without the removed npm runtime | Package restore/build and QR browser flow pending | Pending approval |