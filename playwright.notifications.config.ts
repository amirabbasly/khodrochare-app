import {defineConfig} from '@playwright/test';import base from './playwright.live-payments.config';
export default defineConfig({...base,testMatch:'notifications.spec.ts',outputDir:'notification-test-results'});
