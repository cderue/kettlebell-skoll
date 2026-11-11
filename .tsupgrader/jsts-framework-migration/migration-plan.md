---
title: Angular to Blazor WebAssembly Migration Plan
description: Dependency-ordered implementation and parity plan for the Blazor WebAssembly migration.
---

## Plan

| Status | Work item | Validation |
|--------|-----------|------------|
| Blocked | Capture a fresh Angular source baseline | Root `npm ci` currently fails with `ENOSPC`; retry when disk space is available |
| Pending | Scaffold standalone .NET 10 Blazor WebAssembly PWA at `apps/blazor-webassembly` | `dotnet build` and standalone development server |
| Pending | Port application shell, 10 feature routes, responsive navigation, and English/French localization | Route smoke checks and visual review |
| Pending | Port session formats, timers, lifecycle, local persistence, and history | Session lifecycle and history tests |
| Pending | Connect camera, pose detection, remote camera, QR, and recording via browser APIs/JS interop | Camera and remote-sharing browser flows |
| Pending | Port plans, analysis, games, profile, settings, sync, and exports | Per-route functional checks |
| Pending | Verify PWA install/offline behavior and production static publish | Publish output inspection and browser checks |
| Gated | Switch the default web app and remove Angular | Requires a parity review and explicit cutover approval |

## Contract Changes

| Contract | Source value | Target value | Why required | Alternatives considered | Validation evidence | Approval status |
|----------|--------------|--------------|--------------|-------------------------|--------------------|-----------------|
| Framework and deployment artifact | Angular SPA/PWA and Angular CLI output | Blazor WebAssembly PWA and .NET static publish output | Requested framework migration | Keep Angular as default; retained during parallel migration | Target build and route validation pending | Pending parity review |
| Developer command | `npx ng serve` from `apps/angular` | `dotnet run --project apps/blazor-webassembly` | Target uses the .NET SDK | Preserve Angular command during migration; source remains available | Target startup validation pending | Pending parity review |
| Production dependency graph | Angular, MediaPipe Tasks Vision, PeerJS, QR and export packages | .NET assemblies plus explicit browser JavaScript interop dependencies | Blazor runs .NET in the browser while camera/media integrations use browser APIs | Retain Angular bundle as a hidden dependency; rejected for final cutover | Package and behavior equivalence pending | Pending |
| QR generation library | npm `qrcode@1.5.4` | NuGet `QRCoder@1.6.0` | Generate the existing remote-camera QR within the Blazor target without a third-party QR service | Bundle the existing CommonJS package or omit QR; the former needs a JS build step, the latter drops a user workflow | NuGet restore/build and QR flow pending | Unapproved dependency substitution |

## Cutover Gate

Do not remove `apps/angular`, its npm dependencies, or its deployment configuration in this phase. Cutover requires target build and route checks, verified session/history persistence, camera and remote-camera flows, PWA checks, and user approval after review.