import {defineConfig,devices} from '@playwright/test';
import path from 'node:path';
export default defineConfig({testDir:'./tests',testMatch:'fleet-home.spec.ts',outputDir:'service-update-test-results/fleet-home',workers:1,timeout:90000,expect:{timeout:15000},use:{...devices['Desktop Chrome'],channel:'chrome',serviceWorkers:'block',trace:'retain-on-failure'},webServer:{command:'node node_modules/next/dist/bin/next start --port 3385',cwd:path.resolve(__dirname,'../khodrochare-driver'),url:'http://localhost:3385',timeout:120000,reuseExistingServer:true}});
