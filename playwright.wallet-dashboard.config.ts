import {defineConfig} from '@playwright/test';
import base from './playwright.service-updates.config';
export default defineConfig({...base,testMatch:['wallet-dashboard.spec.ts','wallet-admin.spec.ts','wallet-clarity.spec.ts','wallet.spec.ts'],outputDir:'wallet-test-results/dashboard-final'});
