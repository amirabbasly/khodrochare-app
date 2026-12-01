import {defineConfig} from '@playwright/test';import base from './playwright.service-updates.config';
export default defineConfig({...base,testMatch:['partner-approval-towing.spec.ts','wallet-admin.spec.ts','dispatch-towing.spec.ts'],outputDir:'service-update-test-results/final-requests'});
