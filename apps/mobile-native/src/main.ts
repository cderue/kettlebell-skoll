import './polyfills';
import { bootstrapApplication, runNativeScriptAngularApp } from '@nativescript/angular';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

runNativeScriptAngularApp({
	appModuleBootstrap: () => bootstrapApplication(AppComponent, appConfig),
});
