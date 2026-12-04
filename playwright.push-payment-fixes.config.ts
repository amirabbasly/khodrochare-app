import {defineConfig} from '@playwright/test';import base from './playwright.notifications.config';
export default defineConfig({...base,testMatch:['notifications.spec.ts','wallet-settlement.spec.ts','live-payments.spec.ts'],outputDir:'push-payment-fixes-results'});
