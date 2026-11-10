---
title: Kettlebell Skoll
description: Angular web and NativeScript Android apps for tracking kettlebell workouts.
---

## Overview

Kettlebell Skoll helps athletes run and review kettlebell workouts. The Angular web app uses a camera and pose detection to count repetitions and show live workout metrics. It also provides workout history, planning, and analysis.

The repository also contains a NativeScript Android app and a shared library for models and services.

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

## NativeScript Android App

The mobile app provides workout setup and manual session tracking, plus access to history, plans, profile, and settings. It shares models and services from `libs/shared-core` with the web app, while using native controls and styles.

## Repository Structure

* `apps/angular`: Angular web app
* `apps/nativescript`: NativeScript Android app
* `libs/shared-core`: shared models, repository contracts, and services
* `tools`: repository tools and scripts

## Run the Web App

The root npm workspace installs dependencies for the Angular web app and the NativeScript app. From the repository root:

```bash
npm ci
cd apps/angular
npx ng serve
```

## Android Commands

From the repository root, use these scripts to prepare the Android environment, build the app, or run it on a configured device or emulator:

```bash
npm run prepare:android-mobile
npm run build:android-mobile
npm run run:android-mobile
```
