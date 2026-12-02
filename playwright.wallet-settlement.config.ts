import {defineConfig} from '@playwright/test';import base from './playwright.live-payments.config';
export default defineConfig({...base,testMatch:['wallet-settlement.spec.ts','live-payments.spec.ts','wallet.spec.ts','wallet-clarity.spec.ts'],outputDir:'wallet-settlement-test-results'});
