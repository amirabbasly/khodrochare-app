import {defineConfig} from '@playwright/test';import base from './playwright.notifications.config';
const servers=Array.isArray(base.webServer)?base.webServer:[base.webServer!];
export default defineConfig({...base,testMatch:'paid-vehicle-violations.spec.ts',webServer:[servers[0]],outputDir:'vehicle-violations-test-results'});
