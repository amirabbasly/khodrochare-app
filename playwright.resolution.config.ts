import {defineConfig} from '@playwright/test';
import base from './playwright.notifications.config';
export default defineConfig({...base,testMatch:['reservations.spec.ts','notifications.spec.ts'],grepInvert:/entry fee management/,outputDir:'resolution-test-results'});
