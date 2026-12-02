import {defineConfig} from '@playwright/test';import base from './playwright.service-updates.config';
const servers=Array.isArray(base.webServer)?base.webServer:[base.webServer!];
export default defineConfig({...base,testMatch:'panel-hours.spec.ts',webServer:[servers[2]],outputDir:'panel-hours-test-results'});
