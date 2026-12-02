import {defineConfig} from '@playwright/test';import base from './playwright.service-updates.config';
export default defineConfig({...base,testMatch:'reservations.spec.ts',outputDir:'reservation-test-results'});
