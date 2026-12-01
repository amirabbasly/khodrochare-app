import {defineConfig} from '@playwright/test';import base from './playwright.service-updates.config';
const servers=Array.isArray(base.webServer)?base.webServer:[base.webServer!];
export default defineConfig({...base,testMatch:['live-payments.spec.ts','wallet-clarity.spec.ts','wallet.spec.ts'],webServer:[servers[0],servers[1]],outputDir:'wallet-test-results/live-payments'});
