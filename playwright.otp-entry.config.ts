import {defineConfig} from '@playwright/test';
import base from './playwright.notifications.config';
export default defineConfig({...base,testMatch:['otp-entry.spec.ts','paid-vehicle-violations.spec.ts'],outputDir:'wallet-test-results/otp-entry'});
