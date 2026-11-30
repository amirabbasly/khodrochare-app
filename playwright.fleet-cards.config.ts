import {defineConfig} from '@playwright/test';
import base from './playwright.fleet-home.config';
export default defineConfig({...base,testMatch:['fleet-cards.spec.ts','fleet-home.spec.ts'],outputDir:'service-update-test-results/fleet-cards'});
