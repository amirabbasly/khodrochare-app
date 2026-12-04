import {defineConfig} from '@playwright/test';import base from './playwright.panel-hours.config';
export default defineConfig({...base,testMatch:'sms-status.spec.ts',outputDir:'sms-status-test-results'});
