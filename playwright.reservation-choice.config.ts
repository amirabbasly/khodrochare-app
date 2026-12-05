import {defineConfig} from '@playwright/test';import base from './playwright.notifications.config';
const servers=Array.isArray(base.webServer)?base.webServer:[base.webServer!];
export default defineConfig({...base,testMatch:'reservations.spec.ts',grep:/reservation return|unfinalized customer|reservation decision/,webServer:[servers[0]],outputDir:'reservation-choice-test-results'});
