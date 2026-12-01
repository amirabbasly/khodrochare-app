import {defineConfig} from '@playwright/test';
import base from './playwright.service-updates.config';
const servers=Array.isArray(base.webServer)?base.webServer:[base.webServer!];
export default defineConfig({...base,testMatch:'dispatch-towing.spec.ts',webServer:[servers[0],servers[2]],outputDir:'service-update-test-results/dispatch-fixes'});
