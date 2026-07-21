---
title: demo-workspace-cliwrap
description: Workspace map and file roles for the Angular web app, NativeScript Android app, and shared core library
---

> Monorepo managed by **sculpt** — the Angular & NativeScript Workspace CLI.

## Overview

This repository is a Sculpt workspace with two applications and one shared library.

* Web application: Angular app under `apps/web-app-cli`
* Mobile application: NativeScript Angular app under `apps/mobile-native`
* Shared logic: cross-platform models, ports, and services under `libs/shared-core`

## Workspace Map

```text
demo-workspace-cliwrap/
├── apps/
│   ├── web-app-cli/
│   └── mobile-native/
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
| `apps/web-app-cli/` | Angular web client (UI, routes, feature screens, PWA config) |
| `apps/mobile-native/` | NativeScript mobile app focused on Android setup and runtime scripts |
| `libs/` | Reusable libraries shared across apps |
| `libs/shared-core/` | Shared cross-platform domain layer (models, repository ports, app services) |
| `tools/` | Reserved location for workspace tooling scripts (currently placeholder) |

## Significant Top-Level Files

| File | Role |
|---|---|
| `package.json` | Root scripts to run web app, Android mobile tasks, graph, and lint |
| `package-lock.json` | Root dependency lockfile |
| `sculpt.json` | Workspace project registry, tags, generator defaults, and dependency boundary rules |
| `tsconfig.base.json` | Shared TypeScript compiler options and workspace path aliases |
| `.gitignore` | Ignore rules for build output and local cache directories |
| `tailwind.config.js` | Tailwind configuration for web styling |
| `postcss.config.js` | PostCSS pipeline configuration |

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
